<template>
  <div class="dashboard">
    <!-- 顶部统计卡片 -->
    <div class="topCards">
      <t-card v-for="item in statCards" :key="item.title" class="statCard" :bordered="false">
        <div class="statCardContent">
          <div class="statInfo">
            <span class="statLabel">{{ item.title }}</span>
            <span class="statValue">{{ item.value }}</span>
            <span class="statTrend" :class="item.up ? 'trendUp' : 'trendDown'">
              {{ item.up ? '↑' : '↓' }} {{ item.change }}
            </span>
          </div>
          <div class="statIcon">
            <t-icon :name="item.icon" size="32px" />
          </div>
        </div>
      </t-card>
    </div>
    <!-- 统计数据 + 模型分布 -->
    <div class="midRow">
      <t-card class="chartCard" title="统计数据" :bordered="false">
        <template #actions>
          <t-date-range-picker v-model="dateRange" enable-time-picker style="width: 340px" />
        </template>
        <v-chart class="chart" :option="lineOption" autoresize />
      </t-card>
      <t-card class="modelCard" title="今日模型分布" :bordered="false">
        <v-chart class="chart" :option="pieOption" autoresize />
      </t-card>
    </div>

    <!-- 用户钱包排序 + 新增用户 -->
    <div class="rankRow">
      <t-card class="rankCard" title="用户钱包余额排行" :bordered="false">
        <t-table :data="walletRankData" :columns="walletColumns" row-key="rank" size="small" />
      </t-card>
      <t-card class="rankCard" title="新增用户" :bordered="false">
        <t-table :data="newUserData" :columns="newUserColumns" row-key="id" size="small" />
      </t-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import VChart from "vue-echarts";
