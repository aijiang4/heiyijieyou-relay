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
      type: z.string(),
    },
    "query",
  ),
  async (req, res) => {
    const { type } = req.query;

    const rows = await u
      .knex("t_model")
      .leftJoin("t_supplier", "t_model.supplierId", "t_supplier.id")
      .where("t_supplier.state", 1)
      .andWhere("t_model.visible", 1)
      .modify((qb) => {
        if (type !== "all") {
          qb.where("t_model.type", type);
        }
      })
      .select(
        "t_model.id",
        "t_model.codeName",
        "t_model.type",
        "t_model.icon",
        "t_model.ability",
        "t_model.quality",
        "t_model.token",
        "t_model.returnOfViolations",
        "t_model.returnOnFailure",
        "t_model.incrRate",
        "t_model.state",
        "t_model.billingType",
        "t_model.billingData",
        "t_model.illustrate",
        "t_model.visible",
        "t_model.visibleUsers",
      );

    const userId = req.user?.id;

    // visibleUsers 优先级高于 visible
    const visible = rows.filter((r: any) => {
      const visibleUsers = r.visibleUsers ? (typeof r.visibleUsers === "string" ? JSON.parse(r.visibleUsers) : r.visibleUsers) : null;
      if (Array.isArray(visibleUsers) && visibleUsers.length > 0) {
        return visibleUsers.includes(userId);
      }
      return r.visible === 1;
    });

    // 按 codeName 去重，保留第一个
    const seen = new Set<string>();
    const filtered = visible.filter((r: any) => {
      if (seen.has(r.codeName)) return false;
      seen.add(r.codeName);
      return true;
    });

    // 移除 visible 和 visibleUsers 字段
    const data = filtered.map(({ visible, visibleUsers, ...rest }: any) => rest);

    res.status(200).send(success(data));
  },
);
