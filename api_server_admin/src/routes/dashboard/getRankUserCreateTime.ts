import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", validateFields({}, "body"), async (req, res) => {
  const users = await u.knex("t_user").select("*");
  users.sort((a, b) => {
    if (a.createTime == null && b.createTime == null) return 0;
    if (a.createTime == null) return 1;
    if (b.createTime == null) return -1;
    return b.createTime - a.createTime;
  });
  res.status(200).send(success(users.slice(0, 8), "查询成功"));
});
