// ACT: MiniMax 上游凭据只从环境变量读取。
// 密钥曾被硬编码进源码并进入版本库，必须保证它只存在于未纳入版本库的 env/.env.secrets。
export const MINIMAX_BASE_URL = (process.env.MINIMAX_BASE_URL ?? "https://api.minimax.cn").trim();

/** 读取 MiniMax 上游 Key；未配置时直接抛错，避免发出必然失败的请求。 */
export function minimaxApiKey(): string {
  const key = (process.env.MINIMAX_API_KEY ?? "").trim();
  if (!key) throw new Error("服务端未配置 MINIMAX_API_KEY，语音相关功能不可用");
  return key;
}
