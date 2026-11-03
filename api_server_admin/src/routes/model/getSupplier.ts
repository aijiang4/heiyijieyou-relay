import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get(
  "/",
  // 获取供应商
  async (req, res) => {
    const data = await u.knex("t_supplier").select("id", "name");

    res.status(200).send(success(data));
  },
);
