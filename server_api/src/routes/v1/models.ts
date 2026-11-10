import express from "express";
import u from "@/utils";
import { success } from "@/lib/responseFormat";
import { getModelProtocol } from "@/utils/modelProtocol";

const router = express.Router();

// ACT: 兼容官方中转站的 /v1/models：modelInfo 描述模型的生成能力，
// 与客户端读取媒体模型清单的协议保持一致。
const modelInfoMap: Record<string, Record<string, unknown>> = {
  "gpt-image-2": {
    mode: ["text", "singleImage", "multiReference"],
    imageSizes: ["1K", "2K"],
    imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"],
  },
  "gpt-image-2.5-flare": {
    mode: ["text", "singleImage", "multiReference"],
    imageSizes: ["1K", "2K"],
    imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"],
  },
  "metaso-MiniMax-H3-768P": {
    mode: ["text", "startFrameOptional", ["imageReference:9", "videoReference:3", "audioReference:3"]],
    audio: "optional",
    durationResolutionMap: [
      { duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["768P"] },
    ],
  },
  "metaso-MiniMax-H3-2K": {
    mode: ["text", "startFrameOptional", ["imageReference:9", "videoReference:3", "audioReference:3"]],
    audio: "optional",
    durationResolutionMap: [
      { duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["2K"] },
    ],
  },
};

// GET /v1/models?type=text|image|video|audio
// 返回模型列表，格式兼容 OpenAI /models 接口
export default router.get("/", async (req, res) => {
  const { type } = req.query as { type?: string };

  try {
    let query = u
      .knex("t_model")
      .leftJoin("t_supplier", "t_model.supplierId", "t_supplier.id")
      .where("t_supplier.state", 1)
      .andWhere("t_model.visible", 1)
      .select(
        "t_model.id",
        "t_model.codeName as id",
        "t_model.codeName",
        "t_model.type",
        "t_model.illustrate",
        "t_model.token",
        "t_model.state",
      );

    if (type && type !== "all") {
      const types = String(type).split(",").map(t => t.trim()).filter(Boolean);
      if (types.length === 1) query = query.where("t_model.type", types[0]);
      else if (types.length > 1) query = query.whereIn("t_model.type", types);
    }

    const rows = await query;

    // 按 codeName 去重
    const seen = new Set<string>();
    const unique = rows.filter((r: any) => {
      if (seen.has(r.codeName)) return false;
      seen.add(r.codeName);
      return true;
    });

    // 转换为 OpenAI 格式
    const models = unique.map((r: any) => ({
      id: r.codeName,
      object: "model",
      created: 0,
      owned_by: r.codeName,
      modelInfo: modelInfoMap[r.codeName] ?? {},
      // ACT: 部分模型只能走 Responses 协议（如 gpt-6.1 系列不支持 chat/completions 的工具调用），
      // 客户端按这个字段选择接口。
      ...(getModelProtocol(r.codeName) ? { protocol: getModelProtocol(r.codeName) } : {}),
    }));

    res.status(200).send({
      object: "list",
      data: models,
    });
  } catch (e) {
    console.error("/v1/models error:", e);
    res.status(500).send({ error: { message: "获取模型列表失败", type: "server_error", code: 500 } });
  }
});
