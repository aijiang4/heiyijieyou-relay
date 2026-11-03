import rabbitmq from "@/utils/mq/index";
import { logger } from "@/core/logger";

export type CallBackType = "videoCallBack" | "imageCallBack" | "superVideoCallBack" | "superResCallBack";

export default async function send(tasksId: string | number, taskData: Buffer<ArrayBufferLike>, callbackType: CallBackType, priority = 0) {
  const mqData = { taskData, callbackType };
  logger.mq.info(["队列", "推送", "generateTask"], tasksId);

  // 注意：若使用默认交换机，routingKey 必须等于 queue 名（这里统一为 generateTask）
  await rabbitmq.pub.send(
    {
      priority,
      routingKey: "generateTask",
      messageId: "generateTask" + String(tasksId),
    },
    mqData,
  );
}
