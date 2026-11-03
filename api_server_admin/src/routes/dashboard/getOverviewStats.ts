import dayjs from "dayjs";

interface StatItem {
  value: number;
  changeRate: number;
}

interface OverviewStatsResponse {
  monthlyIncome: StatItem;
  monthlyRefund: StatItem;
  weeklyActiveUsers: StatItem;
  dailyRequestCount: StatItem;
}

interface AggregateRow {
  total?: number | string | null;
}

function toNumber(value: unknown): number {
  return Number(value || 0);
}

function getAggregateTotal(row: unknown): number {
  return toNumber((row as AggregateRow | undefined)?.total);
}

function toRate(current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 100;
  }

  return Number((((current - previous) / previous) * 100).toFixed(2));
}

function getMondayStart(date: dayjs.ConfigType) {
  const current = dayjs(date).startOf("day");
  const offset = (current.day() + 6) % 7;

  return current.subtract(offset, "day");
}

import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", validateFields({}, "body"), async (req, res) => {
  const now = dayjs();

  const currentMonthStart = now.startOf("month").valueOf();
  const currentMonthEnd = now.endOf("month").valueOf();
  const previousMonth = now.subtract(1, "month");
  const previousMonthStart = previousMonth.startOf("month").valueOf();
  const previousMonthEnd = previousMonth.endOf("month").valueOf();

  const currentWeekStartDay = getMondayStart(now);
  const currentWeekStart = currentWeekStartDay.valueOf();
  const currentWeekEnd = currentWeekStartDay.add(6, "day").endOf("day").valueOf();
  const previousWeekStartDay = currentWeekStartDay.subtract(7, "day");
  const previousWeekStart = previousWeekStartDay.valueOf();
  const previousWeekEnd = previousWeekStartDay.add(6, "day").endOf("day").valueOf();

  const todayStartDay = now.startOf("day");
  const todayStart = todayStartDay.valueOf();
  const todayEnd = todayStartDay.endOf("day").valueOf();
  const yesterdayStartDay = todayStartDay.subtract(1, "day");
  const yesterdayStart = yesterdayStartDay.valueOf();
  const yesterdayEnd = yesterdayStartDay.endOf("day").valueOf();

  const [
    currentMonthIncome,
    previousMonthIncome,
    currentMonthRefund,
    previousMonthRefund,
    currentWeekActiveUsers,
    previousWeekActiveUsers,
    todayRequestCount,
    yesterdayRequestCount,
  ] = await Promise.all([
    u
      .knex("t_order")
      .where("status", 2)
      .where("type", 2)
      .whereNotNull("paymentTime")
      .andWhere("paymentTime", ">=", currentMonthStart)
      .andWhere("paymentTime", "<=", currentMonthEnd)
      .sum("amount as total")
      .first(),
    u
      .knex("t_order")
      .where("status", 2)
      .where("type", 2)
      .whereNotNull("paymentTime")
      .andWhere("paymentTime", ">=", previousMonthStart)
      .andWhere("paymentTime", "<=", previousMonthEnd)
      .sum("amount as total")
      .first(),
    u
      .knex("t_order")
      .where("status", 5)
      .whereNotNull("paymentTime")
      .andWhere("paymentTime", ">=", currentMonthStart)
      .andWhere("paymentTime", "<=", currentMonthEnd)
      .sum("amount as total")
      .first(),
    u
      .knex("t_order")
      .where("status", 5)
      .whereNotNull("paymentTime")
      .andWhere("paymentTime", ">=", previousMonthStart)
      .andWhere("paymentTime", "<=", previousMonthEnd)
      .sum("amount as total")
      .first(),
    u
      .knex("t_task")
      .where("creationTime", ">=", currentWeekStart)
      .andWhere("creationTime", "<=", currentWeekEnd)
      .countDistinct("userId as total")
      .first(),
    u
      .knex("t_task")
      .where("creationTime", ">=", previousWeekStart)
      .andWhere("creationTime", "<=", previousWeekEnd)
      .countDistinct("userId as total")
      .first(),
    u.knex("t_task").where("creationTime", ">=", todayStart).andWhere("creationTime", "<=", todayEnd).count("id as total").first(),
    u.knex("t_task").where("creationTime", ">=", yesterdayStart).andWhere("creationTime", "<=", yesterdayEnd).count("id as total").first(),
  ]);

  const monthlyIncomeValue = getAggregateTotal(currentMonthIncome);
  const previousMonthIncomeValue = getAggregateTotal(previousMonthIncome);
  const monthlyRefundValue = getAggregateTotal(currentMonthRefund);
  const previousMonthRefundValue = getAggregateTotal(previousMonthRefund);
  const weeklyActiveUsersValue = getAggregateTotal(currentWeekActiveUsers);
  const previousWeekActiveUsersValue = getAggregateTotal(previousWeekActiveUsers);
  const dailyRequestCountValue = getAggregateTotal(todayRequestCount);
  const yesterdayRequestCountValue = getAggregateTotal(yesterdayRequestCount);

  const data: OverviewStatsResponse = {
    monthlyIncome: {
      value: monthlyIncomeValue,
      changeRate: toRate(monthlyIncomeValue, previousMonthIncomeValue),
    },
    monthlyRefund: {
      value: monthlyRefundValue,
      changeRate: toRate(monthlyRefundValue, previousMonthRefundValue),
    },
    weeklyActiveUsers: {
      value: weeklyActiveUsersValue,
      changeRate: toRate(weeklyActiveUsersValue, previousWeekActiveUsersValue),
    },
    dailyRequestCount: {
      value: dailyRequestCountValue,
      changeRate: toRate(dailyRequestCountValue, yesterdayRequestCountValue),
    },
  };

  res.status(200).send(success(data, "查询成功"));
});
