import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get(
  "/",
  // 获取模型
  validateFields(
    {
      page: z.coerce.number().min(1).optional().default(1),
      limit: z.coerce.number().min(1).optional().default(10),
      id: z.coerce.number().optional().nullable(),
      name: z.string().optional().nullable(),
      codeName: z.string().optional().nullable(),
      type: z
        .union([z.literal("text"), z.literal("image"), z.literal("audio"), z.literal("video")])
        .optional()
        .nullable(),
      state: z
        .union([z.literal("0"), z.literal("1"), z.literal("2")])
        .optional()
        .nullable(),
    },
    "query",
  ),
  async (req, res) => {
    const { page, limit, id, name, codeName, type, state } = req.query;

    const offset = (Number(page) - 1) * Number(limit);

    const data = await u
      .knex("t_model")
      .modify((qb) => {
        if (id) {
          qb.where("id", id);
        }
        if (name) {
          qb.where("name", "like", `%${name}%`);
        }
        if (codeName) {
          qb.where("codeName", "like", `%${codeName}%`);
        }
        if (type) {
          qb.where("type", type);
        }
        if (state) {
          qb.where("state", state);
        }
      })
      .select("*")
      .offset(offset)
      .limit(Number(limit));

    const total = await u
      .knex("t_model")
      .modify((qb) => {
        if (name) {
          qb.where("name", "like", `%${name}%`);
        }
        if (codeName) {
          qb.where("codeName", "like", `%${codeName}%`);
        }
        if (type) {
          qb.where("type", type);
        }
        if (state) {
          qb.where("state", state);
        }
      })
      .count("* as total")
      .first();

    res.status(200).send(success({ data, total: total?.total || 0 }));
  },
);
