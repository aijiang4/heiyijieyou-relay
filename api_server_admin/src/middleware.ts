import { Express } from "express";

import userToken from "@/middleware/token/userToken";
import httpLogger from "@/middleware/httpLogger";

//加载前中间件
export function beforeLoader(app: Express) {
  //日志记录
  app.use(httpLogger);

  //token验证
  app.use((req, res, next) => {
    if (
      (req.path.includes("/admin/") || req.path.startsWith("/voice/")) &&
      !req.path.includes("/other/") &&
      !req.path.includes("/login")
    ) {
      return userToken(process.env.ADMIN_TOKEN_SECRET as string)(req, res, next);
    }
    next();
  });
}

//加载后中间件
export function afterLoader(app: Express) {}
