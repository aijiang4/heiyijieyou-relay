/** 预警开关标记 key（永久，用户主动关闭才删除） */
const WARNING_ENABLED_KEY = (userId: number) => `toonflowApi:shortMessage:integral:enabled:${userId}`;
/** 防重发短信标记 key（24h 过期，触发一次后冷却） */
const SMS_SENT_KEY = (userId: number) => `toonflowApi:shortMessage:integral:smsSent:${userId}`;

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
      earlyWarning: z.number(),
      earlyWarningValue: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { earlyWarning, earlyWarningValue } = req.body;
    await u.knex("t_user").where("id", req.user?.id).update({
      earlyWarning,
      earlyWarningValue,
    });
    if (earlyWarning === 1) {
      // 开启预警：永久写入开关标记，同时清除防重 key（阈值可能变了，允许重新触发）
      await u.redis.set(WARNING_ENABLED_KEY(req.user?.id!), earlyWarningValue);
      await u.redis.delete(SMS_SENT_KEY(req.user?.id!));
    } else {
      // 关闭预警：同时清除两个 key
      await u.redis.delete(WARNING_ENABLED_KEY(req.user?.id!));
      await u.redis.delete(SMS_SENT_KEY(req.user?.id!));
    }
    res.status(200).send(success("保存成功"));
  },
);
