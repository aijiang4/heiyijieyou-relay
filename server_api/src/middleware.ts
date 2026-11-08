import { Express } from "express";

import userToken from "@/middleware/token/userToken";
import checkApiKey from "@/middleware/token/checkApiKey";
import httpLogger from "@/middleware/httpLogger";
import checkApiMaxReqPerMin from "@/middleware/maxReqPerMin/api";
import checkWebMaxReqPerMin from "@/middleware/maxReqPerMin/web";
import { tokenError, accountBanned, error, rateLimitError } from "@/core/resFnList";
import { openAIError } from "@/lib/responseFormat";
//加载前中间件
export function beforeLoader(app: Express) {
  //日志记录
  app.use(httpLogger);

  //token验证
  app.use((req, res, next) => {
    // /v1/models 是公开的模型列表接口，不需要认证
    if (req.path.startsWith("/v1/models")) return next();
    // /voice/* 是公开音色库，不需要认证
    if (req.path.startsWith("/voice/")) return next();

    if (req.path.includes("/v1/")) {
      return checkApiKey(req, res, async () => {
        const userId = req.userKey?.userId;
        // ACT: /v1 的错误体统一用 OpenAI 形状（客户端 SDK 会把不像 OpenAI 的 4xx 当成上下文溢出）
        if (!userId) return res.status(401).send(openAIError("用户信息错误", 401));

        const allowed = await checkApiMaxReqPerMin(userId);
        if (!allowed) return res.status(429).send(openAIError("频繁请求", 429));

        return next();
      });
    }
    if (req.path.includes("/web/")) {
      // ai.fcgjsm.com 客户端使用 API Key (sk-xxx)，直接走 checkApiKey 认证
      // 浏览器 JWT 走 userToken。判断依据：sk- 或 tf- 前缀为 API Key
      const authHeader = req.headers["authorization"] ?? "";
      if (authHeader.startsWith("Bearer sk-") || authHeader.startsWith("Bearer tf-")) {
        return checkApiKey(req, res, async () => {
          const userId = (req as any).userKey?.userId;
          if (!userId) return next();
          // 让 /web/* 接口也能读到 userId（它们用 req.user?.id）
          (req as any).user = { ...((req as any).user ?? {}), id: userId };
          const allowed = await checkWebMaxReqPerMin(userId);
          if (!allowed) return res.status(429).send(rateLimitError());
          return next();
        });
      }
      // 其它情况（JWT 或无 token）走原有逻辑
      return userToken(process.env.USER_TOKEN_SECRET as string)(req, res, async () => {
        const userId = (req as any).user?.id;
        if (!userId) return next();
        const allowed = await checkWebMaxReqPerMin(userId);
        if (!allowed) return res.status(429).send(rateLimitError());
        return next();
      });
    }
    next();
  });
}

//加载后中间件
export function afterLoader(app: Express) {}
