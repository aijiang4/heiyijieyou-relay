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
      username: z.string(),
      password: z.string(),
      phone: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, username, password, phone } = req.body;

    await u
      .knex("t_adminUser")
      .where("id", id)
      .update({
        username,
        password: u.md5(password),
        phone,
      });

    res.status(200).send(success(null, "更新成功"));
  },
);
