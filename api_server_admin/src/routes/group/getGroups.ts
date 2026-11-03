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
      id: z.number().optional(),
      name: z.string().optional(),
      discount: z.number().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, name, discount, page, limit } = req.body;
    const query = u.knex("t_group");

    if (id !== undefined) {
      query.where("id", id);
    }
    if (name !== undefined) {
      query.where("name", "like", `%${name}%`);
    }
    if (discount !== undefined) {
      query.where("discount", discount);
    }

    const offset = (Number(page) - 1) * Number(limit);
    const [result, total] = await Promise.all([
      query.clone().select(["id", "name", "discount"]).offset(offset).limit(Number(limit)),
      query.clone().count("id", { as: "count" }).first(),
    ]);

    res.status(200).send(success({ data: result, total: Number(total?.count || 0) }));
  },
);
