import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get("/", async (req, res) => {
  const { reqId } = req.query;
  u.logger.app.error(["Serve", "API", "数据篡改"], {
    reqId,
    userId: req.user?.id,
  });
});
