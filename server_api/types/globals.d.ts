import { Express, Router, RequestHandler } from "express";
import { types } from "joi";
import * as ws from "ws";
import middleware from "@/middleware";
import utils from "@/utils";
type Middleware = {
  [K in keyof typeof middleware]: (typeof middleware)[K];
};
type UtilsType = {
  [K in keyof typeof utils]: (typeof utils)[K];
};

type RouteMethod = "get" | "post" | "put" | "delete" | "patch" | "all";


export type WebsocketRequestHandler = (ws: ws.WebSocket, req: express.Request, next: express.NextFunction) => void;

type NoPathRouter = Omit<Router, RouteMethod> & {
  [K in RouteMethod]: <P = any, Res = any, Req = any, Q = any>(...handlers: RequestHandler<P, Res, Req, Q>[]) => Router;
} & { ws: (...handlers: WebsocketRequestHandler[]) => Router };

declare global {
  type R = NoPathRouter;
  type U = UtilsType;
  type M = Middleware;
}