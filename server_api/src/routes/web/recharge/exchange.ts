import getOrderNumber from "@/utils/getOrderNumber";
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
      code: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { code } = req.body;
    const now = Date.now();
    //查询cdk是可用状态
    const cdk = await u.knex("t_cdk").where({ key: code }).andWhere("state", 1).first();
    if (!cdk) return res.status(400).send(error("兑换码无效"));
    const hasUseCdk = await u
      .knex("t_order")
      .where({ goodsName: `兑换码-${code}`, type: 3, userId: req.user?.id })
      .first();

    if (hasUseCdk) return res.status(400).send(error("已使用过该兑换码"));
    //查询cdk总次数不能是0，并且使用次数不能大于等于总次数
    if (cdk.targetNumber !== 0 && (cdk.number ?? 0) >= (cdk.targetNumber ?? 0)) return res.status(400).send(error("兑换码已达使用上限"));
    if (cdk.expireTime && cdk.expireTime < now) return res.status(400).send(error("兑换码已过期"));
    //查询用户是否是可用状态
    const user = req.user;
    await u.knex("t_user").where({ id: user?.id }).increment("totalPoints", cdk.amount);
    await u.knex("t_cdk").where({ id: cdk.id }).increment("number", 1);
    await u.knex("t_order").insert({
      userId: user?.id,
      orderNumber: getOrderNumber(),
      goodsName: `兑换码-${code}`,
      amount: 0,
      status: 2,
      type: 3,
      paymentTime: now,
      creationTime: now,
      points: cdk.amount,
    });
    res.status(200).send(success("兑换成功"));
  },
);
