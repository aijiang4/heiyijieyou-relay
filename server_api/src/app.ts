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
const server = app.listen(port, async () => {
  logger.app.info(["Serve", "API"], `服务启动成功 ${port}，启动耗时 ${Date.now() - startTime}ms`);
  await import("@/callBack/video");
  await import("@/callBack/image");
  await import("@/callBack/audio");
});
// ACT: 弱网下客户端上传多 MB 参考图可能耗时较久，Node 默认 300 秒会中途掐断请求，
// 客户端表现为画布一直转圈后收到 HTTP 408；这里放宽到 30 分钟。
server.requestTimeout = 30 * 60_000;
