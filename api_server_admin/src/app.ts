const startTime = Date.now();
//加载环境变量
import "@/core/loadEnv";
//意外错误处理
import "@/core/processEvent";

import express from "express";
import loader from "@/loader";
import { logger } from "@/core/logger";
import buildRoute from "@/core";

if (process.env.NODE_ENV == "dev") await buildRoute();

const app = express();

await loader(app); //加载中间件

const port = Number(process.env.HTTP_PORT) || 3000;
app.listen(port, async () => {
  logger.app.info(["Serve", "API"], `服务启动成功 ${port}，启动耗时 ${Date.now() - startTime}ms`);
});
