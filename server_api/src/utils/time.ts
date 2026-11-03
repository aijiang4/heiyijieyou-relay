import timeCleanCache from "@/time/timeCleanCache";

const bullConfig = {
  prefix: "toonflowApi:time",
  redis: {
    port: Number(process.env.REDIS_PORT)!,
    host: process.env.REDIS_HOST!,
    username: process.env.REDIS_USERNAME!,
    password: process.env.REDIS_PASSWORD!,
  },
  defaultJobOptions: {
    removeOnComplete: 7, // 完成最多保留100条
    removeOnFail: 7, // 失败最多保留50条
  },
};

timeCleanCache(bullConfig);
