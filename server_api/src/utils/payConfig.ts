import knex from "@/utils/knex";
import { logger } from "@/core/logger";

let cachedConfig: Record<string, any> | null = null;
let cachedAt = 0;
const CACHE_TTL = 5000;

export interface PayConfig {
  payBaseUrl: string;
  mchId: string;
  appId: string;
  payKey: string;
  notifyUrl: string;
  payWay: string;       // native | jsapi | h5 | app
  channelType: string;  // merchant | personal
  enabled: boolean;
}

/** 从数据库加载支付配置 (含 5 秒内存缓存) */
export async function loadPayConfig(): Promise<PayConfig | null> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL) return cachedConfig as PayConfig;
  try {
    const row: any = await knex("t_payment_config").where({ id: 1 }).first();
    if (row) {
      cachedConfig = {
        payBaseUrl: row.payBaseUrl || "",
        mchId: row.mchId || "",
        appId: row.appId || "",
        payKey: row.payKey || "",
        notifyUrl: row.notifyUrl || "",
        payWay: row.payWay || "native",
        channelType: row.channelType || "merchant",
        enabled: !!row.enabled,
      };
      cachedAt = now;
      return cachedConfig as PayConfig;
    }
  } catch (err: any) {
    // logger 缺少 warn,改用 info
    // eslint-disable-next-line no-console
    console.warn(`[Pay] 读取支付配置失败: ${err?.message}`);
  }
  return null;
}

/** 清除缓存,admin 修改配置后调用 */
export function clearPayConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}