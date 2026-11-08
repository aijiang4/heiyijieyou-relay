export interface ApiResponse {
  code: number;
  data: any;
  message: string;
}

// 成功回调
export function success<T>(data: T | null = null, message: string = "成功"): ApiResponse {
  return {
    code: 200,
    data,
    message,
  };
}

// 客户端错误响应
export function error<T>(message: string = "", data: T | null = null): ApiResponse {
  return {
    code: 400,
    data,
    message,
  };
}

/**
 * OpenAI 兼容的错误体。
 *
 * ACT: 客户端 SDK（pi-ai 等）会把「不像 OpenAI 的 4xx 响应体」当成上下文溢出，
 * 进而去触发上下文压缩并报「Context overflow recovery failed」——
 * 实际上只是余额不足这类普通业务错误。这里统一输出
 * `{ error: { message, type, param, code } }`，同时保留顶层 code / message / data，
 * 让还在按中转站自有形状解析的旧客户端继续工作。
 *
 * @param message 面向用户的错误描述
 * @param status HTTP 状态码，用于推断 error.type
 */
export function openAIError(message: string = "", status = 400): {
  error: { message: string; type: string; param: null; code: null };
  code: number;
  message: string;
  data: null;
} {
  let type = "invalid_request_error";
  if (status === 401) type = "authentication_error";
  else if (status === 403) type = "permission_error";
  else if (status === 404) type = "not_found_error";
  else if (status === 429) type = "rate_limit_error";
  else if (status >= 500) type = "server_error";
  else if (/余额|额度|quota|credit/i.test(message)) type = "insufficient_quota";
  return {
    error: { message, type, param: null, code: null },
    code: status,
    message,
    data: null,
  };
}
