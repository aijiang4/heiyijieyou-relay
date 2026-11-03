import express from "express";
import u from "@/utils";
import { z } from "zod";
import { validateFields } from "@/middleware/middleware";
import { createGenerateAudioHandler } from "@/routes/v1/audio/generateAudio";

// ACT: 兼容官方中转站的 /v1/tts/create：官方协议用 text 承载正文，
// 平台内部统一走 prompt，语速/音量/音调映射到 metadata 供供应商脚本读取。
const router = express.Router();

// ACT: 未指定音色时使用平台默认音色，避免上游因空音色字段拒绝请求。
const DEFAULT_VOICE = "male-qn-qingse";

function normalizeBody(body: Record<string, any>) {
  body.prompt = typeof body.text === "string" ? body.text : "";
  const metadata = { ...(body.metadata && typeof body.metadata === "object" ? body.metadata : {}) };
  if (typeof body.speechRate === "number") metadata.speed = Number((1 + body.speechRate / 100).toFixed(4));
  if (typeof body.loudnessRate === "number") metadata.vol = Number((1 + body.loudnessRate / 100).toFixed(4));
  if (typeof body.pitchRate === "number") metadata.pitch = body.pitchRate;
  if (typeof body.sampleRate === "number") metadata.audio_sample_rate = body.sampleRate;
  if (typeof body.format === "string") metadata.format = body.format;
  if (typeof body.voice === "string" && body.voice.trim()) metadata.voice_id = body.voice.trim();
  else if (!metadata.voice_id) metadata.voice_id = DEFAULT_VOICE;
  body.metadata = metadata;
  return body;
}

export default router.post(
  "/",
  validateFields(
    {
      model: z.string(),
      text: z.string(),
      format: z.string().optional(),
      voice: z.string().optional(),
      sampleRate: z.number().optional(),
      speechRate: z.number().optional(),
      loudnessRate: z.number().optional(),
      pitchRate: z.number().optional(),
    },
    "body",
  ),
  async (req, res, next) => {
    normalizeBody(req.body as Record<string, any>);
    const handler = createGenerateAudioHandler(u);
    const originalSend = res.send.bind(res);
    // ACT: 同步音频接口直接返回 {taskId, audio}，统一成官方协议的「任务 ID 字符串」，
    // 音频内容由 /v1/tts/getAudioStatus 取回。
    (res as any).send = (payload: any) => {
      const data = payload?.data;
      if (data && typeof data === "object" && typeof data.taskId === "string") {
        return originalSend({ ...payload, data: data.taskId });
      }
      return originalSend(payload);
    };
    await handler(req, res, next);
  },
);
