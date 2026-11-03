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
      receiptId: z.number(),
      reason: z.string().min(1, "请填写驳回原因"),
    },
    "body",
  ),
  async (req, res) => {
    const { receiptId, reason } = req.body;

    const receipt = await u.knex("t_receipt").where({ id: receiptId }).first();
    if (!receipt) return res.status(400).send(error("发票记录不存在"));
    if (receipt.status === 2) return res.status(400).send(error("该发票已开具，无法驳回"));

    await u.knex.transaction(async (trx) => {
      await trx("t_receipt").where({ id: receiptId }).update({ status: -1, reason });
      if (receipt.orderId) {
        await trx("t_order").where({ id: receipt.orderId }).update({ receiptStatus: -1 });
      }
    });

    res.status(200).send(success(null, "已驳回"));
  },
);
