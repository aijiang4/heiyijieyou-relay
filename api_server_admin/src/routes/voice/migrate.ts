import express from "express";
import u from "@/utils";
import { success, error } from "@/lib/responseFormat";

const router = express.Router();

export default router.post("/migrate", async (req, res) => {
  try {
    const hasTable = await u.knex.schema.hasTable("t_voice");
    if (hasTable) {
      return res.status(200).send(success({ message: "t_voice 表已存在" }));
    }
    await u.knex.schema.createTable("t_voice", (table) => {
      table.increments("id").primary();
      table.string("name", 255).nullable();
      table.string("voiceId", 255).notNullable();
      table.string("provider", 64).defaultTo("minimax");
      table.string("source", 32).defaultTo("clone");
      table.text("previewAudio").nullable();
      table.string("previewText", 1000).nullable();
      table.string("cloneRefUrl", 1000).nullable();
      table.integer("userId").nullable();
      table.integer("state").defaultTo(1);
      table.bigInteger("creationTime").nullable();
      table.bigInteger("updateTime").nullable();
    });
    res.status(200).send(success({ message: "t_voice 表创建成功" }));
  } catch (err: any) {
    u.logger.app.error(["voice", "migrate"], err?.message ?? String(err));
    res.status(500).send(error(err?.message ?? "建表失败"));
  }
});
