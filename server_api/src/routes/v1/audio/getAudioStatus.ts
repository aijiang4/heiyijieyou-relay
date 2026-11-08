import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

const router = express.Router();

export default router.post(
  "/",
  validateFields({
    taskICode: z.string(),
  }),
  async (req, res) => {
    const taskICode = req.body.taskICode as string;

    const apiKeyData = req.userKey;

    // 1. 优先读取 Redis 缓存
    const cached = await u.redis.get<{ state: number; audioUrl?: string; audioData?: string; errorReason?: string }>(
      `toonflowApi:audio:${apiKeyData?.userId}:task:${taskICode}`,
    );
    if (cached) {
      if (cached.state === 1) {
        return res.status(200).send(success({ status: "running", id: taskICode }));
      }
      if (cached.state === 2) {
        // 同步音频：直接返回 audioData
        if (cached.audioData) {
          return res.status(200).send(success({ status: "success", id: taskICode, audio: cached.audioData }));
        }
        // 异步音频：返回 extractUrl
        return res.status(200).send(success({ status: "success", id: taskICode, data: cached.audioUrl ?? null }));
      }
      if (cached.state === -1) {
        return res.status(200).send(success({ status: "failed", failReason: cached.errorReason, id: taskICode }));
      }
    }

    // 2. 回落到数据库查询
    const data = await u
      .knex("t_task")
      .where("taskICode", taskICode)
      .where("userId", apiKeyData?.userId)
      .select("state", "extractUrl", "errorReason")
      .first();

    if (!data) {
      return res.status(400).send(openAIError("任务不存在", 400));
    }
    if (data.state === 1) {
      return res.status(200).send(success({ status: "running", id: taskICode }));
    }

    if (data.state === -1) {
      return res.status(200).send(success({ status: "failed", failReason: data.errorReason, id: taskICode }));
    }

    if (data.state === 2) {
      return res.status(200).send(success({ status: "success", id: taskICode, data: data.extractUrl ?? null }));
    }

    // 未知状态兜底
    return res.status(200).send(success({ status: "failed", data: "未知任务状态", id: taskICode }));
  },
);
