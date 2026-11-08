import { transform } from "sucrase";
import { t_supplier } from "types/database";
import { success, error, openAIError } from "@/lib/responseFormat";
import { z } from "zod";
import { validateFields } from "@/middleware/middleware";
import express from "express";
import u from "@/utils";

const router = express.Router();

// 音频生成处理器
export const createGenerateAudioHandler = (u: U) => async (req: any, res: any) => {
  const { model, prompt } = req.body;

  const apiKeyData = req.userKey;
  const result = await u.fuseSuppiler.execute({
    model,
    userId: apiKeyData?.userId,
    fn: async (supplier: t_supplier) => {
      // 获取模型信息
      const modelBillingType = await u
        .knex("t_model")
        .where("supplierId", supplier.id)
        .andWhere("codeName", model)
        .select("billingType", "name")
        .first();

      if (!modelBillingType) throw new Error("模型不存在");

      // 执行供应商 VM 代码
      const jsCode = transform(supplier.code!, { transforms: ["typescript"] }).code;
      const running = u.vm(jsCode);

      // 检查供应商是否支持音频生成（优先用 async 版，支持语音克隆）
      let submitReq: any;
      if (typeof running.generateAudioAsync === "function") {
        submitReq = await running.generateAudioAsync({ ...req.body, model: modelBillingType?.name! });
      } else if (typeof running.generateAudio === "function") {
        submitReq = await running.generateAudio({ ...req.body, model: modelBillingType?.name! });
      } else {
        throw new Error("该供应商不支持音频生成");
      }

      if (!submitReq) throw new Error("模型渠道未配置");
      if (typeof submitReq?.getQueryTaskData !== "function") throw new Error("供应商配置错误");

      // 创建本地任务记录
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

      // 计费处理
      const taskRes = await u.priceProcess.advancePrice(
        modelData,
        modelBillingType?.billingType == 4 ? { reqBody: req.body, submitBody: submitReq?.body! } : req.body,
      );

      if (!taskRes.success) {
        return res.status(400).send(openAIError(taskRes.errorMsg, 400));
      }
      u.logger.app.info(["generateAudio", "createTask"], `任务创建成功 taskICode=${taskICode}`);

      // 向上游提交任务
      let upstreamTaskId: string;
      let isSyncAudio = false; // 是否是同步音频 API
      let audioData: string | null = null; // 同步音频数据
      try {
        const { config = {} } = submitReq;

        const fetchResp = await fetch(submitReq.url, {
          method: submitReq?.method ?? "POST",
          headers: submitReq.header,
          body: JSON.stringify(submitReq.body),
        });

        if (!fetchResp.ok) {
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
                    failReason = match[1] !== undefined ? match[1] : match[0];
                  }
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

        // 检测是否是同步音频 API（返回 data.audio 或 data.data 而非 task_id）
        const audioPath = config?.audioPath ?? "data.audio";
        const audioResult = u.deepGet(submitRespData, audioPath);
        if (audioResult) {
          // 同步音频 API，直接返回音频数据
          isSyncAudio = true;
          audioData = audioResult;
          u.logger.app.info(["generateAudio", "syncAudio"], `同步音频 API 响应，音频数据长度=${audioResult.length}`);
        } else {
          // 异步 API，提取 task_id
          upstreamTaskId =
            u.deepGet(submitRespData, config?.resultPath ?? "task_id") ??
            submitRespData?.task_id ??
            submitRespData?.taskId ??
            submitRespData?.data?.id ??
            submitRespData?.data?.task_id ??
            submitRespData?.data?.taskId ??
            submitRespData?.id;
        }

        if (!isSyncAudio && !upstreamTaskId) {
          throw new Error(`上游未返回任务ID，响应: ${JSON.stringify(submitRespData)}`);
        }
      } catch (err: any) {
        const errReason = u.error(err).message;
        u.logger.app.error(["generateAudio", "submitUpstream"], `上游提交失败 taskICode=${taskICode} err=${errReason}`);
        await u.redis.set(`toonflowApi:audio:${apiKeyData?.userId}:task:${taskICode}`, { state: -1, errorReason: errReason }, "10m");
        await u.priceProcess.refundTask({ taskId: taskRes.taskId!, taskICode }, errReason ?? "");
        throw new Error(` ${errReason}`);
      }

      // 同步音频 API：直接返回音频数据
      if (isSyncAudio && audioData) {
        // 更新任务状态为成功
        await u.knex("t_task").where({ userId: req.userKey?.userId, taskICode }).update({ state: 2, completionTime: Date.now() });
        await u.redis.set(
          `toonflowApi:audio:${apiKeyData?.userId}:task:${taskICode}`,
          { state: 2, audioData, format: req.body?.metadata?.format },
          "2h",
        );
        u.logger.app.info(["generateAudio", "syncAudio"], `同步音频任务完成 taskICode=${taskICode}`);
        return res.status(200).send(success({ taskId: taskICode, audio: audioData }));
      }

      u.logger.app.info(["generateAudio", "submitUpstream"], `上游任务已提交 upstreamTaskId=${upstreamTaskId}`);

      // 更新本地任务记录
      await u.knex("t_task").where({ userId: req.userKey?.userId, taskICode }).update({ realTaskId: upstreamTaskId, state: 1 });

      // 写入 Redis 缓存，设置较长的过期时间（音频生成可能需要更长时间）
      await u.redis.set(`toonflowApi:audio:${apiKeyData?.userId}:task:${taskICode}`, { state: 1, upstreamTaskId }, "2h");

      // 发送到 MQ 队列进行轮询
      const mqPayload = JSON.stringify({
        taskICode,
        upstreamTaskId,
        pollReq,
        config: pollReq?.config,
        pollCount: 1,
      });

      const compressed = await u.zilb.zipData(mqPayload);
      await u.mq.audio(taskICode, compressed);

      return res.status(200).send(success(taskICode));
    },
  });
  if (!result.ok) return res.status(400).send(openAIError(result.error ?? "请求失败", 400));
};

export default router.post(
  "/",
  validateFields(
    {
      model: z.string(), // 模型名称
      prompt: z.string(), // 文本内容
      metadata: z.any().optional(), // 其他数据（voice_id, speed, format 等）
    },
    "body",
  ),
  createGenerateAudioHandler(u),
);
