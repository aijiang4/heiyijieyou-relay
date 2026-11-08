import { success, error, openAIError } from "@/lib/responseFormat";
import { z } from "zod";
import { validateFields } from "@/middleware/middleware";
import express from "express";
import u from "@/utils";

const router = express.Router();

const MINIMAX_API_KEY = "sk-api--vYwGJIZy8XjmfVIo6pmGr1PE7H5SdkZQwx6lQA-CxCf_9hLBDZ0D8m1en_Z3HKDcgD-H_Qh0kS42rbFxndPapbPz9_pf1VhhqgPAwbWtug_1e4tmxJbuOU";
const MINIMAX_BASE_URL = "https://api.minimax.cn";

// ACT: 声音克隆 - 转发到 MiniMax /v1/voice_clone（上传 URL 后拿到一个 voice_id）。
//      注意：MiniMax clone 需要先 put_file 上传音频拿到 file_id/url，这里简化为接受已上传的 url 直接克隆。
export default router.post(
  "/",
  validateFields(
    {
      voice_id: z.string(),
      url: z.string().optional(),
      file_id: z.string().optional(),
      model: z.string().default("speech-2.8-hd"),
      accuracy: z.number().optional(),
      aigc_watermark: z.boolean().optional(),
    },
    "body",
  ),
  async (req, res) => {
    try {
      if (!req.body.url && !req.body.file_id) {
        return res.status(400).send(openAIError("url 或 file_id 必须传一个", 400));
      }

      const body: Record<string, any> = {
        model: req.body.model,
        voice_id: req.body.voice_id,
      };
      // ACT: MiniMax 既支持 file_id（已上传）也支持直接传 url。这里优先 url。
      if (req.body.file_id) body.file_id = req.body.file_id;
      if (req.body.url) body.url = req.body.url;
      if (req.body.accuracy !== undefined) body.accuracy = req.body.accuracy;
      if (req.body.aigc_watermark !== undefined) body.aigc_watermark = req.body.aigc_watermark;

      const fetchResp = await fetch(`${MINIMAX_BASE_URL}/v1/voice_clone`, {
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
        u.logger.app.error(["voice_clone", "upstream"], failReason);
        return res.status(400).send(openAIError(failReason, 400));
      }

      const respData = await fetchResp.json();
      u.logger.app.info(["voice_clone", "success"], `voice_id=${req.body.voice_id}`);
      return res.status(200).send(success(respData));
    } catch (err: any) {
      u.logger.app.error(["voice_clone", "error"], err?.message ?? String(err));
      return res.status(500).send(openAIError(err?.message ?? "声音克隆失败", 500));
    }
  },
);
