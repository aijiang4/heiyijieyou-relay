import express from "express";
import u from "@/utils";
import { z, ZodTypeAny } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

const router = express.Router();

const updateSchema: Record<string, ZodTypeAny> = {
  enabled: z.boolean().optional(),
  channelType: z.enum(["merchant", "personal"]).optional(),
  payBaseUrl: z.string().max(255).optional(),
  mchId: z.string().max(64).optional(),
  appId: z.string().max(64).optional(),
  payKey: z.string().max(255).optional(),
  notifyUrl: z.string().max(255).optional(),
  payWay: z.enum(["native", "jsapi", "h5", "app", "mini"]).optional(),
  remark: z.string().max(255).nullable().optional(),
};

export default router.post(
  "/",
  validateFields(updateSchema, "body"),
  async (req: any, res) => {
    try {
      const update: any = { updateTime: Date.now() };
      const body = req.body || {};

      // 复制白名单字段
      ["payBaseUrl", "mchId", "appId", "payKey", "notifyUrl", "payWay", "channelType", "remark"].forEach((k) => {
        if (body[k] !== undefined) update[k] = body[k];
      });
      if (body.enabled !== undefined) update.enabled = body.enabled ? 1 : 0;

      // 取当前管理员
      if (req.admin) update.updateBy = req.admin.userName || `id=${req.admin.id}`;
      else update.updateBy = "system";

      await u
        .knex("t_payment_config")
        .where({ id: 1 })
        .update(update);

      const row: any = await u.knex("t_payment_config").where({ id: 1 }).first();
      res.status(200).send(success(row));
    } catch (e: any) {
      res.status(500).send(error(e?.message || "更新失败"));
    }
  },
);