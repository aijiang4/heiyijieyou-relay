import express from "express";
import u from "@/utils";
import { success, error, openAIError } from "@/lib/responseFormat";
import { calcBilling2 } from "@/utils/priceProcess/config";
import { z } from "zod";
import { validateFields } from "@/middleware/middleware";

// ACT: 兼容官方中转站的 /v1/price：按模型计费配置给出估价，不创建任务也不扣费。
const router = express.Router();

const TIPS = "价格可能会有所浮动，具体价格以实际结算为准";

function parseBillingData(value: unknown): Record<string, any> {
  if (!value) return {};
  if (typeof value === "object") return value as Record<string, any>;
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function unitLabel(type: string) {
  if (type === "image") return "元/张";
  if (type === "video") return "元/秒";
  if (type === "audio") return "元/次";
  return "元";
}

function yuan(value: number) {
  return value.toFixed(2);
}

export default router.post(
  "/",
  validateFields(
    {
      model: z.string(),
      type: z.string().optional(),
    },
    "body",
  ),
  async (req, res) => {
    try {
      const model = String(req.body.model);
      const row = await u
        .knex("t_model")
        .where("codeName", model)
        .where("visible", 1)
        .select("id", "supplierId", "type", "billingType", "billingData")
        .first();
      // ACT: 未知模型不做猜测，返回空报价让调用方保留占位。
      if (!row) return res.status(200).send(success(null));

      const type = String(row.type ?? req.body.type ?? "");
      const billingData = parseBillingData(row.billingData);
      const billingType = Number(row.billingType);
      let priceText: string | null = null;
      let tips = TIPS;

      if (billingType === 1 || billingType === 2) {
        const fixed = Number(billingData.fixedPrice);
        if (Number.isFinite(fixed)) {
          // ACT: 按次计费用于图片与音频，按秒计费用于视频。
          const unit = billingType === 2 && type === "video" ? "元/秒" : unitLabel(type);
          priceText = `约${yuan(fixed)}${unit}`;
        }
      } else if (billingType === 4) {
        // ACT: 规则计费按请求参数命中计费方案，total 已是本次任务的完整金额。
        const result = calcBilling2(billingData as any, req.body, undefined);
        if (result && Number.isFinite(result.total)) {
          priceText = `约${yuan(result.total)}元`;
          const description = result.matched_plan;
          if (typeof description === "string" && description.trim()) tips = `${description.trim()}；${TIPS}`;
        }
      } else if (billingType === 0) {
        const input = Number(billingData.inputPrice);
        const output = Number(billingData.outputPrice);
        if (Number.isFinite(input) && Number.isFinite(output)) {
          // ACT: 文本模型按 token 计费，金额随输入输出长度变化，只给单价参考。
          priceText = "按 token 计费";
          tips = `输入 ${input} 元/百万 token，输出 ${output} 元/百万 token；${TIPS}`;
        }
      }

      if (priceText === null) return res.status(200).send(success(null));
      res.status(200).send(success({ price: priceText, tips }));
    } catch (e) {
      u.logger.app.error(["price", "query"], `价格查询失败 ${u.error(e).message}`);
      res.status(500).send(openAIError("价格查询失败", 500));
    }
  },
);
