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
      describe: z.string(),
      giveAway: z.number(),
      integral: z.number(),
      money: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, describe, giveAway, integral, money } = req.body;
    await u.knex("t_pointsPackage").where({ id }).update({
      describe,
      giveAway,
      integral,
      money,
    });
    res.status(200).send(success("更新成功"));
  },
);
