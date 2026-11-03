import { v6 as uuidv6 } from "uuid";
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
      name: z.string(),
      groupId: z.number(),
      quotaType: z.number(),
      expirationType: z.number(),
      balance: z.number().optional(),
      expirationTime: z.number().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { name, groupId, quotaType, expirationType, balance, expirationTime } = req.body;
    const data = {
      name,
      key: `sk-${u.md5(uuidv6() + process.env.KEY_SALT)}`,
      quotaType,
      groupId,
      expirationType,
      userId: req.user?.id,
      creationTime: Date.now(),
      balance: 0, // 默认为0
      expirationTime: 0, // 默认为0
      state: 1, // 默认为1
    };
    if (quotaType == 1) {
      data.balance = balance ?? 0;
    }
    if (expirationType == 1) data.expirationTime = expirationTime ?? 0;
    await u.knex("t_key").insert(data);
    res.status(200).send(success("新增成功"));
  },
);
