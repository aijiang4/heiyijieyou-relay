import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  // 新增模型
  validateFields(
    {
      name: z.string(),
      codeName: z.string(),
      type: z.union([z.literal("text"), z.literal("image"), z.literal("audio"), z.literal("video")]),
      ability: z.string().optional().nullable(),
      quality: z.string().optional().nullable(),
      token: z.number().optional().nullable(),
      state: z.union([z.literal(0), z.literal(1), z.literal(2)]),
      supplierId: z.number(),
      // groupId: z.number(),
      incrRate: z.number().optional(),
      billingData: z.string(),
      billingType: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
      returnOfViolations: z.union([z.literal(0), z.literal(1)]),
      returnOnFailure: z.union([z.literal(0), z.literal(1)]),
      cacheRead: z.number().optional().nullable(),
      cacheWrite: z.number().optional().nullable(),
      illustrate: z.string(),
      fuse: z.union([z.literal(0), z.literal(1), z.literal(-1)]),
      visibleUsers: z.string().optional(),
      visible: z
        .union([z.literal(0), z.literal(1)])
        .optional()
        .default(1),
    },
    "body",
  ),
  async (req, res) => {
    const {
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
      visible,
      visibleUsers,
    } = req.body;

    await u.knex("t_model").insert({
      name,
      codeName,
      supplierId,
      // groupId,
      type,
      ability,
      quality,
      token,
      state,
      billingData,
      incrRate,
      billingType,
      returnOfViolations,
      returnOnFailure,
      cacheRead,
      cacheWrite,
      // fuse: 1,
      fuse,
      visible,
      illustrate,
      visibleUsers,
    });

    res.status(200).send(success("新增模型成功"));
  },
);
