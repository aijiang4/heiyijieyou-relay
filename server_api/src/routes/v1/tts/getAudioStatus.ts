import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

// ACT: 兼容官方中转站的 /v1/tts/getAudioStatus：官方协议要求返回可直接使用的音频地址，
// 平台的同步音频以十六进制存放，这里统一转成 base64 data URL。
const router = express.Router();

function mimeOf(format: unknown) {
  if (format === "wav") return "audio/wav";
  if (format === "pcm") return "audio/pcm";
  return "audio/mpeg";
}

function audioToDataUrl(hex: string, format: unknown) {
  const clean = hex.trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return "";
  return `data:${mimeOf(format)};base64,${Buffer.from(clean, "hex").toString("base64")}`;
}

export default router.post(
  "/",
  validateFields(
    {
      taskICode: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const taskICode = req.body.taskICode as string;
    const apiKeyData = req.userKey;

    const cached = await u.redis.get<{ state: number; audioUrl?: string; audioData?: string; format?: string; errorReason?: string }>(
      `toonflowApi:audio:${apiKeyData?.userId}:task:${taskICode}`,
    );
    if (cached) {
      if (cached.state === 1) return res.status(200).send(success({ status: "running", id: taskICode }));
      if (cached.state === 2) {
        if (cached.audioUrl) return res.status(200).send(success({ status: "success", id: taskICode, data: cached.audioUrl }));
        if (cached.audioData) {
          const url = audioToDataUrl(cached.audioData, cached.format);
          if (url) return res.status(200).send(success({ status: "success", id: taskICode, data: url }));
        }
        return res.status(200).send(success({ status: "success", id: taskICode, data: null }));
      }
      if (cached.state === -1) {
        return res.status(200).send(success({ status: "failed", failReason: cached.errorReason, id: taskICode }));
      }
    }

    const data = await u
      .knex("t_task")
      .where("taskICode", taskICode)
      .where("userId", apiKeyData?.userId)
      .select("state", "extractUrl", "errorReason")
      .first();
    if (!data) return res.status(400).send(openAIError("任务不存在", 400));
    if (data.state === 1) return res.status(200).send(success({ status: "running", id: taskICode }));
    if (data.state === -1) return res.status(200).send(success({ status: "failed", failReason: data.errorReason, id: taskICode }));
    if (data.state === 2) return res.status(200).send(success({ status: "success", id: taskICode, data: data.extractUrl ?? null }));
    return res.status(200).send(success({ status: "failed", data: "未知任务状态", id: taskICode }));
  },
);
