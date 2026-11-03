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
    if (state != 0 && state != 1) return res.status(400).send(error("状态只能为0或1"));
    await u.knex("t_supplier").where({ id }).update({ state });

    res.status(200).send(success("状态修改成功"));
  },
);
