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
      describe: z.string().optional(),
      giveAway: z.number().optional(),
      integral: z.number().optional(),
      money: z.number().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, describe, giveAway, integral, money, page, limit } = req.body;
    const query = u.knex("t_pointsPackage");

    if (id !== undefined) {
      query.where("id", id);
    }
    if (describe !== undefined) {
      query.where("describe", describe);
    }
    if (giveAway !== undefined) {
      query.where("giveAway", giveAway);
    }
    if (integral !== undefined) {
      query.where("integral", integral);
    }
    if (money !== undefined) {
      query.where("money", money);
    }

    const offset = (Number(page) - 1) * Number(limit);
    const [result, total] = await Promise.all([
      query.clone().select(["id", "describe", "giveAway", "integral", "money"]).offset(offset).limit(Number(limit)),
      query.clone().count("id", { as: "count" }).first(),
    ]);

    res.status(200).send(success({ data: result, total: Number(total?.count || 0) }));
  },
);
