import { Circuit, Timeout, SlidingWindowBreaker, SlidingCountBreaker, BreakerState, use } from "mollitia";
import { RedisAddon } from "@mollitia/redis";
import { isAxiosError } from "axios";
import { t_supplier } from "types/database";
import knex from "./knex";
import redis from "./redis";
import { logger } from "@/core/logger";
import error from "./error";
// ======================== 类型 ========================

type Supplier = t_supplier;

export enum ModelType {
  TEXT = 0,
  IMAGE = 1,
  VIDEO = 2,
  AUDIO = 3,
}

export interface ExecuteOptions<T> {
  model: string;
  modelType?: ModelType;
  maxRetries?: number;
  userId?: number;
  fn: (supplier: Supplier) => Promise<T>;
}

export interface ExecuteResult<T> {
  data: T | null;
  supplier: Supplier | null;
  ok: boolean;
  error: string | null;
}

// ======================== 业务错误判断 ========================

/**
 * 不计入熔断失败 判断方法
 *
 * 业务错误：由调用方参数/鉴权等问题导致，与上游服务健康状况无关
 *   - HTTP 4xx（400 参数错误、401/403 鉴权失败、429 限流等）
 *   - 内容审核拒绝、模型不存在等上游明确返回的业务拒绝
 *
 * 服务错误：上游服务自身不可用，计入失败并触发熔断
 *   - HTTP 5xx、网络超时、连接失败、DNS 解析失败等
 *   - HTTP 402 / 余额不足：供应商 API key 配额耗尽，视为供应商不可用
 */
function isBusinessError(err: unknown): boolean {
  // // Axios 响应错误：根据 HTTP 状态码判断
  // if (isAxiosError(err)) {
  //   const status = err.response?.status;
  //   if (status !== undefined) {
  //     // 402 余额不足属于供应商服务不可用，计入熔断
  //     if (status === 402) return false;
  //     // 其余 4xx 属于业务错误，不计入熔断；5xx 属于服务错误，计入熔断
  //     return status >= 400 && status < 500;
  //   }
  //   // 无 response（网络层错误：ECONNREFUSED / ETIMEDOUT 等）→ 计入熔断
  //   return false;
  // }

  // // 普通 Error：通过 message 关键词兜底识别常见业务错误
  // if (err instanceof Error) {
  //   const msg = err.message;
  //   // 上游明确返回 4xx 状态码描述（402 余额不足不豁免，需计入熔断）
  //   if (/\b4(?!02)\d{2}\b/.test(msg)) return true;
  //   // 常见业务拒绝关键词（不含余额类，余额不足应计入熔断）
  //   const businessKeywords = [
  //     "invalid_api_key",
  //     "content_policy_violation",
  //     "content_filter",
  //     "rate_limit",
  //     "context_length_exceeded",
  //     "model_not_found",
  //     "invalid_request",
  //     "鉴权",
  //     "内容违规",
  //     "审核",
  //   ];
  //   const lowerMsg = msg.toLowerCase();
  //   return businessKeywords.some((kw) => lowerMsg.includes(kw.toLowerCase()));
  // }

  return false;
}

// ======================== Mollitia Redis 插件注册 ========================

/**
 * 注册 Redis Addon，所有 Circuit 状态自动通过 Redis 同步
 * 只需调用一次
 */
