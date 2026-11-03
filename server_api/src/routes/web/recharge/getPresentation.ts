import express from "express";
import { success } from "@/lib/responseFormat";

// ACT: 兼容官方中转站的充值页展示数据：本平台暂未配置套餐与活动，协议与定价按默认值下发。
const AGREEMENT_TITLE = "充值服务协议";
const AGREEMENT_VERSION = "1.0";
const AGREEMENT_UPDATED_AT = Date.UTC(2026, 0, 1);
const AGREEMENT_CONTENT = [
  "一、充值说明",
  "充值金额以人民币计价，到账后可在「账号与余额」中查看本金余额与消费记录。",
  "",
  "二、到账与赠送",
  "在线充值到账金额与赠送金额以下单页面展示为准，赠送金可能存在有效期，过期未使用将自动失效。",
  "",
  "三、退款与售后",
  "充值成功后余额不支持退款；如遇重复扣款或未到账，请联系站点管理员并提供账号手机号与支付流水号。",
  "",
  "四、使用规范",
  "账号余额仅可用于本站提供的模型服务调用，请勿用于违法违规用途；违规账号将被暂停服务。",
].join("\n");

const router = express.Router();

export default router.get("/", async (req, res) => {
  res.status(200).send(
    success({
      agreement: {
        title: AGREEMENT_TITLE,
        content: AGREEMENT_CONTENT,
        version: AGREEMENT_VERSION,
        updatedAt: AGREEMENT_UPDATED_AT,
      },
      activities: [],
      pricing: { rechargeDiscount: 1, agentFirstRecharge: false },
      serverTime: Date.now(),
    }),
  );
});
