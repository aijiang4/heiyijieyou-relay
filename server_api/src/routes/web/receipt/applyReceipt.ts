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
      orderId: z.coerce.number().int().positive(),
      title: z.string().trim().min(1, "请填写发票抬头").max(100, "发票抬头过长"),
      taxId: z.string().trim().min(1, "请填写税号").max(50, "税号过长"),
    },
    "body",
  ),
  async (req, res) => {
    const userId = req.user?.id;
    const { orderId, title, taxId } = req.body;

    // 校验订单归属与可开票条件：仅 type==2(消费充值) 且 status==2(支付成功) 的订单可申请
    const order = await u.knex("t_order").where({ id: orderId, userId }).first();
    if (!order) return res.status(400).send(error("订单不存在"));
    if (order.type !== 2 || order.status !== 2) return res.status(400).send(error("该订单不支持申请发票"));

    // 去重：t_receipt 中已存在该订单的发票记录即视为重复申请，
    // 但已驳回(status==-1)的可以重新提交抬头和税号
    const exist = await u.knex("t_receipt").where({ orderId }).first();
    if (exist) {
      if (exist.status !== -1) return res.status(400).send(error("该订单已申请过发票，请勿重复申请"));
      await u.knex("t_receipt").where({ id: exist.id }).update({
        title,
        taxId,
        status: 1, // 重新进入申请中
        reason: null, // 清空上一次的驳回原因
      });
    } else {
      await u.knex("t_receipt").insert({
        orderId,
        userId,
        title,
        taxId,
        status: 1, // 申请中
      });
    }
    // 同步订单的发票状态，前端据此隐藏申请按钮
    await u.knex("t_order").where({ id: orderId }).update({ receiptStatus: 1 });

    res.status(200).send(success("发票申请已提交"));
  },
);
