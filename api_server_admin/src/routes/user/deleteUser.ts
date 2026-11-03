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
    },
    "body",
  ),
  async (req, res) => {
    const { id } = req.body;
    await u.knex("t_user").where({ id }).update({ isDel: 1 });
    res.status(200).send(success("删除成功"))
  },
);
