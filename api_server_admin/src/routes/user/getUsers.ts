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
      userName: z.string().optional(),
      phone: z.string().optional(),
      state: z.number().optional(),
      email: z.string().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, userName, phone, state, page, limit, email } = req.body;

    const offset = (Number(page) - 1) * Number(limit);

    const data = await u
      .knex("t_user")
      .where("isDel", 0)
      .modify((qb) => {
        if (id !== undefined) {
          qb.where("id", id);
        }
        if (userName) {
          qb.where("userName", userName);
        }
        if (phone) {
          qb.where("phone", "like", `%${phone}%`);
        }
        if (state !== undefined) {
          qb.where("state", state);
        }
        if (email) {
          qb.where("email", "like", `%${email}%`);
        }
      })
      .select(
        "id",
        "userName",
        "phone",
        "discount",
        "totalPoints",
        "totalConsumption",
        "state",
        "modelDiscount",
        "email",
        "webReqMaxPerMin",
        "apiReqMaxPerMin",
      )
      .orderBy("id", "desc")
      .offset(offset)
      .limit(Number(limit));

    const total = await u
      .knex("t_user")
      .where("isDel", 0)
      .modify((qb) => {
        if (id !== undefined) {
          qb.where("id", id);
        }
        if (userName) {
          qb.where("userName", userName);
        }
        if (phone) {
          qb.where("phone", "like", `%${phone}%`);
        }
        if (state !== undefined) {
          qb.where("state", state);
        }
        if (email) {
          qb.where("email", "like", `%${email}%`);
        }
      })
      .count("* as count")
      .first();
    res.status(200).send(success({ data, total: Number(total?.count || 0) }))
  },
);
