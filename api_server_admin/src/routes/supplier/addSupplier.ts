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
      code: z.string(),
      name: z.string(),
      weight: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { code, name, weight } = req.body;

    await u.knex("t_supplier").insert({
      code,
      creationTime: Date.now(),
      name,
      weight,
      state: 1,
    });

    res.status(200).send(success(null, "新增成功"));
  },
);
