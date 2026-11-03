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

// GET /voice/admin/list — 后台管理音色列表（支持筛选所有状态）
router.get("/list", async (req, res) => {
  try {
    await ensureTable();
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const offset = (page - 1) * limit;
    const conds: string[] = [];
    const params: (string | number)[] = [];
    if (req.query.name) { conds.push("name LIKE ?"); params.push(`%${req.query.name}%`); }
    if (req.query.provider) { conds.push("provider = ?"); params.push(req.query.provider as string); }
    if (req.query.source) { conds.push("source = ?"); params.push(req.query.source as string); }
    if (req.query.state !== undefined && req.query.state !== "" && req.query.state !== null) {
      conds.push("state = ?"); params.push(Number(req.query.state));
    }
    const where = conds.length ? "WHERE " + conds.join(" AND ") : "1=1";
    const [list] = await pool.query(
      `SELECT * FROM t_voice ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [cntResult] = await pool.query(
      `SELECT COUNT(*) as c FROM t_voice ${where}`, params
    );
    const total = Number((cntResult as mysql.RowDataPacket[])[0]?.c || 0);
    res.status(200).send(success({ data: list, total }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "查询失败"));
  }
});

// POST /voice/admin/add — 新增音色
router.post("/add", async (req, res) => {
  try {
    await ensureTable();
    const body = req.body as any;
    const { name, voiceId, provider, source, previewAudio, previewText, cloneRefUrl } = body;
    if (!name || !voiceId) return res.status(400).send(error("name 和 voiceId 不能为空"));
    const [exist] = await pool.query<mysql.RowDataPacket[]>("SELECT id FROM t_voice WHERE voiceId = ?", [voiceId]);
    const now = Date.now();
    if (exist.length > 0) {
      await pool.query(
        "UPDATE t_voice SET name=?,provider=?,source=?,previewAudio=?,previewText=?,cloneRefUrl=?,updateTime=? WHERE voiceId=?",
        [name, provider ?? "minimax", source ?? "clone", previewAudio ?? null, previewText ?? null, cloneRefUrl ?? null, now, voiceId]
      );
      return res.status(200).send(success({ id: exist[0].id, updated: true }));
    }
    const userId = (req as any).userKey?.userId || null;
    const [result] = await pool.query<mysql.ResultSetHeader>(
      "INSERT INTO t_voice (name,voiceId,provider,source,previewAudio,previewText,cloneRefUrl,userId,state,creationTime,updateTime) VALUES (?,?,?,?,?,?,?,?,1,?,?)",
      [name, voiceId, provider ?? "minimax", source ?? "clone", previewAudio ?? null, previewText ?? null, cloneRefUrl ?? null, userId, now, now]
    );
    res.status(200).send(success({ id: result.insertId, updated: false }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "添加失败"));
  }
});

// POST /voice/admin/delete — 删除音色（软删除）
router.post("/delete", async (req, res) => {
  try {
    await ensureTable();
    const { id } = req.body as any;
    if (!id) return res.status(400).send(error("id 不能为空"));
    await pool.query("UPDATE t_voice SET state=0,updateTime=? WHERE id=?", [Date.now(), id]);
    res.status(200).send(success({ id }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "删除失败"));
  }
});

// POST /voice/admin/recover — 恢复音色
router.post("/recover", async (req, res) => {
  try {
    await ensureTable();
    const { id } = req.body as any;
    if (!id) return res.status(400).send(error("id 不能为空"));
    await pool.query("UPDATE t_voice SET state=1,updateTime=? WHERE id=?", [Date.now(), id]);
    res.status(200).send(success({ id }));
  } catch (err: any) {
    res.status(500).send(error(err?.message ?? "恢复失败"));
  }
});

export default router;
