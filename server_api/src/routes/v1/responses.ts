import express from "express";
import { transform } from "sucrase";
import { t_supplier } from "types/database";

import u from "@/utils";
import { z } from "zod";
import { openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

const router = express.Router();

/**
 * ACT: OpenAI Responses 协议透传。
 * gpt-6.1 系列上游在 /v1/chat/completions 上不支持 function tools（带不带 reasoning_effort 都拒绝），
 * 只能走 /v1/responses；这里按 Responses 协议原样转发上游，响应与流式事件都不做改写。
 */

/** 安全写入，下游已断开则静默忽略 */
function safeWrite(res: any, data: string | Buffer): boolean {
  if (res.writableEnded || res.destroyed) return false;
  try {
    res.write(data);
    return true;
  } catch {
    return false;
  }
}

/** 安全结束响应 */
function safeEnd(res: any) {
  if (!res.writableEnded && !res.destroyed) {
    try {
      res.end();
    } catch {}
  }
}

/**
 * ACT: Responses 的用量字段名与 Chat 不同（input_tokens / output_tokens，
 * 缓存与推理 token 藏在 details 里），归一成 Chat 形状后再交给计费，
 * 保证同模型的计费口径与 /v1/chat/completions 完全一致。
 */
function toBillingResponse(response: any) {
  const usage = response?.usage;
  if (!usage || typeof usage !== "object") return response;
  return {
    ...response,
    usage: {
      prompt_tokens: usage.input_tokens ?? 0,
      completion_tokens: usage.output_tokens ?? 0,
      total_tokens: usage.total_tokens ?? 0,
      reasoning_tokens: usage.output_tokens_details?.reasoning_tokens ?? 0,
      cached_tokens: usage.input_tokens_details?.cached_tokens ?? 0,
      cache_write_tokens: usage.input_tokens_details?.cache_write_tokens ?? 0,
    },
  };
}

/** 从 SSE 事件里取 Responses 用量：response.completed 事件带完整 response */
function pickStreamUsage(payload: string) {
  try {
    const raw = JSON.parse(payload);
    if (raw?.type !== "response.completed" && raw?.type !== "response.incomplete") return undefined;
    return raw?.response?.usage ?? raw?.usage;
  } catch {
    return undefined;
  }
}

/**
 * ACT: 预扣费按 Chat 形状估算输入 token，而 Responses 的正文放在 input 里。
 * 这里把 input / instructions 还原成等价的纯文本消息，只用于估算，不影响转发给上游的请求体。
 */
function toEstimateMessages(body: any): { role: string; content: string }[] {
  const messages: { role: string; content: string }[] = [];
  if (typeof body?.instructions === "string" && body.instructions.trim()) {
    messages.push({ role: "system", content: body.instructions });
  }
  const input = Array.isArray(body?.input) ? body.input : [];
  for (const item of input) {
    if (typeof item === "string") {
      messages.push({ role: "user", content: item });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const type = typeof item.type === "string" ? item.type : "";
    const role = typeof item.role === "string" ? item.role : type === "function_call" ? "assistant" : type === "function_call_output" ? "tool" : "user";
    let text = "";
    const content = item.content;
    if (typeof content === "string") text = content;
    else if (Array.isArray(content)) {
      text = content.map(part => {
        if (typeof part === "string") return part;
        const value = (part as { text?: unknown })?.text;
        return typeof value === "string" ? value : "";
      }).join("");
    } else if (typeof item.arguments === "string") text = item.arguments;
    else if (typeof item.output === "string") text = item.output;
    messages.push({ role, content: text });
  }
  return messages;
}

export default router.post(
  "/",
  validateFields({
    model: z.string().min(1),
    input: z.any().optional(),
    stream: z.boolean().optional(),
  }),
  async (req, res) => {
    const { model } = req.body;
    const stream = req.body?.stream === true;

    const apiKeyData = req.userKey;
    const result = await u.fuseSuppiler.execute({
      model,
      userId: apiKeyData?.userId,
      fn: async (supplier: t_supplier) => {
        u.logger.http.info(["文本模型", "供应商", "responses"], supplier.name);
        const modelBillingType = await u
          .knex("t_model")
          .where("supplierId", supplier.id)
          .andWhere("codeName", model)
          .select("billingType", "disconnectStrategy", "name")
          .first();
        if (!modelBillingType) throw new Error("模型不存在");

        // disconnectStrategy: "refundAll" | "deductSent"
        const disconnectStrategy = modelBillingType?.disconnectStrategy || "deductSent";

        const jsCode = transform(supplier.code!, { transforms: ["typescript"] }).code;
        const running = u.vm(jsCode) as { generateResponses?: (options: any) => any } | undefined;
        // ACT: 供应商没实现 generateResponses 说明这条上游没有 Responses 通道，直接报错而不是静默走 chat。
        if (typeof running?.generateResponses !== "function") throw new Error("该模型渠道未配置 /v1/responses 通道");

        const requestBody = { ...req.body, model: modelBillingType?.name! };
        const data = running.generateResponses(requestBody);
        if (!data) throw new Error("模型渠道未配置");

        const taskICode = u.getTaskId();
        const modelData = {
          model: model,
          supplierId: supplier.id!,
          keyId: apiKeyData?.keyId!,
          taskICode: String(taskICode),
          userId: apiKeyData?.userId!,
          billingType: modelBillingType?.billingType!,
        };

        const taskRes = await u.priceProcess.advancePrice(
          modelData,
          modelBillingType?.billingType == 4
            ? { reqBody: { ...requestBody, messages: toEstimateMessages(requestBody) }, submitBody: data?.body! }
            : { ...requestBody, messages: toEstimateMessages(requestBody) },
        );

        if (!taskRes.success) {
          if (stream) {
            if (!res.headersSent) {
              res.setHeader("Content-Type", "text/event-stream");
              res.setHeader("Connection", "keep-alive");
              res.setHeader("Cache-Control", "no-cache");
              res.setHeader("X-Accel-Buffering", "no");
            }
            safeWrite(res, `event: error\ndata: ${JSON.stringify({ error: { message: taskRes.errorMsg ?? "预扣费失败", type: "upstream_error" } })}\n\n`);
            safeEnd(res);
          } else {
            res.status(400).send(openAIError(taskRes.errorMsg, 400));
          }
          return;
        }

        if (stream) {
          // ============ 流式请求：原样转发 SSE 事件，只额外解析 usage 用于结算 ============
          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Connection", "keep-alive");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("X-Accel-Buffering", "no");

          let response: Response;
          try {
            response = await fetch(data.url, {
              method: "POST",
              headers: { ...data.header, "Content-Type": "application/json" },
              body: JSON.stringify(data.body),
              signal: AbortSignal.timeout(300_000),
            });
            if (!response.ok) {
              const errText = await response.text().catch(() => response.statusText);
              throw new Error(`上游返回 ${response.status}: ${errText}`);
            }
            if (!response.body) throw new Error("上游未返回流式 body");
          } catch (e: any) {
            await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: e?.message ?? "upstream connection failed" });
            safeWrite(res, `event: error\ndata: ${JSON.stringify({ error: { message: e?.message ?? "上游连接失败", type: "upstream_error" } })}\n\n`);
            safeEnd(res);
            throw new Error(e?.message ?? "upstream connection failed");
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let usage: any;
          let clientDisconnected = false;
          res.on("close", () => {
            clientDisconnected = true;
          });

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              // 原样转发，保证 Responses 的事件名与数据都被客户端 SDK 正确识别。
              safeWrite(res, Buffer.from(value));
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith("data:")) continue;
                const found = pickStreamUsage(trimmed.slice(5).trim());
                if (found) usage = found;
              }
              if (clientDisconnected) {
                reader.cancel();
                break;
              }
            }
            if (!clientDisconnected && buffer.trim()) {
              const trimmed = buffer.trim();
              if (trimmed.startsWith("data:")) {
                const found = pickStreamUsage(trimmed.slice(5).trim());
                if (found) usage = found;
              }
            }
            safeEnd(res);

            if (usage) {
              try {
                await u.priceProcess.settleActualPrice(
                  { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
                  { response: toBillingResponse({ usage }), reqParams: req.body },
                );
              } catch (e) {
                u.logger.http.error("responses 结算失败", e);
              }
            } else if (clientDisconnected && disconnectStrategy === "deductSent") {
              // 已下发内容但没有用量：按断开策略退款，避免白嫖。
              await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: "client disconnected without usage" });
            } else {
              await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: "no usage data available" });
            }
          } catch (err: any) {
            try {
              await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: err?.message });
            } catch (e) {
              u.logger.http.error("responses 退款失败", e);
            }
            safeWrite(res, `event: error\ndata: ${JSON.stringify({ error: { message: err?.message ?? "上游流异常", type: "upstream_error" } })}\n\n`);
            safeEnd(res);
            throw err;
          }
        } else {
          // ============ 非流式请求 ============
          try {
            const response = await fetch(data.url, {
              method: "POST",
              headers: { ...data.header, "Content-Type": "application/json" },
              body: JSON.stringify(data.body),
              signal: AbortSignal.timeout(300_000),
            });
            if (!response.ok) {
              const errText = await response.text().catch(() => response.statusText);
              throw new Error(`上游返回 ${response.status}: ${errText}`);
            }
            const responseData = await response.json();
            res.json(responseData);
            await u.priceProcess.settleActualPrice(
              { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
              { response: toBillingResponse(responseData), reqParams: req.body },
            );
          } catch (e: any) {
            const errMsg = u.error(e).message ?? "upstream request failed";
            await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: errMsg });
            throw new Error(errMsg);
          }
        }
      },
    });

    if (!result.ok) {
      const msg = result.error ?? "请求失败";
      if (stream) {
        if (!res.headersSent) {
          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Connection", "keep-alive");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("X-Accel-Buffering", "no");
        }
        if (!res.writableEnded) {
          safeWrite(res, `event: error\ndata: ${JSON.stringify({ error: { message: msg, type: "upstream_error" } })}\n\n`);
          safeEnd(res);
        }
        return;
      }
      if (!res.headersSent) {
        return res.status(502).send(openAIError(msg, 502));
      }
    }
  },
);
