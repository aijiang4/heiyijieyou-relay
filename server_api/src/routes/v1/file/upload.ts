import { Router } from "express";
import u from "@/utils";
import { error, success, openAIError } from "@/lib/responseFormat";
import { uploadFileToOss } from "@/utils/vm";

/**
 * POST /v1/file/upload
 * 上传 base64 文件到 OSS，返回可访问的 URL（带签名，默认 7 天有效）。
 * Body: { base64: "data:video/mp4;base64,XXX" | "纯 base64 字符串", dir?: "uploads" }
 * Response: { url: "https://..." }
 */
const router = Router();

router.post("/", async (req, res) => {
  try {
    const { base64, dir } = (req.body ?? {}) as { base64?: string; dir?: string };
    if (typeof base64 !== "string" || !base64.trim()) {
      return res.status(400).send(openAIError("参数错误：base64 必填", 400));
    }
    const url = await uploadFileToOss(base64, dir || "uploads");
    return res.send(success({ url }));
  } catch (e: any) {
    u.logger.app.info(["v1FileUpload", "error"], e?.message ?? String(e));
    return res.send(openAIError(e?.message ?? "上传失败", 400));
  }
});

export default router;
