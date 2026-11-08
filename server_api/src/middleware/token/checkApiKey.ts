import { Request, Response, NextFunction } from "express";
import knex from "@/utils/knex";
import dayjs from "dayjs";
// ACT: 统一用 OpenAI 形状的错误体 —— 客户端 SDK 会把不像 OpenAI 的 4xx 当成上下文溢出。
// openAIError 保留顶层 code / message / data，旧的按中转站形状解析的客户端不受影响。
import { openAIError } from "@/lib/responseFormat";
export default async function checkApiKey(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  if (!authHeader) return res.status(401).send(openAIError("请填写 apikey", 401))
  if (!authHeader || !authHeader.startsWith("Bearer ")) return res.status(401).send(openAIError("apiKey不存在", 401))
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

    if (!keyData) return res.status(401).send(openAIError("apiKey 不存在", 401))
    if (keyData.isDel != 0) return res.status(400).send(openAIError("用户不存在", 400))
    if (keyData.userState != 1) return res.status(403).send(openAIError("账号已被封禁，详情请联系客服", 403))
    if (keyData.state == 0) return res.status(401).send(openAIError("apiKey 已被禁用", 401))
    if (keyData.expirationType == 1) {
      const isExpired = dayjs().isAfter(dayjs(keyData.expirationTime));
      if (isExpired) return res.status(401).send(openAIError("apiKey 已过期", 401))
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
      if (keyData.totalPoints <= 0) return res.status(400).send(openAIError(`余额不足，当前余额:${keyData.totalPoints}`, 400))
      //判断额度是否
      if (keyData.quotaType == 1 && keyData.balance <= 0) {
        return res.status(400).send(openAIError(`当前令牌余额不足`, 400))
      }
    }

    const groupData = await knex("t_group").where("id", keyData.groupId).first();
    if (!groupData) return res.status(400).send(openAIError(`令牌分组不存在或已被删除，请重新设置`, 400))
    req.userKey = {
      userId: keyData.userId,
      keyId: keyData.id,
    };

    return next();
  } catch (e) {
    return res.status(401).send(openAIError("用户信息错误", 401))
  }
}
