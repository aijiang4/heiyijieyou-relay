import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", async (req, res) => {
  let data = await u.knex("t_helpCenter").select("*").first();
  if (!data) {
    await u.knex("t_helpCenter").insert({
      helpCenter: "",
      contactUs: "",
    });
    data = await u.knex("t_helpCenter").select("*").first();
  }

  res.status(200).send(
    success({
      id: data?.id,
      helpCenter: typeof data?.helpCenter === "string" ? data.helpCenter : "",
    }),
  );
});
