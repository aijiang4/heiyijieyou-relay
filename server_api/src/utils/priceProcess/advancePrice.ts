import knex from "@/utils/knex";
import _ from "lodash";
import { bignumber, ceil, number } from "mathjs";
import { countMessagesTokens, countTokens } from "./tokenCalculation";
import { preDeduction, actualPrice as actualDeduction, refundPreDeduction } from "./deduction";
import { ChatMessage, CreateChatCompletionRequest } from "types/chat";
import { logger } from "@/core/logger";
import redis from "@/utils/redis";
import { getModelBilling, calcBilling2, buildRecordObj, bnCeil, getUserModelDiscount, deepGet, pickTokenTier } from "./config";
import type { TokenType, BillintType, FixedType, DurationType, RuleType, ModelData, StaircaseType } from "./config";
import { resolveRequestedImageCount } from "./imageCount";

interface VideoRequest {
  model: string;
  prompt: string;
  images: string[];
  duration?: number | undefined;
  resolution?: string | undefined;
  metadata?: Record<string, any>;
}
interface ImageRequest {
  model: string;
  prompt: string;
  size: string;
  response_format?: string;
  image?: string;
  n?: number;
  metadata: Record<string, any>;
}

/**
 * 预扣费价格计算
 * @param modelObj  模型及用户信息
 * @param reqData   请求的 messages（文本场景）
 * @param reqParams 额外请求参数（图片的 n、视频的 duration、规则计费的自定义字段等）
 * @returns taskId  任务ID，后续实际扣费 / 退款时使用
 */
export default async (modelObj: ModelData, reqParams: CreateChatCompletionRequest | ImageRequest | VideoRequest | any) => {
  const config = await getModelBilling(modelObj.model, modelObj.supplierId);
  if (!config) return { success: false, errorMsg: "未找到该模型" };

  const { billing, modelType } = config;
  // 不落库请求参数：用 Redis 暂存（供回调/异步结算阶段取回，避免 settleActualPrice(reqParams) 传空导致规则计费无法命中）
  // 只存一份“可用于计费”的裁剪参数，避免缓存过大
  // - billingType 4（规则计费）：结算阶段必须拿到请求参数才能匹配规则
  // - 图片模型：结算阶段解析不出张数时，可退回按请求的 n 张计费
  const isRuleBilling = modelObj.billingType == 4;
  const needKeepReqParams = isRuleBilling || modelType === "image";
  if (needKeepReqParams) {
    try {
      // 裁剪 base64 大字段，只保留计费所需的参数
      const trimmedParams = trimBase64Fields(reqParams);
      await redis.set(`toonflowApi:billing:reqParams:${modelObj.taskICode}`, trimmedParams, "2h");
      if (isRuleBilling) reqParams = trimmedParams;
    } catch {}
  }
  try {
    let price = 0;
    if (modelType == "text") {
      price = calcTextPrice(billing, reqParams as CreateChatCompletionRequest);
    } else if (modelType == "image") {
      price = calcImagePrice(billing, reqParams as ImageRequest);
    } else if (modelType == "video") {
      price = calcVideoPrice(billing, reqParams as VideoRequest);
    }
    const discountRatio = await getUserModelDiscount(modelObj.userId, config.modelId);
    if (discountRatio !== 1) {
      price = bignumber(price).times(discountRatio).toNumber();
    }
    const recordObj = buildRecordObj(modelObj, modelType);

    const taskId = await preDeduction({ price: price, ...recordObj });
    return { success: true, taskId };
  } catch (e) {
    return { success: false, errorMsg: (e as any)?.message };
  }
};

