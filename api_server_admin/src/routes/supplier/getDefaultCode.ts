import defaultCode from "@/utils/supplierDefaultCode";

import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";
const router = express.Router();

export default router.post("/", async (req, res) => {
  res.status(200).send(success({ code: defaultCode }));
});
