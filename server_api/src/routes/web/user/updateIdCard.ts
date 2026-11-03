const Wi = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2, 1];
const ValideCode = [1, 0, 10, 9, 8, 7, 6, 5, 4, 3, 2];

function isTrueValidateCodeBy18IdCard(a: string[]): boolean {
  const last = a[17].toLowerCase() === "x" ? 10 : parseInt(a[17]);
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Wi[i] * parseInt(a[i]);
  return last === ValideCode[sum % 11];
}

function isValidityBrithBy18IdCard(id: string): boolean {
  const y = id.substring(6, 10),
    m = id.substring(10, 12),
    d = id.substring(12, 14);
  const date = new Date(+y, +m - 1, +d);
  return date.getFullYear() === +y && date.getMonth() === +m - 1 && date.getDate() === +d;
}

function isValidityBrithBy15IdCard(id: string): boolean {
  const y = id.substring(6, 8),
    m = id.substring(8, 10),
    d = id.substring(10, 12);
  const date = new Date(+y, +m - 1, +d);
  return date.getFullYear() - 1900 === +y && date.getMonth() === +m - 1 && date.getDate() === +d;
}

function validateIdCard(idCard: string): boolean {
  idCard = idCard.trim().replace(/ /g, "");
  if (idCard.length === 15) return isValidityBrithBy15IdCard(idCard);
  if (idCard.length === 18) {
    return isValidityBrithBy18IdCard(idCard) && isTrueValidateCodeBy18IdCard(idCard.split(""));
  }
  return false;
}

import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      idCard: z.string().refine(validateIdCard, "身份证号格式不正确"),
      realName: z
        .string()
        .min(2, "姓名至少2个字符")
        .max(20, "姓名不能超过20个字符")
        .refine((v) => /^[\u4e00-\u9fa5·]+$/.test(v), "仅支持中国大陆姓名"),
    },
    "body",
  ),
  async (req, res) => {
    const { idCard, realName } = req.body;
    const userId = req.user?.id;
    const userCard = await u.knex("t_user").where({ id: userId }).select("idCard").first();
    if (userCard?.idCard) return res.status(400).send(error("请勿重复认证"));
    const status = await u.vlocenApi.idcardVerification({
      idcardName: realName,
      idcardNo: idCard,
    });
    if (status != "success") return res.status(400).send(error("检查内容是否正确"));
    await u.knex("t_user").where({ id: userId }).update({
      idCard,
      realName,
    });
    const timout = Math.random() + 1;
    await new Promise((resolve) => setTimeout(resolve, timout * 1000));
    res.status(200).send(success("实名认证成功"));
  },
);
