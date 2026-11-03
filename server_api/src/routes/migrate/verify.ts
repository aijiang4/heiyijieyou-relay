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
      mail: z.string(),
      code: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { mail, code } = req.body;
    const redisCode = await u.redis.get(`toonflowApi:email:code:${mail}`);
    if (!redisCode) return res.status(400).send(error("验证码已过期"));
    if (redisCode.toString() !== code) return res.status(400).send(error("验证码错误"));
    //查询是否存在该用户
    //Todo
    const newApiUser = await u.knex("users").where({ email: mail }).first();
    if (!newApiUser) return res.status(400).send(error("该邮箱不是newApiUser用户"));
    const isMigrated = await u.knex("t_isMigrate").where({ newApiUserId: newApiUser.id }).first();
    if (isMigrated?.isMigrate) return res.status(400).send(error("该用户已迁移过了"));
    res.status(200).send(success(`验证成功`));
  },
);
