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
      key: z.string().optional(),
    },
    "query",
  ),
  async (req, res) => {
    const { page = 1, limit = 10, key } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const user = req.user;
    const data = await u
      .knex("t_key")
      .where({ userId: user?.id })
      .modify((qb) => {
        if (key) {
          qb.andWhere("t_key.key", key);
        }
      })
      .orderBy("creationTime", "desc")
      .offset(offset)
      .limit(Number(limit));
    const total = await u
      .knex("t_key")
      .where({ userId: user?.id })
      .modify((qb) => {
        if (key) {
          qb.andWhere("t_key.key", key);
        }
      })
      .count("* as total")
      .first<{ total: number }>();
    res.status(200).send(success({ data, total: total?.total ?? 0 }));
  },
);
