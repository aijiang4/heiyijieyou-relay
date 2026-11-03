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
      name: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, name } = req.body;
    await u.knex("t_oem").where({ id }).update({
      name,
    });
    res.status(200).send(success("更新成功"));
  },
);
