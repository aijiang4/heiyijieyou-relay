import { Request, Response, NextFunction } from "express";
import dayjs from "dayjs";
import chalk from "chalk";
import { sLogger } from "@/core/logger";

export default function httpLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    const now = Date.now();

    sLogger.http.info("http", {
      timestamp: now,
      time: dayjs(now).format("YYYY-MM-DD HH:mm:ss:SSS"),
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration,
      ip: req.ip,
      headers: req.headers,
      body: req.body,
      query: req.query,
      params: req.params,
      responseHeaders: res.getHeaders(),
    });

    // 彩色控制台输出
    const methodColor = chalk.bold.cyan;
    const urlColor = chalk.blue;
    const statusColor = res.statusCode >= 500 ? chalk.red : res.statusCode >= 400 ? chalk.yellow : res.statusCode >= 300 ? chalk.cyan : chalk.green;
    const durationColor = chalk.gray;

    console.log(
      `[${dayjs().format("hh:mm:ss.SSS")}]`,
      methodColor(req.method),
      urlColor(req.originalUrl),
      statusColor(res.statusCode.toString()),
      durationColor(`${duration}ms`)
    );
  });
  next();
}
