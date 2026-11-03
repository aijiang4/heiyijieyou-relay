import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", validateFields({}, "body"), async (req, res) => {
  const userId = req.user?.id;
  const user = await u.knex("t_user").where("id", userId).first("earlyWarning", "earlyWarningValue");
  if (!user) return res.status(400).send(error("用户不存在"));
  res.status(200).send(
    success({
      earlyWarning: user.earlyWarning,
      earlyWarningValue: user.earlyWarningValue,
    }),
  );
});
