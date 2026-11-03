import express from "express";
import { success } from "@/lib/responseFormat";

// ACT: 兼容官方中转站的充值活动查询：本平台暂无阶梯赠送活动，直接返回不可参与。
const router = express.Router();

export default router.get("/", async (req, res) => {
  res.status(200).send(success({ eligible: false, firstRechargeDiscount: 1, serverTime: Date.now() }));
});
