import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      userId: z.number(),
      amount: z.number(),
      remark: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { userId, amount, remark } = req.body;
    const paymentTime = Date.now();
    const creationTime = Date.now();
    // 加入历史记录
    await u.knex("t_order").insert({
      points: amount,
      amount,
      goodsName: "管理员充值：" + amount + "元",
      userId,
      paymentTime,
      creationTime,
      type: 1,
      status: 2,
      remark,
      orderNumber: getOrderNumber(),
    });
    // 增加积分
    await u.knex("t_user").where({ id: userId }).increment("totalPoints", amount);

    res.status(200).send(success());
  },
);

function setTimeDateFmt(s: number) {
  return Number(String(s).padStart(2, "0"));
}

function getOrderNumber() {
  const now = new Date();
  let month = now.getMonth() + 1;
  let day = now.getDate();
  let hour = now.getHours();
  let minutes = now.getMinutes();
  let seconds = now.getSeconds();
  month = setTimeDateFmt(month);
  day = setTimeDateFmt(day);
  hour = setTimeDateFmt(hour);
  minutes = setTimeDateFmt(minutes);
  seconds = setTimeDateFmt(seconds);
  let orderCode = now.getFullYear().toString() + month.toString() + day + hour + minutes + seconds + Math.round(Math.random() * 1000000).toString();
  return orderCode;
  //基于年月日时分秒+随机数生成订单编号
}
