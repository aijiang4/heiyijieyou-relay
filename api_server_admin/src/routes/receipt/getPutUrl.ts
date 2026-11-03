import crypto from "crypto";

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
      receiptId: z.coerce.number(),
    },
    "query",
  ),
  async (req, res) => {
    const { receiptId } = req.query;

    const receipt = await u.knex("t_receipt").where({ id: receiptId }).first();
    if (!receipt) return res.status(400).send(error("发票记录不存在"));
    if (receipt.status === 2) return res.status(400).send(error("该发票已开具"));

    const key = `receipts/${crypto.randomUUID()}.pdf`;
    // const url = await u.oss.getPresignedPutUrl(key, "application/pdf", 3600);

    res.status(200).send(success({ key }));
  },
);
