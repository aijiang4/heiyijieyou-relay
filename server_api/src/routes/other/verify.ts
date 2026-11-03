import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields({
    captcha: z.string(),
    originalCaptcha: z.string(),
  }),
  async (req, res) => {
    const { captcha, originalCaptcha } = req.body;
    if (u.md5(captcha + process.env.SALT_CAPTCHA) != originalCaptcha) return res.status(400).send(error("验证码错误"));
    const token = req.headers.authorization;
    if (token) {
      // const rate = await u.redis.get(`xy_rate:${token}`);
      // if (rate) await u.redis.delete(`xy_rate:${token}`);
      return res.status(200).send(success("人机验证成功"));
    }
    return res.status(400).send(error("人机验证失败"));
  },
);
