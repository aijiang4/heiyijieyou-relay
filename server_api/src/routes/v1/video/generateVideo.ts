import { transform } from "sucrase";
import { t_supplier } from "types/database";
// ACT: ai 短剧端不再调 toHttpUrl / publicMediaUpload，而是直接把 base64 data:URL 推到中转站。
// 中转站在调 supplier script 之前，把所有 data:URL 通过 uploadDataUrlToOss 转成 OSS 签名 URL。
import { uploadDataUrlToOss } from "@/utils/vm";
export const createGenerateVideoHandler = (u: U) => async (req: any, res: any) => {
  const { model, prompt } = req.body;

  const apiKeyData = req.userKey;
  const result = await u.fuseSuppiler.execute({
    model,
    userId: apiKeyData?.userId,
    fn: async (supplier: t_supplier) => {
      const modelBillingType = await u
        .knex("t_model")
        .where("supplierId", supplier.id)
        .andWhere("codeName", model)
        .select("billingType", "name")
        .first();

      if (!modelBillingType) throw new Error("模型不存在");

      // 3. 在接口层执行供应商 VM 代码，分别提取两个函数的请求参数
      const jsCode = transform(supplier.code!, { transforms: ["typescript"] }).code;
      const running = u.vm(jsCode);

      // ACT: 把请求里的 data:URL 转成 OSS URL，覆盖 images / videos / audios / metadata.references。
      // 同步（image）和异步（video） supplier 都受益；公网 URL 透传不变。
      const rewriteMedia = async (key: "images" | "videos" | "audios") => {
        const list = req.body[key];
        if (!Array.isArray(list)) return;
        const out: string[] = [];
        for (const item of list) {
          if (typeof item !== "string" || !item) continue;
          out.push(await uploadDataUrlToOss(item, "media-refs"));
        }
        req.body[key] = out;
      };
      await rewriteMedia("images");
      await rewriteMedia("videos");
      await rewriteMedia("audios");
      if (req.body.metadata && Array.isArray(req.body.metadata.references)) {
        const refs = req.body.metadata.references as Array<Record<string, any>>;
        await Promise.all(refs.map(async (ref) => {
          if (ref.image_url?.url) ref.image_url.url = await uploadDataUrlToOss(ref.image_url.url, "media-refs");
          if (ref.video_url?.url) ref.video_url.url = await uploadDataUrlToOss(ref.video_url.url, "media-refs");
          if (ref.audio_url?.url) ref.audio_url.url = await uploadDataUrlToOss(ref.audio_url.url, "media-refs");
        }));
      }

      const submitReq = await running.generateVideo({ ...req.body, model: modelBillingType?.name! });

      // Debug: log what the supplier returned
      u.logger.app.info(["generateVideo", "supplierBody"], `submitReq.body=${JSON.stringify(submitReq?.body)}`);

      if (!submitReq) throw new Error("模型渠道未配置");
      if (typeof submitReq?.getQueryTaskData !== "function") throw new Error("供应商配置错误");

      // 4. 先创建本地任务记录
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

      // 规则计费需要使用真实的请求格式
      const taskRes = await u.priceProcess.advancePrice(
        modelData,
        modelBillingType?.billingType == 4 ? { reqBody: req.body, submitBody: submitReq?.body! } : req.body,
      );

      if (!taskRes.success) {
        return res.status(400).send(openAIError(taskRes.errorMsg, 400));
      }
      u.logger.app.info(["generateVideo", "createTask"], `任务创建成功 taskICode=${taskICode}`);

      // 5. 向上游提交任务，拿到 upstreamTaskId
      let upstreamTaskId: string;
      try {
        const { config = {} } = submitReq;

        const fetchResp = await fetch(submitReq.url, {
          method: submitReq?.method ?? "POST",
          headers: submitReq.header,
          body: JSON.stringify(submitReq.body),
        });

        if (!fetchResp.ok) {
          // 先取默认失败原因 — 只读取一次 body（优先用 text，再按需解析 JSON）
          let failReason = "";
          const { errorPath = null, errorRegx = null } = config?.errorResult ?? {};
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
        const submitRespData = await fetchResp.json();

        upstreamTaskId =
          u.deepGet(submitRespData, config?.resultPath ?? "taskId") ??
          submitRespData?.task_id ??
          submitRespData?.taskId ??
          submitRespData?.data?.id ??
          submitRespData?.data?.task_id ??
          submitRespData?.data?.taskId ??
          submitRespData?.output?.task_id ??
          submitRespData?.output?.taskId ??
          submitRespData?.id;

        if (!upstreamTaskId) {
          throw new Error(`上游未返回任务ID，响应: ${JSON.stringify(submitRespData)}`);
        }
      } catch (err: any) {
        const errReason = u.error(err).message;

        u.logger.app.error(["generateVideo", "submitUpstream"], `上游提交失败 taskICode=${taskICode} err=${errReason}`);
        // 更新任务状态为失败，并记录错误信息
        await u.redis.set(`toonflowApi:video:${apiKeyData?.userId}:task:${taskICode}`, { state: -1, errorReason: errReason }, "10m");
        await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, errReason ?? "");
        throw new Error(` ${errReason}`);
      }
      u.logger.app.info(["generateVideo", "submitUpstream"], `上游任务已提交 upstreamTaskId=${upstreamTaskId}`);

      // 6. 更新本地任务记录，写入上游任务ID并将状态改为进行中
      await u.knex("t_task").where({ userId: req.userKey?.userId, taskICode }).update({ realTaskId: upstreamTaskId, state: 1 });

      // 拿到真实 upstreamTaskId 后再生成轮询请求参数
      const pollReq = await submitReq.getQueryTaskData(upstreamTaskId);
      // 有超分 nextStep 时任务耗时更长，延长 Redis 过期时间
      await u.redis.set(`toonflowApi:video:${apiKeyData?.userId}:task:${taskICode}`, { state: 1 }, pollReq?.nextStep ? "2h" : "30m");

      const mqPayload = JSON.stringify({
        taskICode,
        pollReq,
        config: pollReq?.config,
        nextStep: pollReq?.nextStep,
        upstreamTaskId,
        pollCount: 1,
      });

      const compressed = await u.zilb.zipData(mqPayload);
      await u.mq.video(taskICode, compressed);

      return res.status(200).send(success(taskICode));
    },
  });
  if (!result.ok) return res.status(400).send(openAIError(result.error ?? "请求失败", 400));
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
      model: z.string(), // 模型名称
      prompt: z.string(), // 提示词
      images: z.array(z.string()).optional().nullable(), // 图片/视频/音频
      duration: z.number().optional(), // 时长
      size: z.string().optional(),
      resolution: z.string().optional(), // 分辨率
      metadata: z.any().optional(), // 其他数据
    },
    "body",
  ),
  createGenerateVideoHandler(u),
);
