import express from "express";
import { success } from "@/lib/responseFormat";

// ACT: 兼容官方中转站的赠送金明细查询：本平台不发放赠送金，返回空列表与零汇总。
const router = express.Router();

export default router.get("/", async (req, res) => {
  res.status(200).send(
    success({
      data: [],
      total: 0,
      summary: {
        availableAmount: 0,
        expiringSoonAmount: 0,
        nextExpiresAt: null,
        counts: { available: 0, used: 0, expired: 0 },
      },
    }),
  );
});
