import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", async (req, res) => {
  const data = await u.knex("t_notice").where("enable", 1).select("*").orderBy("createTime", "desc");
  res.status(200).send(success(data));
});
