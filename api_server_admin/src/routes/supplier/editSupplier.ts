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
      code: z.string(),
      name: z.string(),
      weight: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, code, name, weight } = req.body;

    await u.knex("t_supplier").where({ id }).update({
      code,
      name,
      weight,
    });

    res.status(200).send(success("更新成功"));
  },
);
