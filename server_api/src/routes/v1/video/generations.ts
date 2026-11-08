import { createGenerateVideoHandler } from "@/routes/v1/video/generateVideo";
import { transformVideoCompatBody } from "@/utils/videoCompatTransform";

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error, openAIError } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields({
    model: z.string(),
    prompt: z.string(),
    duration: z.number().optional(),
    size: z.string().optional(),
    resolution: z.string().optional(), // 分辨率
    images: z.array(z.string()).optional().nullable(), // 图片/视频/音频
    metadata: z.any().optional(),
  }),
  async (req: any, res: any) => {
    try {
      req.body = transformVideoCompatBody(req.body);
    } catch (e) {
      return res.status(400).send(openAIError(u.error(e)?.message ?? "参数错误", 400));
    }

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
        // 也在正常扣费，接口却返回 400（调用方会以为失败而重试，造成重复扣费）。
        if (data && typeof data === "object" && data.code === 200) {
          if (data.data !== undefined && data.data !== null) taskICode = String(data.data);
          return;
        }
        submitError = data?.message ?? JSON.stringify(data);
      },
    };

    try {
      await createGenerateVideoHandler(u)(req, fakeRes);
    } catch (err: any) {
      return res.status(400).send(openAIError(err?.message ?? "任务提交失败", 400));
    }

    if (submitError) return res.status(400).send(openAIError(submitError, 400));
    if (!taskICode) return res.status(400).send(openAIError("任务提交失败", 400));

    // adapter 读 data.id 拿 taskId
    return res.json({ id: taskICode });
  },
);
