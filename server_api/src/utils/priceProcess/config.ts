import knex from "../knex";
import _ from "lodash";
import { bignumber } from "mathjs";
//按次计费
export type FixedType = {
  type: 1;
  billingData: {
    fixedPrice: number;
  };
};
//按量计费
export type TokenType = {
  type: 0;
  billingData: {
    inputPrice: number;
    outputPrice: number;
  };
};
// 按秒计费
export type DurationType = {
  type: 2;
  billingData: {
    fixedPrice: number;
  };
};
// 阶梯计费
export type StaircaseType = {
  type: 3;
  billingData: {
    steps: {
      inputMinTokens: number;
      inputMaxTokens: number;
      outputMinTokens: number;
      outputMaxTokens: number;
      inputPrice: number;
      outputPrice: number;
    }[];
  };
};
// export const YUAN_TO_POINTS_RATIO = 10000;
type Op = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "not_in" | "exists" | "contains" | "not_contains";
interface Condition {
  field: string; // 参数中的字段名
  op: Op; // 操作符
  value: any; // 比较值
  /**
   * 字段来源：
   * - request: 从请求参数(reqParams)取值
   * - response: 从模型响应(response)取值
   * - auto/undefined: 兼容旧配置；优先 response，fallback 到 request
   */
  source?: "request" | "response" | "auto";
}
interface Plan {
  description?: string;
  conditions: Condition[];
  price: number;
}
/**
 * ============================================================
 * 通用计费 JSON 配置
 * ============================================================
 *
 * 核心思路：
 *   每个 plan 里的 conditions 是一组匹配规则
 *   传入的参数会逐条与 conditions 比对
 *   全部匹配则命中该 plan，取 price 字段计费
 *
 * ============================================================
 * condition 支持的匹配操作符：
 * +------------+----------------------------------------------+
 * | 操作符     | 说明                                         |
 * +------------+----------------------------------------------+
 * | eq         | 等于：字段值 === 给定值                       |
 * | neq        | 不等于：字段值 !== 给定值                     |
 * | gt         | 大于：字段值 > 给定值                         |
 * | gte        | 大于等于：字段值 >= 给定值                    |
 * | lt         | 小于：字段值 < 给定值                         |
 * | lte        | 小于等于：字段值 <= 给定值                    |
 * | in         | 包含在数组中：给定数组.includes(字段值)        |
 * | not_in     | 不在数组中：!给定数组.includes(字段值)         |
 * | exists     | 字段是否存在：true=必须存在 false=必须不存在   |
 * | contains   | 数组字段中是否包含给定值：字段数组.includes(值) |
 * +------------+----------------------------------------------+
 *
 * multiply_by：也可在 plan 里自定义乘数字段名，覆盖默认行为
 */
// 额外计费项（叠加在规则计费 plan 匹配结果之上）
export interface ExtraCharge {
  /** 计费字段路径（如 "content"），支持点号嵌套路径 */
  field: string;
  /** 字段来源，默认 auto（优先 response 再 request） */
  source?: "request" | "response" | "auto";
  /** 单价 */
  unitPrice: number;
  /** 除数（用于单位换算，如每百万定价时除以 1000000），默认 1 */
  divisor?: number;
  /**
   * 计算方法：
   * - count: 取数组长度
   * - count_per_item: 按 filterField/filterOp/filterValue 筛选后计数
   * - value: 直接取字段值（数字）
   * 默认 count
   */
  calcMethod?: "count" | "count_per_item" | "value";
  /** 筛选用的子字段名（calcMethod=count_per_item 时必填） */
  filterField?: string;
  /** 筛选操作符 */
  filterOp?: "eq" | "contains" | "in";
  /** 筛选值 */
  filterValue?: any;
}

// 规则计费
export type RuleType = {
  type: 4;
  billingData: {
    description?: string;
    multiply_by: string | null; // 乘以哪个传入字段
    multiply_divisor?: number; // 除数
    plans: Plan[];
    /** 额外叠加计费（如每张图片加 0.03 元） */
    extra?: ExtraCharge[];
  };
};
export type BillintType = FixedType | TokenType | DurationType | StaircaseType | RuleType;
interface BillingResult {
  model_id: string;
  matched_plan: string | undefined;
  multiplier: number;
  total: number;
}

export interface ModelData {
  model: string;
  supplierId: number;
  keyId: number;
  taskICode: string;
  userId: number;
  prompt?: string;
  billingType: number;
}

