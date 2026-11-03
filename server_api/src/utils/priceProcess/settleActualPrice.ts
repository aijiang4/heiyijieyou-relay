import knex from "../knex";
import { actualPrice as actualDeduction } from "./deduction";
import { getModelBilling, calcBilling2, buildRecordObj, bnCeil, deepGet, getUserModelDiscount } from "./config";
import type { TokenType, BillintType, FixedType, DurationType, RuleType, ModelData, StaircaseType } from "./config";
import { countImageResults, resolveBilledImageCount } from "./imageCount";
import { logger } from "@/core/logger";
import { bignumber, ceil, number } from "mathjs";
import redis from "@/utils/redis";

/** 安全序列化（截断），用于日志，避免大对象或异常结构打爆日志 */
function safeJson(value: any, maxLength = 500): string {
  try {
    return JSON.stringify(value)?.slice(0, maxLength) ?? "";
  } catch {
    return "[unserializable]";
  }
}

/**
 * 实际扣费价格计算（AI 响应完成后调用，多退少补）
 * @param modelObj  模型及用户信息
 * @param response  AI 实际返回的响应数据
 * @param reqParams 请求参数（规则计费时需要）
 */
export default async (
  modelObj: { model: string; supplierId: number; taskId: number; taskICode: string },
  resultData: {
    response: any;
    reqParams?: Record<string, any>;
  },
  extractUrl?: string | null,
): Promise<{ success: true; realPrice: number } | { success: false; errorMsg: string }> => {
  let { response, reqParams } = resultData;
  const config = await getModelBilling(modelObj.model, modelObj.supplierId);
  if (!config) return { success: false, errorMsg: "未找到该模型" };
  const { taskId } = modelObj;
  const { billing, modelType } = config;

  // 回调/异步结算链路通常拿不到原始 req.body：
  // 1) 先从 Redis 取（推荐）；2) 兜底仍允许调用方直接传入 reqParams
  if (!reqParams) {
    try {
      if (modelObj.taskICode) {
        reqParams = (await redis.get<Record<string, any>>(`toonflowApi:billing:reqParams:${modelObj.taskICode}`)) ?? {};
      }
    } catch {}
  }
  let realPrice = 0;
  let realPriceInYuan = 0;

  if (modelType === "text") {
    const taskData = await knex("t_task").where("id", taskId).select("supplierId", "modelName").first();
    const modelData = await knex("t_model")
      .where("name", taskData?.modelName)
      .andWhere("supplierId", taskData?.supplierId)
      .select("cacheRead", "cacheWrite")
      .first();
    const cachedRatio = {
      cacheRead: modelData?.cacheRead ?? 0.2,
      cacheWrite: modelData?.cacheWrite ?? 0.2,
    };

    realPriceInYuan = settleTextPrice(billing, cachedRatio, response, reqParams);
  } else if (modelType === "image") {
    realPriceInYuan = settleImagePrice(billing, response, reqParams);
  } else if (modelType === "video") {
    realPriceInYuan = settleVideoPrice(billing, response, reqParams);
  } else {
    return { success: false, errorMsg: `不支持的模型类型: ${modelType}` };
  }

  const taskUserRow = await knex("t_task").where("id", taskId).select("userId").first();
  if (taskUserRow?.userId) {
    const discountRatio = await getUserModelDiscount(taskUserRow.userId, config.modelId);
    if (discountRatio !== 1) {
      realPriceInYuan = bignumber(realPriceInYuan).times(discountRatio).toNumber();
    }
  }

  await actualDeduction(taskId, realPriceInYuan, response, extractUrl);

  logger.http.info(["实际扣费完成"], {
    taskId,
    finalPrice: realPriceInYuan,
  });
  await redis.delete(`toonflowApi:billing:reqParams:${modelObj.taskICode}`);
  return { success: true, realPrice: realPriceInYuan };
};

// ============================================================
// 实际扣费计算函数（基于 AI response 返回的真实用量）
// ============================================================

