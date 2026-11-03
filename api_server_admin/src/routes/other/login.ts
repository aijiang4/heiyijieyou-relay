import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post(
  "/",
  validateFields(
    {
      username: z.string(),
      password: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { username, password } = req.body;

    const data = await u.knex("t_adminUser").where("username", "=", username).andWhere("state", 1).first();

    if (!data) return res.status(400).send(error("登录失败"));

    if (data.password == u.md5(password) && data.username == username) {
      const token = u.getToken(
        {
          id: data.id,
          username: data.username,
          phone: data.phone,
        },
        "30Days",
        process.env.ADMIN_TOKEN_SECRET as string,
      );

      res.status(200).send(
        success(
          {
            token: token,
            info: {
              username: data.username,
              phone: data.phone,
              id: data.id,
            },
          },
          "登录成功",
        ),
      );
    } else {
      res.status(400).send(error("用户名或密码错误"));
    }
  },
);
