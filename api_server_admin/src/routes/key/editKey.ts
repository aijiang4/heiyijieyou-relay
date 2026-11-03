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
      id: z.number(),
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
    const { id, key, name, userId, groupId, quotaType, balance, expirationType, expirationTime, state } = req.body;
    await u.knex("t_key").where({ id }).update({
      key,
      name,
      userId,
      groupId,
      quotaType,
      balance,
      expirationType,
      expirationTime,
      state,
    });
    res.status(200).send(success("更新成功"));
  },
);
