import { t_supplier } from "types/database";
import { CreateChatCompletionRequest, OpenAIChatResponse, OpenAIStreamChunk } from "types/chat";
import { transform } from "sucrase";

import {
  responseClaude2OpenAI,
  responseGemini2OpenAI,
  streamResponseClaude2OpenAI,
  streamResponseGemini2OpenAI,
  type ClaudeResponse,
  type GeminiChatResponse,
  type Usage as LLMUsage,
} from "@/utils/llmFormat";
import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
import { withVideoFallback } from "@/utils/chatVideoFallback";
import { withDeveloperRoleFallback } from "@/utils/chatRoleFallback";
const router = express.Router();
function buildOpenAIChatError(model: string, message: string) {
  return {
    error: {
      message,
      type: "upstream_error",
      param: null,
      code: null,
    },
    model,
  };
}

function buildOpenAIStreamErrorChunk(model: string, message: string): OpenAIStreamChunk {
  const now = Math.floor(Date.now() / 1000);
  return {
    id: `chatcmpl_${Date.now()}`,
    object: "chat.completion.chunk",
    created: now,
    model,
    choices: [
      {
        index: 0,
        delta: { role: "assistant", content: message },
        finish_reason: "stop",
      },
    ],
    usage: null,
  };
}

/** 安全写入 SSE，下游已断开则静默忽略 */
function safeWrite(res: any, data: string): boolean {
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

// ============ 新增：计算累计已发送 token 数 ============
function calculateSentTokens(chunks: any[]): LLMUsage | undefined {
  if (chunks.length === 0) return undefined;

  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;

  for (const chunk of chunks) {
    if (chunk.usage) {
      promptTokens = chunk.usage.prompt_tokens || promptTokens;
      completionTokens = chunk.usage.completion_tokens || completionTokens;
      totalTokens = chunk.usage.total_tokens || totalTokens;
    }
  }

  if (totalTokens > 0) {
    return {
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
    };
  }

  // 如果没有 usage 信息，根据内容估算（简单估算：按字符数/4）
  let totalContent = "";
  for (const chunk of chunks) {
    if (chunk.choices?.[0]?.delta?.content) {
      totalContent += chunk.choices[0].delta.content;
    }
  }

  if (totalContent.length > 0) {
    const estimatedTokens = Math.ceil(totalContent.length / 4);
    return {
      prompt_tokens: 0,
      completion_tokens: estimatedTokens,
      total_tokens: estimatedTokens,
    };
  }

  return undefined;
}
// ============ 新增结束 ============
//todo
export default router.post(
  "/",
  validateFields({
    model: z.string(),
    messages: z
      .array(
        z
          .object({
            role: z.string(),
            content: z
              .union([
                z.string(),
                z.array(
                  z.union([
                    z.object({ type: z.literal("text"), text: z.string() }).loose(),
                    z.object({
                      type: z.literal("image_url"),
                      image_url: z.object({ url: z.string(), detail: z.enum(["auto", "low", "high"]).optional() }),
                    }),
                  ]),
                ),
                z.null(),
                z.any(),
              ])
              .optional(),
            name: z.string().optional(),
            tool_calls: z
              .array(
                z.object({
                  id: z.string(),
                  type: z.literal("function"),
                  function: z.object({ name: z.string(), arguments: z.string() }),
                }),
              )
              .optional(),
            tool_call_id: z.string().optional(),
          })
          .loose(),
      )
      .min(1),
    stream: z.boolean().optional(),
    temperature: z.number().min(0).max(2).optional(),
    top_p: z.number().min(0).max(1).optional(),
    n: z.number().int().min(1).optional(),
    max_tokens: z.number().int().positive().optional(),
    max_completion_tokens: z.number().int().positive().optional(),
    stop: z.union([z.string(), z.array(z.string())]).optional(),
    presence_penalty: z.number().min(-2).max(2).optional(),
    frequency_penalty: z.number().min(-2).max(2).optional(),
    logit_bias: z.record(z.string(), z.number()).optional(),
    user: z.string().optional(),
    tools: z
      .array(
        z
          .object({
            type: z.literal("function"),
            function: z.object({
              name: z.string(),
              description: z.string().optional(),
              parameters: z.record(z.string(), z.unknown()).optional(),
            }),
          })
          .loose(),
      )
      .optional(),
    tool_choice: z
      .union([z.enum(["none", "auto", "required"]), z.object({ type: z.literal("function"), function: z.object({ name: z.string() }) })])
      .optional(),
    response_format: z
      .object({
        type: z.enum(["text", "json_object", "json_schema"]),
        json_schema: z.object({ name: z.string(), schema: z.record(z.string(), z.unknown()), strict: z.boolean().optional() }).optional(),
      })
      .loose()
      .optional(),
    seed: z.number().int().optional(),
    stream_options: z.object({ include_usage: z.boolean().optional() }).loose().optional(),
  }),
  async (req, res) => {
    const { model, stream } = req.body;

    const apiKeyData = req.userKey;
    const result = await u.fuseSuppiler.execute({
      model,
      userId: apiKeyData?.userId,
      fn: async (supplier: t_supplier) => {
        u.logger.http.info(["文本模型", "供应商"], supplier.name);
        const modelBillingType = await u
          .knex("t_model")
          .where("supplierId", supplier.id)
          .andWhere("codeName", model)
          .select("billingType", "disconnectStrategy", "name")
          .first();
        if (!modelBillingType) throw new Error("模型不存在");

        // ============ 修改：获取模型断开连接处理策略 ============
        // disconnectStrategy: "refundAll" | "deductSent" - refundAll: 全部退款, deductSent: 扣除已下发token
        const disconnectStrategy = modelBillingType?.disconnectStrategy || "deductSent";
        // ============ 修改结束 ============

        const jsCode = transform(supplier.code!, { transforms: ["typescript"] }).code;
        const running = u.vm(jsCode);
        // ACT: 上游文本模型只接受 text / image_url / file，视频块会在反序列化阶段被拒（422）。
        // 转发前把视频块降级成文字说明，老客户端不升级也能正常对话；
        // 供应商代码导出 supportsVideoInput = true 时视为支持视频，原样透传。
        const supportsVideoInput = (running as { supportsVideoInput?: unknown } | undefined)?.supportsVideoInput === true;
        const { body: requestBody, replaced: videoReplaced } = supportsVideoInput
          ? { body: req.body, replaced: 0 }
          : withVideoFallback(req.body);
        if (videoReplaced) u.logger.http.info(["文本模型", "视频内容降级"], String(videoReplaced));

        // ACT: 客户端把系统提示发成 role: "developer"（OpenAI 新约定），多数上游只认 "system"，
        // 收到 developer 会直接反序列化失败。转发前统一降级成 system，老客户端不用升级也能对话。
        const { body: roleBody, replaced: roleReplaced } = withDeveloperRoleFallback(requestBody);
        if (roleReplaced) u.logger.http.info(["文本模型", "开发者角色降级"], String(roleReplaced));

        // ACT: OpenAI 规范里 stream 省略时默认 false，但部分上游（如 APIMart 的 gpt-6.1 系列）
        // 省略 stream 会直接返回 SSE，非流式分支 response.json() 解析失败 → 502。
        // 调用方没传 stream 时显式补 false，保证上游回标准 JSON；传了则原样透传。
        const upstreamBody = roleBody.stream === undefined ? { ...roleBody, stream: false } : roleBody;
        const data = running.generateText({ ...upstreamBody, model: modelBillingType?.name! });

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
          modelBillingType?.billingType == 4 ? { reqBody: requestBody, submitBody: data?.body! } : requestBody,
        );

        if (!taskRes.success) {
          // 预扣费失败，根据流式/非流式返回对应格式的错误
          const isStream = stream ?? false;

          if (isStream) {
            if (!res.headersSent) {
              res.setHeader("Content-Type", "text/event-stream");
              res.setHeader("Connection", "keep-alive");
              res.setHeader("Cache-Control", "no-cache");
              res.setHeader("X-Accel-Buffering", "no");
            }
            const errChunk = buildOpenAIStreamErrorChunk(model, taskRes.errorMsg ?? "预扣费失败");
            safeWrite(res, `data: ${JSON.stringify(errChunk)}\n\n`);
            safeWrite(res, "data: [DONE]\n\n");
            safeEnd(res);
          } else {
            res.status(400).send(openAIError(taskRes.errorMsg, 400));
          }
          return;
        }

        const isStream = stream ?? false;
        if (isStream) {
          // ============ 流式请求 ============
          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Connection", "keep-alive");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("X-Accel-Buffering", "no");

          // ============ 修改：记录已发送的 chunks 用于断开时结算 ============
          const sentChunks: any[] = [];
          // ============ 修改结束 ============

          let response: Response;
          try {
            response = await fetch(data.url, {
              method: "POST",
              headers: { ...data.header, "Content-Type": "application/json" },
              body: JSON.stringify(data.body),
              signal: AbortSignal.timeout(300_000), // 5 分钟超时
            });

            if (!response.ok) {
              const errText = await response.text().catch(() => response.statusText);
              throw new Error(`上游返回 ${response.status}: ${errText}`);
            }

            if (!response.body) {
              throw new Error("上游未返回流式 body");
            }
          } catch (e: any) {
            // 上游连接失败（DNS、超时、拒绝连接等）
            await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: e?.message ?? "upstream connection failed" });
            const errChunk = buildOpenAIStreamErrorChunk(model, e?.message ?? "上游连接失败");
            safeWrite(res, `data: ${JSON.stringify(errChunk)}\n\n`);
            safeWrite(res, "data: [DONE]\n\n");
            safeEnd(res);
            throw new Error(e?.message ?? "upstream connection failed");
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let streamUsage: OpenAIChatResponse["usage"] | undefined;
          const upstreamType = data.type ?? "openai";
          let claudeEventType = "";

          // ============ 修改：标记下游是否断开 ============
          let clientDisconnected = false;
          res.on("close", () => {
            clientDisconnected = true;
          });
          // ============ 修改结束 ============

          /** 处理一行 SSE 数据，根据上游类型做格式转换 */
          const processSSEPayload = (payload: string, eventType?: string) => {
            if (payload === "[DONE]") {
              safeWrite(res, "data: [DONE]\n\n");
              return;
            }
            try {
              const raw = JSON.parse(payload);
              if (raw?.usage) {
                streamUsage = raw.usage;
              }

              let chunk: any;
              if (upstreamType === "claude") {
                const claudeEvent: ClaudeResponse = { ...raw, type: eventType || raw.type };
                chunk = streamResponseClaude2OpenAI(claudeEvent);
                if (chunk) {
                  // ============ 修改：记录已发送的 chunk ============
                  sentChunks.push(chunk);
                  // ============ 修改结束 ============
                  safeWrite(res, `data: ${JSON.stringify(chunk)}\n\n`);
                }
              } else if (upstreamType === "gemini") {
                const geminiResponse = raw as GeminiChatResponse;
                const [geminiChunk, isStop] = streamResponseGemini2OpenAI(geminiResponse);
                // ============ 修改：记录已发送的 chunk ============
                sentChunks.push(geminiChunk);
                // ============ 修改结束 ============
                safeWrite(res, `data: ${JSON.stringify(geminiChunk)}\n\n`);

                if (isStop) {
                  const stopChunk = {
                    ...geminiChunk,
                    choices: geminiChunk.choices.map((c) => ({
                      ...c,
                      delta: {},
                      finish_reason: "stop",
                    })),
                  };
                  // ============ 修改：记录已发送的 chunk ============
                  sentChunks.push(stopChunk);
                  // ============ 修改结束 ============
                  safeWrite(res, `data: ${JSON.stringify(stopChunk)}\n\n`);
                }
              } else {
                chunk = raw;
                // ============ 修改：记录已发送的 chunk ============
                sentChunks.push(chunk);
                // ============ 修改结束 ============
                safeWrite(res, `data: ${JSON.stringify(chunk)}\n\n`);
              }
            } catch {
              const errChunk = buildOpenAIStreamErrorChunk(model, "Upstream returned non-JSON stream payload");
              safeWrite(res, `data: ${JSON.stringify(errChunk)}\n\n`);
            }
          };

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";

              for (const line of lines) {
                // ============ 修改：检测到客户端断开则停止处理 ============
                if (clientDisconnected) {
                  break;
                }
                // ============ 修改结束 ============

                const trimmed = line.trim();

                if (upstreamType === "claude" && trimmed.startsWith("event:")) {
                  claudeEventType = trimmed.slice(6).trim();
                  continue;
                }

                if (trimmed.startsWith("data:")) {
                  const payload = trimmed.slice(5).trim();
                  processSSEPayload(payload, upstreamType === "claude" ? claudeEventType : undefined);
                  claudeEventType = "";
                }
              }

              // ============ 修改：检测到客户端断开则停止读取上游 ============
              if (clientDisconnected) {
                reader.cancel();
                break;
              }
              // ============ 修改结束 ============
            }

            // 处理缓冲区剩余数据（仅在未断开时）
            if (!clientDisconnected && buffer.trim()) {
              const trimmed = buffer.trim();
              if (upstreamType === "claude" && trimmed.startsWith("event:")) {
                // 只有 event 行，无 data，忽略
              } else if (trimmed.startsWith("data:")) {
                const payload = trimmed.slice(5).trim();
                processSSEPayload(payload, upstreamType === "claude" ? claudeEventType : undefined);
              }
            }

            // 确保发送 [DONE] 并关闭下游
            safeWrite(res, "data: [DONE]\n\n");
            safeEnd(res);

            // ============ 修改：根据断开策略结算 ============
            if (clientDisconnected) {
              // 客户端断开连接
              if (disconnectStrategy === "deductSent") {
                // 扣除已下发的 token
                const sentUsage = calculateSentTokens(sentChunks);
                if (sentUsage) {
                  try {
                    await u.priceProcess.settleActualPrice(
                      { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
                      {
                        response: sentUsage,
                        reqParams: req.body,
                      },
                    );
                  } catch (e) {
                    u.logger.http.error("结算已下发token失败", e);
                  }
                } else {
                  // 没有下发任何内容，退款
                  await u.priceProcess.refundTask(
                    { taskId: taskRes.taskId!, taskICode },
                    { error: "client disconnected without receiving any content" },
                  );
                }
              } else {
                // refundAll: 全部退款
                await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: "client disconnected" });
              }
            } else {
              // 正常完成，按上游 usage 结算
              if (streamUsage) {
                try {
                  await u.priceProcess.settleActualPrice(
                    { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
                    {
                      response: streamUsage,
                      reqParams: req.body,
                    },
                  );
                } catch (e) {
                  u.logger.http.error("正常结算失败", e);
                }
              } else {
                // 没有 usage 信息，使用已发送的内容估算
                const sentUsage = calculateSentTokens(sentChunks);
                if (sentUsage) {
                  await u.priceProcess.settleActualPrice(
                    { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
                    {
                      response: sentUsage,
                      reqParams: req.body,
                    },
                  );
                } else {
                  await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: "no usage data available" });
                }
              }
            }
            // ============ 修改结束 ============
          } catch (err: any) {
            // ============ 修改：上游流异常时根据配置处理 ============
            if (clientDisconnected && disconnectStrategy === "deductSent") {
              // 客户端断开且有部分内容已下发，扣除已下发的
              const sentUsage = calculateSentTokens(sentChunks);
              if (sentUsage) {
                try {
                  await u.priceProcess.settleActualPrice(
                    { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
                    {
                      response: sentUsage,
                      reqParams: req.body,
                    },
                  );
                } catch (e) {
                  u.logger.http.error("断开时结算已下发token失败", e);
                }
              }
            } else {
              // 其他情况退款
              try {
                await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, { error: err?.message });
              } catch (e) {
                u.logger.http.error("退款失败", e);
              }
            }
            // ============ 修改结束 ============
            const errChunk = buildOpenAIStreamErrorChunk(model, err?.message ?? "上游流异常");
            safeWrite(res, `data: ${JSON.stringify(errChunk)}\n\n`);
            safeWrite(res, "data: [DONE]\n\n");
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
            let openaiResponse: any;
            if (!data.type || data.type === "openai") {
              openaiResponse = responseData;
            } else if (data.type === "claude") {
              openaiResponse = responseClaude2OpenAI(responseData);
            } else if (data.type === "gemini") {
              openaiResponse = responseGemini2OpenAI(responseData);
            } else {
              openaiResponse = responseData;
            }

            res.json(openaiResponse);
            await u.priceProcess.settleActualPrice(
              { model: model, taskICode, supplierId: supplier.id!, taskId: taskRes.taskId! },
              {
                response: openaiResponse,
                reqParams: req.body,
              },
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
      const isStream = (req.body?.stream ?? false) as boolean;
      const msg = result.error ?? "请求失败";
      if (isStream) {
        if (!res.headersSent) {
          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Connection", "keep-alive");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("X-Accel-Buffering", "no");
        }
        if (!res.writableEnded) {
          try {
            const errChunk = buildOpenAIStreamErrorChunk(req.body?.model ?? "", msg);
            res.write(`data: ${JSON.stringify(errChunk)}\n\n`);
          } catch {}
          safeWrite(res, "data: [DONE]\n\n");
          safeEnd(res);
        }
        return;
      }

      if (!res.headersSent) {
        return res.status(502).send(buildOpenAIChatError(req.body?.model ?? "", msg));
      }
    }
  },
);
