import redis from "@/utils/redis";
import knex from "@/utils/knex";
import dayjs from "dayjs";

const DEFAULT_REQ_MAX_PER_MIN = 200;
const LIMIT_CACHE_TTL = "5m";

const LUA_ACQUIRE_REQUEST_SLOT = `
local counterKey = KEYS[1]

local ttl = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
if not limit then
  return 0
end

local current = tonumber(redis.call('GET', counterKey) or '0')
if current >= limit then
  return 0
end

current = redis.call('INCR', counterKey)

local currentTtl = redis.call('TTL', counterKey)
if ttl and ttl > 0 and currentTtl < 0 then
  redis.call('EXPIRE', counterKey, ttl)
end

return 1
`;

function normalizeLimit(value: unknown): number | null {
  const limit = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(limit) || limit < 0) return null;
  return limit;
}

async function getReqPerMinLimit(userId: number, keyPerMinMax: string) {
  const cachedLimit = normalizeLimit(await redis.get(keyPerMinMax));
  if (cachedLimit !== 0 && cachedLimit !== null) return cachedLimit;

  const userData = await knex("t_user").where("id", userId).first();
  const limit = userData?.apiReqMaxPerMin ?? DEFAULT_REQ_MAX_PER_MIN;
  await redis.set(keyPerMinMax, limit, LIMIT_CACHE_TTL);
  return limit;
}

export default async function (userId: number) {
  const now = dayjs();
  const keyPerMin = `toonflowApi:api_request_per_min:${userId}:${now.format("YYYYMMDDHHmm")}`;
  const keyPerMinMax = `toonflowApi:api_request_per_min_max:${userId}`;
  const limit = await getReqPerMinLimit(userId, keyPerMinMax);
  const ttlSeconds = Math.max(Math.ceil(now.endOf("minute").add(1, "second").diff(now, "millisecond") / 1000), 1);
  const allowed = await redis.raw.eval(LUA_ACQUIRE_REQUEST_SLOT, 1, keyPerMin, ttlSeconds, limit);
  return allowed === 1;
}