//根据预扣费类型计算价格
function calcTextPrice(billing: BillintType, reqParams: CreateChatCompletionRequest): number {
  const { type, billingData } = billing;
  if (!billingData) throw new Error("模型价格未设置");

  switch (type) {
    case 0: {
      // 按量（token）计费
      const data = billingData as TokenType["billingData"];
      const inputTokens = countMessagesTokens(reqParams.messages, reqParams.model);
      //暂定 输出Token为 输入的1.5 倍
      const outputTokens = Math.ceil(inputTokens * 0.3);

      // ACT: 与结算阶段保持同一套阶梯规则（上游按总输入 token 分档时单价不同）
      const tier = pickTokenTier(data.tiers, inputTokens);
      const inputPrice = tier?.inputPrice ?? data.inputPrice;
      const outputPrice = tier?.outputPrice ?? data.outputPrice;

      const priceInYuan = bignumber(inputTokens).times(inputPrice).plus(bignumber(outputTokens).times(outputPrice)).dividedBy(1000000);

      logger.http.info(["预扣费", "文本", "token计费"], `输入Token:${inputTokens}，输出Token：${outputTokens}；价格：${priceInYuan}`);
      return priceInYuan.toNumber();
    }
    case 3: {
      const tiers = billingData as StaircaseType["billingData"];
      const inputTokens = countMessagesTokens(reqParams.messages, reqParams.model);
      //暂定 输出Token为 输入的1.5 倍
      const outputTokens = Math.ceil(inputTokens * 0.3);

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
          cost = cost.plus(bignumber(inputTokens).times(tier.inputPrice)).plus(bignumber(outputTokens).times(tier.outputPrice));
          break;
        }
      }
      const costNum = cost.toNumber();
      let priceInYuan: number;
      if (costNum >= 0) {
        priceInYuan = bnCeil(cost.dividedBy(1000000));
      } else {
        priceInYuan = 0.2;
      }
      logger.http.info(["预扣费", "文本", "阶梯计费"], `输入Token:${inputTokens}，输出Token：${outputTokens}；价格(元)：${priceInYuan}`);
      return priceInYuan;
    }
    default:
      logger.http.info(["预扣费", "文本", "未匹配到价格计算"], `采用默认扣费价格 0.2元积分`);
      //默认扣费 0.2元
      return 0.2;
  }
}
//根据预扣费类型计算价格
function calcImagePrice(billing: BillintType, reqParams: ImageRequest): number {
  const { type, billingData } = billing;
  if (!billingData) throw new Error("模型价格未设置");
  switch (type) {
    case 0: {
      // ACT: 图片模型按量计费：预扣发生在拿到上游真实 token 之前，只能按「比例 + 分辨率 + 质量」估算，
      // 结算时按真实 token 多退少补。估价表由模型配置 preDeductTable 提供（基准是上游自己的预扣价）。
      const data = billingData as TokenType["billingData"];
      const count = resolveRequestedImageCount(reqParams) || 1;
      const meta = (reqParams?.metadata ?? {}) as Record<string, any>;
      const rawSize = String(meta.resolution ?? (typeof reqParams?.size === "string" ? reqParams.size : "") ?? "").toLowerCase();
      const resolution = /^\d+(\.\d+)?k$/.test(rawSize) ? rawSize : "";
      const ratio = String(meta.aspectRatio ?? "").trim();
      const quality = String(meta.quality ?? "auto").trim().toLowerCase();
      const perImage = resolveImagePreDeduct(data, ratio, resolution, quality);
      // ACT: 动图按帧数放大预扣：上游动图按输出 token 计费，帧数越多真实成本越高，
      // 只按单张预扣会让结算补扣时把用户余额扣成负数；
      // 动图整片像素约为同档静态图的四分之一，故按帧数的四分之一估算。
      const frames = meta.output_format === "gif"
        ? Math.max(1, Math.round(Number(meta.frame_count) / 4) || 1)
        : 1;
      const priceInYuan = bignumber(perImage).times(count).times(frames).toNumber();
      logger.http.info(
        ["预扣费", "图片", "按量计费"],
        `图片数量：${count}；帧数：${frames}；比例：${ratio || "默认"}；分辨率：${resolution || "默认"}；质量：${quality}；单张预扣：${perImage}元；预扣价格(元)：${priceInYuan}`,
      );
      return priceInYuan;
    }
    case 1: {
      // 按次计费：fixedPrice 是「每张图」的价格，张数与结算阶段保持同一口径
      const data = billingData as FixedType["billingData"];
      const count = resolveRequestedImageCount(reqParams) || 1;
      const priceInYuan = bignumber(String(data.fixedPrice)).times(count).toNumber();
      logger.http.info(["预扣费", "图片", "按次计费"], `图片数量：${count}；价格(元)：${priceInYuan}`);
      return priceInYuan;
    }
    case 4: {
      const rule = billingData as RuleType["billingData"];
      const result = calcBilling2(rule, reqParams, undefined);
      if (result?.total) {
        logger.http.info(["预扣费", "图片", "规则计费"], `价格(元)：${result.total}`);
        return result.total;
      }
      logger.http.info(["预扣费", "图片", "未匹配到规则"], `采用默认扣费价格 0.5元`);
      return 0.5;
    }
    default:
      logger.http.info(["预扣费", "图片", "未匹配到价格计算"], `采用默认扣费价格 0.5元`);
      return 0.5;
  }
}
/**
 * 解析图片按量计费的单张预扣价（元/张）。
 * 优先按「比例 + 分辨率 + 质量」查精确价表；比例查不到时回退到该分辨率的最贵比例，
 * 再回退到按分辨率分档的旧表与默认值。
 */
function resolveImagePreDeduct(
  data: TokenType["billingData"],
  ratio: string,
  resolution: string,
  quality: string,
): number {
  const table = data.preDeductTable;
  if (table?.items && ratio) {
    const byQuality = table.items[ratio]?.[resolution];
    if (byQuality) {
      const v = byQuality[quality] ?? byQuality.auto ?? byQuality.max;
      if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
    }
  }
  if (table?.fallback) {
    const v = resolution ? table.fallback[resolution] : table.fallback["1k"];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  }
  const byResolution = data.preDeductByResolution ?? {};
  const fallback = byResolution[resolution] ?? data.preDeductDefault ?? 0.3;
  return Number(fallback);
}

