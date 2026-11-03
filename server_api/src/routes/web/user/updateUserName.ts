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
      userName: z.string().min(1),
    },
    "body",
  ),
  async (req, res) => {
    const { userName } = req.body;

    const userId = req.user?.id;

    await u.knex("t_user").where("id", userId).update({
      userName,
    });
    res.status(200).send(success("更新成功"));
  },
);
