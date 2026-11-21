import "@/core/processEvent"; //意外错误处理
import "@/core/loadEnv"; //加载环境变量

import { Connection } from "rabbitmq-client";
import u from "@/utils";
import { logger } from "@/core/logger";
import nodeMachineId from "node-machine-id";
import axios from "axios";

const instanceId = nodeMachineId.machineIdSync(true);
const rabbit = new Connection(process.env.RABBITMQ_URL);
rabbit.on("error", (err) => {
  logger.mq.warn([`实例ID:${instanceId}`, "MQ", "RabbitMQ"], "RabbitMQ连接失败" + err);
});
rabbit.on("connection", () => {
  logger.mq.debug([`实例ID:${instanceId}`, "MQ", "RabbitMQ"], "RabbitMQ连接成功");
});

/** 轮询间隔（ms）和最大轮询次数 */
const POLL_INTERVAL = Number(process.env.POLL_INTERVAL) || 10000;
const MAX_POLL_COUNT = Number(process.env.MAX_POLL_COUNT) || 300;

/** 同步图片任务队列名（独立于轮询队列） */
const SYNC_IMAGE_QUEUE = process.env.RABBITMQ_SYNC_IMAGE_NAME || "syncImageTask";

interface NextStepSuperRes {
  type: "superResolution";
  requestHeaders: Record<string, string>;
  submitUrl: string;
  submitBody: Record<string, any>;
  taskIdPath?: string;
  pollUrl: string;
  pollMethod?: "GET" | "POST";
  pollBody?: Record<string, any>;
  resultUrlPath?: string;
  errorMsgPath?: string;
}

interface PollReq {
  method?: "GET" | "POST" | string;
  url: string;
  header?: Record<string, string>;
  headers?: Record<string, string>;
  body?: any;
  // 轮询成功后的自定义处理（如音频需要用 file_id 获取 download_url）
  afterSuccess?: (pollData: any) => Promise<string>;
}

interface PollConfig {
  resultPath?: string | null;
  errorResult?: { errorPath?: string; errorRegx?: string } | null;
}

type PollResult = { status: "succeeded"; output: any; url: any } | { status: "failed" | "timeout"; reason: string };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 通用轮询：替换 URL 中的 {upstreamTaskId} 占位符后发起 GET 请求
 * 返回整个响应 data
 */
async function pollTask(pollReq: PollReq, upstreamTaskId: string): Promise<any> {
  const url = pollReq.url.replace("{upstreamTaskId}", upstreamTaskId);
  const method = (pollReq.method ?? "GET").toUpperCase() as "GET" | "POST";

  const headers = pollReq.header ?? pollReq.headers ?? {};
  const timeout = 30000;

  if (method === "POST") {
    // 关键：把 body 带上；若 body 缺失，默认给 RunningHub 的 query 结构
    const body = pollReq.body ?? { taskId: upstreamTaskId };

    const resp = await axios.post(url, body, {
      headers,
      timeout,
    });
    return resp.data;
  }

  const resp = await axios.get(url, {
    headers,
    timeout,
  });

  return resp.data;
}

/**
 * 从供应商轮询响应中解析任务状态
 * 返回 "pending" | "succeeded" | "failed"
 */
function parseStatus(data: any): "pending" | "succeeded" | "failed" {
  // 优先取 status/state 字段，兼容多级结构
  const rawVal =
    data?.status ??
    data?.state ??
    data?.task_status ??
    data?.data?.status ??
    data?.data?.state ??
    data?.data?.task_status ??
    data?.output?.task_status ??
    data?.data?.output?.task_status ??
    data?.metadata?.task_status ??
    // ACT: metaso 供应商响应包了一层 task，状态在 task.status。
    data?.task?.status ??
    data?.task?.state ??
    data?.task?.task_status ??
    data?.data?.task?.status ??
    data?.output?.task?.status ??
    "";
  // 强制转字符串后再 toLowerCase，避免中间值为数字/对象时 TypeError
  const raw: string = String(rawVal).toLowerCase();
  if (["succeeded", "success", "succeed", "completed", "done", "finish", "finished", "Success", "SUCCESS"].includes(raw)) {
    return "succeeded";
  }
  if (["failed", "failure", "error", "cancelled", "canceled", "FAILED"].includes(raw)) {
    return "failed";
  }
  return "pending";
}

