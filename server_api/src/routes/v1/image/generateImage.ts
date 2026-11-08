import { transform } from "sucrase";
import { t_supplier } from "types/database";
// ACT: ai 短剧端不再调 toHttpUrl / publicMediaUpload，而是直接把 base64 data:URL 推到中转站。
// 中转站在调 supplier script 之前，把所有 data:URL 通过 uploadFileToOss 转成 OSS 签名 URL，
// 避免上游 (MiniMax / METASO / APIMart) 静默忽略 data:URL。
import { uploadDataUrlToOss } from "@/utils/vm";

export const createGenerateImageHandler = (u: U) => async (req: any, res: any) => {
  const { model, prompt } = req.body;

  const apiKeyData = req.userKey;

  const fuseRes = await u.fuseSuppiler.execute({
    model,
    userId: apiKeyData?.userId,
    fn: async (supplier: t_supplier) => {
      const modelBillingType = await u
        .knex("t_model")
        .where("supplierId", supplier.id)
        .andWhere("codeName", model)
        .select("billingType", "type", "name")
        .first();

      if (!modelBillingType) throw new Error("模型不存在");
      const jsCode = transform(supplier.code!, { transforms: ["typescript"] }).code;
      const running = u.vm(jsCode);
      req.body?.images && (req.body.images = req.body.images.filter(Boolean));
      // ACT: data:URL → OSS URL（web/桌面 exe 统一处理）。
      if (Array.isArray(req.body.images)) {
        req.body.images = await Promise.all(
          (req.body.images as string[]).map((url) => uploadDataUrlToOss(url, "media-refs")),
        );
      }
      const submitReq = running.generateImage({ ...req.body, model: modelBillingType?.name! });

      if (!submitReq) throw new Error("模型渠道未配置");
      const isAsynchronousImageTask = typeof submitReq?.getQueryTaskData !== "function" ? false : true;

      // 图片任务一律异步：先创建本地任务 -> 提交上游拿 upstreamTaskId -> 投递 MQ 轮询/回调
      const taskICode = u.getTaskId();
      const modelData = {
        model,
        supplierId: supplier.id!,
        keyId: apiKeyData?.keyId!,
        prompt,
        taskICode,
        userId: apiKeyData?.userId!,
        billingType: modelBillingType?.billingType!,
      };
      //规则计费需要使用 真实的请求格式
      const taskRes = await u.priceProcess.advancePrice(
        modelData,
        modelBillingType?.billingType == 4 ? { reqBody: req.body, submitBody: submitReq.body } : req.body,
      );
      if (!taskRes.success) return res.status(400).send(openAIError(taskRes.errorMsg, 400));
      u.logger.app.info(["generateImage", "createTask"], `任务创建成功 taskICode=${taskICode}`);
      const { resultPath = null, errorResult = {} } = submitReq?.config ?? {};

      if (isAsynchronousImageTask) {
        let upstreamTaskId: string;
        try {
          const fetchResp = await fetch(submitReq.url, {
            method: submitReq?.method ?? "POST",
            headers: submitReq.header,
            body: JSON.stringify(submitReq.body),
          });

          if (!fetchResp.ok) {
            // 先取默认失败原因 — 只读取一次 body（优先用 text，再按需解析 JSON）
            let failReason = "";
            const { errorPath = null, errorRegx = null } = errorResult ?? {};
            const rawText = await fetchResp.text();
            if (errorPath) {
              try {
                const jsonError = JSON.parse(rawText);
                const extracted = u.deepGet(jsonError, errorPath);
                if (extracted !== undefined && extracted !== null) {
                  const extractedStr = String(extracted);
                  failReason = extractedStr;
                  if (errorRegx) {
                    const match = extractedStr.match(new RegExp(errorRegx));
                    if (match) {
                      // 优先取第一个捕获组，若无则取整体匹配
                      failReason = match[1] !== undefined ? match[1] : match[0];
                    }
                    // 未匹配到正则时保留原 failReason
                  }
                }
              } catch {
                // JSON 解析失败，沿用 rawText 作为错误信息
              }
            }

            if (!failReason) failReason = `HTTP ${fetchResp.status}: ${rawText}`;
            throw new Error(failReason);
          }
          const submitResp = await fetchResp.json();

          upstreamTaskId =
            u.deepGet(submitResp, resultPath ?? "taskId") ??
            submitResp.data?.task_id ??
            submitResp.data?.taskId ??
            submitResp.data?.data?.id ??
            submitResp.data?.data?.task_id ??
            submitResp.data?.data?.taskId ??
            submitResp.data?.output?.task_id ??
            submitResp.data?.output?.taskId ??
            submitResp.data?.id ??
            submitResp.id ??
            submitResp.task_id;

          if (!upstreamTaskId) {
            throw new Error(`上游未返回任务ID，响应: ${JSON.stringify(submitResp ?? {}, null, 2)}`);
          }

          u.logger.http.info(["上游返回任务ID"], upstreamTaskId);
          await u.knex("t_task").where({ taskICode }).update({ realTaskId: upstreamTaskId, state: 1 });
          const queryData = submitReq.getQueryTaskData!(upstreamTaskId);
          const mqPayload = JSON.stringify({
            taskICode,
            pollReq: queryData,
            upstreamTaskId: upstreamTaskId,
            pollCount: 1,
            config: queryData?.config,
          });
          const compressed = await u.zilb.zipData(mqPayload);
          // 统一队列：generateTask（u.mq.video 兼容别名会自动携带 callbackType=videoCallBack）
          await u.mq.image(taskICode, compressed);
          return res.status(200).send(success(taskICode));
        } catch (err: any) {
          const errMsg = u.error(err)?.message;

          u.logger.app.error(["generateImage", "submitUpstream"], `上游提交失败 taskICode=${taskICode} err=${errMsg}`);
          // 更新任务状态为失败，并记录错误信息
          await u.redis.set(
            `toonflowApi:${modelBillingType.type}:${apiKeyData?.userId}:task:${taskICode}`,
            { state: -1, errorReason: errMsg },
            "10m",
          );
          await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, errMsg ?? "");
          throw new Error(`上游提交失败: ${errMsg}`);
        }
      }

      // 5. 落库标记任务进行中，然后直接投递队列（不在 API 进程调上游）
      await u.redis.set(`toonflowApi:${modelBillingType.type}:${apiKeyData?.userId}:task:${taskICode}`, { state: 1 }, "30m");

      // 6. 将 submitReq（url/header/body）打包发到 syncImageTask 队列
      //    队列端负责：调上游 → 解析结果 → 回调 imageCallBack
      const syncPayload = JSON.stringify({
        taskICode,
        submitReq, // 队列端用这个调上游
        config: submitReq?.config,
      });

      const syncCompressed = await u.zilb.zipData(syncPayload);

      await u.mq.syncImage(taskICode, syncCompressed);
      u.logger.app.info(["generateImage", "enqueue"], `任务已投递队列 taskICode=${taskICode}`);

      return res.status(200).send(success(taskICode));
    },
  });
  if (!fuseRes.ok) return res.status(400).send(openAIError(fuseRes.error ?? "提交上游失败", 400));
};

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      model: z.string(),
      prompt: z.string(),
      images: z.array(z.string().nullable()).optional().nullable(),
      size: z.string().optional(),
      metadata: z.any().optional(),
    },
    "body",
  ),
  createGenerateImageHandler(u),
);
