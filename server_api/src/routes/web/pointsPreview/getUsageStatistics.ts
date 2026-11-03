import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

const router = express.Router();

// 与上游 /web/web/pointsPreview/getUsageStatistics 保持同样的返回结构，供桌面端账号面板消费。
export default router.post(
  "/",
  validateFields(
    {
      startTime: z.number(),
      finishTime: z.number(),
      groupBy: z.enum(["model", "key"]).optional(),
      modelName: z.string().optional(),
      keyId: z.number().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { startTime, finishTime, groupBy = "model", modelName, keyId } = req.body;
    const user = req.user;

    const base = u.knex("t_task").where("t_task.userId", user?.id).whereBetween("t_task.creationTime", [startTime, finishTime]);
    if (modelName) base.andWhere("t_task.modelName", modelName);
    if (keyId) base.andWhere("t_task.keyId", keyId);

    const rows: any[] = await base
      .leftJoin("t_key", "t_task.keyId", "t_key.id")
      .select(
        "t_task.modelName",
        "t_task.price",
        "t_task.creationTime",
        "t_task.keyId",
        "t_key.name as keyName",
      );

    const dayKey = (time: number) => {
      const date = new Date(time);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    };

    // 日期轴：按天展开，缺失的天补 null，前端图表才能对齐。
    const dates: string[] = [];
    const cursor = new Date(startTime);
    cursor.setHours(0, 0, 0, 0);
    const lastDay = new Date(finishTime);
    lastDay.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= lastDay.getTime() && dates.length < 62) {
      dates.push(dayKey(cursor.getTime()));
      cursor.setDate(cursor.getDate() + 1);
    }

    const seriesMap = new Map<string, Map<string, number>>();
    const models = new Set<string>();
    const keys = new Map<number, string | null>();
    let totalAmount = 0;

    for (const row of rows) {
      const price = Number(row.price ?? 0);
      totalAmount += Number.isFinite(price) ? price : 0;
      const date = dayKey(Number(row.creationTime ?? startTime));
      if (row.modelName) models.add(String(row.modelName));
      if (row.keyId) keys.set(Number(row.keyId), row.keyName ?? null);

      const name = groupBy === "key" ? (row.keyName ? String(row.keyName) : `凭证 ${row.keyId}`) : String(row.modelName ?? "未知模型");
      if (!seriesMap.has(name)) seriesMap.set(name, new Map());
      const bucket = seriesMap.get(name)!;
      bucket.set(date, (bucket.get(date) ?? 0) + (Number.isFinite(price) ? price : 0));
    }

    const series = [...seriesMap.entries()].map(([name, bucket]) => ({
      name,
      data: dates.map(date => (bucket.has(date) ? bucket.get(date)! : null)),
    }));

    res.status(200).send(
      success({
        summary: { totalRequests: rows.length, totalAmount: Number(totalAmount.toFixed(6)) },
        dates,
        series,
        models: [...models],
        keys: [...keys.entries()].map(([id, name]) => ({ id, name })),
      }),
    );
  },
);
