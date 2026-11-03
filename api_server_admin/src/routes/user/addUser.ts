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
      userName: z.string(),
      password: z.string(),
      phone: z.string(),
      discount: z.number(),
      totalPoints: z.number(),
      state: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { userName, password, phone, discount, totalPoints, state } = req.body;

    const existedUser = await u.knex("t_user").where({ phone }).first();
    if (existedUser) {
      return res.status(400).send(error("手机号已存在"));
    }

    await u.knex("t_user").insert({
      userName,
      password: u.md5(password),
      phone,
      discount,
      totalPoints,
      state,
      createTime: Date.now(),
    });
    res.status(200).send(success(null, "新增成功"))
  },
);
