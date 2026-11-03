import { logger } from "@/core/logger";
import { unZipData } from "@/utils/zilb";
import knex from "@/utils/knex";
import redis from "@/utils/redis";
import rabbit from "@/utils/mq/index";
import u from "@/utils";

interface AudioCallBackData {
  event: "successItem" | "errorItem";
  taskData: any;
}

const consumer = rabbit.rabbit.createConsumer(
  {
    queue: "audioCallBack",
    concurrency: 1,
    qos: {
      prefetchCount: 1,
      global: true,
    }
  },
  async (msg) => {
    try {
      const unzipResult = await unZipData(Buffer.from(msg.body));
      const data: AudioCallBackData = JSON.parse(unzipResult);
      switch (data.event) {
        case "successItem":
          await handleSuccessItem(data.taskData);
          break;
        case "errorItem":
          await handleErrorItem(data.taskData);
          break;
        default:
          logger.mq.warn(["音频生成回调", "未知事件"], `未知事件类型: ${data.event}`);
      }
      return 0; // ack，正常消费
    } catch (error: any) {
      logger.mq.error(["音频生成回调", "处理失败"], error.message || error);
      // 数据本身有问题，重试也无法修复，记录日志后丢弃
      return 0;
    }
  },
);

// 处理成功项
async function handleSuccessItem(taskData: { taskICode: string; output: any; extractUrl: string | null }) {
  const taskFirstData = await u.knex("t_task").where("taskICode", taskData.taskICode).first();
  if (!taskFirstData) {
    logger.mq.warn(["音频回调", "successItem"], `任务不存在: taskICode=${taskData.taskICode}`);
    return; // 不 throw，避免触发 catch 导致重试
  }

  await u.priceProcess.settleActualPrice(
    { taskId: taskFirstData.id!, taskICode: taskData.taskICode, model: taskFirstData?.modelName!, supplierId: taskFirstData?.supplierId! },
    {
      response: taskData,
    },
    taskData?.extractUrl,
  );
  await redis.set(`toonflowApi:audio:${taskFirstData.userId}:task:${taskData.taskICode}`, { state: 2, audioUrl: taskData.extractUrl }, "10m");
  logger.mq.info(["音频回调", "successItem"], `taskICode=${taskData.taskICode}`);
}

// 处理错误项
async function handleErrorItem(taskData: { taskICode: string; error?: string }) {
  const taskFirstData = await u.knex("t_task").where("taskICode", taskData.taskICode).first();
  if (!taskFirstData) {
    logger.mq.warn(["音频回调", "errorItem"], `任务不存在: taskICode=${taskData.taskICode}`);
    return;
  }
  await u.priceProcess.refundTask({ taskId: taskFirstData.id!, taskICode: taskData.taskICode }, taskData);
  await redis.set(`toonflowApi:audio:${taskFirstData.userId}:task:${taskData.taskICode}`, { state: -1, errorReason: taskData.error }, "10m");
  logger.mq.warn(["音频回调", "errorItem"], `taskICode=${taskData.taskICode} errorReason=${taskData.error}`);
}

consumer.on("ready", async () => {
  logger.mq.debug([`audioCallBack`, "MQ", "RabbitMQ"], `audioCallBack`);
});
consumer.on("error", (err) => {
  logger.mq.warn([`audioCallBack`, "MQ", "RabbitMQ", "任务队列错误"], err);
});
