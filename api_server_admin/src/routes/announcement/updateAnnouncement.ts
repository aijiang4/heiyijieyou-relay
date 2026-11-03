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
      content: z.string().min(1),
    },
    "body",
  ),
  async (req, res) => {
    const { id, content } = req.body;

    await u.knex("t_announcement").where("id", id).update({
      content,
    });

    res.status(200).send(success(null, "更新成功"));
  },
);
