import { sendVerifyEmail } from "@/utils/mail";

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      email: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { email } = req.body;
    const validityPeriod = 60 * 5; // 验证码有效期：5 分钟
    const coolDown = 60; // 冷却时间：60 秒
    const cooldownKey = `toonflowApi:email:cooldown:${email}`;
    const isCooldown = await u.redis.get(cooldownKey);
    if (isCooldown) {
      return res.status(400).send(error(`发送过于频繁，请 ${coolDown} 秒后再试`));
    }
    // 生成 6 位随机验证码
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    // 将验证码存入 Redis，有效期 5 分钟
    const codeKey = `toonflowApi:email:code:${email}`;
    await u.redis.set(codeKey, code, validityPeriod);
    // 设置 60 秒冷却
    await u.redis.set(cooldownKey, "1", coolDown);
    // 发送邮件
    await sendVerifyEmail(email, code);
    res.status(200).send(success(coolDown, `验证码已发送，请查收邮件`));
  },
);
