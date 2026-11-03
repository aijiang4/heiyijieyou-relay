import { v4 as uuid4 } from "uuid";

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
      amount: z.number(),
      key: z.string().optional().nullable(),
      expireTime: z.number().optional().nullable(),
      number: z.number().optional().default(0),
      state: z.number().optional().default(1),
      targetNumber: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { amount, key, expireTime, number, state, targetNumber } = req.body;

    const finalKey = key ?? uuid4();

    await u.knex("t_cdk").insert({
      amount,
      createTime: Date.now(),
      expireTime,
      key: finalKey,
      number,
      state,
      targetNumber,
    });
    res.status(200).send(success("新增成功"))
  },
);
