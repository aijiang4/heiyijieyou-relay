import { logger } from "@/core/logger";
import { unZipData } from "@/utils/zilb";
import knex from "@/utils/knex";
import redis from "@/utils/redis";
import rabbit from "@/utils/mq/index";
import u from "@/utils";

interface VideoCallBackData {
  event: "successItem" | "errorItem" | "taskDone";
  taskData: any;
}

const consumer = rabbit.rabbit.createConsumer(
  {
    queue: "videoCallBack",
    concurrency: 1,
    qos: {
      prefetchCount: 1,
      global: true,
    },
  },
  async (msg) => {
    try {
      const unzipResult = await unZipData(Buffer.from(msg.body));
      const data: VideoCallBackData = JSON.parse(unzipResult);
      switch (data.event) {
        case "successItem":
          await handleSuccessItem(data.taskData);
          break;
        case "errorItem":
          await handleErrorItem(data.taskData);
          break;
        default:
          logger.mq.warn(["视频生成回调", "未知事件"], `未知事件类型: ${data.event}`);
      }
      return 0; // ack，正常消费
    } catch (error: any) {
      logger.mq.error(["视频生成回调", "处理失败"], error.message || error);
      // 修复：改为 return 0 直接 ack 丢弃，防止死循环
      // 数据本身有问题，重试也无法修复，记录日志后丢弃
      return 0;
    }
  },
);

// 处理成功项
async function handleSuccessItem(taskData: { taskICode: string; output: { created_at: number; updated_at: number }; extractUrl: string | null }) {
  const taskFirstData = await u.knex("t_task").where("taskICode", taskData.taskICode).first();
  if (!taskFirstData) {
    logger.mq.warn(["视频回调", "successItem"], `任务不存在: taskICode=${taskData.taskICode}`);
    return; // 不 throw，避免触发 catch 导致重试
  }

  await u.priceProcess.settleActualPrice(
    { taskId: taskFirstData.id!, taskICode: taskData.taskICode, model: taskFirstData?.modelName!, supplierId: taskFirstData?.supplierId! },
    {
      response: taskData,
    },
    taskData?.extractUrl,
  );
  await redis.set(`toonflowApi:${taskFirstData.type}:${taskFirstData.userId}:task:${taskData.taskICode}`, { state: 2 }, "10m");
  logger.mq.info(["视频回调", "successItem"], `taskICode=${taskData.taskICode}`);
}

// 处理错误项
async function handleErrorItem(taskData: { taskICode: string; error?: string }) {
  const taskFirstData = await u.knex("t_task").where("taskICode", taskData.taskICode).first();
  if (!taskFirstData) {
    logger.mq.warn(["视频回调", "errorItem"], `任务不存在: taskICode=${taskData.taskICode}`);
    return;
  }
  await u.priceProcess.refundTask({ taskId: taskFirstData.id!, taskICode: taskData.taskICode }, taskData);
  await redis.set(`toonflowApi:${taskFirstData.type}:${taskFirstData.userId}:task:${taskData.taskICode}`, { state: -1 }, "10m");
  logger.mq.warn(["视频回调", "errorItem"], `taskICode=${taskData.taskICode} errorReason=${taskData.error}`);
}

consumer.on("ready", async () => {
  logger.mq.debug([`videoCallBack`, "MQ", "RabbitMQ"], `videoCallBack`);
});
consumer.on("error", (err) => {
  logger.mq.warn([`videoCallBack`, "MQ", "RabbitMQ", "任务队列错误"], err);
});