/** 用 mathjs 精确计算后向上取整到整数（0.1 → 1，1.1 → 2） */
/** 创建高精度 BigNumber */
function bn(value: number | string) {
  return bignumber(value);
}
/** 向上取整到整数（0.1 → 1，1.1 → 2），接受 BigNumber / Decimal 实例 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function bnCeil(value: any): number {
  return Math.ceil(typeof value?.toNumber === "function" ? value.toNumber() : Number(value));
}

// ─── 获取模型计费配置 ───
async function getModelBilling(model: string, supplierId: number) {
  const modelData = await knex("t_model").where("codeName", model).where("supplierId", supplierId).first();
  if (!modelData?.billingData) return null;
  let billingData = typeof modelData.billingData === "string" ? JSON.parse(modelData.billingData) : modelData.billingData;
  // 兼容 billingData 中嵌套 ruleText 字符串的情况
  if (billingData.ruleText) {
    billingData = typeof billingData.ruleText === "string" ? JSON.parse(billingData.ruleText) : billingData.ruleText;
  }
  return {
    billing: {
      type: modelData.billingType!,
      billingData,
    } as BillintType,
    modelType: modelData.type as "text" | "image" | "video",
    modelId: modelData.id as number,
  };
}

// ─── 查询用户对指定模型的分组折扣系数 ───
// 若用户的 modelDiscount 列表包含该模型 ID，则返回 discount 字段值，否则返回 1（不打折）
async function getUserModelDiscount(userId: number, modelId: number): Promise<number> {
  if (!userId || !modelId) return 1;
  const userData = await knex("t_user").where("id", userId).select("discount", "modelDiscount").first();
  if (!userData?.discount || !userData?.modelDiscount) return 1;
  let modelIds: number[];
  try {
    const parsed = JSON.parse(userData.modelDiscount);
    modelIds = Array.isArray(parsed) ? parsed.map(Number) : [];
  } catch {
    return 1;
  }
  if (!modelIds.includes(modelId)) return 1;
  return userData.discount;
}

// 规则计费：同时支持 request/response 两套参数源
function calcBilling2(
  config: RuleType["billingData"],
  requestParams: Record<string, any> | undefined,
  responseParams: Record<string, any> | undefined,
): BillingResult | null {
  if (!config?.plans || !Array.isArray(config.plans)) return null;

  let plan = config.plans.find((p) => matchPlan(p, requestParams, responseParams));

  if (!plan) return null;

  // multiplier 字段：优先从 response 取，fallback 到 request（保持与 Condition auto 一致）
  const get = (...paths: string[]) => {
    for (const path of paths) {
      const v1 = deepGet<any>(responseParams ?? {}, path);
      if (v1 !== undefined) return v1;
      const v2 = resolveSourceValue("request", path, requestParams, undefined);
      if (v2 !== undefined) return v2;
    }
    return undefined;
  };

  // const isPreDeduction = !responseParams || Object.keys(responseParams).length === 0;

  // // 🔧 如果是预扣费场景，直接返回固定金额，不进行规则计算
  // if (isPreDeduction) {
  //   const defaultPrice = 2; // 默认预扣 2 元
  //
  //   return {
  //     model_id: "",
  //     matched_plan: "预扣费默认金额",
  //     multiplier: 1,
  //     total: defaultPrice,
  //   };
  // }

  let rawValue: number | undefined = undefined;

  if (config.multiply_by) {
    let val = get(config.multiply_by);

    if (val !== undefined) {
      rawValue = Number(val);
    } else {
      return null;
    }
  }

  let multiplier = 1;
  if (rawValue !== undefined) {
    multiplier = rawValue;
    // 只有当配置了 multiply_divisor 且不为 0 时，才应用除法
    if (config.multiply_divisor && config.multiply_divisor !== 0 && config.multiply_divisor !== 1) {
      multiplier = multiplier / config.multiply_divisor;
    }
  }
  const baseTotal = bn(plan.price).times(multiplier).toNumber();

  // 额外附加计费（如每张图片 +0.03 元）
  const extraTotal = calcExtraCharges(config.extra, requestParams, responseParams);

  const total = baseTotal + extraTotal;

  return {
    model_id: get("model_id") ?? "",
    matched_plan: plan.description,
    multiplier: Math.round(multiplier * 1e6) / 1e6,
    total,
  };
}

/**
 * 计算额外叠加费用（independent of plan matching）
 * 示例配置：每张图片加 0.03 元
 * { field: "content", source: "request", calcMethod: "count_per_item",
 *   filterField: "type", filterOp: "eq", filterValue: "image_url", unitPrice: 0.03 }
 */
