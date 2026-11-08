import { Request, Response, NextFunction } from "express";
import { z, ZodTypeAny } from "zod";

import { zhCN } from "zod/locales";

import { openAIError } from "@/lib/responseFormat";

z.config(zhCN());

export function validateFields(
  shape: Record<string, ZodTypeAny>,
  source: "body" | "query" | "params" = "body", // 默认校验 body
) {
  const schema = z.object(shape);

  return (req: Request, res: Response, next: NextFunction) => {
    const data = req[source];
    const parseResult = schema.safeParse(data);
    if (!parseResult.success) {
      const errors = parseResult.error.issues.map((issue) => `字段 ${issue.path.join(".")} ${issue.message}`);
      console.error(errors);
      // ACT: /v1 的参数错误也要用 OpenAI 形状，否则客户端 SDK 会把它当成上下文溢出。
      // errors 字段保留，方便需要细节的调用方排查。
      // 注意用 originalUrl：路由级中间件里 req.path 是挂载点之后的相对路径（不含 /v1）。
      if (req.originalUrl.startsWith("/v1/")) {
        return res.status(400).json({ ...openAIError("参数错误", 400), errors });
      }
      return res.status(400).json({ message: "参数错误", errors });
    }
    next();
  };
}
