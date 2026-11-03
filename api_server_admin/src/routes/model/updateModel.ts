import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  // 修改模型
  validateFields(
    {
      id: z.number(),
      name: z.string(),
      codeName: z.string(),
      type: z.union([z.literal("text"), z.literal("image"), z.literal("audio"), z.literal("video")]),
      ability: z.string().optional().nullable(),
      quality: z.string().optional().nullable(),
      token: z.number().optional().nullable(),
      state: z.union([z.literal(0), z.literal(1), z.literal(2)]),
      incrRate: z.number().optional(),
      supplierId: z.number(),
      // groupId: z.number(),
      billingData: z.string(),
      billingType: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
      returnOfViolations: z.union([z.literal(0), z.literal(1)]),
      returnOnFailure: z.union([z.literal(0), z.literal(1)]),
      cacheRead: z.number().optional().nullable(),
      cacheWrite: z.number().optional().nullable(),
      illustrate: z.string(),
      fuse: z.union([z.literal(0), z.literal(1), z.literal(-1)]),
      visible: z
        .union([z.literal(0), z.literal(1)])
        .optional()
        .default(1),
      visibleUsers: z.string().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const {
      id,
      name,
      codeName,
      supplierId,
      // groupId,
      type,
      ability = "[]",
      quality = "[]",
      token,
      state,
      billingData,
      billingType,
      returnOfViolations,
      returnOnFailure,
      cacheRead,
      cacheWrite,
      illustrate,
      fuse,
      incrRate,
      visibleUsers,
      visible,
    } = req.body;
    await u.knex("t_model").where("id", id).update({
      name,
      codeName,
      supplierId,
      // groupId,
      type,
      ability,
      quality,
      token,
      incrRate,
      state,
      billingData,
      billingType,
      returnOfViolations,
      returnOnFailure,
      cacheRead,
      cacheWrite,
      illustrate,
      fuse,
      visible,
      visibleUsers,
    });

    res.status(200).send(success("修改模型成功"));
  },
);
