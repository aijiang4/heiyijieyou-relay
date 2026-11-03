import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  // 删除模型
  validateFields(
    {
      id: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id } = req.body;

    const data = await u.knex("t_model").where({ id }).del();

    res.status(200).send(success(data));
  },
);
