import captcha from "svg-captcha";
captcha as CaptchaStatic;

import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get("/", async (req, res) => {
  const options = {
    mathMin: 1, //数学表达式的最小值
    mathMax: 20, // 数学表达式的最大值
    mathOperator: "+",
    noise: 5, // 干扰线条的数量
    color: false,
  };
  const c = captcha.createMathExpr(options);
  const data: any = { svg: c.data, captcha: u.md5(c.text + process.env.SALT_CAPTCHA) };
  // if (req.app.get("env") === "dev") {
  //   data.key = c.text;
  // }
  res.status(200).send(success(success(data)));
});
