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
        state: z.number(),
      },"body"),
    async (req, res) => {
      const { id, state } = req.body;
      await u.knex("t_key").where({ id, userId: req.user?.id }).update({ state: state });
      res.status(200).send(success("操作成功"))
    },
  );

