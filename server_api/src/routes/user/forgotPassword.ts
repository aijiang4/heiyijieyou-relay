import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

const smsCodeKey = (phone: string) => `toonflowApi:sms:code:${phone}`;

export default router.post(
  "/",
  validateFields(
    {
      phone: z.string(),
      newPassword: z.string().min(6, "密码长度不能少于6位"),
      confirmPassword: z.string().min(6, "密码长度不能少于6位"),
      // ACT: 站点配置了短信服务时校验验证码；未配置短信时允许直接重置。
      verificationCode: z.string().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { phone, newPassword, confirmPassword, verificationCode } = req.body;

    if (newPassword !== confirmPassword) return res.status(400).send(error("两次密码输入不一致"));

    const lockKey = `toonflowApi:forgotPassword:lock:${phone}`;
    const lockAcquired = await u.redis.raw.set(lockKey, "1", "EX", 10, "NX");
    if (!lockAcquired) return res.status(400).send(error("请勿重复提交"));

    try {
      const userData = await u.knex("t_user").where({ phone }).first();
      if (!userData) return res.status(400).send(error("手机号不存在"));

      const expected = await u.redis.get(smsCodeKey(phone));
      if (expected) {
        if (!verificationCode || String(verificationCode).trim() !== expected) return res.status(400).send(error("短信验证码错误"));
        await u.redis.del(smsCodeKey(phone));
      }

      await u
        .knex("t_user")
        .where({ phone })
        .update({
          password: u.md5(newPassword),
        });

      res.status(200).send(success("密码重置成功"));
    } finally {
      await u.redis.raw.del(lockKey);
    }
  },
);
