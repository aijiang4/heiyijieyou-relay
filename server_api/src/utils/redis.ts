import createRedis from "@/plugins/redis";
import { logger, sLogger } from "@/core/logger";

const redis = createRedis({
  config: {
    host: process.env.REDIS_HOST as string,
    port: Number(process.env.REDIS_PORT),
    username: process.env.REDIS_USERNAME as string,
    password: process.env.REDIS_PASSWORD as string,
  },
  success: () => {
    logger.db.debug(["DB", "Redis"], `连接成功`);
  },
  error: (err) => {
    logger.db.warn(["DB", "Redis"], `连接失败 ${err.message}`);
  },
  setMessage: (key: string, value: any, ttl: number | string) => {
    sLogger.db.trace(["DB", "Redis", "SET", `TTL:${ttl}`, key], value);
  },
  getMessage: (key: string) => {
    sLogger.db.trace(["DB", "Redis", "GET"], key);
  },
  deleteMessage: (key: string) => {
    sLogger.db.trace(["DB", "Redis", "DEL"], key);
  },
});

export default redis;