function calcExtraCharges(
  extras: ExtraCharge[] | undefined,
  requestParams: Record<string, any> | undefined,
  responseParams: Record<string, any> | undefined,
): number {
  if (!extras || !Array.isArray(extras) || extras.length === 0) return 0;

  let extraTotal = 0;

  for (const extra of extras) {
    let raw: any;

    if (extra.source === "request") {
      raw = resolveSourceValue("request", extra.field, requestParams, undefined);
    } else {
      const sourceObj = extra.source === "response" ? (responseParams ?? {}) : (responseParams ?? requestParams ?? {});
      raw = deepGet<any>(sourceObj, extra.field);
    }

    if (raw === undefined || raw === null) {
      // auto 模式：sourceObj 取不到时 fallback 到另一侧
      if (extra.source === "auto" || extra.source === undefined) {
        const fallbackObj = responseParams ? requestParams : undefined;
        if (fallbackObj) {
          const fallbackRaw = deepGet<any>(fallbackObj, extra.field);
          if (fallbackRaw !== undefined && fallbackRaw !== null) {
            extraTotal += computeExtraCharge(extra, fallbackRaw);
            continue;
          }
        }
      }
      continue;
    }

    extraTotal += computeExtraCharge(extra, raw);
  }

  return extraTotal;
}

/** 根据 calcMethod 计算单条额外费用 */
function computeExtraCharge(extra: ExtraCharge, raw: any): number {
  const { calcMethod = "count", unitPrice, divisor = 1, filterField, filterOp, filterValue } = extra;

  let quantity = 0;

  switch (calcMethod) {
    case "count":
      quantity = Array.isArray(raw) ? raw.length : 0;
      break;
    case "count_per_item":
      if (Array.isArray(raw) && filterField && filterOp && filterValue !== undefined) {
        const filterValues = Array.isArray(filterValue) ? filterValue : [filterValue];
        quantity = raw.filter((item) => {
          const v = typeof item === "object" && item !== null ? (item as any)[filterField] : undefined;
          switch (filterOp) {
            case "eq":
              return v === filterValue;
            case "contains":
              return Array.isArray(v) ? v.includes(filterValue) : String(v).includes(String(filterValue));
            case "in":
              return filterValues.includes(v);
            default:
              return false;
          }
        }).length;
      }
      break;
    case "value":
      quantity = Number(raw) || 0;
      break;
  }

  if (quantity <= 0) return 0;

  const effectiveDivisor = divisor && divisor !== 0 ? divisor : 1;
  return quantity * (unitPrice / effectiveDivisor);
}

// ─── 解析 source 对应的字段值 ───
// 当 source === "request" 且 reqBody 为 { reqBody, submitBody } 嵌套结构时，
// 优先从 submitBody 取值，为 null/undefined 则 fallback 到 reqBody
function resolveSourceValue(
  source: Condition["source"],
  field: string,
  reqBody: Record<string, any> | undefined,
  responseData: Record<string, any> | undefined,
): any {
  if (source === "request") {
    if (reqBody && (reqBody.submitBody !== undefined || reqBody.reqBody !== undefined)) {
      const submitVal = deepGet<any>(reqBody.submitBody, field);
      if (submitVal !== undefined && submitVal !== null) return submitVal;
      return deepGet<any>(reqBody.reqBody, field);
    }
    return deepGet<any>(reqBody ?? responseData ?? {}, field);
  }
  if (source === "response") {
    return deepGet<any>(responseData ?? {}, field);
  }
  // auto/undefined: 优先 response，fallback 到 request（同样支持嵌套结构）
  const resVal = deepGet<any>(responseData ?? {}, field);
  if (resVal !== undefined) return resVal;
  if (reqBody && (reqBody.submitBody !== undefined || reqBody.reqBody !== undefined)) {
    const submitVal = deepGet<any>(reqBody.submitBody, field);
    if (submitVal !== undefined && submitVal !== null) return submitVal;
    return deepGet<any>(reqBody.reqBody, field);
  }
  return deepGet<any>(reqBody ?? {}, field);
}

// ─── 匹配 plan：所有 conditions 都满足 ───
function matchPlan(c: Plan, reqBody?: Record<string, any>, responseData?: Record<string, any>): boolean {
  const plan = c;

  if (!plan?.conditions) return false;

  return plan.conditions.every((cond) => matchCondition(cond, reqBody, responseData));
}
// ============================================================
// 通用匹配引擎（不依赖任何 pricing_type 硬编码）
// ============================================================

