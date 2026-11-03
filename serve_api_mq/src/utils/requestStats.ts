import fs from "fs";
import path from "path";

const STATS_FILE = path.join(process.cwd(), "requestStats.json");

interface RequestStats {
  [date: string]: number;
}

/**
 * 读取请求统计数据
 */
function readStats(): RequestStats {
  try {
    if (fs.existsSync(STATS_FILE)) {
      const data = fs.readFileSync(STATS_FILE, "utf8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.warn("读取请求统计文件失败:", error);
  }
  return {};
}

/**
 * 保存请求统计数据
 */
function saveStats(stats: RequestStats): void {
  try {
    fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2), "utf8");
  } catch (error) {
    console.error("保存请求统计文件失败:", error);
  }
}

/**
 * 获取当前日期字符串 (YYYYMMDD格式)
 */
function getCurrentDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

/**
 * 增加今天的请求次数
 */
export function incrementRequestCount(): void {
  const today = getCurrentDateString();
  const stats = readStats();
  
  if (stats[today]) {
    stats[today]++;
  } else {
    stats[today] = 1;
  }
  
  saveStats(stats);
}

/**
 * 获取指定日期的请求次数
 */
export function getRequestCount(date?: string): number {
  const targetDate = date || getCurrentDateString();
  const stats = readStats();
  return stats[targetDate] || 0;
}

/**
 * 获取所有统计数据
 */
export function getAllStats(): RequestStats {
  return readStats();
}