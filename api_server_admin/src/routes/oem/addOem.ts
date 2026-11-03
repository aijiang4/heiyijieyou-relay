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
    },
    "body",
  ),
  async (req, res) => {
    const { name } = req.body;
    await u.knex("t_oem").insert({
      name,
    });
    res.status(200).send(success(null, "新增成功"));
  },
);
