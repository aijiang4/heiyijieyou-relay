import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get(
  "/",
  validateFields(
    {
      page: z.coerce.number().min(1).optional(),
      limit: z.coerce.number().min(1).optional(),
      taskICode: z.string().optional(),
    },
    "query",
  ),
  async (req, res) => {
    const user = req.user;
    const { page = 1, limit = 10, taskICode } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const data = await u
      .knex("t_task")
      .where("t_task.userId", user?.id)
      .modify((qb) => {
        if (taskICode) {
          qb.andWhere("t_task.taskICode", taskICode);
        }
      })
      .leftJoin("t_key", "t_task.keyId", "t_key.id")
      .select(
        "t_task.id",
        "t_task.realTaskId",
        "t_task.taskICode",
        "t_task.modelName",
        "t_task.price",
        "t_task.timeConsuming",
        "t_task.extractUrl",
        "t_task.state",
        "t_task.userId",
        "t_task.creationTime",
        "t_task.completionTime",
        "t_task.remark",
        "t_task.errorReason",
        "t_task.type",
        "t_key.id as keyId",
        "t_key.name as keyName",
      )
      .orderBy("t_task.id", "desc")
      .offset(offset)
      .limit(Number(limit));

    const total = await u
      .knex("t_task")
      .where("t_task.userId", user?.id)
      .modify((qb) => {
        if (taskICode) {
          qb.andWhere("t_task.taskICode", taskICode);
        }
      })
      .count("* as total")
      .first<{ total: number }>();
    if (data && data.length > 0) {
      const resultData = data.map((item: any) => {
        // 解析 errorReason，如果是 JSON 字符串则转为对象，否则保持原样
        let parsedErrorReason = item.errorReason;
        if (item.errorReason && typeof item.errorReason === "string") {
          try {
            parsedErrorReason = JSON.parse(item.errorReason);
          } catch (e) {
            // 如果不是有效的 JSON 字符串，保持原字符串
            parsedErrorReason = item.errorReason;
          }
        }

        return {
          id: item.id,
          taskICode: item.taskICode,
          modelName: item.modelName,
          price: item.price,
          timeConsuming: item.timeConsuming,
          prompt: item.prompt,
          extractUrl: item.extractUrl,
          state: item.state,
          keyId: item.keyId,
          userId: item.userId,
          keyName: item.keyName,
          errorReason: parsedErrorReason, // 返回对象或原字符串
          creationTime: item.creationTime,
          completionTime: item.completionTime,
        };
      });

      return res.status(200).send(success({ data: resultData, total: total?.total ?? 0 }));
    }
    return res.status(200).send(success({ data: [], total: total?.total ?? 0 }));
  },
);
