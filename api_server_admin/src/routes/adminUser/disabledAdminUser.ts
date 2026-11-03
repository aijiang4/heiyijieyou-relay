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
      state: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, state } = req.body;

    await u.knex("t_adminUser").where({ id }).update({
      state,
    });
    res.status(200).send(success(null, "更新成功"));
  },
);
