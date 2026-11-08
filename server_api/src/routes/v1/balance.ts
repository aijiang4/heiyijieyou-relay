import express from "express";
import u from "@/utils";
import { success, error, openAIError } from "@/lib/responseFormat";

// ACT: 兼容官方中转站的 /v1/balance：返回余额、累计消费与累计充值，单位为元。
const router = express.Router();

function amount(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

export default router.get("/", async (req, res) => {
  try {
    const user = await u
      .knex("t_user")
      .where("id", req.userKey?.userId)
      .select("totalPoints", "totalConsumption")
      .first();
    if (!user) return res.status(400).send(openAIError("用户不存在", 400));
    const balance = amount(user.totalPoints);
    const consumption = amount(user.totalConsumption);
    // ACT: 平台不单独记录充值总额，用「余额 + 累计消费」还原历史充值。
    const recharge = Number((balance + consumption).toFixed(5));
    res.status(200).send(
      success({
        balance: balance.toFixed(5),
        cashBalance: balance.toFixed(5),
        bonusBalance: 0,
        totalBalance: balance,
        totalConsumption: consumption.toFixed(5),
        totalRecharge: recharge,
        keyBalance: null,
      }),
    );
  } catch (e) {
    u.logger.app.error(["balance", "query"], `余额查询失败 ${u.error(e).message}`);
    res.status(500).send(openAIError("余额查询失败", 500));
  }
});
