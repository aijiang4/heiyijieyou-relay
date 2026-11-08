import { success, error, openAIError } from "@/lib/responseFormat";
import { z } from "zod";
import { validateFields } from "@/middleware/middleware";
import express from "express";
import u from "@/utils";

const router = express.Router();

// MiniMax API Key（与 voice_design 共用）
const MINIMAX_API_KEY = "sk-api--vYwGJIZy8XjmfVIo6pmGr1PE7H5SdkZQwx6lQA-CxCf_9hLBDZ0D8m1en_Z3HKDcgD-H_Qh0kS42rbFxndPapbPz9_pf1VhhqgPAwbWtug_1e4tmxJbuOU";
const MINIMAX_BASE_URL = "https://api.minimax.cn";

// ACT: 直连 MiniMax t2a_v2 试用接口，与 voice_design 一样的代理模式；用户侧不收费（试用）。
export default router.post(
  "/",
  validateFields(
    {
      model: z.string().default("speech-2.8-hd"),
      text: z.string(),
      voice_setting: z
        .object({
          voice_id: z.string().optional(),
          speed: z.number().optional(),
          vol: z.number().optional(),
          pitch: z.number().optional(),
        })
        .passthrough()
        .optional(),
      audio_setting: z.any().optional(),
      aigc_watermark: z.boolean().optional(),
    },
    "body",
  ),
  async (req, res) => {
    try {
      const body: Record<string, any> = { ...req.body };
      // 默认 voice_id 兜底
      if (!body.voice_setting) body.voice_setting = {};
      if (!body.voice_setting.voice_id) body.voice_setting.voice_id = "female-qn-qingse";

      const fetchResp = await fetch(`${MINIMAX_BASE_URL}/v1/t2a_v2`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${MINIMAX_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!fetchResp.ok) {
        const rawText = await fetchResp.text();
        let failReason = `HTTP ${fetchResp.status}: ${rawText}`;
        try {
          const jsonErr = JSON.parse(rawText);
          failReason = u.deepGet(jsonErr, "base_resp.status_msg") || failReason;
        } catch { /* use rawText */ }
        u.logger.app.error(["t2a_v2", "upstream"], failReason);
        return res.status(400).send(openAIError(failReason, 400));
      }

      const respData = await fetchResp.json();
      u.logger.app.info(["t2a_v2", "success"], `model=${body.model} voice_id=${body.voice_setting.voice_id}`);
      return res.status(200).send(success(respData));
    } catch (err: any) {
      u.logger.app.error(["t2a_v2", "error"], err?.message ?? String(err));
      return res.status(500).send(openAIError(err?.message ?? "语音合成失败", 500));
    }
  },
);
