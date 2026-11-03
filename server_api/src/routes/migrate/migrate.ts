import { divide, round } from "mathjs";
import dayjs from "dayjs";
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
      mail: z.string(),
      userName: z.string(),
      phone: z.string(),
      password: z.string(),
    },
    "body",
  ),
  async (req, res) => {
    const { mail, userName, phone, password } = req.body;
    const newApiUser = await u.knex("users").where({ email: mail }).first();
    if (!newApiUser) return res.status(400).send(error("不是老用户，仅支持迁移老用户"));
    //查询是否存在
    const userNameData = await u.knex("t_user").where({ userName }).first();
    const phoneData = await u.knex("t_user").where({ phone }).first();
    if (userNameData) return res.status(400).send(error("用户名已存在"));
    if (phoneData) return res.status(400).send(error("手机号已存在"));
    //是否迁移过
    const isMigrated = await u.knex("t_isMigrate").where({ newApiUserId: newApiUser.id }).first();
    if (isMigrated?.isMigrate) return res.status(400).send(error("该用户已迁移过了"));
    if (isMigrated) {
      await u.knex("t_isMigrate").where({ newApiUserId: newApiUser.id }).update({ isMigrate: 1 });
    } else {
      await u.knex("t_isMigrate").insert({ newApiUserId: newApiUser.id, isMigrate: 1 });
    }
    const [userId] = await u.knex("t_user").insert({
      userName,
      phone,
      state: 1,
      password: u.md5(password),
      createTime: dayjs().valueOf(),
    });
    //拿到余额，等比换成积分插入到表
    const balance = round(divide(Number(newApiUser.quota || 0), 50));
    await u.knex("t_user").where("id", userId).update({ totalPoints: balance });
    //Todo
    res.status(200).send(success(`迁移成功`));
  },
);
