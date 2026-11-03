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
      username: z.string().optional(),
      phone: z.string().optional(),
      state: z.number().optional(),
      email: z.string().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, username, phone, state, page, limit, email } = req.body;

    const offset = (Number(page) - 1) * Number(limit);

    const data = await u
      .knex("t_adminUser")
      .modify((qb) => {
        if (id !== undefined) {
          qb.where("id", id);
        }
        if (username) {
          qb.where("username", username);
        }
        if (phone) {
          qb.where("phone", "like", `%${phone}%`);
        }
        if (state !== undefined) {
          qb.where("state", state);
        }
      })
      .select("id", "username", "phone", "state")
      .offset(offset)
      .limit(Number(limit));

    const total = await u
      .knex("t_adminUser")
      .modify((qb) => {
        if (id !== undefined) {
          qb.where("id", id);
        }
        if (username) {
          qb.where("username", username);
        }
        if (phone) {
          qb.where("phone", "like", `%${phone}%`);
        }
        if (state !== undefined) {
          qb.where("state", state);
        }
      })
      .count("* as count")
      .first();
    res.status(200).send(success({ data, total: Number(total?.count || 0) }));
  },
);
