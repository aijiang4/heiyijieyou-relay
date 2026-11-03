import { round, multiply } from "mathjs";

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      comboId: z.number(),
      customMoney: z.number().min(0.01, "最低充值0.01元").max(50000, "单笔最高50000元").optional(),
      payType: z.enum(["wechat", "alipay"]),
    },
    "body",
  ),
  async (req, res) => {
    const { comboId, customMoney, payType } = req.body;
    const user = req.user;
    const userData = await u.knex("t_user").where("id", user?.id).andWhere("state", 1).first().select("realName", "idCard", "discount");
    if (!userData) return res.status(400).send(error("未找到用户"));
    // ACT: 支付网关未启用时直接说明原因，避免底层 SDK 抛出不可读的错误。
    const paymentConfig = await u.knex("t_payment_config").first();
    if (!paymentConfig || !paymentConfig.enabled) return res.status(400).send(error("在线充值支付暂未启用，请联系管理员或使用兑换码充值"));
    if (!userData?.idCard || !userData?.realName) return res.status(400).send(error("请先完成实名认证"));
    let payAmount = 0;
    let goodsDesc = "";
    let realMoney = 0;
    if (comboId == -1) {
      if (!customMoney) return res.status(400).send(error("金额不能为空"));
      payAmount = customMoney;
      goodsDesc = `充值${customMoney}元`;
      realMoney = customMoney;
    } else {
      const pointData = await u.knex("t_pointsPackage").where("id", comboId).first();
      if (!pointData) return res.status(400).send(error("非法的套餐"));

      payAmount = round(multiply(pointData.money!, userData.discount! || 1), 2);
      goodsDesc = `充值${pointData.money}元`;
      realMoney = pointData?.integral ?? 0;
    }

    const orderData = await u.pay({
      userId: user?.id!,
      way: payType == "wechat" ? "wx" : "zfb",
      goodsTitle: goodsDesc,
      goodsDesc,
      amount: payAmount,
      points: realMoney!,
    });
    if (orderData.state) {
      return res.status(200).send(success(orderData.data));
    } else {
      return res.status(400).send(error(orderData.message));
    }
  },
);
