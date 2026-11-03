import rabbitmq from "@/utils/mq/index";
import { logger } from "@/core/logger";

const QUEUE_NAME = process.env.RABBITMQ_SYNC_IMAGE_NAME ?? "syncImageTask";

export default async function send(tasksId: string | number, taskData: Buffer<ArrayBufferLike>, priority = 0) {
  const mqData = { taskData };
  logger.mq.info(["队列", "推送", QUEUE_NAME], tasksId);
  await rabbitmq.pub.send(
    {
      priority,
      routingKey: QUEUE_NAME,
      messageId: QUEUE_NAME + String(tasksId),
    },
    mqData,
  );
}
