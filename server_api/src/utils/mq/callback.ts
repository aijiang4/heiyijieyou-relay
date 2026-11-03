import rabbitmq from "@/utils/mq/index";
import { logger } from "@/core/logger";
import { zipData } from "@/utils/zilb";

export type CallBackType = "videoCallBack" | "imageCallBack" | "audioCallBack";

export default async function send(event: string, taskData: any, callbackType: CallBackType = "videoCallBack") {
  const data = await zipData(
    JSON.stringify({
      event,
      taskData: taskData,
    }),
  );
  
  logger.mq.info(["回调", callbackType], `event=${event}, taskICode=${taskData?.taskICode}`);
  return rabbitmq.pub.send(callbackType, data);
}
