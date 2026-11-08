import cors from "cors";
import rTracer from "cls-rtracer";
import express, { Request, Response, NextFunction } from "express";

import createError from "http-errors";
import { beforeLoader, afterLoader } from "@/middleware";
import utils from "@/utils";
import { Youch } from "youch";
import PrettyError from "pretty-error";
import { tokenError, accountBanned, error, pathError, serverError } from "@/core/resFnList";
import { openAIError } from "@/lib/responseFormat";

export default async (app: ReturnType<typeof express>) => {
  app.set("catch async errors", true);

  app.disable("x-powered-by");

  app.use(cors({ origin: "*", exposedHeaders: ["Sign"] })); //配置跨域

  app.use(express.json({ limit: "50mb" })); //格式化为json

  app.use(express.urlencoded({ extended: false })); //格式化为url编码

  app.use(express.static("public")); //静态资源

  app.use(rTracer.expressMiddleware());

  beforeLoader(app as unknown as express.Express); //执行中间件
  const router = await import("@/router");
  await router.default(app);

  // const routersLoader = (await import("./router")).default; //加载路由
  // await routersLoader(app as unknown as express.Express, utils, middleware); //加载路由

  afterLoader(app as unknown as express.Express); //执行中间件

  // 捕捉 404 错误
  app.use((req, __, next) => next(createError(404, `接口不存在:${req.path},user:${req.user?.id || "未登录"}`)));

  // 错误处理
  app.use(async (err: any, req: Request, res: Response, next: NextFunction) => {
    const isDev = req.app.get("env") === "dev";
    const status = err.status || err.statusCode || 500;
    const isNotFound = status === 404;
    if (isNotFound) err.stack = null;
    // 始终以 JSON 形式返回(避免 Youch HTML 在浏览器直接访问时被看到)
    utils.logger.http.error(err.message || "错误", err);
    if (isNotFound) {
      // ACT: /v1 的 404 同样用 OpenAI 形状，客户端 SDK 才不会误判成上下文溢出
      if (req.path.includes("/v1/")) {
        res.status(404).send(openAIError(`接口不存在:${req.path}`, 404));
      } else {
        res.status(404).send(pathError());
      }
    } else {
      if (isDev) {
        const youch = new Youch();
        const html = await youch.toHTML(err);
        res.type("text/html");
        res.status(status);
        res.send(html);
        console.log("\n" + req.path + ".ts\n");
        console.error(new PrettyError().render(err).trimStart());
      } else {
        res.status(500).send(JSON.stringify(serverError()));
      }
    }
  });
};
