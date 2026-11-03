import * as express from "express";
import * as core from "express-serve-static-core";

// WebSocket 相关类型定义
export type WebsocketMethod<T> = (route: core.PathParams, ...middlewares: WebsocketRequestHandler[]) => T;

declare global {
  namespace Express {
    interface Request {
      user?: User; // 添加 user 属性
      files?: unknown;
      _query?: unknown;
    }
  }
}
