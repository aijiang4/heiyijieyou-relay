import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get("/", async (req, res) => {
  const user = req.user;
  const userData = await u.knex("t_user").where("state", 1).where("id", user?.id).select("id", "totalPoints", "totalConsumption").first();
  if (!userData) return res.status(400).send(error("未查到该用户"));

  // 查询最近14天的积分消耗
  const now = Date.now();
  const fourteenDaysAgo = now - 14 * 24 * 60 * 60 * 1000;
  const daily = await u
    .knex("t_task")
    .where({ userId: user?.id })
    .whereBetween("creationTime", [fourteenDaysAgo, now])
    .select(u.knex.raw("FROM_UNIXTIME(creationTime / 1000, '%Y-%m-%d') as date"))
    .sum("price as total")
    .groupByRaw("FROM_UNIXTIME(creationTime / 1000, '%Y-%m-%d')")
    .orderBy("date", "asc");

  //计算今日消耗积分
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  // const taskData = await u
  //   .knex("t_task")
  //   .where({ userId: user.id })
  //   .whereBetween("creationTime", [today.getTime(), tomorrow.getTime()])
  //   .sum("integral as total")
  //   .first();

  res.status(200).send(
    success({
      totalPoints: userData.totalPoints,
      totalConsumption: userData.totalConsumption,
      daily,
    }),
  );
});
