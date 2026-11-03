import { sendSms } from "@/utils/sms";

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

// ACT: 短信模板与签名未配置时给出明确提示，避免抛出底层 SDK 错误。
const placeholder = /^(app_id|sign_name|region|template_id|000000|)$/i;
const smsConfigured = () =>
  [process.env.TENCENT_SMS_APP_ID, process.env.TENCENT_SMS_SIGN_NAME, process.env.TENCENT_SMS_REGISTER_TEMPLATE_ID].every(
    (value) => typeof value === "string" && value.trim() !== "" && !placeholder.test(value.trim()),
  );

export default router.post(
  "/",
  validateFields(
    {
      phone: z.string(),
      isForget: z.number().optional().nullable(), // 1: 忘记密码，0或不传: 注册
    },
    "body",
  ),
  async (req, res) => {
    const { phone, isForget } = req.body;

    if (!smsConfigured()) return res.status(400).send(error("短信服务未配置，请联系管理员"));

    const userData = await u.knex("t_user").where({ phone }).first();
    if (isForget !== 1 && userData) return res.status(400).send(error("手机号已存在"));
    if (isForget === 1 && !userData) return res.status(400).send(error("手机号不存在"));

    const validityPeriod = 60 * 5; // 验证码有效期：5 分钟
    const coolDown = 60; // 冷却时间：60 秒
    const cooldownKey = `toonflowApi:sms:cooldown:${phone}`;
    const isCooldown = await u.redis.get(cooldownKey);
    if (isCooldown) {
      return res.status(400).send(error(`发送过于频繁，请 ${coolDown} 秒后再试`));
    }
    // 生成 6 位随机验证码
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    // 将验证码存入 Redis，有效期 5 分钟
    const codeKey = `toonflowApi:sms:code:${phone}`;
    await u.redis.set(codeKey, code, validityPeriod);
    // 设置 60 秒冷却
    await u.redis.set(cooldownKey, "1", coolDown);

    // 发送短信
    await sendSms(phone, process.env.TENCENT_SMS_REGISTER_TEMPLATE_ID as string, [code, "5"]);
    const retryAt = Date.now() + coolDown * 1000;
    res.status(200).send(success(retryAt, `验证码已发送，请查收短信`));
  },
);