/**
 * 文本实际扣费：区分 输入/输出/推理/缓存读/缓存写 token
 * - type 0 (按量)：分别计价，推理 token 按 outputPrice 计价，
 *   缓存读 token 享受 50% 折扣，缓存写 token 按 inputPrice 计价
 * - type 3 (阶梯)：用实际 token 匹配阶梯区间
 * - type 4 (规则)：将用量注入 params 进行规则匹配
 * - type 1 (按次)：固定价格
 */
function settleTextPrice(
  billing: BillintType,
  cachedRatio: { cacheRead: number; cacheWrite: number },
  response: any,
  reqParams?: Record<string, any>,
): number {
  const { type, billingData } = billing;
  switch (type) {
    case 0: {
      // 按量 token 计费：从 response 提取并精细区分各类 token
      const data = billingData as TokenType["billingData"];

      const { netInputTokens, outputTokens, reasoningTokens, cachedReadTokens, cachedWriteTokens } = extractTextUsage(response);
      logger.http.debug(
        ["文本", "按量计费"],
        `净输入token：${netInputTokens},输出token：${outputTokens},思考token：${reasoningTokens},缓存读token：${cachedReadTokens},缓存写token：${cachedWriteTokens},`,
      );

      const { cacheRead, cacheWrite } = cachedRatio;

      // 净输入 token（已扣除缓存读/写 token），按全价计费
      const inputCost = bignumber(netInputTokens).times(data.inputPrice);

      // 输出 token 扣除推理 token（reasoningTokens ⊆ outputTokens），避免重复计费
      const netOutputTokens = Math.max(outputTokens - reasoningTokens, 0);
      const outputCost = bignumber(netOutputTokens).times(data.outputPrice);

      // 推理 token 按 output 价格计价
      const reasoningCost = bignumber(reasoningTokens).times(data.outputPrice);

      // 缓存读取 token 享受输入价格折扣
      const cachedReadCost = bignumber(cachedReadTokens).times(data.inputPrice).times(cacheRead);

      // 缓存写入 token 按输入价格计价
      const cachedWriteCost = bignumber(cachedWriteTokens).times(data.inputPrice).times(cacheWrite);

      const rawTotal = inputCost.plus(outputCost).plus(reasoningCost).plus(cachedReadCost).plus(cachedWriteCost).dividedBy(1000000);

      return rawTotal.toNumber();
    }
    case 1: {
      // 按次计费
      const data = billingData as FixedType["billingData"];
      logger.http.debug(["文本", "按次计费"], `扣费价格:${data.fixedPrice}`);
      return data.fixedPrice;
    }
    case 3: {
      const tiers = billingData as StaircaseType["billingData"];
      const { inputTokens, netInputTokens, outputTokens, reasoningTokens, cachedReadTokens, cachedWriteTokens } = extractTextUsage(response);
      // netInputTokens 已在 extractTextUsage 中扣除所有缓存 token，无需再次减扣
      const paidInputTokens = netInputTokens;
      const paidOutputTokens = Math.max(outputTokens - reasoningTokens, 0);

      logger.http.debug(
        ["文本", "阶梯计费"],
        `总输入token：${inputTokens},净输入token：${netInputTokens},输出token：${outputTokens},思考token：${reasoningTokens},缓存读token：${cachedReadTokens},缓存写token：${cachedWriteTokens}`,
      );

      const { cacheRead, cacheWrite } = cachedRatio;
      let cost = bignumber(0);

      for (const tier of tiers?.steps ?? []) {
        // 统一转数字，防止字段为字符串
        const inputMin = Number(tier.inputMinTokens ?? 0);
        const inputMax = Number(tier.inputMaxTokens ?? Infinity);
        const outputMin = Number(tier.outputMinTokens ?? 0);
        const outputMax = Number(tier.outputMaxTokens ?? Infinity);

        const inputMatched = inputTokens >= inputMin && inputTokens <= inputMax;
        const outputMatched = outputTokens >= outputMin && outputTokens <= outputMax;

        if (inputMatched && outputMatched) {
          cost = cost
            .plus(bignumber(paidInputTokens).times(tier.inputPrice))
            .plus(bignumber(cachedReadTokens).times(tier.inputPrice).times(cacheRead))
            .plus(bignumber(cachedWriteTokens).times(tier.inputPrice).times(cacheWrite))
            .plus(bignumber(paidOutputTokens).times(tier.outputPrice))
            .plus(bignumber(reasoningTokens).times(tier.outputPrice));
        }
      }

      const costNum = cost.toNumber();
      const price = costNum >= 0 ? cost.dividedBy(1000000).toNumber() : 0.2;
      logger.http.debug(["文本", "阶梯计费"], `最终费用: ${price}`);

      return price;
    }

    case 4: {
      // 规则计费
      const rule = billingData as RuleType["billingData"];
      const result = calcBilling2(rule, reqParams, response);
      logger.http.debug(["文本", "规则计费"], `扣费价格:${result}`);
      return result?.total ? result.total : 0.2;
    }
    default:
      return 0.2;
  }
}

