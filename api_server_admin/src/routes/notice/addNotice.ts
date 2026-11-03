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
      content: z.string(),
      enable: z.number().optional().default(0),
    },
    "body",
  ),
  async (req, res) => {
    const { content, enable } = req.body;

    await u.knex("t_notice").insert({
      content,
      createTime: Date.now(),
      enable,
    });

    res.status(200).send(success(null, "新增成功"));
  },
);
