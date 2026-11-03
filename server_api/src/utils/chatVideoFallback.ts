/**
 * ACT: 上游文本模型接口只接受 text / image_url / file 三类内容块，
 * 收到 video_url 会在反序列化阶段直接返回 422（unknown variant video_url）。
 * 转发前把视频块换成一段文字说明：保住 {{ref N}} 编号不变，
 * 模型仍知道这里引用过一段视频，只是不再携带画面数据。
 */

/** 视频块降级后写入模型的说明文本 */
export const VIDEO_FALLBACK_TEXT = "视频素材：当前模型接口不接收视频输入，已改为文字说明；尚未读取或理解视频画面和声音。";

type ContentBlock = Record<string, unknown>;

/** 需要降级的视频内容块类型 */
const VIDEO_BLOCK_TYPES = new Set(["video_url", "input_video"]);

function isVideoBlock(block: unknown): block is ContentBlock {
  if (!block || typeof block !== "object" || Array.isArray(block)) return false;
  return VIDEO_BLOCK_TYPES.has(String((block as ContentBlock).type));
}

/** 从 data URL 或普通地址里取出可读的素材类型，便于在说明里点名 */
function describeVideo(block: ContentBlock): string {
  const value = (block as { video_url?: unknown; input_video?: unknown }).video_url ?? (block as { input_video?: unknown }).input_video;
  const url = typeof value === "string" ? value : value && typeof value === "object" ? String((value as { url?: unknown }).url ?? "") : "";
  const match = url.match(/^data:([^;,]+)[;,]/i);
  return match ? match[1].toLowerCase() : "";
}

function fallbackBlock(block: ContentBlock): ContentBlock {
  const mimeType = describeVideo(block);
  return { type: "text", text: mimeType ? `视频素材（${mimeType}）：${VIDEO_FALLBACK_TEXT}` : VIDEO_FALLBACK_TEXT };
}

/**
 * 把消息里的视频内容块换成文字说明，返回新消息数组与被替换的数量。
 * 不修改入参，未命中时原样返回。
 */
export function fallbackVideoMessages(messages: unknown): { messages: unknown; replaced: number } {
  if (!Array.isArray(messages)) return { messages, replaced: 0 };
  let replaced = 0;
  const next = messages.map((message) => {
    if (!message || typeof message !== "object" || Array.isArray(message)) return message;
    const content = (message as { content?: unknown }).content;
    if (!Array.isArray(content)) return message;
    if (!content.some(isVideoBlock)) return message;
    const blocks = content.map((block) => {
      if (!isVideoBlock(block)) return block;
      replaced++;
      return fallbackBlock(block);
    });
    return { ...(message as Record<string, unknown>), content: blocks };
  });
  return { messages: replaced ? next : messages, replaced };
}

/**
 * 清洗整份请求体：messages 与 input 两种容器都处理。
 * 返回清洗后的请求体与被替换的块数量。
 */
export function withVideoFallback(body: unknown): { body: Record<string, unknown>; replaced: number } {
  const source = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  let replaced = 0;
  const next: Record<string, unknown> = { ...source };
  for (const field of ["messages", "input"]) {
    if (!(field in source)) continue;
    const result = fallbackVideoMessages(source[field]);
    replaced += result.replaced;
    next[field] = result.messages;
  }
  return { body: next, replaced };
}
