import rabbitmq from "@/utils/mq/index";
import { logger } from "@/core/logger";

export default async function send(tasksId: string | number, taskData: Buffer<ArrayBufferLike>, priority = 0) {
  const mqData = { taskData, callbackType: "audioCallBack" };

  logger.mq.info(["队列", "推送", "generateTask"], tasksId);
  // 音频任务也走 generateTask 队列，统一由 MQ worker 处理
  await rabbitmq.pub.send(
    {
      priority,
      routingKey: "generateTask",
      messageId: "generateTask" + String(tasksId),
    },
    mqData,
  );
}
