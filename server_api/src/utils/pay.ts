import knex from "@/utils/knex";
import getOrderNumber from "@/utils/getOrderNumber";
import { round } from "mathjs";
import YunGouOS from "yungouos-pay-node-sdk";
import { loadPayConfig } from "@/utils/payConfig";

interface PayResult {
  state: boolean;
  message: string;
  data?: {
    orderNumber: string;
    payUrl?: string;
  };
}

export default async (orderInfo: {
  userId: number;
  way: "wx" | "zfb";
  goodsTitle: string;
  goodsDesc: string;
  amount: number;
  divisionMode?: 0 | 1;
  points: number;
}): Promise<PayResult> => {
  const orderNumber = getOrderNumber();
  const { userId, way, goodsTitle, goodsDesc, amount, points } = orderInfo;

  // 防御性校验：金额和点数必须为正
  if (amount <= 0 || points <= 0) {
    return { state: false, message: "金额和点数必须大于0" };
  }

  const config = await loadPayConfig();
  if (!config?.enabled) {
    return { state: false, message: "支付功能未启用,请联系管理员配置" };
  }
  if (!config.mchId || !config.payKey) {
    return { state: false, message: "支付配置不完整,请联系管理员" };
  }

  const reqTime = Date.now();
  // YunGouOS total_fee 单位为 元(两位小数),不是分
  const totalFee = round(Number(amount), 2);

  // 创建本地订单记录
  await knex("t_order").insert({
    userId,
    orderNumber,
    goodsName: goodsTitle,
    amount,
    status: 0,
    type: 2,
    creationTime: reqTime,
    paymentTime: reqTime,
    points,
    wayCode: way,
  });

  try {
    let result: any;
    if (way === "wx") {
      // YunGouOS 微信扫码支付
      // nativePayAsync(r, e, t, n, u, i, a, c, p, f, y, d, g)
      //  r=out_trade_no, e=total_fee, t=mch_id, n=body, u=type, i=app_id,
      //  a=attach, c=notify_url, p=auto, f=auto_node, y=config_no, d=biz_params, g=payKey
      result = await YunGouOS.WxPay.nativePayAsync(
        orderNumber,
        totalFee,
        config.mchId,
        goodsTitle,
        config.payWay,
        config.appId,
        JSON.stringify({ userId }),
        config.notifyUrl,
        "", // auto
        "", // auto_node
        "", // config_no
        null, // biz_params
        config.payKey,
      );
    } else {
      // YunGouOS 支付宝扫码支付
      result = await YunGouOS.AliPay.nativePayAsync(
        orderNumber,
        totalFee,
        config.mchId,
        goodsTitle,
        config.payWay,
        config.appId,
        JSON.stringify({ userId }),
        config.notifyUrl,
        "", // auto
        "", // auto_node
        "", // config_no
        null, // biz_params
        config.payKey,
      );
    }

    if (!result || result.code !== 0) {
      await knex("t_order").where({ orderNumber }).update({ status: -1 });
      return { state: false, message: result?.msg || result?.message || "下单失败" };
    }

    // YunGouOS 返回 data 字段包含二维码 URL 或支付链接
    // 微信扫码: data 通常是二维码图片 URL 或 weixin://wxpay/...
    // 支付宝扫码: data 是二维码图片 URL
    await knex("t_order").where({ orderNumber }).update({ status: 1 });

    return {
      state: true,
      message: "下单成功",
      data: {
        orderNumber,
        payUrl: result.data,
      },
    };
  } catch (err: any) {
    await knex("t_order").where({ orderNumber }).update({ status: -1 });
    return { state: false, message: err?.message || "支付请求异常" };
  }
};