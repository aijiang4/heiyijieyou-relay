import knex from "@/utils/knex";
import { logger } from "@/core/logger";
function isObjectLike(v: any): v is Record<string, any> {
  return v !== null && typeof v === "object";
}

function safePushUrl(urls: string[], v: any) {
  if (typeof v !== "string") return;
  const s = v.trim();
  if (!s) return;
  // 简单判断：支持 http/https 以及部分供应商可能返回的 //xx
  if (/^(https?:\/\/|\/\/)/i.test(s)) urls.push(s);
}

function collectUrlsFromCandidate(urls: string[], v: any) {
  if (typeof v === "string") {
    safePushUrl(urls, v);
    return;
  }

  if (Array.isArray(v)) {
    for (const item of v) collectUrlsFromCandidate(urls, item);
    return;
  }

  if (isObjectLike(v)) {
    for (const value of Object.values(v)) {
      collectUrlsFromCandidate(urls, value);
    }
  }
}

// 目标字段名（白名单）：只从这些 key 中提取 URL
const URL_KEYS = new Set(["outputs", "url", "image", "file", "fileUrl", "downloadUrl", "video_url"]);

// 明确跳过的字段（封面、水印、音频等衍生 URL）
const SKIP_KEYS = new Set([
  "cover_url",
  "coverurl",
  "coverUrl",
  "cover",
  "speech_url",
  "speechUrl",
  "watermarked_url",
  "watermarkedUrl",
  "sound_url",
  "soundUrl",
  "bgm_url",
  "bgmUrl",
  "moderation_url",
  "moderationUrl",
]);

// 深度遍历 response，仅从白名单字段中提取 URL（跳过 SKIP_KEYS，不收集裸字符串节点）
export function extractUrlsFromResponse(response: any): string[] {
  const urls: string[] = [];
  const seen = new Set<any>();

  const walk = (node: any) => {
    if (!isObjectLike(node)) return; // 裸字符串节点不收集，避免绕过 skipKeys
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    for (const [k, v] of Object.entries(node)) {
      if (SKIP_KEYS.has(k)) continue;
      if (URL_KEYS.has(k)) {
        // 命中白名单字段后，兼容 string / array / object（如 urls.get）
        collectUrlsFromCandidate(urls, v);
        continue;
      }
      walk(v); // 非白名单字段，继续递归查找
    }
  };

  walk(response);

  // 去重、保持顺序
  const seen2 = new Set<string>();
  return urls.filter((u) => {
    if (seen2.has(u)) return false;
    seen2.add(u);
    return true;
  });
}

// 写入 t_task.extractUrl（json字符串）
export async function getExtractUrlToTask(taskId: number, response: any) {
  try {
    const urls = extractUrlsFromResponse(response);

    if (!urls.length) return;
    // 无论提取到几条，都只返回第一条（主视频/图片 url）
    return urls[0];
  } catch (err: any) {
    logger.http.warn(["extractUrl"], `获取extractUrl失败 taskId:${taskId} ${err?.message ?? err}`);
  }
}
