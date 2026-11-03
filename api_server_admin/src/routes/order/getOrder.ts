import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get(
  "/",
  // 获取任务列表
  validateFields(
    {
      page: z.coerce.number().min(1).optional().default(1),
      limit: z.coerce.number().min(1).optional().default(10),
      id: z.coerce.number().optional().nullable(),
      userId: z.coerce.number().optional().nullable(),
      taskICode: z.string().optional().nullable(),
      modelName: z.string().optional().nullable(),
      keyId: z.string().optional().nullable(),
      supplierId: z.coerce.number().optional().nullable(),
      state: z.coerce.number().optional().nullable(),
      type: z.string().optional().nullable(),
      userName: z.string().optional().nullable(),
      phone: z.string().optional().nullable(),
    },
    "query",
  ),
  async (req, res) => {
    const { page, limit, id, userId, type, taskICode, modelName, keyId, userName, supplierId, state, phone } = req.query;

    const offset = (Number(page) - 1) * Number(limit);

    const data = await u
      .knex("t_task")
      .leftJoin("t_user", "t_task.userId", "t_user.id")
      .leftJoin("t_supplier", "t_task.supplierId", "t_supplier.id")
      .modify((qb) => {
        if (id) {
          qb.where("t_task.id", id);
        }
        if (userId) {
          qb.where("t_task.userId", userId);
        }
        if (type) {
          qb.where("t_task.type", type);
        }
        if (taskICode) {
          qb.where("t_task.taskICode", "like", `%${taskICode}%`);
        }
        if (modelName) {
          qb.where("t_task.modelName", "like", `%${modelName}%`);
        }
        if (keyId) {
          qb.where("t_task.keyId", keyId);
        }
        if (supplierId) {
          qb.where("t_task.supplierId", supplierId);
        }
        if (state !== undefined) {
          qb.where("t_task.state", state);
        }
        if (userName) {
          qb.where("t_user.userName", "like", `%${userName}%`);
        }
        if (phone) {
          qb.where("t_user.phone", "like", `%${phone}%`);
        }
      })
      .select("t_task.*", "t_user.userName", "t_user.phone", "t_supplier.name as supplierName")
      .offset(offset)
      .limit(Number(limit))
      .orderBy("id", "desc");

    const total = await u
      .knex("t_task")
      .leftJoin("t_user", "t_task.userId", "t_user.id")
      .leftJoin("t_supplier", "t_task.supplierId", "t_supplier.id")
      .modify((qb) => {
        if (id) {
          qb.where("t_task.id", id);
        }
        if (userId) {
          qb.where("t_task.userId", userId);
        }
        if (type) {
          qb.where("t_task.type", type);
        }
        if (taskICode) {
          qb.where("t_task.taskICode", "like", `%${taskICode}%`);
        }
        if (modelName) {
          qb.where("t_task.modelName", "like", `%${modelName}%`);
        }
        if (keyId) {
          qb.where("t_task.keyId", keyId);
        }
        if (supplierId) {
          qb.where("t_task.supplierId", supplierId);
        }
        if (state !== undefined) {
          qb.where("t_task.state", state);
        }
        if (userName) {
          qb.where("t_user.userName", "like", `%${userName}%`);
        }
        if (phone) {
          qb.where("t_user.phone", "like", `%${phone}%`);
        }
      })
      .count("* as total")
      .first();

    res.status(200).send(success({ data, total: total?.total || 0 }));
  },
);
