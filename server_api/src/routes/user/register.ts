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
      userName: z.string(),
      phone: z.string(),
      password: z.string(),
      // ACT: 站点配置了短信服务时校验验证码；未配置短信时允许自助注册。
      verificationCode: z.string().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { userName, phone, password, verificationCode } = req.body;

    // 分布式锁，防止并发重复注册
    const lockKey = `toonflowApi:register:lock:${phone}`;
    const lockAcquired = await u.redis.raw.set(lockKey, "1", "EX", 10, "NX");
    if (!lockAcquired) return res.status(400).send(error("请勿重复提交"));

    try {
      //查询是否存在
      const phoneData = await u.knex("t_user").where({ phone }).first();
      if (phoneData) return res.status(400).send(error("手机号已被注册"));

      const expected = await u.redis.get(smsCodeKey(phone));
      if (expected) {
        if (!verificationCode || String(verificationCode).trim() !== expected) return res.status(400).send(error("短信验证码错误"));
        await u.redis.del(smsCodeKey(phone));
      }

      await u.knex("t_user").insert({
        userName,
        phone,
        state: 1,
        password: u.md5(password),
        createTime: Date.now(),
      });

      res.status(200).send(success("注册成功"));
    } finally {
      await u.redis.raw.del(lockKey);
    }
  },
);
