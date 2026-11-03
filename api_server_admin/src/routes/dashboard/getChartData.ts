import dayjs from "dayjs";

interface ChartDataResponse {
  times: string[];
  rechargeData: number[];
  refundData: number[];
}

import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields({
    stateTime: z.number(),
    endTime: z.number(),
  }),
  async (req, res) => {
    const { stateTime, endTime } = req.body;

    const orderList = await u
      .knex("t_order")
      .select(["paymentTime", "status", "amount"])
      .where(function () {
        this.where({ status: 2, type: 2 }).orWhere({ status: 5 });
      })
      .whereNotNull("paymentTime")
      .andWhere("paymentTime", ">=", stateTime)
      .andWhere("paymentTime", "<=", endTime);

    const dailyStatsMap = orderList.reduce<Record<string, { success: number; refund: number }>>((acc, item) => {
      const date = dayjs(item.paymentTime).format("YYYY-MM-DD");
      const amount = Number(item.amount || 0);

      if (!acc[date]) {
        acc[date] = {
          success: 0,
          refund: 0,
        };
      }

      if (Number(item.status) === 2) {
        acc[date].success += amount;
      }

      if (Number(item.status) === 5) {
        acc[date].refund += amount;
      }

      return acc;
    }, {});

    const data: ChartDataResponse = {
      times: [],
      rechargeData: [],
      refundData: [],
    };

    let currentDate = dayjs(stateTime).startOf("day");
    const lastDate = dayjs(endTime).startOf("day");

    while (currentDate.valueOf() <= lastDate.valueOf()) {
      const date = currentDate.format("YYYY-MM-DD");
      const stats = dailyStatsMap[date] || {
        success: 0,
        refund: 0,
      };

      data.times.push(date);
      data.rechargeData.push(stats.success);
      data.refundData.push(stats.refund);

      currentDate = currentDate.add(1, "day");
    }

    res.status(200).send(success(data, "查询成功"));
  },
);
