import express from "express";
import { success } from "@/lib/responseFormat";

// ACT: 站点能力开关：客户端据此决定是否展示图形验证码与短信验证码，避免展示无法完成的表单。
const placeholder = /^(app_id|sign_name|region|template_id|000000|)$/i;
const smsConfigured = () =>
  [process.env.TENCENT_SMS_APP_ID, process.env.TENCENT_SMS_SIGN_NAME, process.env.TENCENT_SMS_REGISTER_TEMPLATE_ID].every(
    (value) => typeof value === "string" && value.trim() !== "" && !placeholder.test(value.trim()),
  );

const router = express.Router();

export default router.get("/", async (req, res) => {
  res.status(200).send(success({ captcha: true, sms: smsConfigured() }));
});
