import deepGet from "./deepGet";

/**
 * 图片张数解析
 *
 * 背景：图片模型的「按次计费」里，fixedPrice 是**每张图**的价格，实际扣费必须按上游
 * 真实返回的图片张数结算。
 *
 * 回调体的形状是 { taskICode, instanceId, output, extractUrl }，图片数组在 output 内部，
 * 且各供应商层级不同（OpenAI 风格 data[]、本项目线上实际的 output.data.result.images[]），
 * 一张图也可能对应一条结果、或一条结果里带 url 数组。
 *
 * 历史上这里取不到数组就默认按 5 张结算，导致 1 张图被按 5 张实扣。
 * 本模块只做纯计算，不依赖数据库 / 网络，便于单测。
 */

/** 结果项里承载图片地址 / 图片内容的字段名（精确匹配，避免 thumbnail_url 之类被误计） */
const IMAGE_LEAF_KEYS = ["url", "image_url", "imageUrl", "image_urls", "b64_json", "b64Json", "base64", "uri"];

/** 元数据字段：递归时跳过，避免把 token 用量、任务元信息误当成图片 */
const IGNORED_KEYS = new Set([
  "usage",
  "usage_details",
  "input_tokens",
  "output_tokens",
  "total_tokens",
  "input_tokens_details",
  "output_tokens_details",
  "prompt_tokens",
  "completion_tokens",
  "reasoning_tokens",
  "cached_tokens",
  "cache_read_input_tokens",
  "cache_creation_input_tokens",
  "cost",
  "credits_cost",
  "id",
  "task_id",
  "taskId",
  "taskICode",
  "instanceId",
  "status",
  "progress",
  "created",
  "completed",
  "expires_at",
  "actual_time",
  "estimated_time",
  "code",
  "message",
  "error",
  "extractUrl",
  "prompt",
  "model",
  "size",
  "quality",
  "style",
]);

/**
 * 图片结果容器的候选路径，按优先级排列。
 * - 多段路径按层级精确匹配（deepGet 对含 "." 的 key 逐段取）
 * - 单段路径会做深度查找，可自动穿透 output 这类包装层
 */
const IMAGE_CONTAINER_PATHS = [
  // 线上实际结构：output.data.result.images[]
  "output.data.result.images",
  "output.data.result.image_urls",
  "output.data.result.urls",
  "output.data.result.data",
  "output.data.result.output",
  "output.data.result.content",
  "output.data.result",
  "output.data.images",
  "output.data.urls",
  "output.data.data",
  "output.data.output",
  "output.data",
  "output.result.images",
  "output.result.urls",
  "output.result.data",
  "output.result.output",
  "output.result",
  "output.images",
  "output.urls",
  "output.data",
  "output.output",
  "output.content",
  "output.image_urls",
  "output",
  // 直接就是上游响应的情况
  "data.result.images",
  "data.result.urls",
  "data.result.data",
  "data.result",
  "data.images",
  "data.urls",
  "data.data",
  "data.output",
  "data.content",
  "data.image_urls",
  "data",
  "images",
  "image_urls",
  "urls",
  "content",
  "result.images",
  "result.urls",
  "result.data",
  "result.content",
  "result",
];

const MAX_DEPTH = 8;

/**
 * 统计节点里的图片张数。
 * - 数组：逐项累加
 * - 对象：优先识别 url / b64_json 等叶子字段；识别不到再向下递归
 */
function countImageUrls(node: any, depth: number): number {
  if (depth > MAX_DEPTH) return 0;
  if (node == null) return 0;
  if (typeof node === "string") return 0;
  if (typeof node !== "object") return 0;

  if (Array.isArray(node)) {
    let total = 0;
    for (const item of node) {
      // 裸字符串元素即一张图片（部分供应商直接返回 url 数组）
      if (typeof item === "string") {
        if (item) total += 1;
        continue;
      }
      total += countImageUrls(item, depth + 1);
    }
    return total;
  }

  // 优先识别叶子字段（一个结果项里可能带 url 数组）
  let total = 0;
  for (const key of IMAGE_LEAF_KEYS) {
    const value = (node as Record<string, any>)[key];
    if (value == null) continue;
    if (typeof value === "string") {
      if (value) total += 1;
      continue;
    }
    if (Array.isArray(value)) {
      total += value.filter((v) => typeof v === "string" && v).length;
      continue;
    }
    if (typeof value === "object") {
      total += countImageUrls(value, depth + 1);
    }
  }
  if (total > 0) return total;

  // 没有叶子字段 → 继续向下找
  for (const [key, value] of Object.entries(node)) {
    if (IGNORED_KEYS.has(key)) continue;
    total += countImageUrls(value, depth + 1);
  }
  return total;
}

/**
 * 从上游响应里解析图片张数。
 * @returns 图片张数，解析不到时返回 0
 */
export function countImageResults(response: any): number {
  if (!response || typeof response !== "object") return 0;
  for (const path of IMAGE_CONTAINER_PATHS) {
    const container = deepGet<any>(response, path);
    if (container === undefined || container === null) continue;
    const count = countImageUrls(container, 0);
    if (count > 0) return count;
  }
  return 0;
}

/**
 * 从请求参数里解析「请求了几张图」。
 * 兼容 n 在顶层、metadata 内、以及规则计费的 { reqBody, submitBody } 包装结构。
 * @returns 张数，取不到时返回 0
 */
export function resolveRequestedImageCount(reqParams: any): number {
  if (!reqParams || typeof reqParams !== "object") return 0;
  const candidates = [
    deepGet<any>(reqParams, "n"),
    deepGet<any>(reqParams, "metadata.n"),
    deepGet<any>(reqParams, "reqBody.n"),
    deepGet<any>(reqParams, "reqBody.metadata.n"),
    deepGet<any>(reqParams, "submitBody.n"),
    deepGet<any>(reqParams, "submitBody.metadata.n"),
  ];
  for (const candidate of candidates) {
    const num = Number(candidate);
    if (Number.isFinite(num) && num > 0) return Math.floor(num);
  }
  return 0;
}

export interface BilledImageCount {
  /** 实际结算的张数 */
  count: number;
  /** 张数来源：response=上游返回解析；request=请求参数 n；fallback=兜底按 1 张 */
  source: "response" | "request" | "fallback";
}

/**
 * 解析本次实际应结算的图片张数。
 *
 * 优先级：上游真实返回 → 请求参数 n → 兜底 1 张。
 * 兜底取 1 而不是历史默认的 5：宁可少扣也不静默多扣，且上游成功返回时至少有一张图。
 */
export function resolveBilledImageCount(response: any, reqParams?: any): BilledImageCount {
  const fromResponse = countImageResults(response);
  if (fromResponse > 0) return { count: fromResponse, source: "response" };

  const fromRequest = resolveRequestedImageCount(reqParams);
  if (fromRequest > 0) return { count: fromRequest, source: "request" };

  return { count: 1, source: "fallback" };
}
