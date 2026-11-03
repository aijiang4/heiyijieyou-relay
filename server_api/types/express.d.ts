// Express Request 类型扩展
declare namespace Express {
  interface Request {
    /** JWT 登录用户信息 (由 userToken 中间件注入) */
    user?: {
      id: number;
      userName: string;
      phone: string;
    };
    /** API Key 校验信息 (由 checkApiKey 中间件注入) */
    userKey?: {
      userId: number;
      keyId: number;
    };
  }
}
