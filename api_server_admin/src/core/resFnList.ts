// 统一响应类型
export interface ApiResponse {
  code: number;
  data: any;
  message: string;
  id: string | null;
}

// 成功回调
export function success<T>(data: T | null = null, message: string = "成功"): ApiResponse {
  return {
    code: 200,
    data,
    message,
    id: null,
  };
}

// 客户端错误响应
export function error<T>(message: string = "", data: T | null = null): ApiResponse {
  return {
    code: 400,
    data,
    message,
    id: null,
  };
}

// 客户端无法解析请求实体
export function errorBody<T>(message: string = "参数错误", data: T | null = null): ApiResponse {
  return {
    code: 422,
    data,
    message,
    id: null,
  };
}

// 服务器错误响应
export function serverError<T>(data: T | null = null): ApiResponse {
  return {
    code: 500,
    data,
    message: "服务器错误",
    id: null,
  };
}

// 路径不存在
export function pathError<T>(data: T | null = null): ApiResponse {
  return {
    code: 404,
    data,
    message: "服务器错误",
    id: null,
  };
}

// 用户信息错误响应
export function tokenError<T>(data: T | null = null): ApiResponse {
  return {
    code: 401,
    data,
    message: "用户信息错误",
    id: null,
  };
}

// 账号被封禁响应
export function accountBanned<T>(data: T | null = null): ApiResponse {
  return {
    code: 403,
    data,
    message: "账号已被封禁，详情请联系客服",
    id: null,
  };
}

// 账号异地登录响应
export function SDL<T>(data: T | null = null): ApiResponse {
  return {
    code: 409,
    data,
    message: "账号在其他地方被登录",
    id: null,
  };
}

// 身份验证错误响应
export function signError<T>(data: T | null = null): ApiResponse {
  return {
    code: 4444,
    data,
    message: "非法请求",
    id: null,
  };
}

// 账号异地登录响应
export function ssoError<T>(data: T | null = null): ApiResponse {
  return {
    code: 409,
    data,
    message: "账号在其他地方被登录",
    id: null,
  };
}

// 频繁请求错误响应
export function rateLimitError<T>(data: T | null = null): ApiResponse {
  return {
    code: 429,
    data,
    message: "频繁请求",
    id: null,
  };
}

// 请求过载错误响应
export function serverOverload<T>(data: T | null = null): ApiResponse {
  return {
    code: 503,
    data,
    message: "当前请求人数过多，稍后再试试吧",
    id: null,
  };
}

/**
 * 请求过载错误响应
 * @returns {Object} 响应对象
 */
export function accountDelete<T>(data: T | null = null) {
  return {
    code: 444,
    data: data,
    message: "该账号已失效",
    id: null,
  };
}
