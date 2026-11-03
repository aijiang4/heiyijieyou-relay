import crypto from "crypto";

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
      file: z.string().min(1),
    },
    "body",
  ),
  async (req, res) => {
    const { receiptId, key } = req.body;

    const receipt = await u.knex("t_receipt").where({ id: receiptId }).first();
    if (!receipt) return res.status(400).send(error("发票记录不存在"));
    if (receipt.status === 2) return res.status(400).send(error("该发票已开具"));

    // TODO: S3_PUBLIC_URL 需在 .env 中配置
    const publicUrl = process.env.S3_PUBLIC_URL ? `${process.env.S3_PUBLIC_URL}/${key}` : key;

    await u.knex.transaction(async (trx) => {
      await trx("t_receipt").where({ id: receiptId }).update({ path: publicUrl, status: 2 });
      if (receipt.orderId) {
        await trx("t_order").where({ id: receipt.orderId }).update({ receiptStatus: 2, receiptPath: publicUrl });
      }
    });

    res.status(200).send(success(null, "发票上传成功"));
  },
);
