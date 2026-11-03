import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  // 获取供应商
  validateFields(
    {
      id: z.number().optional(),
      name: z.string().optional().nullable(),
      code: z.string().optional().nullable(),
      fuse: z.number().optional().nullable(),
      weight: z.number().optional(),
      page: z.number().min(1).optional().default(1),
      limit: z.number().min(1).optional().default(10),
    },
    "body",
  ),
  async (req, res) => {
    const { id, name, code, fuse, weight, page, limit } = req.body;

    const offset = (Number(page) - 1) * Number(limit);

    const data = await u
      .knex("t_supplier")
      .modify((qb) => {
        if (id !== undefined) {
          qb.where("id", id);
        }
        if (name) {
          qb.where("name", "like", `%${name}%`);
        }
        if (code) {
          qb.where("code", "like", `%${code}%`);
        }
        if (fuse) {
          qb.where("fuse", fuse);
        }
        if (weight !== undefined) {
          qb.where("weight", weight);
        }
      })
      .select("*")
      .offset(offset)
      .limit(Number(limit));

    // const ids = data.map((item: any) => item.id);

    // const totalCost = await u.knex("t_task").whereIn("supplierId", ids).sum("cost as totalCost");

    const total = await u
      .knex("t_supplier")
      .modify((qb) => {
        if (id !== undefined) {
          qb.where("id", id);
        }
        if (name) {
          qb.where("name", "like", `%${name}%`);
        }
        if (code) {
          qb.where("code", "like", `%${code}%`);
        }
        if (fuse) {
          qb.where("fuse", fuse);
        }
        if (weight !== undefined) {
          qb.where("weight", weight);
        }
      })
      .count("* as total")
      .first();

    res.status(200).send(success({ data, total: total?.total || 0 }));
  },
);
