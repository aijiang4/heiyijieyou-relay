import { Request, Response, NextFunction } from "express";
import knex from "@/utils/knex";
import dayjs from "dayjs";
import { tokenError,accountBanned,error } from "@/core/resFnList";
export default async function checkApiKey(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  if (!authHeader) return res.status(401).send(tokenError("请填写 apikey"))
  if (!authHeader || !authHeader.startsWith("Bearer ")) return res.status(401).send(tokenError("apiKey不存在"))
  try {
    const apiKey = authHeader.slice(7);
    const keyData = await knex("t_key")
      .leftJoin("t_user", "t_user.id", "t_key.userId")
      .where("t_key.key", apiKey)
      .select(
        "t_key.id",
        "t_key.userId",
        "t_key.quotaType",
        "t_key.groupId",
        "t_key.expirationType",
        "t_key.expirationTime",
        "t_key.state",
        "t_key.balance",
        "t_user.totalPoints",
        "t_user.state as userState",
        "t_user.isDel",
      )
      .first();

    if (!keyData) return res.status(401).send(tokenError("apiKey 不存在"))
    if (keyData.isDel != 0) return res.status(400).send(error("用户不存在"))
    if (keyData.userState != 1) return res.status(403).send(accountBanned())
    if (keyData.state == 0) return res.status(401).send(tokenError("apiKey 已被禁用"))
    if (keyData.expirationType == 1) {
      const isExpired = dayjs().isAfter(dayjs(keyData.expirationTime));
      if (isExpired) return res.status(401).send(tokenError("apiKey 已过期"))
    }

    const balanceExemptPaths = new Set([
      "/v1/video/getVideoStatus",
      "/v1/image/getImageStatus",
      "/v1/audio/getAudioStatus",
      "/v1/tts/getAudioStatus",
      "/v1/balance",
      "/v1/price",
    ]);
    if (!balanceExemptPaths.has(req.path)) {
      if (keyData.totalPoints <= 0) return res.status(400).send(error(`余额不足，当前余额:${keyData.totalPoints}`))
      //判断额度是否
      if (keyData.quotaType == 1 && keyData.balance <= 0) {
        return res.status(400).send(error(`当前令牌余额不足`))
      }
    }

    const groupData = await knex("t_group").where("id", keyData.groupId).first();
    if (!groupData) return res.status(400).send(error(`令牌分组不存在或已被删除，请重新设置`))
    req.userKey = {
      userId: keyData.userId,
      keyId: keyData.id,
    };

    return next();
  } catch (e) {
    return res.status(401).send(tokenError())
  }
}
