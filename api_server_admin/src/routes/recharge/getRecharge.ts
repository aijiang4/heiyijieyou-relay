import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();
export default router.get(
  "/",
  // 获取充值记录
  validateFields(
    {
      page: z.coerce.number().min(1).optional().default(1),
      limit: z.coerce.number().min(1).optional().default(10),
      amount: z.coerce.number().optional(),
      paymentTimeStart: z.coerce.number().optional(),
      paymentTimeEnd: z.coerce.number().optional(),
      creationTimeStart: z.coerce.number().optional(),
      creationTimeEnd: z.coerce.number().optional(),
      goodsName: z.string().optional().nullable(),
      userId: z.coerce.number().optional(),
      remark: z.string().optional().nullable(),
      type: z.coerce.number().optional(),
      orderNumber: z.string().optional().nullable(),
      status: z.coerce.number().optional(),
      receiptStatus: z.coerce.number().optional(),
      phone: z.string().optional().nullable(),
    },
    "query",
  ),
  async (req, res) => {
    const {
      page,
      limit,
      amount,
      paymentTimeStart,
      paymentTimeEnd,
      creationTimeStart,
      creationTimeEnd,
      goodsName,
      userId,
      remark,
      type,
      orderNumber,
      status,
      receiptStatus,
      phone,
    }: any = req.query;

    const offset = (Number(page) - 1) * Number(limit);

    const query = u
      .knex("t_order")
      .leftJoin("t_user", "t_order.userId", "t_user.id")
      .modify((qb) => {
        if (amount !== undefined) {
          qb.where("t_order.amount", amount);
        }
        if (paymentTimeStart !== undefined) {
          qb.where("t_order.paymentTime", ">=", paymentTimeStart);
        }
        if (paymentTimeEnd !== undefined) {
          qb.where("t_order.paymentTime", "<=", paymentTimeEnd);
        }
        if (creationTimeStart !== undefined) {
          qb.where("t_order.creationTime", ">=", creationTimeStart);
        }
        if (creationTimeEnd !== undefined) {
          qb.where("t_order.creationTime", "<=", creationTimeEnd);
        }
        if (goodsName) {
          qb.where("t_order.goodsName", "like", `%${goodsName}%`);
        }
        if (userId !== undefined) {
          qb.where("t_order.userId", userId);
        }
        if (remark) {
          qb.where("t_order.remark", "like", `%${remark}%`);
        }
        if (type) {
          qb.where("t_order.type", type);
        }
        if (orderNumber) {
          const nums = orderNumber
            .split(",")
            .map((s: any) => s.trim())
            .filter(Boolean);
          if (nums.length === 1) {
            qb.where("t_order.orderNumber", "like", `%${nums[0]}%`);
          } else {
            qb.whereIn("t_order.orderNumber", nums);
          }
        }
        if (phone) {
          qb.where("t_user.phone", "like", `%${phone}%`);
        }
        if (status !== undefined) {
          qb.where("t_order.status", status);
        }
        if (receiptStatus !== undefined) {
          qb.where("t_order.receiptStatus", receiptStatus);
        }
      });

    const baseQuery = query.clone();
    const countQuery = query.clone();

    const [data, total] = await Promise.all([
      baseQuery
        .select(["t_order.*", "t_user.userName as userName", "t_user.phone"])
        .orderBy("t_order.creationTime", "desc")
        .offset(offset)
        .limit(Number(limit)),
      countQuery.count("t_order.id", { as: "count" }).first(),
    ]);

    res.status(200).send(success({ data, total: Number(total?.count || 0) }));
  },
);
