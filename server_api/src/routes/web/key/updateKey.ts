import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success,error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

  export default router.post( "/",
    validateFields( {
        id: z.number(),
        name: z.string(),
        groupId: z.number(),
        quotaType: z.number(),
        expirationType: z.number(),
        balance: z.number().optional(),
        expirationTime: z.number().optional(),
      },"body"),
    async (req, res) => {
      const { id, name, groupId, quotaType, expirationType, balance, expirationTime } = req.body;
      const data: Record<string, unknown> = {
        name,
        groupId,
        quotaType,
        expirationType,
      };
      if (balance !== undefined) data.balance = balance;
      if (expirationTime !== undefined) data.expirationTime = expirationTime;
      await u.knex("t_key").where("id", id).andWhere("userId", req.user?.id).update(data);
      res.status(200).send(success("更新成功"))
    },
  );

