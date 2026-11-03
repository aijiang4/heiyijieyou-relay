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
      oldPassword: z.string().min(6, "密码长度不能少于6位"),
      newPassword: z.string().min(6, "密码长度不能少于6位"),
    },
    "body",
  ),
  async (req, res) => {
    const { oldPassword, newPassword } = req.body;
    const user = req.user;

    // 查询用户信息
    const userData = await u.knex("t_user").where({ id: user?.id }).first();
    if (!userData) return res.status(400).send(error("用户不存在"));

    // 验证新密码和旧密码是否相同
    if (oldPassword === newPassword) return res.status(400).send(error("新密码不能与旧密码相同"));

    if (u.md5(oldPassword) !== userData.password) return res.status(400).send(error("旧密码错误"));

    // 更新密码
    await u
      .knex("t_user")
      .where({ id: user?.id })
      .update({
        password: u.md5(newPassword),
      });

    res.status(200).send(success("密码修改成功"));
  },
);
