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
      id: z.number().optional(),
      key: z.string().optional(),
      name: z.string().optional(),
      userId: z.number().optional(),
      groupId: z.number().optional(),
      quotaType: z.number().optional(),
      expirationType: z.number().optional(),
      state: z.number().optional(),
      page: z.number(),
      limit: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, key, name, userId, groupId, quotaType, expirationType, state, page, limit } = req.body;
    const query = u.knex("t_key").leftJoin("t_user", "t_key.userId", "t_user.id").leftJoin("t_group", "t_key.groupId", "t_group.id");

    if (id !== undefined) {
      query.where("t_key.id", id);
    }
    if (key !== undefined) {
      query.where("t_key.key", key);
    }
    if (name !== undefined) {
      query.where("t_key.name", "like", `%${name}%`);
    }
    if (userId !== undefined) {
      query.where("t_key.userId", userId);
    }
    if (groupId !== undefined) {
      query.where("t_key.groupId", groupId);
    }
    if (quotaType !== undefined) {
      query.where("t_key.quotaType", quotaType);
    }
    if (expirationType !== undefined) {
      query.where("t_key.expirationType", expirationType);
    }
    if (state !== undefined) {
      query.where("t_key.state", state);
    }

    const offset = (Number(page) - 1) * Number(limit);
    const [result, total] = await Promise.all([
      query
        .clone()
        .select([
          "t_key.id as id",
          "t_key.key as key",
          "t_key.name as name",
          "t_key.userId as userId",
          "t_user.userName as userName",
          "t_key.groupId as groupId",
          "t_group.name as groupName",
          "t_group.discount as groupDiscount",
          "t_key.quotaType as quotaType",
          "t_key.balance as balance",
          "t_key.expirationType as expirationType",
          "t_key.expirationTime as expirationTime",
          "t_key.creationTime as creationTime",
          "t_key.state as state",
        ])
        .offset(offset)
        .limit(Number(limit)),
      query.clone().count("t_key.id", { as: "count" }).first(),
    ]);

    res.status(200).send(success({ data: result, total: Number(total?.count || 0) }));
  },
);