use(
  new RedisAddon({
    host: process.env.REDIS_HOST ?? "127.0.0.1",
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD,
  }),
);
function getBreakerKey(modelName: string, supplierId: number) {
  return `api:model:${supplierId}:${modelName}`;
}
// ======================== 熔断器缓存 ========================
const REDIS_TTL = 1000 * 60 * 60;
const circuitMap = new Map<string, Circuit>();
function getOrCreateCircuit(modelName: string, supplierId: number): Circuit {
  const catchKey = `${supplierId}-${modelName}`;
  const cached = circuitMap.get(catchKey);
  if (cached) return cached;

  const breaker = new SlidingCountBreaker({
    // Redis key 标识，多个服务实例用同一个 name 共享熔断状态
    name: getBreakerKey(modelName, supplierId),
    // 滑动窗口大小：统计最近 10 次请求
    slidingWindowSize: 100,
    // 最少调用次数：不足 5 次时不触发熔断判断
    minimumNumberOfCalls: 30,
    // 失败率阈值：失败率 >= 50% 时触发熔断（Open 状态）
    failureRateThreshold: 30,
    // 熔断开启后等待 30s 再进入半开状态（Half-Open）
    openStateDelay: 1000 * 30,
    // 半开状态最大持续时间：60s 内没有结论则重新熔断
    halfOpenStateMaxDelay: 60000,
    // 半开状态允许放行 3 次请求来试探服务是否恢复
    permittedNumberOfCallsInHalfOpenState: 3,
    // // 慢调用阈值：请求耗时 > 5s 视为慢调用
    // slowCallDurationThreshold: 5000,
    // // 慢调用率阈值：慢调用率 >= 80% 也会触发熔断
    // slowCallRateThreshold: 80,
    // 使用 Redis 同步状态（多实例部署时共享熔断状态）
    redis: { use: true, ttl: REDIS_TTL }, // 统计1小时内的请求
  });

  const circuit = new Circuit({
    options: {
      modules: [breaker],
    },
  });
  breaker.on("state-changed", async (state: BreakerState) => {
    if (state == BreakerState.OPENED) {
      await knex("t_model").where("codeName", modelName).where("supplierId", supplierId).update("fuse", -1);
    } else if (state == BreakerState.HALF_OPENED) {
      await knex("t_model").where("codeName", modelName).where("supplierId", supplierId).update("fuse", 0);
    } else if (state == BreakerState.CLOSED) {
      await knex("t_model").where("codeName", modelName).where("supplierId", supplierId).update("fuse", 1);
    }
  });
  circuitMap.set(catchKey, circuit);
  return circuit;
}

// ======================== 核心 API ========================

export async function execute<T>(options: ExecuteOptions<T>): Promise<ExecuteResult<T>> {
  const { model, modelType, fn, maxRetries = 1, userId } = options;

  const triedIds = new Set<number>();
  let lastError: string | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let supplier;
    try {
      supplier = await matchSupplier(model, modelType, triedIds, userId);
    } catch (err) {
      lastError = error(err).message;
      break; // 匹配供应商失败（无可用供应商或全在维护/下架），不再重试
    }

    if (!supplier) break;
    const circuit = getOrCreateCircuit(model, supplier.id!);

    triedIds.add(supplier.id!);

    try {
      /**
       * 业务错误（4xx / 鉴权 / 余额不足等）不应计入熔断失败次数。
       * 做法：在 circuit.fn 内部捕获业务错误并以「成功值」形式返回，
       * 让熔断器认为本次调用成功（不记失败）；外层再根据返回值决定是否 throw。
       */
      type CircuitResult = { ok: true; data: T } | { ok: false; business: true; err: unknown };
      const circuitResult = (await circuit
        .fn(async () => {
          try {
            const data = await fn(supplier);
            return { ok: true as const, data };
          } catch (err) {
            if (isBusinessError(err)) {
              // 业务错误：不计入熔断，直接透传给外层处理
              return { ok: false as const, business: true, err };
            }
            // 服务端/网络错误：重新抛出，让熔断器记录失败
            throw err;
          }
        })
        .execute()) as CircuitResult;

      if (circuitResult.ok) {
        return { data: circuitResult.data, supplier, ok: true, error: null };
      } else {
        // 业务错误：不重试，直接返回失败
        const bizErr = circuitResult.err instanceof Error ? circuitResult.err : new Error(String(circuitResult.err));
        logger.http.debug([`供应商业务错误（不计熔断）模型:${model} 供应商ID:${supplier.id}`], bizErr.message);
        return { data: null, supplier: null, ok: false, error: bizErr.message };
      }
    } catch (err) {
      // 熔断器打开时 mollitia 会抛出包含 "opened" 的内部错误，统一替换为用户友好提示
      const rawMsg = error(err).message || String(err);
      const isBreakerOpen = rawMsg == "Circuit is opened";
      lastError = isBreakerOpen ? `模型 ${model} 暂不可用，请稍后重试` : rawMsg;
      logger.http.debug([`供应商请求失败 模型:${model} 供应商ID:${supplier.id} 尝试:${attempt + 1}/${maxRetries + 1}`], rawMsg);
    }
  }

  return {
    data: null,
    supplier: null,
    ok: false,
    error: lastError ?? `模型 ${model} 无可用供应商`,
  };
}

// ======================== 供应商匹配 ========================

