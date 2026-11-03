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
      id: z.number().optional(),
      amount: z.number().optional(),
      key: z.string().optional(),
      number: z.number().optional(),
      state: z.number().optional(),
      targetNumber: z.number().optional(),
      createTimeStart: z.number().optional(),
      createTimeEnd: z.number().optional(),
      expireTimeStart: z.number().optional(),
      expireTimeEnd: z.number().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, amount, key, number, state, targetNumber, createTimeStart, createTimeEnd, expireTimeStart, expireTimeEnd, page, limit } = req.body;

    const query = u.knex("t_cdk");

    if (id !== undefined) {
      query.where("id", id);
    }
    if (amount !== undefined) {
      query.where("amount", amount);
    }
    if (key !== undefined) {
      query.where("key", "like", `%${key}%`);
    }
    if (number !== undefined) {
      query.where("number", number);
    }
    if (state !== undefined) {
      query.where("state", state);
    }
    if (targetNumber !== undefined) {
      query.where("targetNumber", targetNumber);
    }
    if (createTimeStart !== undefined) {
      query.where("createTime", ">=", createTimeStart);
    }
    if (createTimeEnd !== undefined) {
      query.where("createTime", "<=", createTimeEnd);
    }
    if (expireTimeStart !== undefined) {
      query.where("expireTime", ">=", expireTimeStart);
    }
    if (expireTimeEnd !== undefined) {
      query.where("expireTime", "<=", expireTimeEnd);
    }

    const offset = (Number(page) - 1) * Number(limit);
    const [result, total] = await Promise.all([
      query.clone().select(["id", "amount", "createTime", "expireTime", "key", "number", "state", "targetNumber"]).offset(offset).limit(Number(limit)),
      query.clone().count("id", { as: "count" }).first(),
    ]);

    res.status(200).send(success({ data: result, total: Number(total?.count || 0) }));
  },
);
