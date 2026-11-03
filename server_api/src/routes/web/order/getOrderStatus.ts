import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get(
  "/",
  validateFields(
    {
      orderNumber: z.string(),
    },
    "query",
  ),
  async (req, res) => {
    const user = req.user;
    const { orderNumber } = req.query;
    const order = await u.knex("t_order").where({ orderNumber, userId: user?.id }).select("status").first<{ status: number }>();

    if (!order) return res.status(400).send(error("订单不存在"));

    // status: 0-待支付 1-已支付 2-已关闭
    res.status(200).send(success({ status: order.status }));
  },
);
