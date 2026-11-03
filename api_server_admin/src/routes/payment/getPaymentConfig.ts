import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

const router = express.Router();
export default router.get("/", async (_req, res) => {
  try {
    const row: any = await u.knex("t_payment_config").where({ id: 1 }).first();

    if (!row) {
      return res.status(200).send(success({}));
    }

    // 密钥脱敏,前端展示用 ******
    const safe = {
      ...row,
      payKey: row.payKey ? "******" + row.payKey.slice(-4) : "",
    };
    res.status(200).send(success(safe));
  } catch (e: any) {
    res.status(500).send(error(e?.message || "查询失败"));
  }
});