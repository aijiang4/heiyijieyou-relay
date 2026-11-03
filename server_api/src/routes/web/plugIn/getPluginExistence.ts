import express from "express";
import u from "@/utils";

import { z } from "zod";
import { success } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

const pluginTypes = ["node", "tool", "skill", "agent", "ext"] as const;

const identity = z.object({
  type: z.enum(pluginTypes),
  identifier: z.string().trim().min(1).max(200),
});

// 批量查询市场里是否已存在这些插件标识，用于判断本地插件能否上传
export default router.post(
  "/",
  validateFields(
    {
      plugins: z.array(identity).min(1).max(200),
    },
    "body",
  ),
  async (req, res) => {
    const plugins: { type: (typeof pluginTypes)[number]; identifier: string }[] = req.body.plugins;

    const identifiers = [...new Set(plugins.map(plugin => plugin.identifier))];
    const rows = await u
      .knex("t_plugin")
      .whereIn("identifier", identifiers)
      .select("t_plugin.type", "t_plugin.identifier");

    const existing = new Set(rows.map(row => `${row.type}:${row.identifier}`));

    res.status(200).send(success(plugins.map(plugin => ({ ...plugin, exists: existing.has(`${plugin.type}:${plugin.identifier}`) }))));
  },
);
