// YunGouOS 支付异步回调通知
import express from "express";
import u from "@/utils";

import { success, error } from "@/lib/responseFormat";
import YunGouOS from "yungouos-pay-node-sdk";
import { loadPayConfig } from "@/utils/payConfig";

const router = express.Router();

export default router.post("/", async (req, res) => {
  try {
    const body = req.body || {};

    const config = await loadPayConfig();
    if (!config?.enabled || !config.payKey) {
      return res.status(200).send(success("支付未启用"));
    }

    // YunGouOS 回调字段 (来自 SDK PaySignUtil.checkNotifySign)
    // 必传字段: code/orderNo/outTradeNo/payNo/money/mchId/sign
    const { code, outTradeNo, money, mchId, sign } = body;

    // 1. 校验商户号
    if (String(mchId) !== String(config.mchId)) {
      return res.status(200).send(success("非法商户号"));
    }

    // 2. 验签 (使用 YunGouOS 提供的工具)
    const signParams = {
      code,
      orderNo: body.orderNo,
      outTradeNo,
      payNo: body.payNo,
      money,
      mchId,
    };
    const ok = YunGouOS.PaySignUtil.checkNotifySign(signParams, sign, config.payKey);
    if (!ok) {
      return res.status(200).send(success("签名失败"));
    }

    // 3. 查询本地订单
    const order: any = await u
      .knex("t_order")
      .where({ orderNumber: outTradeNo })
      .select("status", "amount", "points", "userId", "wayCode")
      .first();

    if (!order) {
      return res.status(200).send(success("非法订单"));
    }

    // 4. 幂等：已处理过的订单 (status>=2) 直接返回成功
    if (order.status >= 2) {
      return res.send("success");
    }

    // 5. 校验金额一致 (YunGouOS money 单位: 元)
    if (Number(money) !== Number(order.amount)) {
      return res.status(200).send(success("amount mismatch"));
    }

    // 6. YunGouOS 回调 code === 1 表示支付成功
    // SDK 文档: code=1 支付成功 (其它: 0=待支付, -1=已取消)
    if (Number(code) === 1) {
      const affectedRows = await u
        .knex("t_order")
        .where({ orderNumber: outTradeNo, status: 1 })
        .update({ status: 2, paymentTime: Date.now() });

      if (affectedRows > 0) {
        await u.knex("t_user").where("id", order.userId).increment("totalPoints", order.points);
      }
    } else {
      await u
        .knex("t_order")
        .where({ orderNumber: outTradeNo, status: 1 })
        .update({ status: Number(code), paymentTime: Date.now() });
    }

    res.send("success");
  } catch (e: any) {
    console.error("[payNotify]", e);
    res.status(400).send(error("失败"));
  }
});