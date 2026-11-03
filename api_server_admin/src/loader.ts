import cors from "cors";
import rTracer from "cls-rtracer";
import express, { Request, Response, NextFunction } from "express";

import createError from "http-errors";
import { beforeLoader, afterLoader } from "@/middleware";
import utils from "@/utils";
import { Youch } from "youch";
import PrettyError from "pretty-error";
import { tokenError, accountBanned, error, pathError, serverError } from "@/core/resFnList";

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
    if (isDev) {
      const youch = new Youch();
      const html = await youch.toHTML(err);
      res.type("text/html");
      res.status(status);
      res.send(html);
      console.log("\n" + req.path + ".ts\n"); //打印错误路径
      console.error(new PrettyError().render(err).trimStart());
    } else {
      const message = isNotFound ? "接口不存在" : "服务器内部错误";
      utils.logger.http.error(message, err);
      if (isNotFound) res.status(404).send(pathError());
      else res.status(500).send(serverError());
    }
  });
};
