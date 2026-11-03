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
      username: z.string(),
      password: z.string(),
      phone: z.string(),
      state: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { username, password, phone, state } = req.body;

    await u.knex("t_adminUser").insert({
      username,
      password: u.md5(password),
      phone,
      state,
    });

    res.status(200).send(success(null, "新增成功"));
  },
);
