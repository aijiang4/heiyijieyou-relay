import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success,error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();


  export default router.get( "/",async (req, res) => {
    const options = {
      mathMin: 1, //数学表达式的最小值
      mathMax: 10, // 数学表达式的最大值
      mathOperator: "+",
      noise: 8, // 干扰线条的数量
      color: true,
    };

    let captcha = u.captcha.createMathExpr(options);

    const data: any = { svg: captcha.data, captcha: u.md5(captcha.text + process.env.SALT_CAPTCHA) };

    if (req.app.get("env") === "dev") {
      data.key = captcha.text;
    }

    res.status(200).send(success(data))
  });

