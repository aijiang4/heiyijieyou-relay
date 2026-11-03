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
      page: z.coerce.number().min(1).optional(),
      limit: z.coerce.number().min(1).optional(),
    },
    "query",
  ),
  async (req, res) => {
    const userId = req.user?.id;
    const { page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const data = await u
      .knex("t_receipt")
      .leftJoin("t_order", "t_order.id", "t_receipt.orderId")
      .where("t_receipt.userId", userId)
      .select(
        "t_receipt.id",
        "t_receipt.orderId",
        "t_receipt.title",
        "t_receipt.taxId",
        "t_receipt.status",
        "t_receipt.reason",
        "t_receipt.path",
        "t_order.orderNumber",
        "t_order.amount",
        "t_order.goodsName",
        "t_order.creationTime",
      )
      .orderBy("t_receipt.id", "desc")
      .offset(offset)
      .limit(Number(limit));
    const total = await u.knex("t_receipt").where({ userId }).count("* as total").first<{ total: number }>();
    res.status(200).send(success({ data, total: total?.total ?? 0 }));
  },
);