// ─── 单条 condition 匹配 ───
function matchCondition(cond: Condition, reqBody?: Record<string, any>, responseData?: Record<string, any>): boolean {
  let val = resolveSourceValue(cond.source, cond.field, reqBody, responseData);

  // 若 field 指向数组子项字段（如 content.type），但 params.content 可能是数组/对象，两种都兼容
  // 例：
  // - content: [{type:"video"},{type:"text"}] => val = ["video","text"]
  // - content: {type:"video"}             => val = "video"
  if (val === undefined && cond.field.includes(".")) {
    const dotIdx = cond.field.indexOf(".");
    const parentKey = cond.field.slice(0, dotIdx);
    const childKey = cond.field.slice(dotIdx + 1);
    let parentVal = resolveSourceValue(cond.source, parentKey, reqBody, responseData);
    if (Array.isArray(parentVal)) {
      val = parentVal.map((item) => deepGet<any>(item, childKey));
    } else if (parentVal && typeof parentVal === "object") {
      val = deepGet<any>(parentVal, childKey);
    }
  }

  // 将 value 统一为数组，方便 in/not_in 处理字符串或数组
  const valueArr = Array.isArray(cond.value) ? cond.value : [cond.value];

  switch (cond.op) {
    case "eq":
      return val === cond.value;
    case "neq":
      return val !== cond.value;
    case "gt":
      return val > cond.value;
    case "gte":
      return val >= cond.value;
    case "lt":
      return val < cond.value;
    case "lte":
      return val <= cond.value;
    case "in":
      // val 可能是数组（多值），任意一个命中即可
      if (Array.isArray(val)) return val.some((v) => valueArr.includes(v));
      return valueArr.includes(val);
    case "not_in":
      // val 可能是数组（多值），全部不命中才算 not_in
      if (Array.isArray(val)) return val.every((v) => !valueArr.includes(v));
      return !valueArr.includes(val);
    case "exists":
      return cond.value ? val !== undefined && val !== null : val === undefined || val === null;
    case "contains":
      // 支持：数组 / 字符串 / 数组对象(如 [{type:"video"}])
      if (Array.isArray(val)) {
        return val.some((v) => {
          if (v === cond.value) return true;
          // 若 v 是对象（来自数组对象），尝试对常见字段做包含判断
          if (v && typeof v === "object") {
            const t = (v as any).type;
            if (t === cond.value) return true;
          }
          return false;
        });
      }
      if (typeof val === "string") return val.includes(String(cond.value));
      return false;
    case "not_contains":
      if (Array.isArray(val)) {
        return !val.some((v) => {
          if (v === cond.value) return true;
          if (v && typeof v === "object") {
            const t = (v as any).type;
            if (t === cond.value) return true;
          }
          return false;
        });
      }
      if (typeof val === "string") return !val.includes(String(cond.value));
      return false;
    default:
      return false;
  }
}

// 查找嵌套关系下的指定字段
function deepGet<T = unknown>(obj: object, key: string): T | undefined {
  if (typeof key !== "string") return undefined;
  key = key.trim();
  // 优先支持路径解析（如 "content.type" → obj.content.type）
  if (key.includes(".")) {
    const parts = key.split(".");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let cur: any = obj;
    for (const part of parts) {
      if (cur == null || typeof cur !== "object") return undefined;
      // 注意：这里不对数组做 map 展开，保持“路径取值”的直觉语义
      // 如需从数组子项取值，应由 matchCondition 的父级数组兼容逻辑处理
      cur = cur[part];
    }
    return cur as T;
  }
  // 普通 key：先取顶层，取不到再深度递归
  if (key in (obj as Record<string, any>)) {
    return (obj as Record<string, any>)[key] as T;
  }
  return _.reduce<object, T | undefined>(
    obj,
    (result, val) => {
      if (result !== undefined) return result;
      if (_.isObject(val) && !Array.isArray(val)) return deepGet<T>(val as object, key);
      return undefined;
    },
    undefined,
  );
}

// ─── 构建记录对象 ───
function buildRecordObj(modelObj: ModelData, modelType: "text" | "image" | "video") {
  return {
    keyId: modelObj.keyId,
    taskICode: modelObj.taskICode,
    userId: modelObj.userId,
    modelName: modelObj.model,
    supplierId: modelObj.supplierId,
    type: modelType,
    prompt: modelObj.prompt,
  };
}

export { getModelBilling, calcBilling2, buildRecordObj, bnCeil, deepGet, getUserModelDiscount };
