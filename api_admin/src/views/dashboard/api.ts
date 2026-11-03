import request from "@/utils/axios";

export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

// ---- getOverviewStats ----
export interface StatItem {
  value: number;
  changeRate: number;
}

export interface OverviewStatsData {
  monthlyIncome: StatItem;
  monthlyRefund: StatItem;
  weeklyActiveUsers: StatItem;
  dailyRequestCount: StatItem;
}

export function getOverviewStats() {
  return request.post("/dashboard/getOverviewStats", {}) as Promise<ApiResponse<OverviewStatsData>>;
}

// ---- getChartData ----
export interface ChartDataParams {
  stateTime: number;
  endTime: number;
}

export interface ChartData {
  times: string[];
  rechargeData: number[];
  refundData: number[];
}

export function getChartData(params: ChartDataParams) {
  return request.post("/dashboard/getChartData", params) as Promise<ApiResponse<ChartData>>;
}

// ---- getModelToday ----
export interface ModelTodayItem {
  name: string;
  value: number;
}

export function getModelToday() {
  return request.post("/dashboard/getModelToday", {}) as Promise<ApiResponse<ModelTodayItem[]>>;
}

// ---- getRankUserBalance ----
export interface RankUser {
  id?: number;
  userName?: string | null;
  totalPoints?: number | null;
  createTime?: string | null;
  [key: string]: unknown;
}

export function getRankUserBalance() {
  return request.post("/dashboard/getRankUserBalance", {}) as Promise<ApiResponse<RankUser[]>>;
}

// ---- getRankUserCreateTime ----
export function getRankUserCreateTime() {
  return request.post("/dashboard/getRankUserCreateTime", {}) as Promise<ApiResponse<RankUser[]>>;
}
