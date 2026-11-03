import express from "express";
import u from "@/utils";

import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

// 收藏/取消收藏插件市场里的插件
export default router.post(
  "/",
  validateFields(
    {
      pluginId: z.number().int().min(1),
    },
    "body",
  ),
  async (req, res) => {
    const pluginId: number = req.body.pluginId;
    const userId = req.user?.id;
    if (!userId) return res.status(401).send(error("请先登录"));

    const plugin = await u.knex("t_plugin").where("id", pluginId).select("t_plugin.id").first();
    if (!plugin) return res.status(400).send(error("插件不存在"));

    const collected = await u.knex("t_pluginCollection").where({ userId, pluginId }).select("t_pluginCollection.id").first();

    if (collected) {
      await u.knex("t_pluginCollection").where({ userId, pluginId }).delete();
      return res.status(200).send(success({ collected: false }));
    }

    await u.knex("t_pluginCollection").insert({ userId, pluginId, creationTime: Date.now() });
    return res.status(200).send(success({ collected: true }));
  },
);
