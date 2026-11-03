import express from "express";
import u from "@/utils";
import { success, error } from "@/lib/responseFormat";
import YunGouOS from "yungouos-pay-node-sdk";
import { round } from "mathjs";

const router = express.Router();

export default router.post("/", async (_req, res) => {
  try {
    const row: any = await u.knex("t_payment_config").where({ id: 1 }).first();
    if (!row || !row.mchId || !row.payKey) {
      return res.status(200).send(
        success({
          ok: false,
          message: "配置不完整,请先填写 YunGouOS 商户号 (mchId) 和支付密钥 (payKey)",
        }),
      );
    }

    if (row.enabled === 0 || row.enabled === false) {
      return res.status(200).send(
        success({
          ok: false,
          message: "支付功能未启用 (请先打开开关)",
        }),
      );
    }

    const reqTime = Date.now();
    const testOrderNumber = `TEST_${reqTime}_${Math.random().toString(36).slice(2, 8)}`;
    const totalFee = round(0.01, 2); // 1 分钱测试
    const notifyUrl = row.notifyUrl || "https://example.com/notify";

    const start = Date.now();
    let result: any;
    let channel = "微信";
    try {
      result = await YunGouOS.WxPay.nativePayAsync(
        testOrderNumber,
        totalFee,
        row.mchId,
        "支付通道连通性测试",
        row.payWay || "native",
        row.appId,
        JSON.stringify({ test: 1 }),
        notifyUrl,
        "", "", "", null,
        row.payKey,
      );
    } catch (e: any) {
      // 微信失败时尝试支付宝
      channel = "支付宝";
      try {
        result = await YunGouOS.AliPay.nativePayAsync(
          testOrderNumber,
          totalFee,
          row.mchId,
          "支付通道连通性测试",
          row.payWay || "native",
          row.appId,
          JSON.stringify({ test: 1 }),
          notifyUrl,
          "", "", "", null,
          row.payKey,
        );
      } catch (e2: any) {
        return res.status(200).send(
          success({
            ok: false,
            message: `${channel}通道不可达: ${e2?.message || e?.message} (${Date.now() - start}ms)`,
          }),
        );
      }
    }
    const elapsed = Date.now() - start;

    if (!result || result.code !== 0) {
      return res.status(200).send(
        success({
          ok: false,
          message: `${channel}网关返回: ${result?.msg || result?.message || "未知错误"} (${elapsed}ms)`,
          testOrderNumber,
        }),
      );
    }

    res.status(200).send(
      success({
        ok: true,
        msg: `${channel}通道连通成功 (${elapsed}ms)`,
        elapsed,
        testOrderNumber,
        channel,
      }),
    );
  } catch (e: any) {
    res.status(500).send(error(e?.message || "测试失败"));
  }
});