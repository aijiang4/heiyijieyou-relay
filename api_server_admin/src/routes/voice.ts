import express from "express";
import mysql from "mysql2/promise";
import { success, error } from "@/lib/responseFormat";

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER ?? "tf-router",
  password: process.env.MYSQL_PASSWORD ?? "tf-router-pass-2026",
  database: process.env.MYSQL_DATABASE ?? "tf-router",
  waitForConnections: true,
  connectionLimit: 10,
});

async function ensureTable() {
  try {
    await pool.query("SELECT 1 FROM t_voice LIMIT 1");
  } catch (err: any) {
    if (err.code !== "ER_NO_SUCH_TABLE") return;
    await pool.query(`
      CREATE TABLE t_voice (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NULL,
        voiceId VARCHAR(255) NOT NULL,
        provider VARCHAR(64) DEFAULT 'minimax',
        source VARCHAR(32) DEFAULT 'clone',
        previewAudio TEXT NULL,
        previewText VARCHAR(1000) NULL,
        cloneRefUrl VARCHAR(1000) NULL,
        userId INT NULL,
        state INT DEFAULT 1,
        creationTime BIGINT NULL,
        updateTime BIGINT NULL,
        UNIQUE INDEX uk_voiceId (voiceId),
        INDEX idx_userId (userId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
}

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    await ensureTable();
    const p = Math.max(Number(req.body?.page) || 1, 1);
    const l = Math.min(Math.max(Number(req.body?.limit) || 20, 1), 100);
    const offset = (p - 1) * l;
    const body = req.body ?? {};
    const name = body.name as string | undefined;
    const provider = body.provider as string | undefined;
    const source = body.source as string | undefined;
    const state = body.state;

    let where = "";
    const params: string[] = [];
    const parts: string[] = [];
    if (name) { parts.push("name LIKE ?"); params.push(`%${name}%`); }
    if (provider) { parts.push("provider = ?"); params.push(provider); }
    if (source) { parts.push("source = ?"); params.push(source); }
    if (state !== undefined && state !== null) { parts.push("state = ?"); params.push(String(state)); }
    if (parts.length) where = " WHERE " + parts.join(" AND ");

    const [list] = await pool.query(`SELECT * FROM t_voice${where} ORDER BY id DESC LIMIT ${l} OFFSET ${offset}`, params);
    const [cnt] = await pool.query(`SELECT COUNT(*) as c FROM t_voice${where}`, params);
    const total = Number((cnt as mysql.RowDataPacket[])[0]?.c || 0);
    res.status(200).send(success({ data: list, total }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "查询失败"));
  }
});

router.post("/add", async (req, res) => {
  try {
    await ensureTable();
    const body = req.body ?? {};
    const name = body.name as string;
    const voiceId = body.voiceId as string;
    const provider = (body.provider as string) ?? "minimax";
    const source = (body.source as string) ?? "clone";
    const previewAudio = body.previewAudio as string | undefined;
    const previewText = body.previewText as string | undefined;
    const cloneRefUrl = body.cloneRefUrl as string | undefined;
    if (!name || !voiceId) return res.status(400).send(error("name 和 voiceId 不能为空"));
    const now = Date.now();

    const [exist] = await pool.query<mysql.RowDataPacket[]>("SELECT id FROM t_voice WHERE voiceId = ?", [voiceId]);
    if (exist.length > 0) {
      await pool.query(
        "UPDATE t_voice SET name=?,provider=?,source=?,previewAudio=?,previewText=?,cloneRefUrl=?,updateTime=? WHERE voiceId=?",
        [name, provider, source, previewAudio ?? null, previewText ?? null, cloneRefUrl ?? null, now, voiceId]
      );
      return res.status(200).send(success({ id: exist[0].id, updated: true }));
    }

    const [result] = await pool.query<mysql.ResultSetHeader>(
      "INSERT INTO t_voice (name,voiceId,provider,source,previewAudio,previewText,cloneRefUrl,userId,state,creationTime,updateTime) VALUES (?,?,?,?,?,?,?,?,1,?,?)",
      [name, voiceId, provider, source, previewAudio ?? null, previewText ?? null, cloneRefUrl ?? null, null, now, now]
    );
    res.status(200).send(success({ id: result.insertId, updated: false }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "操作失败"));
  }
});

router.post("/delete", async (req, res) => {
  try {
    const id = req.body?.id;
    if (!id) return res.status(400).send(error("id 不能为空"));
    await pool.query("UPDATE t_voice SET state=0,updateTime=? WHERE id=?", [Date.now(), id]);
    res.status(200).send(success({ id }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "删除失败"));
  }
});

router.post("/recover", async (req, res) => {
  try {
    const id = req.body?.id;
    if (!id) return res.status(400).send(error("id 不能为空"));
    await pool.query("UPDATE t_voice SET state=1,updateTime=? WHERE id=?", [Date.now(), id]);
    res.status(200).send(success({ id }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "恢复失败"));
  }
});

export default router;
