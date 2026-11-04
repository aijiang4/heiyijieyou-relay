import captcha from "svg-captcha";
captcha as CaptchaStatic;

import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

// ACT: svg-captcha 的干扰线和数字用的是同一档灰度（#111–#999 对 #000–#444），
// 干扰线压在数字上会被当成笔画，用户常常把算式读错、第一次登录失败。
// 这里只把干扰线调浅，保留干扰效果但不影响识读。
function lightenNoise(svg: string) {
  return svg.replace(/stroke="#([0-9a-f]{3})"/gi, (_match, hex: string) => {
    const expanded = hex.split("").map(char => char + char).join("");
    const value = parseInt(expanded, 16);
    const mix = (channel: number) => Math.round(channel + (255 - channel) * 0.72);
    const channels = [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff].map(mix);
    return `stroke="#${channels.map(channel => channel.toString(16).padStart(2, "0")).join("")}"`;
  });
}

export default router.get("/", async (req, res) => {
  const options = {
    mathMin: 1, //数学表达式的最小值
    // ACT: 操作数限制在个位数，字符更少、间距更大，不会出现「10+8」这种两位数加法。
    mathMax: 9, // 数学表达式的最大值
    mathOperator: "+",
    noise: 2, // 干扰线条的数量
    color: false,
  };
  const c = captcha.createMathExpr(options);
  const data: any = { svg: lightenNoise(c.data), captcha: u.md5(c.text + process.env.SALT_CAPTCHA) };
  // if (req.app.get("env") === "dev") {
  //   data.key = c.text;
  // }
  res.status(200).send(success(success(data)));
});
