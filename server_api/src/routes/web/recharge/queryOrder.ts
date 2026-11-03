import { round, multiply } from "mathjs";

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
    const { orderNumber } = req.query;
    const user = req.user;
    const orderData = await u.knex("t_order").where("userId", user?.id).where("orderNumber", orderNumber).first();
    if (!orderData) return res.status(400).send(error("订单不存在"));
    return res.status(200).send(success({ status: orderData.status }));
  },
);
