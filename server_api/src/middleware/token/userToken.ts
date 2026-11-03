import { Request, Response, NextFunction } from "express";
import { checkToken } from "@/plugins/token";
import { tokenError, accountBanned, error } from "@/core/resFnList";
import knex from "@/utils/knex";

export default function jwtCheck<T>(secret: string) {
  return async function (req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers["authorization"];
    if (!authHeader) return res.status(401).send(tokenError());

    try {
      const decoded: any = await checkToken(secret, authHeader);
      if (decoded) {
        const user = await knex("t_user").where("id", decoded.id).first("state", "isDel");
        if (user?.isDel != 0) return res.status(400).send(error("用户不存在"));
        if (!user || user.state !== 1) return res.status(403).send(accountBanned());
        req.user = decoded;
      }
      return next();
    } catch (e) {
      return res.status(401).send(tokenError());
    }
  };
}