/**
 * 图片实际扣费：支持按次、按 token、规则计费
 */
function settleImagePrice(billing: BillintType, response: any, reqParams?: Record<string, any>): number {
  const { type, billingData } = billing;

  switch (type) {
    case 0: {
      // 按 token 计费（部分图片模型返回 token 用量）
      const { inputTokens } = extractImageUsage(response);
      logger.http.debug(["图片", "按量计费"], `实际token数:${inputTokens}`);
      if (inputTokens > 0) {
        const data = billingData as TokenType["billingData"];
        const priceInYuan = bignumber(inputTokens).times(data.inputPrice).dividedBy(1000000).toNumber();
        return priceInYuan;
      }
      return 5;
    }
    case 1: {
      // 按次计费：fixedPrice 是「每张图」的价格，需按上游真实返回的张数结算
      const data = billingData as FixedType["billingData"];
      const fixedPrice = Number(data?.fixedPrice);
      if (!Number.isFinite(fixedPrice) || fixedPrice <= 0) {
        logger.http.warn(["图片", "按次计费"], `fixedPrice 无效(${data?.fixedPrice})，按 0 计费`);
        return 0;
      }

      const { count, source } = resolveBilledImageCount(response, reqParams);
      if (source === "fallback") {
        // 取不到张数时按 1 张计费：上游成功返回至少有一张图，
        // 历史默认 5 张会让用户被按 5 张实扣，属于静默多扣。
        logger.http.warn(
          ["图片", "按次计费"],
          `未能解析图片张数，按 1 张计费（来源:${source}），response=${safeJson(response)}`,
        );
      }
      logger.http.debug(["图片", "按次计费"], `图片数量 ${count}（来源:${source}） 单张价格:${fixedPrice}`);
      const totalPriceInYuan = bignumber(fixedPrice).times(count).toNumber();
      return totalPriceInYuan;
    }
    case 4: {
      // 规则计费
      const rule = billingData as RuleType["billingData"];
      const result = calcBilling2(rule, reqParams, response);
      logger.http.debug(["图片", "规则计费"], `计算价格 ${result}`);

      return result?.total ? result.total : 5;
    }
    default:
      return 5;
  }
}

/**
 * 视频实际扣费：支持按次、按秒、按 token、规则计费
 */
