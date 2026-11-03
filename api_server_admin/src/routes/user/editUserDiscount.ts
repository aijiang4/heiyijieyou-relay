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
      discount: z.number(),
      modelDiscount: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, discount, modelDiscount } = req.body;

    await u.knex("t_user").where({ id }).update({
      discount,
      modelDiscount,
    });
    res.status(200).send(success("更新成功"));
  },
);
