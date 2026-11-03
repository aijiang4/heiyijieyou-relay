import knex from "@/utils/knex";
import { logger } from "@/core/logger";
import { subtract, round } from "mathjs";
import { getExtractUrlToTask } from "@/utils/extractUrl";
import { getErrorReasonToTask } from "@/utils/extractErrors";
// 预扣费 ， 任务完成之后 多退少补
// 预扣费 先扣除指定积分 ，插入数据到任务表
async function preDeduction(options: {
  keyId: number;
  taskICode: string;
  // integral: number;
  userId: number;
  modelName: string;
  prompt?: string;
  supplierId: number;
  type: string;
  price: number;
}) {
  const price = options.price;
  const taskData = await knex("t_task").where("taskICode", options.taskICode).select("price", "id", "state").first();
  if (taskData) {
    // 如果taskData存在 且state为1，说明已有预扣费记录，计算差额后更新数据库
    if (taskData.state === 1) {
      const prevIntegral = taskData.price as number;
      const diff = round(subtract(options.price, prevIntegral), 10) as number;

      if (diff !== 0) {
        // 原子更新任务表中的预扣金额
        await knex("t_task").where("id", taskData.id).update({ price: options.price });

        // 补扣/退还用户金额差额
        if (diff > 0) {
          // 新预扣 > 旧预扣，需要额外扣减差额（允许扣到负数）
          await knex("t_user").where("id", options.userId).decrement("totalPoints", diff);

          // 若令牌有额度限制，同步扣减 key 余额差额（允许扣到负数）
          const keyData = await knex("t_key").where("id", options.keyId).select("quotaType").first();
          if (keyData?.quotaType == 1) {
            await knex("t_key").where("id", options.keyId).decrement("balance", diff);
          }
        } else {
          // 新预扣 < 旧预扣，退还多扣的差额给用户
          const writes: Promise<any>[] = [knex("t_user").where("id", options.userId).increment("totalPoints", -diff)];
          const keyData = await knex("t_key").where("id", options.keyId).select("quotaType").first();
          if (keyData?.quotaType == 1) {
            writes.push(knex("t_key").where("id", options.keyId).increment("balance", -diff));
          }
          await Promise.all(writes);
        }

        logger.http.debug(
          ["预扣费更新", options.modelName],
          `用户ID:${options.userId}，旧预扣:${prevIntegral}，新预扣:${options.price}，差额:${diff}`,
        );
      }

      return taskData.id;
    }
    // state 不为1（已结算或已退款），不允许重复预扣费
    throw new Error(`任务 ${options.taskICode} 状态异常(state=${taskData.state})，无法进行预扣费`);
  }
  // 原子扣减用户余额：WHERE totalPoints >= integral 保证不会扣成负数
  const userAffected = await knex("t_user")
    .where("id", options.userId)
    .where("totalPoints", ">=", options.price)
    .decrement("totalPoints", options.price);

  if (userAffected === 0) {
    const userIntegral = await knex("t_user").where("id", options.userId).select("totalPoints").first();
    throw new Error(`余额不足，当前余额为：${userIntegral?.totalPoints}, 预扣费余额为：${options.price}`);
  }

  // 检查并原子扣减令牌额度
  const keyData = await knex("t_key").where("id", options.keyId).select("quotaType", "balance").first();
  if (keyData?.quotaType == 1) {
    const keyAffected = await knex("t_key").where("id", options.keyId).where("balance", ">=", options.price).decrement("balance", options.price);

    if (keyAffected === 0) {
      // 令牌额度不足，回滚已扣的用户余额
      await knex("t_user").where("id", options.userId).increment("totalPoints", options.price);
      throw new Error(`该令牌余额不足,当前余额为：${keyData.balance}, 预扣费余额为：${options.price}`);
    }
  }

  // 插入任务记录
  const insertResult = await knex("t_task").insert({
    taskICode: options.taskICode,
    modelName: options.modelName,
    price: options.price,
    state: 1,
    keyId: options.keyId,
    userId: options.userId,
    prompt: options?.prompt ?? "",
    creationTime: Date.now(),
    supplierId: options.supplierId,
    type: options.type,
  });

  const taskId = Array.isArray(insertResult) ? insertResult[0] : insertResult;
  logger.http.debug(["模型预扣费", options.modelName], `用户ID:${options.userId}， 预扣费金额：${options.price}`);
  return taskId;
}
// 实际扣费  多退少补
async function actualPrice(taskId: number, realPrice: number, response: any, resultUrl?: string | null) {
  const completionTime = Date.now();
  let extractUrl;
  if (resultUrl) {
    extractUrl = resultUrl;
  } else {
    // 提取并保存 response 中的 url 到 t_task.extractUrl
    extractUrl = await getExtractUrlToTask(taskId, response);
  }

  let resultData = "";
  try {
    resultData = JSON.stringify(response);
  } catch {}

  // 原子抢锁：只有 state=1（待结算）才能更新为 state=2，防止重复结算
  const taskData = await knex("t_task").where("id", taskId).select("userId", "price", "keyId", "creationTime").first();
  if (!taskData) {
    logger.http.error(["实际扣费失败"], `任务ID:${taskId} 不存在`);
    return;
  }

  const affectedRows = await knex("t_task")
    .where("id", taskId)
    .where("state", 1)
    .update({
      price: realPrice,
      state: 2,
      resultData: resultData,
      completionTime: completionTime,
      timeConsuming: Math.floor((completionTime - taskData.creationTime!) / 1000),
      extractUrl: extractUrl ?? "",
    });

  if (affectedRows === 0) {
    logger.http.warn(["实际扣费跳过"], `任务ID:${taskId} 不存在或已结算(state<>1)`);
    return;
  }

  const { userId, price: prePrice } = taskData;

  // 差额 = 实际价格 - 预扣价格（正数说明预扣不足需补扣，负数说明预扣过多需退还）
  const diff = round(subtract(realPrice, prePrice!), 10) as number;
  const writes: Promise<any>[] = [
    // 累计消费合并到写操作中，避免脱离主流程
    knex("t_user").where("id", userId).increment("totalConsumption", realPrice),
  ];
  if (diff !== 0) {
    writes.push(knex("t_user").where("id", userId).increment("totalPoints", -diff));
  }
  // 检查对应key是否 限制额度
  const keyData = await knex("t_key").where("id", taskData.keyId).select("quotaType", "balance").first();
  if (keyData?.quotaType == 1 && diff !== 0) {
    writes.push(knex("t_key").where("id", taskData.keyId).increment("balance", -diff));
  }

  await Promise.all(writes);

  logger.http.debug(["实际扣费", `任务ID:${taskId}`], `用户ID:${userId}，预扣:${prePrice}，实际:${realPrice}，差额:${diff}`);
}