function settleVideoPrice(billing: BillintType, response: any, reqParams?: Record<string, any>): number {
  const { type, billingData } = billing;
  const DEFAULT_PRICE = 20;

  switch (type) {
    case 0: {
      const { inputTokens } = extractVideoUsage(response);
      logger.http.debug(["视频", "按量计费"], `计算token ${inputTokens}`);
      if (inputTokens > 0) {
        const data = billingData as TokenType["billingData"];
        // 防御 inputPrice 为 undefined
        if (data.inputPrice === undefined || data.inputPrice === null) {
          logger.http.warn(["视频", "按量计费"], `inputPrice 为空，使用默认价格`);
          return DEFAULT_PRICE;
        }
        const priceInYuan = bignumber(inputTokens).times(data.inputPrice).dividedBy(1000000).toNumber();
        return priceInYuan;
      }
      return DEFAULT_PRICE;
    }
    case 1: {
      const data = billingData as FixedType["billingData"];
      logger.http.debug(["视频", "按次计费"], `价格 ${data}`);
      // 防御 fixedPrice 为 undefined
      if (data.fixedPrice === undefined || data.fixedPrice === null) {
        logger.http.warn(["视频", "按次计费"], `fixedPrice 为空，使用默认价格`);
        return DEFAULT_PRICE;
      }
      // return ceil(number(data.fixedPrice) as number) as number;
      return Number(data.fixedPrice);
    }
    case 2: {
      const data = billingData as DurationType["billingData"];
      const { durationSec } = extractVideoUsage(response);
      logger.http.debug(["视频", "按秒计费"], `实际秒数 ${durationSec}`);
      // 防御 fixedPrice 或 durationSec 为 undefined/0
      if (data.fixedPrice === undefined || data.fixedPrice === null) {
        logger.http.warn(["视频", "按秒计费"], `fixedPrice 为空，使用默认价格`);
        return DEFAULT_PRICE;
      }
      if (!durationSec) {
        logger.http.warn(["视频", "按秒计费"], `durationSec 为空，使用默认价格 response=${JSON.stringify(response)}`);
        return DEFAULT_PRICE;
      }
      return bignumber(data.fixedPrice).times(durationSec).toNumber();
    }
    case 4: {
      const rule = billingData as RuleType["billingData"];
      let result = calcBilling2(rule, reqParams, response);
      if (!result && reqParams) {
        const PRICE_PER_SECOND = 0.6;
        // 防御 reqParams.duration 为 undefined
        const duration = reqParams.duration ?? reqParams.parameters.duration;
        if (duration === undefined || duration === null) {
          logger.http.warn(["视频", "规则计费降级"], `reqParams.duration 为空，使用默认价格 reqParams=${JSON.stringify(reqParams)}`);
          return DEFAULT_PRICE;
        }
        const price = bignumber(PRICE_PER_SECOND).times(duration).toNumber();
        return price ? price : DEFAULT_PRICE;
      }
      logger.http.debug(["视频", "规则计费"], `实际价格 ${result?.total}`);
      return result?.total ? result.total : DEFAULT_PRICE;
    }
    default:
      return DEFAULT_PRICE;
  }
}

// ─── 从 AI 实际响应中提取用量（图片类型） ───
function extractImageUsage(response: any) {
  //   const raw: Record<string, any> = {};

  // 图片张数与结算口径保持一致（从上游响应里解析真实张数）
  const count = countImageResults(response) || 1;

  // 提取图片相关的计费参考字段
  const size = deepGet<string>(response, "size") ?? "";
  const quality = deepGet<string>(response, "quality") ?? deepGet<string>(response, "data[0].quality") ?? "standard";
  // 部分平台返回 usage
  const inputTokens = deepGet<number>(response, "prompt_tokens") ?? deepGet<number>(response, "input_tokens") ?? 0;
  const outputTokens = deepGet<number>(response, "completion_tokens") ?? deepGet<number>(response, "output_tokens") ?? 0;

  //   Object.assign(raw, {
  //     model: _.get(response, "model"),
  //     count,
  //     size,
  //     quality,
  //     style,
  //     width: parseDimension(size, 0),
  //     height: parseDimension(size, 1),
  //     input_tokens: inputTokens,
  //   });

  // 防止 usage 丢失导致白嫖：如果 token 字段都为 0，设置默认值
  const hasAnyToken = inputTokens > 0 || outputTokens > 0;

  return {
    count,
    inputTokens: hasAnyToken ? inputTokens : 10,
    outputTokens: hasAnyToken ? outputTokens : 10,
    quality,
    size,
  };
}