/**
 * 从轮询响应中提取视频输出信息（兼容多供应商格式）
 */
function parseOutput(data: any): any {
  return data;
}

/**
 * 从轮询响应中提取风险检测信息，若供应商无此字段则返回默认值
 */
function parseRiskLevel(data: any): { risk_level: string; reason: string } {
  return {
    risk_level: data?.detectedRiskLevel?.risk_level ?? data?.risk_level ?? "none",
    reason: data?.detectedRiskLevel?.reason ?? data?.risk_reason ?? "",
  };
}

/**
 * 从轮询结果里取出第一个可用地址：兼容字符串、字符串数组与 { url } 对象。
 * 上游有的模型把结果地址放在字符串数组里（seedance / muse），有的直接给字符串。
 */
function pickFirstUrl(value: unknown): string | undefined {
  if (typeof value === "string") return value || undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = pickFirstUrl(item);
      if (hit) return hit;
    }
    return undefined;
  }
  if (value && typeof value === "object") return pickFirstUrl((value as { url?: unknown }).url);
  return undefined;
}

/**
 * 轮询直到任务完成（成功/失败/超时），期间 MQ 消息保持 unACKed
 * 只有 handler return 后消息才会被 ACK，从而保证重启后 RabbitMQ 重投
 *
 * 注意：RabbitMQ server 默认 consumer_timeout = 30min，若 MAX_POLL_COUNT * POLL_INTERVAL
 * 超过该值，需在服务端配置 consumer_timeout = false 或调大该值
 */
async function pollUntilComplete(
  taskICode: string,
  upstreamTaskId: string,
  pollReq: PollReq,
  config: PollConfig,
  logTags: string[],
): Promise<PollResult> {
  for (let count = 1; count <= MAX_POLL_COUNT; count++) {
    await sleep(POLL_INTERVAL);

    let pollData: any;
    try {
      pollData = await pollTask(pollReq, upstreamTaskId);
      logger.mq.debug([...logTags, `第${count}次轮询`], pollData);
    } catch (err: any) {
      logger.mq.warn([...logTags, `第${count}次轮询失败`], err?.response?.data);
      continue;
    }

    const status = parseStatus(pollData);

    if (status === "succeeded") {
      // ACT: 结果地址可能是字符串，也可能是字符串数组（seedance / muse 等），统一取第一个可用地址。
      let url = pickFirstUrl(u.deepGet(pollData, config.resultPath ?? "output.content.video_url"));
      // ACT: 个别模型的结果路径与文档不一致时，退回从 videos 列表里找第一个地址。
      if (!url) url = pickFirstUrl(u.deepGet(pollData, "data.result.videos"));
      // 如果配置了 afterSuccess 回调，在轮询成功后调用它获取最终 URL
      if (!url && pollReq.afterSuccess) {
        try {
          url = await pollReq.afterSuccess(pollData);
        } catch (err: any) {
          logger.mq.error([...logTags, "afterSuccess 失败"], err?.message ?? err);
          return { status: "failed", reason: `获取音频文件失败: ${err?.message ?? err}` };
        }
      }
      return { status: "succeeded", output: pollData, url };
    }

    if (status === "failed") {
      let failReason = "";
      if (config.errorResult?.errorPath) {
        const extracted = u.deepGet(pollData, config.errorResult.errorPath);
        if (extracted != null) {
          const extractedStr = String(extracted);
          failReason = extractedStr;
          if (config.errorResult.errorRegx) {
            const match = extractedStr.match(new RegExp(config.errorResult.errorRegx));
            if (match) failReason = match[1] !== undefined ? match[1] : match[0];
          }
        }
      }
      if (!failReason) failReason = pollData?.message ?? pollData?.error?.message ?? pollData?.data?.message ?? "任务失败";
      return { status: "failed", reason: failReason };
    }
  }

  return { status: "timeout", reason: `任务超时：超过最大轮询次数 ${MAX_POLL_COUNT}` };
}