// 任务失败 退还预扣积分
async function refundPreDeduction(taskId: number, taskErrorData: Record<string, any> | string) {
  const completionTime = Date.now();

  // 提取 errorReason（不影响退款主流程）
  const errorReason = typeof taskErrorData == "string" ? taskErrorData : await getErrorReasonToTask(taskId, taskErrorData);

  // 原子抢锁：只有 state = 1（预扣状态）时才能 UPDATE 为 -1，杜绝二次退款
  // 已结算(state=2)或已退款(state=-1)的任务都不会被再次退款
  const affectedRows = await knex("t_task")
    .where("id", taskId)
    .where("state", 1) // 只允许预扣状态退款
    .update({
      state: -1,
      completionTime: completionTime,
      errorReason: errorReason ?? "上游返回错误",
    });

  if (affectedRows === 0) {
    logger.http.warn(["退还预扣跳过"], `任务ID:${taskId} 不存在或已退款(state=-1)`);
    return;
  }

  // 抢锁成功，查询任务数据用于退款
  const taskData = await knex("t_task").where("id", taskId).select("userId", "price", "keyId").first();
  if (!taskData) return;

  const { userId, price } = taskData;

  const writes: Promise<any>[] = [knex("t_user").where("id", userId).increment("totalPoints", price!)];

  const keyData = await knex("t_key").where("id", taskData.keyId).select("quotaType", "balance").first();
  if (keyData?.quotaType == 1) {
    writes.push(knex("t_key").where("id", taskData.keyId).increment("balance", price!));
  }
  await Promise.all(writes);

  logger.http.debug(["退还预扣", `任务ID:${taskId}`], `用户ID:${userId}，退还金额:${price}`);
}

export { preDeduction, actualPrice, refundPreDeduction };
