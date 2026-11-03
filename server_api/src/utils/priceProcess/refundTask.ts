import redis from "@/utils/redis";
import { refundPreDeduction } from "./deduction";

/**
 * 任务失败时退还预扣积分
 */
export default async ({ taskId, taskICode }: { taskId: number; taskICode: string }, taskErrorData: Record<string, any> | string) => {
  await refundPreDeduction(taskId, taskErrorData);
  await redis.delete(`toonflowApi:billing:reqParams:${taskICode}`);
};
