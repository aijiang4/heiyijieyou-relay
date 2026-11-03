import Redis from "ioredis";

type TTLString = `${number}${"s" | "m" | "h" | "d"}`;
export type TTL = TTLString | number | undefined; // 允许纯数字

function parseTTL(ttl?: TTL): number | undefined {
  if (ttl === undefined || ttl === 0) return undefined;
  if (typeof ttl === "number") {
    if (ttl < 0) throw new Error(`TTL不能为负数: ${ttl}`);
    return ttl;
  }
  if (typeof ttl === "string") {
    const match = ttl.match(/^(\d+)([smhd])$/);
    if (!match) throw new Error(`无效的TTL格式: ${ttl}`);
    const value = parseInt(match[1], 10);
    switch (match[2]) {
      case "s":
        return value;
      case "m":
        return value * 60;
      case "h":
        return value * 3600;
      case "d":
        return value * 86400;
      default:
        throw new Error(`未知的Redis过期时间: ${ttl}`);
    }
  }
  throw new Error(`错误的过期格式: ${ttl}`);
}

interface Config {
  config: {
    host: string;
    port: number;
    username?: string;
    password?: string;
  };
  success: () => void;
  error: (error: Error) => void;
  setMessage: (key: string, value: any, ttl: number | string) => void;
  getMessage: (key: string) => void;
  deleteMessage: (key: string) => void;
}

export default function createRedis(config: Config) {
  const redis = new Redis({ ...config.config });

  let error = false;
  redis.on("error", (err) => {
    if (!error) {
      error = true;
      config.error(err);
    }
  });

  redis.on("connect", () => {
    error = false;
    config.success();
  });

  return {
    raw: redis,
    async set(key: string, value: any, ttl?: TTL) {
      const val = typeof value === "string" ? value : JSON.stringify(value);
      const ttlSeconds = parseTTL(ttl);
      if (ttlSeconds !== undefined) {
        await redis.set(key, val, "EX", ttlSeconds);
        config.setMessage(key, value, ttlSeconds);
      } else {
        await redis.set(key, val);
        config.setMessage(key, value, "永久");
      }
    },
    async get<T = any>(key: string): Promise<T | null> {
      const val = await redis.get(key);
      if (val === null) return null;
      config.getMessage(key);
      try {
        return JSON.parse(val);
      } catch {
        return val as any;
      }
    },
    async delete(key: string) {
      await redis.del(key);
      config.deleteMessage(key);
    },
  };
}
