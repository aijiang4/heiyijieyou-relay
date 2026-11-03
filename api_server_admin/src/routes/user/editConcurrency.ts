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
      id: z.number(),
      apiReqMaxPerMin: z.number(),
      webReqMaxPerMin: z.number(),
    },
    "body",
  ),
  async (req, res) => {
    const { id, apiReqMaxPerMin, webReqMaxPerMin } = req.body;

    await u.knex("t_user").where({ id }).update({
      apiReqMaxPerMin,
      webReqMaxPerMin,
    });
    res.status(200).send(success("更新成功"));
  },
);