//根据预扣费类型计算价格
function calcVideoPrice(billing: BillintType, reqParams: VideoRequest): number {
  const { type, billingData } = billing;
  if (!billingData) throw new Error("模型价格未设置");
  switch (type) {
    case 1: {
      const data = billingData as FixedType["billingData"];
      logger.http.info(["预扣费", "视频", "按次计费"], `价格(元)：${data.fixedPrice}`);
      return data.fixedPrice;
    }
    case 2: {
      // 按秒计费
      const data = billingData as DurationType["billingData"];
      const priceInYuan = bignumber(String(data.fixedPrice))
        .times(reqParams.duration ?? 0)
        .toNumber();
      logger.http.info(["预扣费", "视频", "按秒计费"], `秒数：${reqParams.duration}；价格(元)：${priceInYuan}`);
      return priceInYuan;
    }
    case 4: {
      const rule = billingData as RuleType["billingData"];
      const calcResult = calcBilling2(rule, reqParams, undefined);
      if (calcResult?.total) {
        logger.http.info(["预扣费", "视频", "规则计费"], `价格(元)：${calcResult.total}`);
        return calcResult.total;
      }
      // calcBilling2 未匹配到价格时，按分辨率兜底
      const duration = deepGet<number>(reqParams, "duration") ?? 15;
      const resolution = deepGet<string>(reqParams, "resolution") ?? "";
      const resLower = resolution.toLowerCase();
      let ratePerSecond: number;
      if (resLower.includes("480") || resLower.includes("540")) {
        ratePerSecond = 1;
      } else if (resLower.includes("720")) {
        ratePerSecond = 1.5;
      } else if (resLower.includes("1080")) {
        ratePerSecond = 3;
      } else {
        ratePerSecond = 1.5;
      }
      const priceBySecond = duration ? bignumber(String(ratePerSecond)).times(duration).toNumber() : 2;
      logger.http.info(
        ["预扣费", "视频", "规则计费-分辨率兜底"],
        `秒数：${duration}；分辨率：${resolution}；单价：${ratePerSecond}；价格(元)：${priceBySecond}`,
      );
      return priceBySecond;
    }
    //其他计费默认扣款
    default:
      logger.http.info(["预扣费", "视频", "默认计费"], `采用默认扣费价格 20元`);
      return 20;
  }
}

/** base64 前缀正则（data:image/xxx;base64, 或纯 base64 长串） */
const BASE64_RE = /^data:[^;]+;base64,/;
const MIN_BASE64_LEN = 256;

/**
 * 裁剪请求参数中所有 base64 大字段，只保留计费所需的元数据。
 * 按需浅拷贝：仅当某层级包含需要替换的值时才创建新对象，否则直接复用原引用，
 * 避免 JSON.parse(JSON.stringify()) 的序列化开销。
 */
function trimBase64Fields<T>(params: T): T {
  if (!params || typeof params !== "object") return params;
  return deepTrimBase64(params, 0) as T;
}

const MAX_DEPTH = 10;

/** 递归按需裁剪；只在发生变更时才创建新容器（COW 策略） */
function deepTrimBase64(value: any, depth: number): any {
  if (depth > MAX_DEPTH) return value;

  if (typeof value === "string") {
    return value.length > MIN_BASE64_LEN && isBase64Like(value) ? "[base64]" : value;
  }

  if (Array.isArray(value)) {
    let cloned: any[] | null = null;
    for (let i = 0; i < value.length; i++) {
      const trimmed = deepTrimBase64(value[i], depth + 1);
      if (trimmed !== value[i]) {
        if (!cloned) cloned = value.slice(); // 首次变更时浅拷贝
        cloned![i] = trimmed;
      }
    }
    return cloned ?? value;
  }

  if (value && typeof value === "object") {
    let cloned: Record<string, any> | null = null;
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const trimmed = deepTrimBase64(value[k], depth + 1);
      if (trimmed !== value[k]) {
        if (!cloned) cloned = { ...value }; // 首次变更时浅拷贝
        cloned![k] = trimmed;
      }
    }
    return cloned ?? value;
  }

  return value;
}

/** 判断字符串是否为 base64 数据（data URI 或长度超阈值的纯 base64 串） */
function isBase64Like(str: string): boolean {
  if (BASE64_RE.test(str)) return true;
  // 纯 base64 长串：只检测前 128 字符是否符合 base64 字符集，避免全串扫描
  return /^[A-Za-z0-9+/=]+$/.test(str.slice(0, 128));
}
