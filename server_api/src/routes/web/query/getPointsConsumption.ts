import express from "express";
import u from "@/utils";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields({
    key: z.string(),
    startTime: z.number(),
    finishTime: z.number(),
  }),
  async (req, res) => {
    const { key, startTime, finishTime } = req.body;
    const user = req.user;

    let keyId: number | undefined;
    if (key) {
      const keyData = await u.knex("t_key").where({ key, userId: user?.id }).first();
      if (!keyData) return res.status(400).send(error("Key不存在"));
      keyId = keyData.id;
    }

    const result = await u
      .knex("t_task")
      .modify(async (qb) => {
        if (keyId) {
          qb.where({ keyId: keyId });
        }
      })
      .where("userId", user?.id)
      .whereBetween("creationTime", [startTime, finishTime])
      .sum("price as total")
      .count("* as count")
      .first<{ total: number; count: number }>();
    const timout = Math.random() + 1;
    await new Promise((resolve) => setTimeout(resolve, timout * 1000));
    res.status(200).send(success({ total: result?.total ?? 0, count: result?.count ?? 0 }));
  },
);
