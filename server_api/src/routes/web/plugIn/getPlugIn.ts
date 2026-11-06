import express from "express";
import u from "@/utils";

import { z } from "zod";
import { success } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

const pluginTypes = ["node", "tool", "skill", "agent", "ext"] as const;
const listTypes = [...pluginTypes, "all", "my", "collection"] as const;

// 标签以 JSON 文本落库，读出来统一成客户端认识的 { text, color } 数组
function parseTags(value: unknown): { text: string; color: string }[] {
  if (!value) return [];
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(item => item && typeof item.text === "string" && typeof item.color === "string")
      .map(item => ({ text: item.text, color: item.color }));
  } catch {
    return [];
  }
}

// 插件市场列表：按类型、关键词筛选，并带上当前用户的收藏状态
export default router.post(
  "/",
  validateFields(
    {
      page: z.number().int().min(1),
      limit: z.number().int().min(1).max(50),
      type: z.enum(listTypes),
      searchKeyword: z.string().trim().max(200).optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { page, limit, type, searchKeyword } = req.body;
    const userId = req.user?.id ?? -1;

    const build = () => {
      const query = u.knex("t_plugin").where("t_plugin.state", 1);
      if (type !== "all" && (pluginTypes as readonly string[]).includes(type)) query.where("t_plugin.type", type);
      if (type === "my") query.where("t_plugin.userId", userId);
      if (type === "collection") {
        query.whereIn(
          "t_plugin.id",
          u.knex("t_pluginCollection").where("t_pluginCollection.userId", userId).select("t_pluginCollection.pluginId"),
        );
      }
      if (searchKeyword) {
        query.where(builder => {
          builder
            .where("t_plugin.name", "like", `%${searchKeyword}%`)
            .orWhere("t_plugin.identifier", "like", `%${searchKeyword}%`)
            .orWhere("t_plugin.supplier", "like", `%${searchKeyword}%`);
        });
      }
      return query;
    };

    const rows = await build()
      .select(
        "t_plugin.id",
        "t_plugin.identifier",
        "t_plugin.name",
        "t_plugin.type",
        "t_plugin.version",
        "t_plugin.desc",
        "t_plugin.supplier",
        "t_plugin.link",
        "t_plugin.fileName",
        "t_plugin.coverUrl",
        "t_plugin.demoVideoUrl",
        "t_plugin.tags",
        "t_plugin.state",
        "t_plugin.rejectReason",
      )
      // ACT: 最近有更新的插件排在前面，用户打开市场就能直接看到新上架和新版本的插件。
      // 同步脚本只在内容真的变化时才更新 updateTime，所以这个顺序对没变化的插件是稳定的。
      .orderBy("t_plugin.updateTime", "desc")
      .orderBy("t_plugin.id", "asc")
      .limit(limit)
      .offset((page - 1) * limit);

    const countRow = await build().count({ total: "t_plugin.id" }).first();

    // 收藏状态单独查，避免连接导致重复计数
    const collected = new Set<number>();
    if (userId > 0 && rows.length) {
      const collectedRows = await u
        .knex("t_pluginCollection")
        .where("userId", userId)
        .whereIn(
          "pluginId",
          rows.map(row => row.id),
        )
        .select("pluginId");
      for (const row of collectedRows) collected.add(Number(row.pluginId));
    }

    const list = rows.map(row => ({
      id: Number(row.id),
      identifier: row.identifier,
      name: row.name,
      type: row.type,
      state: Number(row.state),
      version: row.version ?? undefined,
      supplier: row.supplier ?? undefined,
      desc: row.desc ?? undefined,
      link: row.link ?? undefined,
      fileName: row.fileName ?? undefined,
      coverUrl: row.coverUrl ?? undefined,
      demoVideoUrl: row.demoVideoUrl ?? undefined,
      tags: parseTags(row.tags),
      isCollected: collected.has(Number(row.id)),
      rejectReason: row.rejectReason ?? undefined,
    }));

    res.status(200).send(success({ list, total: Number(countRow?.total ?? 0) }));
  },
);
