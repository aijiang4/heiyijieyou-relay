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
      content: z.string().min(1),
    },
    "body",
  ),
  async (req, res) => {
    const { content } = req.body;

    await u.knex("t_announcement").insert({
      content,
      createTime: Date.now(),
    });

    res.status(200).send(success(null, "发布成功"));
  },
);
