import Queue from "bull";
import knex from "@/utils/knex";
import error from "@/utils/error";
import { logger } from "@/core/logger";
import vlocenApi from "@/utils/volcengine/index";
interface BullConfig {
  prefix: string;
  redis: {
    port: number;
    host: string;
    username?: string;
    password?: string;
  };
  defaultJobOptions?: {
    removeOnComplete?: number;
    removeOnFail?: number;
  };
}
/** 缓存有效期：24 小时（毫秒） */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
/** 并发删除数量上限 */
const CONCURRENCY_LIMIT = 5;

/** 分批并发执行异步任务 */
async function runWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  limit: number = CONCURRENCY_LIMIT,
): Promise<{ fulfilled: number; failed: number; errors: Error[] }> {
  let fulfilled = 0;
  let failed = 0;
  const errors: Error[] = [];

  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    const results = await Promise.allSettled(chunk.map(fn));
    for (const result of results) {
      if (result.status === "fulfilled") {
        fulfilled++;
      } else {
        failed++;
        errors.push(result.reason instanceof Error ? result.reason : new Error(String(result.reason)));
      }
    }
  }

  return { fulfilled, failed, errors };
}

// 主流程
export default async (bullConfig: BullConfig) => {
  const timeQueue = new Queue("assetCleanup", bullConfig);
  //每小时执行一次（原 cron 为每小时整点）
  await timeQueue.add(
    {},
    {
      repeat: { cron: "0 * * * *", tz: "Asia/Shanghai" },
      jobId: "daily-job-0am",
    },
  );

  timeQueue.process(async () => {
    try {
      const expiredBefore = Date.now() - CACHE_TTL_MS;

      const assetsCacheList = await knex("t_assetCache")
        .where("createTime", "<", expiredBefore)
        .select("assetId");

      if (assetsCacheList.length === 0) return;

      logger.app.info(["volcengine", "assetCache"], `开始清理过期缓存: ${assetsCacheList.length} 条`);

      // 并发调用火山引擎删除资产
      const { fulfilled, failed, errors } = await runWithConcurrency(
        assetsCacheList,
        (item) => vlocenApi.DeleteAsset({ Id: item.assetId }),
      );

      // 删除数据库中已成功清理的记录
      const deletedCount = await knex("t_assetCache")
        .where("createTime", "<", expiredBefore)
        .del();

      logger.app.info(
        ["volcengine", "assetCache"],
        `清理过期缓存完成: 删除 ${deletedCount} 条, 远程删除成功 ${fulfilled} 条` +
          (failed > 0 ? `, 失败 ${failed} 条` : ""),
      );

      if (errors.length > 0) {
        logger.mq.error(["定时清理-远程删除失败"], errors.map((e) => e.message).join("; "));
      }
    } catch (e) {
      logger.mq.error(["定时清理任务失败"], error(e).message);
    }
  });
};
