import axios, { AxiosResponse, Method } from "axios";
import * as crypto from "crypto";

// ======================== 类型定义 ========================

/** 火山引擎服务配置 */
export interface VolcConfig {
  /** 服务名称，默认 "ark" */
  service?: string;
  /** API 版本，默认 "2024-01-01" */
  version?: string;
  /** 区域，默认 "cn-beijing" */
  region?: string;
  /** 主机地址，默认 "ark.cn-beijing.volcengineapi.com" */
  host?: string;
  /** Access Key，默认读取环境变量 VOLC_ACCESS_KEY */
  ak?: string;
  /** Secret Key，默认读取环境变量 VOLC_SECRET_KEY */
  sk?: string;
  //请求地址
  url?: string;
}

/** 签名后的请求函数类型 */
export type VolcRequest = (action: string, body: Record<string, unknown>, method?: Method, header?: Record<string, string>) => Promise<AxiosResponse>;

// ======================== 内部常量 ========================

const CONTENT_TYPE = "application/json";
const SIGNED_HEADERS = "content-type;host;x-content-sha256;x-date";
const PATH = "/";
const TIMEOUT = 120_000;

// ======================== 工厂函数 ========================

/**
 * 创建火山引擎 HMAC-SHA256 签名请求函数
 * @param config - 服务配置，可按需覆盖 service/version/region/host/ak/sk
 *
 * @example
 * const request = createRequest({ service: "iam", host: "iam.volcengineapi.com" });
 * const res = await request("ListUsers", { Limit: 10 });
 */
export function createRequest(config: VolcConfig = {}): VolcRequest {
  const {
    service = "ark",
    version = "2024-01-01",
    region = "cn-beijing",
    host = "ark.cn-beijing.volcengineapi.com",
    url = "ark.cn-beijing.volcengineapi.com",
    ak = process.env.VOLC_ACCESS_KEY || "",
    sk = process.env.VOLC_SECRET_KEY || "",
  } = config;

  /** 签名密钥派生 */
  function deriveSigningKey(shortDate: string): Buffer {
    const kDate = crypto.createHmac("sha256", sk).update(shortDate).digest();
    const kRegion = crypto.createHmac("sha256", kDate).update(region).digest();
    const kService = crypto.createHmac("sha256", kRegion).update(service).digest();
    return crypto.createHmac("sha256", kService).update("request").digest();
  }

  return async function request(
    action: string,
    body: Record<string, unknown>,
    method: Method = "POST",
    header: Record<string, string> = {},
  ): Promise<AxiosResponse> {
    const bodyStr = JSON.stringify(body);

    // 查询参数（按 key 排序）
    const sortedQuery = Object.fromEntries(Object.entries({ Action: action, Version: version }).sort(([a], [b]) => a.localeCompare(b)));

    // 时间戳 & 内容哈希
    const date = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "Z");
    const shortDate = date.slice(0, 8);
    const xContentSha256 = crypto.createHash("sha256").update(bodyStr).digest("hex");

    // 规范化请求字符串
    const queryString = new URLSearchParams(sortedQuery).toString();
    const canonicalRequest = [
      method,
      PATH,
      queryString,
      `content-type:${CONTENT_TYPE}`,
      `host:${host}`,
      `x-content-sha256:${xContentSha256}`,
      `x-date:${date}`,
      "",
      SIGNED_HEADERS,
      xContentSha256,
    ].join("\n");

    const hashedCanonicalRequest = crypto.createHash("sha256").update(canonicalRequest).digest("hex");

    const credentialScope = `${shortDate}/${region}/${service}/request`;
    const stringToSign = `HMAC-SHA256\n${date}\n${credentialScope}\n${hashedCanonicalRequest}`;

    // 计算签名
    const signingKey = deriveSigningKey(shortDate);
    const signature = crypto.createHmac("sha256", signingKey).update(stringToSign).digest("hex");

    // 组装请求头
    const authorization = `HMAC-SHA256 Credential=${ak}/${credentialScope}, SignedHeaders=${SIGNED_HEADERS}, Signature=${signature}`;

    const headers: Record<string, string> = {
      Host: host,
      "X-Content-Sha256": xContentSha256,
      "X-Date": date,
      "Content-Type": CONTENT_TYPE,
      Authorization: authorization,
      ...header,
    };

    return axios.request({
      method,
      url: `https://${url}${PATH}?${queryString}`,
      headers,
      data: bodyStr,
      timeout: TIMEOUT,
    });
  };
}
