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
      id: z.number(),
      userName: z.string(),
      password: z.string(),
      phone: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, userName, password, phone } = req.body;

    const existedUser = await u.knex("t_user").where({ phone }).whereNot({ id }).first();
    if (existedUser) {
      return res.status(400).send(error("手机号已存在"))
    }

    await u
      .knex("t_user")
      .where({ id })
      .update({
        userName,
        password: u.md5(password),
        phone,
      });
    res.status(200).send(success("更新成功"));
  },
);
