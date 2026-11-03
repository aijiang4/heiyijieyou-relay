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
      name: z.string(),
      discount: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { name, discount } = req.body;

    const existedGroup = await u.knex("t_group").where({ name }).first();
    if (existedGroup) {
      return res.status(400).send(error("分组名称已存在"));
    }

    await u.knex("t_group").insert({
      name,
      discount,
    });
    res.status(200).send(success(null, "新增成功"));
  },
);