import { use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { LineChart, PieChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent, TitleComponent } from "echarts/components";
import dayjs from "dayjs";
import {
  getOverviewStats,
  getChartData,
  getModelToday,
  getRankUserBalance,
  getRankUserCreateTime,
  type RankUser,
  type ModelTodayItem,
} from "./api";

use([CanvasRenderer, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent]);

// ---- 顶部统计卡片 ----
interface StatCard {
  title: string;
  value: string;
  change: string;
  up: boolean;
  icon: string;
}

const statCards = ref<StatCard[]>([
  { title: "月收入", value: "-", change: "-", up: true, icon: "money-circle" },
  { title: "月总退款", value: "-", change: "-", up: false, icon: "wallet" },
  { title: "周活跃用户", value: "-", change: "-", up: true, icon: "usergroup" },
  { title: "日请求数量", value: "-", change: "-", up: true, icon: "internet" },
]);

async function fetchOverviewStats() {
  const res = await getOverviewStats();
  const d = res.data;
  statCards.value = [
    {
      title: "月收入",
      value: "¥" + Number(d.monthlyIncome.value).toLocaleString(),
      change: Math.abs(d.monthlyIncome.changeRate).toFixed(1) + "%",
      up: d.monthlyIncome.changeRate >= 0,
      icon: "money-circle",
    },
    {
      title: "月总退款",
      value: "¥" + Number(d.monthlyRefund.value).toLocaleString(),
      change: Math.abs(d.monthlyRefund.changeRate).toFixed(1) + "%",
      up: d.monthlyRefund.changeRate >= 0,
      icon: "wallet",
    },
    {
      title: "周活跃用户",
      value: Number(d.weeklyActiveUsers.value).toLocaleString(),
      change: Math.abs(d.weeklyActiveUsers.changeRate).toFixed(1) + "%",
      up: d.weeklyActiveUsers.changeRate >= 0,
      icon: "usergroup",
    },
    {
      title: "日请求数量",
      value: Number(d.dailyRequestCount.value).toLocaleString(),
      change: Math.abs(d.dailyRequestCount.changeRate).toFixed(1) + "%",
      up: d.dailyRequestCount.changeRate >= 0,
      icon: "internet",
    },
  ];
}

// ---- 图表数据 ----
const dateRange = ref<[string, string] | []>([
  dayjs().subtract(6, "day").format("YYYY-MM-DD"),
  dayjs().format("YYYY-MM-DD"),
]);

const chartTimes = ref<string[]>([]);
const chartRecharge = ref<number[]>([]);
const chartRefund = ref<number[]>([]);

async function fetchChartData() {
  const [start, end] = dateRange.value as [string, string];
  if (!start || !end) return;
  const res = await getChartData({
    stateTime: dayjs(start).startOf("day").valueOf(),
    endTime: dayjs(end).endOf("day").valueOf(),
  });
  chartTimes.value = res.data.times;
  chartRecharge.value = res.data.rechargeData;
  chartRefund.value = res.data.refundData;
}

watch(dateRange, (val) => {
  if (val && val.length === 2 && val[0] && val[1]) fetchChartData();
});

const lineOption = computed(() => ({
  tooltip: { trigger: "axis" },
  legend: { data: ["充值", "退款"] },
  grid: { left: 50, right: 20, top: 40, bottom: 30 },
  xAxis: { type: "category", data: chartTimes.value },
  yAxis: { type: "value" },
  series: [
    { name: "充值", type: "line", smooth: true, data: chartRecharge.value },
    { name: "退款", type: "line", smooth: true, data: chartRefund.value },
  ],
}));

// ---- 今日模型分布 ----
const modelPieData = ref<ModelTodayItem[]>([]);

async function fetchModelToday() {
  const res = await getModelToday();
  modelPieData.value = res.data;
}

const pieOption = computed(() => ({
  tooltip: { trigger: "item", formatter: (p: any) => `${p.name}: ${Number(p.value).toFixed(5)} (${Number(p.percent).toFixed(5)}%)` },
  legend: { orient: "vertical", left: "left", top: "middle" },
  series: [
    {
      type: "pie",
      radius: ["40%", "70%"],
      center: ["60%", "50%"],
      itemStyle: { borderRadius: 6 },
      label: { show: false },
      data: modelPieData.value,
    },
  ],
}));

// ---- 用户余额排行 ----
const walletColumns = [
  { colKey: "rank", title: "排名", width: 60, align: "center" as const },
  { colKey: "userName", title: "用户名" },
  { colKey: "totalPoints", title: "余额", align: "right" as const },
];

interface WalletRankRow {
  rank: number;
  userName: string | null | undefined;
  totalPoints: number | null | undefined;
}

const walletRankData = ref<WalletRankRow[]>([]);

async function fetchRankUserBalance() {
  const res = await getRankUserBalance();
  walletRankData.value = res.data.map((u: RankUser, i: number) => ({
    rank: i + 1,
    userName: u.userName,
    totalPoints: u.totalPoints,
  }));
}

// ---- 新增用户（注册时间排行）----
const newUserColumns = [
  { colKey: "rank", title: "排名", width: 60, align: "center" as const },
  { colKey: "userName", title: "用户名" },
  { colKey: "createTime", title: "注册时间" },
];

interface NewUserRow {
  rank: number;
  userName: string | null | undefined;
  createTime: string | null | undefined;
}

const newUserData = ref<NewUserRow[]>([]);

async function fetchRankUserCreateTime() {
  const res = await getRankUserCreateTime();
  newUserData.value = res.data.map((u: RankUser, i: number) => ({
    rank: i + 1,
    userName: u.userName,
    createTime: u.createTime ? dayjs(u.createTime).format("YYYY-MM-DD HH:mm:ss") : "-",
  }));
}

// ---- 初始化 ----
function fetchAll() {
  fetchOverviewStats();
  fetchChartData();
  fetchModelToday();
  fetchRankUserBalance();
  fetchRankUserCreateTime();
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  fetchAll();
  pollTimer = setInterval(fetchAll, 30_000);
});

onUnmounted(() => {
  if (pollTimer !== null) clearInterval(pollTimer);
});
</script>

<style lang="scss" scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;

  .topCards {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;

    .statCard {
      min-height: 120px;
      border-radius: 8px;

      .statCardContent {
        display: flex;
        justify-content: space-between;
        align-items: center;

        .statInfo {
          display: flex;
          flex-direction: column;
          gap: 8px;

          .statLabel {
            font-size: 14px;
            color: var(--td-text-color-secondary);
          }

          .statValue {
            font-size: 28px;
            font-weight: 700;
            color: var(--td-text-color-primary);
          }

          .statTrend {
            font-size: 12px;

            &.trendUp {
              color: var(--td-success-color);
            }

            &.trendDown {
              color: var(--td-error-color);
            }
          }
        }

        .statIcon {
          color: var(--td-brand-color);
        }
      }
    }
  }

  .midRow {
    display: grid;
    grid-template-columns: 3fr 1fr;
    gap: 16px;

    .chartCard {
      min-height: 360px;
      border-radius: 8px;

      .chart {
        width: 100%;
        height: 280px;
      }
    }

    .modelCard {
      min-height: 360px;
      border-radius: 8px;

      .chart {
        width: 100%;
        height: 280px;
      }
    }
  }

  .rankRow {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;

    .rankCard {
      min-height: 400px;
      border-radius: 8px;
    }
  }
}
</style>
