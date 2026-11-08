import { success, error, openAIError } from "@/lib/responseFormat";
import { z } from "zod";
import { validateFields } from "@/middleware/middleware";
import express from "express";
import u from "@/utils";

const router = express.Router();

// MiniMax API Key（supplier id=26）
const MINIMAX_API_KEY = "sk-api--vYwGJIZy8XjmfVIo6pmGr1PE7H5SdkZQwx6lQA-CxCf_9hLBDZ0D8m1en_Z3HKDcgD-H_Qh0kS42rbFxndPapbPz9_pf1VhhqgPAwbWtug_1e4tmxJbuOU";
const MINIMAX_BASE_URL = "https://api.minimax.cn";

export default router.post(
  "/",
  validateFields(
    {
      model: z.string().optional(),
      prompt: z.string(),
      preview_text: z.string(),
      voice_id: z.string().optional(),
      aigc_watermark: z.boolean().optional(),
    },
    "body",
  ),
  async (req, res) => {
    try {
      const { model, prompt, preview_text, voice_id, aigc_watermark } = req.body;

      // 调用 MiniMax 音色设计 API（试用接口暂不计费）
      const body: Record<string, any> = {
        prompt,
        preview_text,
      };
      if (model) body.model = model;
      if (voice_id) body.voice_id = voice_id;
      if (aigc_watermark !== undefined) body.aigc_watermark = aigc_watermark;

      const fetchResp = await fetch(`${MINIMAX_BASE_URL}/v1/voice_design`, {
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
        u.logger.app.error(["voice_design", "upstream"], failReason);
        return res.status(400).send(openAIError(failReason, 400));
      }

      const respData = await fetchResp.json();
      u.logger.app.info(["voice_design", "raw_response"], JSON.stringify(respData));
      u.logger.app.info(["voice_design", "success"], `voice_id=${respData.voice_id}`);
      return res.status(200).send(success(respData));
    } catch (err: any) {
      u.logger.app.error(["voice_design", "error"], err?.message ?? String(err));
      return res.status(500).send(openAIError(err?.message ?? "音色设计失败", 500));
    }
  },
);