/**
 * 同步图片任务入口
 * - 若消息携带顶层 syncResult（同步供应商直接返回），跳过 pollTask，直接解析结果
 * - 若无 syncResult，则走原有 pollTask 请求一次上游
 */
async function handleSyncImageTask(params: {
  taskICode: string;
  submitReq: {
    url: string;
    header: Record<string, string>;
    body: Record<string, any>;
    method?: string;
  };
  config?: {
    resultPath?: string;
    errorResult?: {
      errorPath?: string;
      errorRegx?: string;
    };
  };
}) {
  const { submitReq, config = {} } = params;

  // 校验 URL，避免 axios 抛出不明确的 Invalid URL
  if (!submitReq?.url) {
    const err = new Error(`同步图片任务 submitReq.url 为空，params=${JSON.stringify(params)}`);
    throw err;
  }
  const fetchResp = await fetch(submitReq.url, {
    method: submitReq?.method ?? "POST",
    headers: submitReq.header,
    body: JSON.stringify(submitReq.body),
  });
  if (!fetchResp.ok) {
    // 先取默认失败原因
    let failReason = "";
    const { errorPath = null, errorRegx = null } = config?.errorResult ?? {};
    if (errorPath) {
      const jsonError = await fetchResp.json();
      const extracted = u.deepGet(jsonError, errorPath);
      if (extracted !== undefined && extracted !== null) {
        const extractedStr = String(extracted);
        failReason = extractedStr;
        if (errorRegx) {
          const match = extractedStr.match(new RegExp(errorRegx));
          if (match) {
            // 优先取第一个捕获组，若无则取整体匹配
            failReason = match[1] !== undefined ? match[1] : match[0];
          }
          // 未匹配到正则时保留原 failReason
        }
      }
    }
    if (!failReason) failReason = `HTTP ${fetchResp.status}: ${await fetchResp.text()}`;

    throw new Error(failReason);
  }
  const submitResp = await fetchResp.json();

  // 兼容上游返回 HTTP 200 但 status 为 failed 的情况
  const respStatus = parseStatus(submitResp);
  if (respStatus === "failed") {
    const errorMsg = submitResp?.error?.message ?? submitResp?.message ?? submitResp?.data?.message ?? "任务失败";
    throw new Error(errorMsg);
  }

  const extractUrl = config?.resultPath ? u.deepGet(submitResp, config?.resultPath) : null;

  // 同步直返图片
  return {
    output: submitResp,
    extractUrl: extractUrl,
  };
}

/**
 * MQ 消费者：接收主后端推送的任务信息，在 handler 内完成全部轮询后才 return。
 *
 * 消息在 handler return 前始终处于 unACKed 状态，进程重启后 RabbitMQ 会自动重投，
 * 不再有重启丢任务的问题。
 */
