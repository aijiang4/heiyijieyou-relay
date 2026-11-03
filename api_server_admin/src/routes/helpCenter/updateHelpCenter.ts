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
      helpCenter: z.string(),
      contactUs: z.string().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { helpCenter, contactUs } = req.body;
    await u.knex("t_helpCenter").update({
      helpCenter,
      ...(contactUs !== undefined && { contactUs }),
    });
    res.status(200).send(success(null, "更新成功"));
  },
);
