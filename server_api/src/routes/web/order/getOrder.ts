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
      page: z.coerce.number().min(1).optional(),
      limit: z.coerce.number().min(1).optional(),
    },
    "query",
  ),
  async (req, res) => {
    const user = req.user;
    const { page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const data = await u.knex("t_order").where({ userId: user?.id }).select("*").orderBy("creationTime", "desc").offset(offset).limit(Number(limit));
    const total = await u.knex("t_order").where({ userId: user?.id }).count("* as total").first<{ total: number }>();
    res.status(200).send(success({ data, total: total?.total ?? 0 }));
  },
);
