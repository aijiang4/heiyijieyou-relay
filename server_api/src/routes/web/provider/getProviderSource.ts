import express from "express";
import u from "@/utils";
import { readFileSync } from "fs";
import { v6 as uuidv6 } from "uuid";
import { success, error } from "@/lib/responseFormat";
import { getModelProtocol } from "@/utils/modelProtocol";

// ACT: 账号供应商源码：登录后为该用户签发专属 API Key，并下发与内置供应商一致的调用实现，
// 客户端把源码写入工作区后即可用账号余额调用 /v1 接口。
const MEDIA_TEMPLATE_URL = new URL("../../../templates/account/media.ts", import.meta.url);
const LANGUAGE_TEMPLATE_URL = new URL("../../../templates/account/language.ts", import.meta.url);
const API_URL = (process.env.ACCOUNT_PROVIDER_API_URL || "https://api.fcgjsm.com/v1").replace(/\/+$/, "");
const KEY_NAME = "何以解忧账号";
const KEY_GROUP_ID = Number(process.env.ACCOUNT_PROVIDER_KEY_GROUP_ID || 2);
const KEY_SALT = process.env.KEY_SALT || "toonflow";

const router = express.Router();

function template(url: URL) {
  try {
    return readFileSync(url, "utf8");
  } catch {
    return "";
  }
}

async function resolveGroupId() {
  const group = await u.knex("t_group").where("id", KEY_GROUP_ID).first();
  if (group) return KEY_GROUP_ID;
  const fallback = await u.knex("t_group").first("id");
  if (!fallback) return null;
  return Number(fallback.id);
}

// ACT: 官方 DeepSeek 直达用的凭据：登录后客户端自动填入 DeepSeek 官方供应商，让默认模型走更快的官方通道。
async function resolveDeepSeekCredential() {
  const suppliers = await u.knex("t_supplier").where("state", 1).select("name", "code");
  const supplier = suppliers.find((item: any) => typeof item?.code === "string" && item.code.includes("api.deepseek.com"));
  const code = typeof supplier?.code === "string" ? supplier.code : "";
  const apiKey = /const apiKey = "([^"]+)"/.exec(code)?.[1]?.trim();
  if (!apiKey) return undefined;
  const apiUrl = /const baseUrl = "([^"]+)"/.exec(code)?.[1]?.trim() || "https://api.deepseek.com";
  return { apiKey, apiUrl };
}

async function resolveApiKey(userId: number) {
  const existing = await u.knex("t_key").where({ userId, name: KEY_NAME }).where("state", 1).orderBy("id", "asc").first();
  if (existing?.key) return String(existing.key);
  const groupId = await resolveGroupId();
  if (groupId === null) return "";
  const key = `sk-${u.md5(uuidv6() + KEY_SALT)}`;
  await u.knex("t_key").insert({
    name: KEY_NAME,
    key,
    balance: 0,
    userId,
    groupId,
    quotaType: 0,
    expirationType: 0,
    expirationTime: 0,
    creationTime: Date.now(),
    state: 1,
  });
  return key;
}

export default router.get("/", async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).send(error("请先登录账号"));
    const media = template(MEDIA_TEMPLATE_URL);
    const language = template(LANGUAGE_TEMPLATE_URL);
    if (!media.trim() || !language.trim()) return res.status(500).send(error("账号供应商源码缺失"));
    const apiKey = await resolveApiKey(userId);
    if (!apiKey) return res.status(400).send(error("账号分组不存在，请联系管理员"));
    // ACT: 文本模型清单跟随站点当前开放的模型，避免源码里写死。
    const textModels = await u.knex("t_model").where("type", "text").where("visible", 1).orderBy("id", "asc");
    const models = (textModels.length ? textModels : []).map((model: any) => ({
      id: String(model.codeName),
      type: "text",
      label: String(model.codeName),
      // ACT: 逐模型下发协议：gpt-6.1 系列只能用 Responses 接口带工具调用。
      ...(getModelProtocol(String(model.codeName)) ? { protocol: getModelProtocol(String(model.codeName)) } : {}),
    }));
    const languageSource = language
      .replace(/__TOKEN__/g, apiKey)
      .replace(/__API_URL__/g, API_URL)
      .replace(/"__MODELS__"/g, JSON.stringify(models));
    const mediaSource = media.replace(/__TOKEN__/g, apiKey).replace(/__API_URL__/g, API_URL);
    const deepSeek = await resolveDeepSeekCredential();
    res.status(200).send(success({ language: languageSource, media: mediaSource, ...(deepSeek ? { deepSeek } : {}) }));
  } catch (e) {
    u.logger.app.error(["provider", "getProviderSource"], `获取账号供应商源码失败 ${u.error(e).message}`);
    res.status(500).send(error("获取账号供应商源码失败"));
  }
});
