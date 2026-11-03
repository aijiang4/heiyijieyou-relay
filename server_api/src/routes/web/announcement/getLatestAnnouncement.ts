import dayjs from "dayjs";

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", async (req, res) => {
  const row = await u.knex("t_announcement").orderBy("id", "desc").first();

  if (!row) {
    res.status(200).send(success([]));
    return;
  }

  res.status(200).send(
    success([
      {
        id: row.id,
        content: row.content,
        createTime: dayjs(row.createTime).format("YYYY-MM-DD HH:mm:ss"),
      },
    ]),
  );
});
