import rabbitmq from "@/utils/mq/index";
import { logger } from "@/core/logger";

export default async function send(tasksId: string | number, taskData: Buffer<ArrayBufferLike>, priority = 0) {
  const mqData = { taskData };

  logger.mq.info(["队列", "推送", "generateVideo"], tasksId);
  await rabbitmq.pub.send(
    {
      priority,
      routingKey: "generateVideo",
      messageId: "generateVideo" + String(tasksId),
    },
    mqData,
  );
}
