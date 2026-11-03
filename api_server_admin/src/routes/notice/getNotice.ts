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
      content: z.string().optional(),
      enable: z.number().optional(),
      createTimeStart: z.number().optional(),
      createTimeEnd: z.number().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, content, enable, createTimeStart, createTimeEnd, page, limit } = req.body;

    const query = u.knex("t_notice");

    if (id !== undefined) {
      query.where("id", id);
    }
    if (content !== undefined) {
      query.where("content", content);
    }
    if (enable !== undefined) {
      query.where("enable", enable);
    }
    if (createTimeStart !== undefined) {
      query.where("createTime", ">=", createTimeStart);
    }
    if (createTimeEnd !== undefined) {
      query.where("createTime", "<=", createTimeEnd);
    }

    const offset = (Number(page) - 1) * Number(limit);
    const [result, total] = await Promise.all([
      query.clone().select(["id", "content", "createTime", "enable"]).offset(offset).limit(Number(limit)),
      query.clone().count("id", { as: "count" }).first(),
    ]);

    res.status(200).send(success({ data: result, total: Number(total?.count || 0) }));
  },
);
