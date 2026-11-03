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
      page: z.number().min(1).optional().default(1),
      limit: z.number().min(1).optional().default(10),
    },
    "body",
  ),
  async (req, res) => {
    const { page, limit } = req.body;

    const offset = (Number(page) - 1) * Number(limit);

    const data = await u.knex("t_announcement").select("*").orderBy("id", "desc").offset(offset).limit(Number(limit));
    const total = await u.knex("t_announcement").count("* as total").first<{ total: number }>();

    res.status(200).send(
      success({
        data,
        total: total?.total || 0,
      }),
    );
  },
);