export async function matchSupplier(modelName: string, modelType?: ModelType, excludeIds?: Set<number>, userId?: number): Promise<Supplier | null> {
  let baseQuery = knex("t_model")
    .leftJoin("t_supplier", "t_model.supplierId", "t_supplier.id")
    .where("t_supplier.state", 1)
    .where("t_model.codeName", modelName);

  if (modelType !== undefined) {
    baseQuery = baseQuery.where("t_model.type", modelType);
  }

  // 先查所有状态的模型，按 state 分组
  const allModels = await baseQuery.select("t_supplier.id as supplierId", "t_model.state", "t_model.visibleUsers");

  if (!allModels.length) {
    throw new Error(`暂无此模型 ${modelName}`);
  }

  // 按 visibleUsers 过滤：字段非空时仅允许列表内的用户访问
  const models = allModels.filter((m) => {
    if (!m.visibleUsers) return true;
    try {
      const vu = typeof m.visibleUsers === "string" ? JSON.parse(m.visibleUsers) : m.visibleUsers;
      if (!Array.isArray(vu) || vu.length === 0) return true;
      return userId !== undefined && vu.includes(userId);
    } catch {
      return true;
    }
  });

  if (!models.length) {
    throw new Error(`模型 ${modelName} 不可用`);
  }

  // 优先取 state=1（上架）的供应商
  const onlineSupplierIds = [...new Set(models.filter((m) => m.state === 1).map((m) => m.supplierId))] as number[];
  if (onlineSupplierIds.length) {
    // 有上架的供应商，正常匹配
    const suppliers = await knex("t_supplier").whereIn("id", onlineSupplierIds).select<Supplier[]>("*");
    const available = excludeIds?.size ? suppliers.filter((s) => !excludeIds.has(s.id!)) : suppliers;
    if (available.length) return weightedRandom(available);
  }

  // 没有 state=1 的可用供应商，检查是否存在其他状态的模型，抛出对应错误
  const maintenanceIds = [...new Set(models.filter((m) => m.state === 2).map((m) => m.supplierId))] as number[];
  const offlineIds = [...new Set(models.filter((m) => m.state === 0).map((m) => m.supplierId))] as number[];

  if (maintenanceIds.length) {
    throw new Error(`模型 ${modelName} 当前正在维护中，请稍后重试`);
  }
  if (offlineIds.length) {
    throw new Error(`模型 ${modelName} 已下架，暂不可用`);
  }

  return null;
}

// ======================== 状态管理 ========================

/**
 * 手动重置模型熔断器（强制切回 closed）
 *
 * 集群安全策略：
 *   1. 直接用 ioredis 写 Redis key，不依赖当前实例是否创建过熔断器
 *   2. 若当前实例内存中恰好有该熔断器，额外调用 close() 同步本地状态
 *   3. 其他实例下次 execute() 时从 Redis 读到 closed，自动同步
 */
export async function resetModelBreaker(modelName: string, supplierId: number): Promise<void> {
  const breakerName = getBreakerKey(modelName, supplierId);
  // mollitia redis addon 的 key 格式: mollitia::module::{name}::{field}
  const stateKey = `mollitia::module::${breakerName}::state`;
  const requestsKey = `mollitia::module::${breakerName}::requests`;

  // 直接覆写 Redis，无论哪个实例收到请求都能生效
  const stateValue = JSON.stringify({ state: BreakerState.CLOSED, timestamp: Date.now() });
  await Promise.all([
    redis.set(stateKey, stateValue, `${REDIS_TTL}s`),
    redis.delete(requestsKey), // 清空请求历史，避免恢复后立刻再次触发熔断
  ]);

  // 若当前实例内存中恰好有该熔断器，同步本地状态，避免等到下次 execute 才生效
  const circuit = circuitMap.get(modelName);
  if (circuit) {
    const breaker = circuit.modules?.find((m): m is SlidingCountBreaker => m instanceof SlidingCountBreaker);
    if (breaker) await breaker.close();
  }
}

// ======================== 工具函数 ========================

function weightedRandom(suppliers: Supplier[]): Supplier | null {
  if (!suppliers.length) return null;

  const total = suppliers.reduce((sum, s) => sum + (s.weight ?? 1), 0);
  if (total <= 0) return suppliers[0] ?? null;

  let rand = Math.random() * total;
  for (const s of suppliers) {
    rand -= s.weight ?? 1;
    if (rand <= 0) return s;
  }
  return suppliers[suppliers.length - 1] ?? null;
}
