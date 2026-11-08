import { createGenerateImageHandler } from "@/routes/v1/image/generateImage";
import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();
const sizeMap: Record<string, string> = {
  "256x256": "1K",
  "512x512": "1K",
  // 上游 1:1@1k 就是 1024×1024，这里原先映射成 2K 会多渲染一倍像素。
  "1024x1024": "1K",
  "1792x1024": "2K",
  "1024x1792": "2K",
  "2048x2048": "2K",
  "4096x4096": "4K",
};

// 常见宽高比：OpenAI 像素尺寸需要换算成比例时，取最接近的一档
const COMMON_RATIOS: [number, number][] = [
  [1, 1], [16, 9], [9, 16], [4, 3], [3, 4], [3, 2], [2, 3],
  [5, 4], [4, 5], [2, 1], [1, 2], [21, 9], [9, 21], [3, 1], [1, 3],
];

function nearestRatio(width: number, height: number): string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return "1:1";
  const target = width / height;
  let best = COMMON_RATIOS[0];
  let bestDiff = Infinity;
  for (const ratio of COMMON_RATIOS) {
    const diff = Math.abs(ratio[0] / ratio[1] - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = ratio;
    }
  }
  return `${best[0]}:${best[1]}`;
}

const POLL_INTERVAL_MS = 2_000;
// nginx `location ^~ /v1/` 的 proxy_read_timeout 是 300s，后端留 60s 余量，
// 让「图片生成超时」由本服务返回明确错误，而不是 nginx 先 504 掉。
const MAX_WAIT_MS = 4 * 60 * 1000;

export default router.post(
  "/",
  validateFields({
    model: z.string(),
    prompt: z.string(),
    n: z.number().optional(),
    size: z.string().optional(),
    quality: z.string().optional(),
    style: z.string().optional(),
    response_format: z.string().optional(),
    user: z.string().optional(),
    image: z.array(z.string().nullable()).optional().nullable(),
    metadata: z.any().optional(),
  }),
  async (req: any, res: any) => {
    const { metadata, model, prompt, size, image = [], ...reset } = req.body;
    // ACT: 调用方传入的 metadata 必须原样保留 —— 供应商脚本靠它拿比例、分辨率、
    // 参考图等参数；此前这里把 metadata 解构出来后直接丢弃，等于抹掉了这些信息。
    const callerMeta = metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : {};
    // OpenAI 的像素尺寸换算成「比例 + 分辨率」，供供应商脚本拼上游参数
    const pixel = typeof size === "string" ? size.trim().match(/^(\d+)x(\d+)$/i) : null;
    const mappedResolution = size && sizeMap[size];
    const derivedMeta: Record<string, any> = {};
    if (pixel && !callerMeta.aspectRatio) derivedMeta.aspectRatio = nearestRatio(Number(pixel[1]), Number(pixel[2]));
    if (mappedResolution && !callerMeta.resolution) derivedMeta.resolution = mappedResolution.toLowerCase();
    req.body = {
      model,
      prompt,
      size: (size && sizeMap[size]) || size,
      images: image,
      metadata: {
        ...callerMeta,
        ...reset,
        ...derivedMeta,
      },
    };

    // 用假 res 捕获异步 handler 写入的 taskICode
    let taskICode: string | null = null;
    let submitError: string | null = null;

    const fakeRes: any = {
      success: (data: any) => {
        taskICode = String(data);
      },
      error: (msg: any) => {
        submitError = String(msg ?? "任务提交失败");
      },
      errorBody: (msg?: any) => {
        submitError = String(msg ?? "请求失败");
      },
      json: (data: any) => {
        submitError = JSON.stringify(data);
      },
      status: () => fakeRes,
      send: (data: any) => {
        // success() 与 error() 都是通过 res.send() 输出的，靠 code 字段区分：
        //   成功 → { code: 200, data: taskICode, message: "成功" }
        //   失败 → { code: 400, data: null, message: "…" }
        // 早期实现不管成功失败都写进 submitError，导致任务其实已提交、
        // 也在正常扣费，接口却返回 400（客户端会以为失败而重试，造成重复扣费）。
        if (data && typeof data === "object" && data.code === 200) {
          if (data.data !== undefined && data.data !== null) taskICode = String(data.data);
          return;
        }
        submitError = data?.message ?? JSON.stringify(data);
      },
    };

    try {
      await createGenerateImageHandler(u)(req, fakeRes);
    } catch (err: any) {
      return res.status(400).send(openAIError(err?.message ?? "任务提交失败", 400));
    }

    if (submitError) return res.status(400).send(openAIError(submitError, 400));
    if (!taskICode) return res.status(400).send(openAIError("任务提交失败", 400));

    // 轮询等待完成
    const apiKeyData = req.userKey;
    const deadline = Date.now() + MAX_WAIT_MS;

    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

      // 先查 Redis（回调 worker 写终态）
      const cached = await u.redis.get<{ state: number; errorReason?: string }>(`toonflowApi:image:${apiKeyData?.userId}:task:${taskICode}`);
      if (cached?.state === -1) return res.status(400).send(openAIError(cached.errorReason ?? "图片生成失败", 400));

      // 回落 DB 查询
      const task = await u.knex("t_task").where({ taskICode, userId: apiKeyData?.userId }).select("state", "extractUrl", "errorReason").first();

      if (!task) continue;

      if (task.state === 2) {
        return res.json({
          created: Math.floor(Date.now() / 1000),
          data: [{ url: task.extractUrl ?? null }],
        });
      }

      if (task.state === -1) {
        return res.status(400).send(openAIError(task.errorReason ?? "图片生成失败", 400));
      }
    }

    return res.status(400).send(openAIError("图片生成超时", 400));
  },
);
