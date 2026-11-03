import { Request, Response, NextFunction } from "express";
import { checkToken } from "@/plugins/token";
import { tokenError, accountBanned, error } from "@/core/resFnList";

export default function jwtCheck<T>(secret: string) {
  return async function (req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers["authorization"];
    if (!authHeader) return res.status(401).send(tokenError())

    try {
      const decoded: any = await checkToken(secret, authHeader);
      if (decoded) req.user = decoded.data;
      return next();
    } catch (e) {
      return res.status(401).send(tokenError())
    }
  };
}
