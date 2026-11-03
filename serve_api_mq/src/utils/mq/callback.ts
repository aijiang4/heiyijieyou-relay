import u from "@/utils";
import rabbitmq from "./index";

export default async function send(event: string, taskData: any, callbackType: string = "videoCallBack") {
  const data = await u.zilb.zipData(
    JSON.stringify({
      event,
      taskData: taskData,
    }),
  );
  return rabbitmq.pub.send(callbackType, data);
}
