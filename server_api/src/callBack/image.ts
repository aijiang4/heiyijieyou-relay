import { logger } from "@/core/logger";
import { unZipData } from "@/utils/zilb";
import redis from "@/utils/redis";
import rabbit from "@/utils/mq/index";
import u from "@/utils";

interface ImageCallBackData {
  event: "taskDone" | "errorItem" | "successItem";
  taskData: any;
}

// 约定：worker 侧把回调消息推送到该队列
const consumer = rabbit.rabbit.createConsumer(
  {
    queue: "imageCallBack",
    concurrency: 1,
    qos: {
      prefetchCount: 1,
      global: true,
    },
  },
  async (msg) => {
    try {
      const unzipResult = await unZipData(Buffer.from(msg.body));
      const data: ImageCallBackData = JSON.parse(unzipResult);

      switch (data.event) {
        case "successItem":
          await handleSuccessItem(data.taskData);
          break;
        case "errorItem":
          await handleErrorItem(data.taskData);
          break;
        case "taskDone":
          await handleTaskDone(data.taskData);
          break;
        default:
          logger.mq.warn(["图片生成回调", "未知事件"], `未知事件类型: ${data.event}`);
      }
      return 0;
    } catch (error: any) {
      logger.mq.error(["图片生成回调", "处理失败"], error.message || error);
      return 1;
    }
  },
);

async function handleSuccessItem(taskData: { taskICode: string } & any) {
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

async function handleErrorItem(taskData: { taskICode: string; error?: string } & any) {
  const taskFirstData = await u.knex("t_task").where("taskICode", taskData.taskICode).first();
  if (!taskFirstData) {
    logger.mq.warn(["图片回调", "errorItem"], `任务不存在: taskICode=${taskData.taskICode}`);
    return;
  }
  await u.priceProcess.refundTask({ taskId: taskFirstData.id!, taskICode: taskData.taskICode }, taskData);
  await redis.set(`toonflowApi:${taskFirstData.type}:${taskFirstData.userId}:task:${taskData.taskICode}`, { state: -1 }, "10m");
  logger.mq.warn(["图片回调", "errorItem"], `taskICode=${taskData.taskICode} errorReason=${taskData.error}`);
}

async function handleTaskDone(taskData: { taskICode: string }) {
  logger.mq.info(["图片回调", "taskDone"], `taskICode=${taskData.taskICode}`);
}

consumer.on("ready", async () => {
  logger.mq.debug([`imageCallBack`, "MQ", "RabbitMQ"], `imageCallBack`);
});
consumer.on("error", (err) => {
  logger.mq.warn([`imageCallBack`, "MQ", "RabbitMQ", "任务队列错误"], err);
});