const consumer = rabbit.createConsumer(
  {
    queue: process.env.RABBITMQ_NAME,
    concurrency: Number(process.env.CONCURRENCY) || 1,
    qos: {
      prefetchCount: Number(process.env.CONCURRENCY) || 1,
      global: true,
    },
  },
  async (msg) => {
    let taskICode = "unknown";
    let callbackType = "videoCallBack";
    try {
      const data = msg.body;
      const resData = JSON.parse(await u.zilb.unZipData(Buffer.from(data.taskData)));

      const {
        taskICode: _taskICode,
        upstreamTaskId,
        pollReq,
        config = {},
        nextStep = null,
      } = resData as {
        taskICode: string;
        upstreamTaskId: string;
        pollReq: PollReq;
        config?: {
          resultPath?: string;
          errorResult?: {
            errorPath?: string;
            errorRegx?: string;
          };
        };
        nextStep?: NextStepSuperRes | null;
      };
      taskICode = _taskICode;
      const { resultPath = null, errorResult = null } = config;
      // callbackType 由主后端发送任务时挂在消息体顶层，不在压缩的 taskData 内
      callbackType = data.callbackType ?? "videoCallBack";

      const logTags = [`实例ID:${instanceId}`, `任务:${taskICode}`, `上游ID:${upstreamTaskId}`];
      logger.mq.debug(logTags, "收到任务，开始轮询");

      // 第一阶段：轮询视频生成任务，handler 在此挂起，消息保持 unACKed
      const result = await pollUntilComplete(taskICode, upstreamTaskId, pollReq, { resultPath, errorResult }, logTags);

      if (result.status !== "succeeded") {
        logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], result.status === "timeout" ? "任务超时" : "任务失败");
        try {
          await u.callBack(
            "errorItem",
            {
              taskICode,
              instanceId,
              error: { message: result.reason },
            },
            callbackType,
          );
        } catch (cbErr: any) {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `errorItem 回调发送失败: ${cbErr.message}`);
        }
        return; // ACK：任务已终结（失败/超时），无需重投
      }

      logger.mq.info([`实例ID:${instanceId}`, `任务:${taskICode}`], "任务成功");
      const videoOutput = result.output;
      const videoUrl = result.url;

      if (!nextStep) {
        try {
          await u.callBack(
            "successItem",
            {
              taskICode,
              instanceId,
              output: videoOutput,
              extractUrl: videoUrl,
            },
            callbackType,
          );
        } catch (cbErr: any) {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `successItem 回调发送失败: ${cbErr.message}`);
        }
        return; // ACK
      }

      // 第二阶段：超分任务（inline，同一 handler 内完成，消息继续保持 unACKed）
      const ns = nextStep;
      try {
        const submitBody = JSON.parse(JSON.stringify(ns.submitBody).replace(/\{videoUrl\}/g, String(videoUrl ?? "")));

        const submitResp = await fetch(ns.submitUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...ns.requestHeaders },
          body: JSON.stringify(submitBody),
        });
        if (!submitResp.ok) {
          throw new Error(`超分提交失败 HTTP ${submitResp.status}: ${await submitResp.text()}`);
        }
        const submitData = await submitResp.json();
        logger.mq.info([`实例ID:${instanceId}`, `任务:${taskICode}`, "超分提交响应"], JSON.stringify(submitData));

        const superResTaskId = String(u.deepGet(submitData, ns.taskIdPath ?? "task_id") ?? submitData?.task_id ?? "");
        if (!superResTaskId) {
          throw new Error(`超分 API 未返回任务 ID，响应: ${JSON.stringify(submitData)}`);
        }
        logger.mq.info([`实例ID:${instanceId}`, `任务:${taskICode}`], `超分任务已提交 superResTaskId=${superResTaskId}`);

        const superPollBody = JSON.parse(JSON.stringify(ns.pollBody ?? {}).replace(/\{taskId\}/g, superResTaskId));
        const superPollUrl = (ns.pollUrl ?? "").replace(/\{taskId\}/g, superResTaskId);

        const superResult = await pollUntilComplete(
          taskICode,
          superResTaskId,
          {
            method: ns.pollMethod ?? "POST",
            url: superPollUrl,
            header: { "Content-Type": "application/json", ...ns.requestHeaders },
            body: superPollBody,
          },
          {
            resultPath: ns.resultUrlPath ?? "data.output_video_url",
            errorResult: ns.errorMsgPath ? { errorPath: ns.errorMsgPath } : null,
          },
          [`实例ID:${instanceId}`, `任务:${taskICode}`, `超分上游ID:${superResTaskId}`],
        );

        if (superResult.status !== "succeeded") {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `超分失败: ${superResult.reason}`);
          try {
            await u.callBack(
              "errorItem",
              {
                taskICode,
                instanceId,
                error: { message: superResult.reason },
              },
              callbackType,
            );
          } catch (cbErr: any) {
            logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `超分 errorItem 回调发送失败: ${cbErr.message}`);
          }
          return; // ACK
        }

        logger.mq.info([`实例ID:${instanceId}`, `任务:${taskICode}`], "超分任务成功");
        try {
          await u.callBack(
            "successItem",
            {
              taskICode,
              instanceId,
              output: videoOutput, // 原始视频响应，供主后端计费
              extractUrl: superResult.url,
            },
            callbackType,
          );
        } catch (cbErr: any) {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `超分 successItem 回调发送失败: ${cbErr.message}`);
        }
      } catch (err: any) {
        logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `超分提交失败: ${err.message}`);
        try {
          await u.callBack(
            "errorItem",
            {
              taskICode,
              instanceId,
              error: { message: err.message },
            },
            callbackType,
          );
        } catch (cbErr: any) {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `超分 errorItem 回调发送失败: ${cbErr.message}`);
        }
      }
    } catch (err: any) {
      // 兜底：消息解析失败或其他未预期异常，记录后 ACK 丢弃（避免毒消息无限重投）
      logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `consumer handler 未预期异常: ${err?.message ?? err}`);
      try {
        await u.callBack("errorItem", { taskICode, instanceId, error: { message: err?.message ?? "未知异常" } }, callbackType);
      } catch {}
    }
  },
);

