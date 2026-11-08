import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get("/", async (req: any, res: any) => {
  // mergeParams 未启用时 req.params 为空，从 baseUrl 末段提取
  const taskICode: string = req.params?.taskId || req.baseUrl?.split("/").filter(Boolean).pop();
  if (!taskICode) return res.status(400).send(openAIError("无效的任务ID", 400));

  const apiKeyData = req.userKey;

  const cached = await u.redis.get<{ state: number; errorReason?: string }>(`toonflowApi:video:${apiKeyData?.userId}:task:${taskICode}`);
  if (cached) {
    if (cached.state === 1) return res.status(200).send(success({ status: "running", id: taskICode }));
    if (cached.state === -1) return res.status(200).send(success({ status: "failed", fail_reason: cached.errorReason, id: taskICode }));
  }

  const data = await u.knex("t_task").where({ taskICode, userId: apiKeyData?.userId }).select("state", "extractUrl", "errorReason").first();

  if (!data) return res.status(400).send(openAIError("任务不存在", 400));
  if (data.state === 1) return res.status(200).send(success({ status: "running", id: taskICode }));
  if (data.state === -1) return res.status(200).send(success({ status: "failed", fail_reason: data.errorReason, id: taskICode }));
  if (data.state === 2) return res.status(200).send(success({ status: "success", id: taskICode, result_url: data.extractUrl ?? null }));

  return res.status(200).send(success({ status: "failed", id: taskICode }));
});
