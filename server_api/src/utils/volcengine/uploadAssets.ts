import knex from "@/utils/knex";
import vlocenApi from "./index";
import error from "@/utils/error";
import { v4 as uuid } from "uuid";
import * as crypto from "crypto";
import sharp from "sharp";
import oss from "@/utils/oss";
import { logger } from "@/core/logger";

/** MIME 类型与文件扩展名映射 */
const TYPE_MAP = {
  Image: { ext: "png", mime: "image/png" },
  Video: { ext: "mp4", mime: "video/mp4" },
  Audio: { ext: "mp3", mime: "audio/mpeg" },
} as const;

/** 轮询配置 */
const POLL_CONFIG = {
  maxRetries: 120, // 最大轮询次数
  retryInterval: 2000, // 每次间隔 2 秒
} as const;

/** 判断是否为 HTTP(S) URL */
const URL_RE = /^https?:\/\//i;

/** 图片宽高比限制 */
const ASPECT_RATIO = { MIN: 0.4, MAX: 2.5 } as const;

/**
 * 检查并修正图片宽高比
 * 如果宽高比超出 [0.4, 2.5] 范围，通过填充透明背景居中放置原图来调整
 *
 * @param buffer - 原始图片 Buffer
 * @returns 调整后的 Buffer 及是否发生过调整
 */
async function ensureAspectRatio(buffer: Buffer): Promise<{ buffer: Buffer; adjusted: boolean }> {
  const metadata = await sharp(buffer).metadata();

  const { width = 1, height = 1 } = metadata;
  const ratio = width / height;

  if (ratio >= ASPECT_RATIO.MIN && ratio <= ASPECT_RATIO.MAX) {
    return { buffer, adjusted: false };
  }

  // 计算新画布尺寸
  let newWidth = width;
  let newHeight = height;

  if (ratio < ASPECT_RATIO.MIN) {
    // 图片过窄/过高 → 加宽到 MIN 比例
    newWidth = Math.round(height * ASPECT_RATIO.MIN);
    logger.app.debug(["volcengine", "uploadAssets"], `宽高比 ${ratio.toFixed(2)} < ${ASPECT_RATIO.MIN}，加宽至 ${newWidth}x${newHeight}`);
  } else {
    // 图片过宽/过矮 → 加高到 MAX 比例
    newHeight = Math.round(width / ASPECT_RATIO.MAX);
    logger.app.debug(["volcengine", "uploadAssets"], `宽高比 ${ratio.toFixed(2)} > ${ASPECT_RATIO.MAX}，加高至 ${newWidth}x${newHeight}`);
  }

  const padded = await sharp({
    create: {
      width: newWidth,
      height: newHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: buffer, gravity: "center" }])
    .png()
    .toBuffer();

  return { buffer: padded, adjusted: true };
}

/**
 * 上传资产到火山引擎
 *
 * 流程：
 * 1. 判断输入是 URL 还是 base64，分别计算 hash
 * 2. 查询数据库缓存，命中则直接返回已有 assetId
 * 3. base64: 上传到阿里云 OSS 获取公网 URL；URL: 直接使用
 * 4. 调用火山引擎 CreateAsset 创建资产
 * 5. 轮询 GetAsset 直到状态变为 Active / Failed
 * 6. 将 hash → assetId 映射写入数据库缓存
 *
 * @param source - base64 编码内容 或 HTTP(S) URL
 * @param type   - 资产类型
 * @returns 成功返回 assetId，失败返回 null
 */
