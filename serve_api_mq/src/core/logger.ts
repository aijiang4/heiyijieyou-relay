import cluster from "cluster";
import log4js from "log4js";
import path from "path";
import chalk from "chalk";
import dayjs from "dayjs";

const logConfigs = [
  { name: "app", filename: "logs/app/app.log" },
  { name: "http", filename: "logs/http/http.log" },
  { name: "mq", filename: "logs/mq/mq.log" },
  { name: "training", filename: "logs/training/i2t.log" },
] as const;

type LoggerNames = (typeof logConfigs)[number]["name"];
type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";
type Type = string | string[];
type LoggerType = Record<LogLevel, (type: Type, data: any) => void>;
type Loggers = Record<LoggerNames, LoggerType>;

const appenders: any = {};
const categories: any = {};

for (const { name, filename } of logConfigs) {
  if (cluster.isPrimary) {
    appenders[name] = {
      type: "dateFile",
      filename: path.resolve(filename),
      pattern: "yy-MM-dd",
      alwaysIncludePattern: true,
      numBackups: 7,
      keepFileExt: true,
      compress: true,
      layout: { type: "pattern", pattern: "%m" },
    };
  } else {
    appenders[name] = {
      type: "multiprocess",
      mode: "worker",
      appender: name,
    };
  }
  categories[name] = { appenders: [name], level: "trace" };
}
categories.default = { appenders: ["app"], level: "trace" };
log4js.configure({ appenders, categories });

const levelColors = {
  trace: chalk.gray,
  debug: chalk.cyan,
  info: chalk.green,
  warn: chalk.yellow,
  error: chalk.red,
  fatal: chalk.bgRed.white,
};

function formatType(type: Type): string {
  if (Array.isArray(type)) type = type.join("|");
  return `[${type}]`;
}

function formatLog(type: Type, data: any) {
  const now = Date.now();
  return JSON.stringify({
    timestamp: now,
    time: dayjs(now).format("YYYY-MM-DD HH:mm:ss:SSS"),
    type,
    data,
  });
}

function buildLogger(name: LoggerNames, printConsole: boolean): LoggerType {
  const log4jsLogger = log4js.getLogger(name);
  const logger = {} as LoggerType;

  const consoleMethods: Record<LogLevel, (...args: any[]) => void> = {
    trace: console.debug,
    debug: console.debug,
    info: console.info,
    warn: console.warn,
    error: console.error,
    fatal: console.error,
  };

  (["trace", "debug", "info", "warn", "error", "fatal"] as LogLevel[]).forEach((level) => {
    logger[level] = (type, data) => {
      if (printConsole) {
        const levelStr = levelColors[level](level.toUpperCase());
        const typeStr = chalk.dim.blue(formatType(type));
        consoleMethods[level](`[${dayjs().format("hh:mm:ss.SSS")}]${levelStr} ${typeStr}:`, data);
      }
      log4jsLogger[level](formatLog(type, data));
    };
  });

  return logger;
}

export const logger: Loggers = {} as Loggers;
export const sLogger: Loggers = {} as Loggers;

for (const { name } of logConfigs) {
  logger[name] = buildLogger(name, true);
  sLogger[name] = buildLogger(name, false);
}
