import { createGenerateVideoHandler } from "@/routes/v1/video/generateVideo";
import { transformVideoCompatBody } from "@/utils/videoCompatTransform";

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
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
      return res.status(400).send(error(u.error(e)?.message ?? "参数错误"));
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
        submitError = JSON.stringify(data);
      },
    };

    try {
      await createGenerateVideoHandler(u)(req, fakeRes);
    } catch (err: any) {
      return res.status(400).send(error(err?.message ?? "任务提交失败"));
    }

    if (submitError) return res.status(400).send(error(submitError));
    if (!taskICode) return res.status(400).send(error("任务提交失败"));

    // adapter 读 data.id 拿 taskId
    return res.json({ id: taskICode });
  },
);