consumer.on("ready", async () => {
  logger.mq.debug([`实例ID:${instanceId}`, "MQ", "RabbitMQ"], `${process.env.RABBITMQ_NAME}队列准备就绪`);
});
consumer.on("error", (err) => {
  logger.mq.warn([`实例ID:${instanceId}`, "MQ", "RabbitMQ", `实例ID:${instanceId}`, "任务队列错误"], err);
});

/**
 * MQ 消费者（同步图片任务）：接收任务后直接请求一次并回调结果
 * 约定消息体结构与轮询任务一致：{ taskICode, upstreamTaskId, pollReq }
 */
const syncImageConsumer = rabbit.createConsumer(
  {
    queue: SYNC_IMAGE_QUEUE,
    concurrency: Number(process.env.CONCURRENCY) || 1,
    qos: {
      prefetchCount: Number(process.env.CONCURRENCY) || 1,
      global: true,
    },
  },
  async (msg) => {
    let taskICode = "unknown";
    try {
      const unzipResult = await u.zilb.unZipData(Buffer.from(msg.body.taskData));

      const params: {
        taskICode: string;
        submitReq: { url: string; header: Record<string, string>; body: Record<string, any>; method?: string };
        config?: {
          resultPath?: string;
          errorResult?: {
            errorPath?: string;
            errorRegx?: string;
          };
        };
      } = JSON.parse(unzipResult);

      taskICode = params.taskICode;
      logger.mq.info([`实例ID:${instanceId}`, `任务:${taskICode}`], "收到同步图片任务");
      logger.mq.debug([`实例ID:${instanceId}`, `任务:${taskICode}`], `submitReq.url=${params.submitReq?.url}`);

      try {
        const result = await handleSyncImageTask(params);
        logger.mq.info([`实例ID:${instanceId}`, `任务:${taskICode}`], "同步图片任务成功");
        try {
          await u.callBack(
            "successItem",
            {
              taskICode,
              instanceId,
              output: result.output,
              extractUrl: result.extractUrl,
            },
            "imageCallBack",
          );
        } catch (cbErr: any) {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `successItem 回调发送失败: ${cbErr.message}`);
        }
      } catch (err: any) {
        const failReason = err?.message ?? "同步图片任务失败";
        logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], failReason);
        try {
          await u.callBack(
            "errorItem",
            {
              taskICode,
              instanceId,
              error: { message: failReason, raw: err?.raw },
            },
            "imageCallBack",
          );
        } catch (cbErr: any) {
          logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `errorItem 回调发送失败: ${cbErr.message}`);
        }
      }
    } catch (err: any) {
      // 兜底：消息解析失败或其他未预期异常
      logger.mq.error([`实例ID:${instanceId}`, `任务:${taskICode}`], `syncImageConsumer handler 未预期异常: ${err?.message ?? err}`);
      try {
        await u.callBack("errorItem", { taskICode, instanceId, error: { message: err?.message ?? "未知异常" } }, "imageCallBack");
      } catch {}
    }
  },
);

syncImageConsumer.on("ready", async () => {
  logger.mq.debug([`实例ID:${instanceId}`, "MQ", "RabbitMQ"], `${SYNC_IMAGE_QUEUE}队列准备就绪`);
});
syncImageConsumer.on("error", (err) => {
  logger.mq.warn([`实例ID:${instanceId}`, "MQ", "RabbitMQ", `实例ID:${instanceId}`, "同步图片任务队列错误"], err);
});
