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
      amount: z.number(),
      key: z.string(),
      expireTime: z.number().optional().nullable(),
      number: z.number().optional().default(0),
      state: z.number(),
      targetNumber: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, amount, key, expireTime, number, state, targetNumber } = req.body;
    await u.knex("t_cdk").where({ id }).update({
      amount,
      expireTime,
      key,
      number,
      state,
      targetNumber,
    });
    res.status(200).send(success("更新成功"));
  },
);
