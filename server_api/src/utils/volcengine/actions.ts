import type { AxiosResponse } from "axios";
import { createRequest } from "./signer";

// ======================== Action 定义 ========================

/** 所有支持的 Action */
export const allActions = [
  "CreateAssetGroup",
  "CreateAsset",
  "ListAssetGroups",
  "ListAssets",
  "GetAsset",
  "GetAssetGroup",
  "UpdateAssetGroup",
  "UpdateAsset",
  "DeleteAsset",
  "DeleteAssetGroup",
] as const;

export type ActionName = (typeof allActions)[number];

/** 生成的 API 对象类型 */
export type VolcApi = Record<ActionName, (body: Record<string, unknown>) => Promise<AxiosResponse>>;

// ======================== 注册 ========================

/** 签名请求函数签名 */
export type VolcRequest = (action: string, body: Record<string, unknown>) => Promise<AxiosResponse>;

/**
 * 根据 allActions 自动生成具名 API 对象
 * @param request - 签名请求函数（由 signer 的 createRequest 产出）
 */

function createApi(request: VolcRequest): VolcApi {
  const api = {} as VolcApi;
  for (const action of allActions) {
    api[action] = (body: Record<string, unknown>) => request(action, body);
  }
  return api;
}

export default createApi(createRequest());