// ─── 从 AI 实际响应中提取用量（文本类型） ───
function extractTextUsage(response: any): {
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cachedReadTokens: number;
  cachedWriteTokens: number;
  totalTokens: number;
  /** 净输入 token（inputTokens - cachedReadTokens - cachedWriteTokens），避免重复计费 */
  netInputTokens: number;
  claudeCacheCreation5mTokens: number;
  claudeCacheCreation1hTokens: number;
} {
  const usage = deepGet(response, "usage") || response;
  const inputTokens = deepGet<number>(usage, "prompt_tokens") || deepGet<number>(usage, "input_tokens") || 0;
  const outputTokens = deepGet<number>(usage, "completion_tokens") || deepGet<number>(usage, "output_tokens") || 0;
  const totalTokens = deepGet<number>(usage, "total_tokens") || inputTokens + outputTokens;
  const reasoningTokens = deepGet<number>(usage, "reasoning_tokens") || 0;
  const cachedReadTokens = deepGet<number>(usage, "cached_tokens") || deepGet<number>(usage, "cache_read_input_tokens") || 0;
  const cachedWriteTokens = deepGet<number>(usage, "cache_creation_input_tokens") || deepGet<number>(usage, "cache_creation_tokens") || 0;

  //特殊情况 claude 5分钟写入和1小时写入
  const claudeCacheCreation5mTokens =
    deepGet<number>(usage, "claude_cache_creation_5_m_tokens") || deepGet<number>(usage, "ephemeral_5m_input_tokens") || 0;
  const claudeCacheCreation1hTokens =
    deepGet<number>(usage, "claude_cache_creation_1_h_tokens") || deepGet<number>(usage, "ephemeral_1h_input_tokens") || 0;

  const hasAnyToken =
    inputTokens > 0 ||
    outputTokens > 0 ||
    reasoningTokens > 0 ||
    cachedReadTokens > 0 ||
    cachedWriteTokens > 0 ||
    totalTokens > 0 ||
    claudeCacheCreation5mTokens > 0 ||
    claudeCacheCreation1hTokens > 0;

  //   Object.assign(raw, {
  //     model: _.get(response, "model"),
  //     finish_reason: _.get(response, "choices[0].finish_reason"),
  //     input_tokens: inputTokens,
  //     output_tokens: outputTokens,
  //     total_tokens: totalTokens,
  //     reasoning_tokens: reasoningTokens,
  //     cached_read_tokens: cachedReadTokens,
  //     cached_write_tokens: cachedWriteTokens,
  //     has_tool_calls: !!_.get(response, "choices[0].message.tool_calls.length"),
  //   });

  // 缓存 token 是 inputTokens 的子集，须从 inputTokens 中扣除，否则会重复计费
  // （在 inputCost 中全价计一次，cachedReadCost/cachedWriteCost 中折扣价再计一次）
  // Claude 的 ephemeral_5m/1h 是 cache_creation 的子细分，不额外扣除
  const netInputTokens = Math.max(inputTokens - cachedReadTokens - cachedWriteTokens, 0);

  return {
    inputTokens: hasAnyToken ? inputTokens : inputTokens || 10,
    outputTokens: hasAnyToken ? outputTokens : outputTokens || 10,
    reasoningTokens,
    cachedReadTokens,
    cachedWriteTokens,
    totalTokens: hasAnyToken ? totalTokens : totalTokens || 20,
    netInputTokens: hasAnyToken ? netInputTokens : netInputTokens || 10,
    claudeCacheCreation5mTokens,
    claudeCacheCreation1hTokens,
  };
}

// ─── 从 AI 实际响应中提取用量（视频类型） ───
function extractVideoUsage(response: any) {
  //   const raw: Record<string, any> = {};

  const durationSec =
    deepGet<string>(response, "duration") ??
    deepGet<string>(response, "duration_sec") ??
    deepGet<string>(response, "video.duration") ??
    deepGet<string>(response, "output.duration") ??
    0;
  const resolution = deepGet<string>(response, "resolution") ?? deepGet<string>(response, "video.resolution") ?? "";
  const videoSize = deepGet<string>(response, "size") ?? "";
  const inputTokens = deepGet<number>(response, "prompt_tokens") || deepGet<number>(response, "input_tokens") || 0;
  const outputTokens = deepGet<number>(response, "completion_tokens") || deepGet<number>(response, "output_tokens") || 0;
  //   Object.assign(raw, {
  //     model: _.get(response, "model"),
  //     duration_sec: durationSec,
  //     resolution,
  //     input_tokens: inputTokens,
  //   });

  const hasAnyToken = inputTokens > 0 || outputTokens > 0;

  return {
    durationSec: +durationSec,
    outputTokens: hasAnyToken ? outputTokens : 10,
    inputTokens: hasAnyToken ? inputTokens : 10,
    resolution,
    videoSize,
  };
}
