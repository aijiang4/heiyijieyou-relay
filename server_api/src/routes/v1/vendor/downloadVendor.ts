import crypto from "crypto";

const CACHE_KEY = "vendor:download:latest";
const CACHE_TTL = 3600; // Redis 缓存 1 小时

import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get("/", async (req, res) => {
  // 1. 优先从 Redis 缓存读取
  const cached = await u.redis.get(CACHE_KEY);
  // 2. 缓存未命中，查数据库
  const vendorData = await u.knex("t_vendor").where("state", 1).select("version", "content").first();

  if (!vendorData) {
    return res.status(400).send(openAIError("暂无可用供应商数据", 400));
  }
  const content: string = vendorData.content ?? "";
  return res.status(200).send(success(content));
});
