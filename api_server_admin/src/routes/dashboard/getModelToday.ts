import dayjs from "dayjs";
import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

interface ModelUsageItem {
  name: string;
  value: number;
}

export default router.post("/", validateFields({}), async (req, res) => {
  const operationLogList = await u
    .knex("t_task")
    .select(["modelName", "price"])
    .where("creationTime", ">=", dayjs().startOf("day").valueOf())
    .andWhere("creationTime", "<=", dayjs().endOf("day").valueOf());

  const modelUsageMap = operationLogList.reduce<Record<string, number>>((acc, item) => {
    const modelName = item.modelName?.trim() || "未知模型";
    const price = Number(item.price || 0);

    acc[modelName] = (acc[modelName] || 0) + price;
    return acc;
  }, {});

  const modelUsageList: ModelUsageItem[] = Object.entries(modelUsageMap)
    .map(([name, value]) => ({
      name,
      value,
    }))
    .sort((a, b) => b.value - a.value);

  const topFour = modelUsageList.slice(0, 4);
  const otherValue = modelUsageList.slice(4).reduce((sum, item) => sum + item.value, 0);
  const data = otherValue > 0 ? [...topFour, { name: `其他`, value: otherValue }] : topFour;

  res.status(200).send(success(data, "查询成功"));
});
