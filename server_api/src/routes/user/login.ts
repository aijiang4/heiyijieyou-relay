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
      userName: z.string(),
      password: z.string(),
      // ACT: 与官方一致支持图形验证码；客户端提交 md5(答案+盐)，服务端用同样算法比对。
      captcha: z.string().optional(),
      originalCaptcha: z.string().optional(),
    },
    "body",
  ),
  async (req, res) => {
    const { userName, password, captcha, originalCaptcha } = req.body;

    if (captcha && originalCaptcha) {
      const salt = process.env.SALT_CAPTCHA;
      if (!salt) return res.status(400).send(error("图形验证码未启用"));
      if (u.md5(`${String(captcha).trim()}${salt}`) !== String(originalCaptcha)) return res.status(400).send(error("图形验证码错误"));
    }

    // 先按手机号查，查不到再按邮箱查
    let userData = await u.knex("t_user").where("phone", userName).andWhere("state", 1).andWhere("isDel", 0).first();
    const isPhone = !!userData;

    if (!userData) {
      userData = await u.knex("t_user").where("email", userName).andWhere("state", 1).andWhere("isDel", 0).first();
    }

    if (!userData || !userData.password) return res.status(400).send(error("用户名或密码错误"));
    // phone 字段匹配 → MD5，email 字段匹配 → bcrypt
    const passwordMatch = isPhone ? u.md5(password) === userData.password : await u.hash.comparePassword(password, userData.password);
    if (!passwordMatch) return res.status(400).send(error("用户名或密码错误"));
    const token = u.getToken(
      {
        id: userData.id,
        userName: userData.userName,
        phone: userData.phone,
      },
      "30Days",
      process.env.USER_TOKEN_SECRET as string,
    );
    res.status(200).send(
      success(
        {
          token: token,
          info: {
            userName: userData.userName,
            phone: userData.phone,
          },
        },
        "登录成功",
      ),
    );
  },
);