export default async function (source: string, type: "Image" | "Video" | "Audio"): Promise<string | null> {
  let ossPath: string | null = null; // OSS 路径，用于上传后清理
  try {
    // ========== 1. 判断类型 & 计算 hash ==========
    const isUrl = URL_RE.test(source);
    const hash = crypto.createHash("sha256").update(source).digest("hex");

    // ========== 2. 查询数据库缓存 ==========

    const cached = await knex("t_assetCache").where({ hash }).first();
    if (cached?.assetId) {
      logger.app.debug(["volcengine", "uploadAssets"], `缓存命中: ${cached.assetId}`);
      return `asset://${cached.assetId}`;
    }

    // ========== 3. 准备素材 URL ==========
    let assetUrl: string; // 传给火山引擎的 URL

    if (isUrl) {
      if (type === "Image") {
        // URL 图片：下载后检查宽高比，必要时修正后上传 OSS
        const res = await fetch(source);
        const arrayBuffer = await res.arrayBuffer();
        let imgBuffer = Buffer.from(arrayBuffer);

        const { buffer: fixedBuffer, adjusted } = await ensureAspectRatio(imgBuffer);
        if (adjusted) {
          ossPath = `volcengine/image/${uuid()}.png`;
          const dataUri = `data:image/png;base64,${fixedBuffer.toString("base64")}`;
          await oss.writeFile(ossPath, dataUri);
          assetUrl = await oss.getSignedUrl(ossPath);
          logger.app.debug(["volcengine", "uploadAssets"], `URL 图片宽高比已修正并上传 OSS: ${assetUrl}`);
        } else {
          assetUrl = source;
          logger.app.debug(["volcengine", "uploadAssets"], `使用外部 URL: ${assetUrl}`);
        }
      } else {
        // 非图片直接使用已有 URL
        assetUrl = source;
        logger.app.debug(["volcengine", "uploadAssets"], `使用外部 URL: ${assetUrl}`);
      }
    } else {
      // base64 → 上传 OSS
      const rawBase64 = source.replace(/^data:[^;]+;base64,/, "");
      let imgBuffer = Buffer.from(rawBase64, "base64");

      // 图片类型检查宽高比
      if (type === "Image") {
        const { buffer: fixedBuffer } = await ensureAspectRatio(imgBuffer);
        imgBuffer = fixedBuffer as Buffer<ArrayBuffer>;
      }

      const { ext, mime } = TYPE_MAP[type];
      ossPath = `volcengine/${type.toLowerCase()}/${uuid()}.${ext}`;
      const dataUri = `data:${mime};base64,${imgBuffer.toString("base64")}`;

      await oss.writeFile(ossPath, dataUri);
      assetUrl = await oss.getSignedUrl(ossPath);
      logger.app.debug(["volcengine", "uploadAssets"], `OSS 上传完成: ${assetUrl}`);
    }

    // ========== 4. 创建资产 ==========
    const res = await vlocenApi.CreateAsset({
      GroupId: process.env.VOLC_ASSETGROUP_ID,
      URL: assetUrl,
      Name: uuid(),
      AssetType: type,
    });

    const assetId: string = res.data.Result.Id;
    logger.app.info(["volcengine", "uploadAssets"], `资产已创建: ${assetId}`);

    // ========== 5. 轮询状态 ==========
    for (let i = 0; i < POLL_CONFIG.maxRetries; i++) {
      const taskRes = await vlocenApi.GetAsset({
        Id: assetId,
        AssetType: type,
      });

      const status: string = taskRes.data.Result.Status;

      if (status == "Active") {
        logger.app.info(["volcengine", "uploadAssets"], `资产就绪: ${assetId}`);
        break;
      }

      if (status === "Failed") {
        const errorMsg = taskRes.data.Result.Error?.Message || "未知错误";
        logger.app.error(["volcengine", "uploadAssets"], `资产创建失败: ${errorMsg}`);
        return source;
      }

      // Processing — 等待后继续轮询
      await new Promise((resolve) => setTimeout(resolve, POLL_CONFIG.retryInterval));
    }

    // ========== 6. 写入缓存 ==========
    try {
      const insertData = {
        hash,
        assetId: assetId,
        assetType: type,
        createTime: Date.now(),
      };

      await knex("t_assetCache").insert(insertData);
    } catch (e) {
      // 缓存写入失败不影响主流程
    }

    // 清理 OSS 临时文件（仅 base64 上传场景）
    if (ossPath) {
      try {
        await oss.deleteFile(ossPath);
      } catch (err) {
        logger.http.error(`文件删除失败:${error(err).message}`, ossPath);
      }
    }

    return `asset://${assetId}`;
  } catch (err: any) {
    logger.app.error(["volcengine", "uploadAssets"], error(err).message);
    if (ossPath) {
      try {
        await oss.deleteFile(ossPath);
      } catch (err) {
        logger.http.error(`文件删除失败:${error(err).message}`, ossPath);
      }
    }
    return source;
  }
}
