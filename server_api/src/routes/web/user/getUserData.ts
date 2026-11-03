import express from "express";
import u from "@/utils";

import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.get("/", async (req, res) => {
  const userData = await u.knex("t_user").where("id", req.user?.id).first();
  if (userData) {
    delete userData.password;
  }
  res.status(200).send(success(userData));
});
