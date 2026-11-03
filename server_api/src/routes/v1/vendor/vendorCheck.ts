import express from "express";
import u from "@/utils";
import { success } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
import { z } from "zod";
const router = express.Router();

/**
 * 比较两个版本号的大小
 * @param v1 版本号1，如 "1.1.3"
 * @param v2 版本号2，如 "1.2"
 * @returns 1 表示 v1 > v2, -1 表示 v1 < v2, 0 表示相等
 */
function compareVersions(v1: string, v2: string): number {
  const parts1 = v1.split(".").map(Number);
  const parts2 = v2.split(".").map(Number);
  const maxLen = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = parts1[i] ?? 0;
    const num2 = parts2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }

  return 0;
}

export default router.post(
  "/",
  validateFields({
    version: z.string(),
  }),
  async (req, res) => {
    const { version } = req.body;
    const vendorData = await u.knex("t_vendor").where("state", 1).first();

    if (!vendorData) {
      return res.status(200).send(success({ needUpdate: false, vendorVersion: "", notice: "" }));
    }

    const vendorVersion: string = vendorData.version!;
    // 如果供应商版本大于客户端版本，允许更新
    const needUpdate = compareVersions(vendorVersion, version) > 0;

    res.status(200).send(success({ needUpdate: needUpdate, vendorVersion: vendorVersion, notice: vendorData?.notice }));
  },
);
