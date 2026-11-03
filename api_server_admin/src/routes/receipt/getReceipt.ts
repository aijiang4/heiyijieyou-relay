import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get(
  "/",
  validateFields(
    {
      page: z.coerce.number().min(1).optional().default(1),
      limit: z.coerce.number().min(1).optional().default(10),
      status: z.coerce.number().optional(),
      phone: z.string().optional().nullable(),
      title: z.string().optional().nullable(),
    },
    "query",
  ),
  async (req, res) => {
    const { page, limit, status, phone, title } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const query = u
      .knex("t_receipt")
      .leftJoin("t_user", "t_receipt.userId", "t_user.id")
      .leftJoin("t_receipt_order", "t_receipt.id", "t_receipt_order.receiptId")
      .leftJoin("t_order", "t_receipt_order.orderId", "t_order.id")
      .modify((qb) => {
        if (status !== undefined) qb.where("t_receipt.status", status);
        if (title) qb.where("t_receipt.title", "like", `%${title}%`);
        if (phone) qb.where("t_user.phone", "like", `%${phone}%`);
      });

    const [data, total] = await Promise.all([
      query
        .clone()
        .select([
          "t_receipt.id",
          "t_receipt.path",
          "t_receipt.reason",
          "t_receipt.status",
          "t_receipt.taxId",
          "t_receipt.title",
          "t_receipt.userId",
          "t_user.userName",
          "t_user.phone",
          u.knex.raw("GROUP_CONCAT(DISTINCT t_order.orderNumber ORDER BY t_order.id SEPARATOR ',') as orderNumbers"),
          u.knex.raw("SUM(t_order.amount) as amount"),
        ])
        .groupBy("t_receipt.id")
        .orderBy("t_receipt.id", "desc")
        .offset(offset)
        .limit(Number(limit)),
      query.clone().countDistinct("t_receipt.id", { as: "count" }).first(),
    ]);

    const dataWithUrl = await Promise.all(
      data.map(async (row: any) => {
        const result = {
          ...row,
          orderNumbers: row.orderNumbers ? row.orderNumbers.split(",") : [],
        };
        if (!result.path) return result;
        const url = await u.oss.getSignedUrl(result.path);
        return { ...result, path: url };
      }),
    );

    res.status(200).send(success({ data: dataWithUrl, total: Number(total?.count || 0) }));
  },
);
