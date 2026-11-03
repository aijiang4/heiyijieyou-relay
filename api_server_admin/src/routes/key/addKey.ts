import { v6 as uuidv6 } from "uuid";
import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      key: z.string().optional().nullable(),
      name: z.string(),
      userId: z.number(),
      groupId: z.number(),
      quotaType: z.number(),
      balance: z.number(),
      expirationType: z.number(),
      expirationTime: z.number(),
      state: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { key, name, userId, groupId, quotaType, balance, expirationType, expirationTime, state } = req.body;
    let newKey = key;
    if (!key) {
      newKey = "sk-" + u.md5(uuidv6() + process.env.SALT_KEY);
    }
    await u.knex("t_key").insert({
      key: newKey,
      name,
      userId,
      groupId,
      quotaType,
      balance,
      expirationType,
      expirationTime,
      creationTime: Date.now(),
      state,
    });
    res.status(200).send(success(null, "新增成功"));
  },
);
