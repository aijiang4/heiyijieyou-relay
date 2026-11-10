// ============================================================
// APIMart 供应商脚本
// 文档：https://docs.aiuxu.com
// 认证：Bearer Token
// 文本对话：POST https://api.apimart.ai/v1/chat/completions
// 图片生成：POST https://api.apimart.ai/v1/images/generations
// 视频生成：POST https://api.apimart.ai/v1/videos/generations
// 任务轮询：GET  https://api.apimart.ai/v1/tasks/{task_id}?language=zh
// ============================================================

// 类型声明（沙箱抹掉，仅编辑器提示）
interface ReturnAllBody {
  url: string;
  header: Record<string, string>;
  method?: "POST" | "GET";
  body?: Record<string, any>;
  responseType?: "json" | "audio";
  getQueryTaskData?: (taskId: string | number) => ReturnAllBody;
  config?: {
    resultPath?: string;
    errorResult?: { errorPath?: string; errorRegx?: string };
  };
}

// ── 供应商配置 ──────────────────────────────────────────────────────────────
const apiKey = "sk-vYi8vdIhYE6hNY2tjXzFnFNPSP4zY6VeyYUoKCbyKj5aAYSB";
const baseUrl = "https://api.aiuxu.com";

// ── generateText（文本对话，所有 LLM 走这里）────────────────────────────────
// DeepSeek / GPT / Claude / Gemini 等均通过 model 参数区分，统一走 chat/completions
const generateText = (openaiOptions: any): ReturnAllBody | null => {
  return {
    method: "POST",
    url: `${baseUrl}/v1/chat/completions`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: openaiOptions,
    config: {
      errorResult: { errorPath: "error.message" },
    },
  };
};

// ── generateResponses（OpenAI Responses 协议）──────────────────────────────
// gpt-6.1 系列上游在 /v1/chat/completions 上不支持 function tools（带不带 reasoning_effort 都会被拒），
// 只能走 /v1/responses；请求体是 Responses 形状，这里原样透传。
const generateResponses = (openaiOptions: any): ReturnAllBody | null => {
  return {
    method: "POST",
    url: `${baseUrl}/v1/responses`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: openaiOptions,
    config: {
      errorResult: { errorPath: "error.message" },
    },
  };
};

// ── GIF 动图帧尺寸换算 ────────────────────────────────────────────────────
// 上游动图不接受比例尺寸：size 必须是每帧的 WIDTHxHEIGHT（边长为 16 的倍数），
// 所有帧拼成一张动图，整片须满足单边 ≤ 3840、像素 ≤ 8294400、比例 ≤ 3:1。
// 拼贴布局：2-8 帧 4 行 2 列、9 帧 3x3、10-12 帧 4 行 3 列、13-16 帧 4 行 4 列。
// 分辨率档位对应帧长边：1K=512、2K=1024、4K=2048。
const GIF_MAX_PIXELS = 8294400;
const GIF_MAX_SIDE = 3840;
const GIF_UNIT = 16;

const gifFrameSize = (ratio: unknown, resolution: unknown, frameCount: unknown): string => {
  const tier = typeof resolution === "string" ? resolution.trim().toLowerCase() : "";
  const tierLong = tier === "4k" ? 2048 : tier === "2k" ? 1024 : 512;
  const parts = typeof ratio === "string" ? ratio.split(":").map((item) => Number(item)) : [];
  const rawWidth = Number.isFinite(parts[0]) && parts[0] > 0 ? parts[0] : 1;
  const rawHeight = Number.isFinite(parts[1]) && parts[1] > 0 ? parts[1] : 1;
  const portrait = rawHeight > rawWidth;
  const wide = Math.max(rawWidth, rawHeight);
  const narrow = Math.min(rawWidth, rawHeight);
  const frames = Math.min(16, Math.max(2, Math.round(Number(frameCount)) || 9));
  const rows = frames === 9 ? 3 : 4;
  const cols = frames <= 8 ? 2 : frames <= 12 ? 3 : 4;
  // 逐档缩小长边，直到单帧与整片同时满足限制
  for (let longEdge = tierLong; longEdge >= GIF_UNIT * 4; longEdge -= GIF_UNIT) {
    const shortEdge = Math.max(GIF_UNIT, Math.round(((longEdge * narrow) / wide) / GIF_UNIT) * GIF_UNIT);
    const frameW = portrait ? shortEdge : longEdge;
    const frameH = portrait ? longEdge : shortEdge;
    // 单帧比例不得超过 3:1（取整后可能略微超出，需要继续缩小）
    if (Math.max(frameW, frameH) / Math.min(frameW, frameH) > 3) continue;
    const sheetW = cols * frameW;
    const sheetH = rows * frameH;
    if (sheetW > GIF_MAX_SIDE || sheetH > GIF_MAX_SIDE) continue;
    if (sheetW * sheetH > GIF_MAX_PIXELS) continue;
    return portrait ? `${shortEdge}x${longEdge}` : `${longEdge}x${shortEdge}`;
  }
  return "512x512";
};

// ── generateImage（图片生成）───────────────────────────────────────────────
// 支持 GPT-Image-1/1.5/2、GPT-Image-2.5-flare/sunburst、GPT-Image-2.6-flare/sunburst 等
// 提交：POST /v1/images/generations → { code:200, data:[{task_id}] }
// 轮询：GET  /v1/tasks/{task_id}   → { code:200, data:{status,result:{images:[{url}]}} }
const generateImage = (data: {
  model: string;
  prompt: string;
  size?: string;
  n?: number;
  images?: string[] | null;
  metadata?: Record<string, any>;
}): ReturnAllBody | null => {
  const body: Record<string, any> = {
    model: data.model,
    prompt: data.prompt,
  };

  // ACT: 上游 size 只接受比例或精确像素，1K/2K/4K 属于 resolution，两者不能混用。
  const rawSize = typeof data.size === "string" ? data.size.trim() : "";
  if (/^\d+(\.\d+)?k$/i.test(rawSize)) {
    // K 值 → resolution；size 用比例，缺省交给上游自选
    body.resolution = rawSize.toLowerCase();
    body.size = data.metadata?.aspectRatio ?? "auto";
  } else if (rawSize) {
    body.size = rawSize;
  }
  if (data.metadata?.aspectRatio) body.size = data.metadata.aspectRatio;
  // 生成数量
  if (data.n) body.n = data.n;
  // 参考图（图生图）
  if (data.images?.length) body.image_urls = data.images.filter(Boolean);
  // GPT-Image-2.5 / 2.6 共有字段
  if (data.metadata?.resolution) body.resolution = data.metadata.resolution;
  // GIF 动图：上游只认每帧的 WIDTHxHEIGHT，比例尺寸会被拒，分辨率档位也不再叠加。
  if (data.metadata?.output_format === "gif") {
    body.size = gifFrameSize(data.metadata?.aspectRatio, body.resolution, data.metadata?.frame_count);
    delete body.resolution;
  }
  if (data.metadata?.quality) body.quality = data.metadata.quality;
  if (data.metadata?.output_format) body.output_format = data.metadata.output_format;
  if (data.metadata?.background) body.background = data.metadata.background;
  if (data.metadata?.mask_url) body.mask_url = data.metadata.mask_url;
  // GPT-Image-2.6 专有字段
  if (data.metadata?.complexity) body.complexity = data.metadata.complexity;
  if (data.metadata?.output_compression !== undefined) body.output_compression = data.metadata.output_compression;
  if (data.metadata?.moderation) body.moderation = data.metadata.moderation;
  if (data.metadata?.safety_identifier) body.safety_identifier = data.metadata.safety_identifier;
  // GIF 动图：frame_count / frame_duration_ms
  if (data.metadata?.frame_count !== undefined) body.frame_count = data.metadata.frame_count;
  if (data.metadata?.frame_duration_ms !== undefined) body.frame_duration_ms = data.metadata.frame_duration_ms;
  // SVG 矢量图：必须指定有文本 token 定价的模型
  if (data.metadata?.svg?.model) {
    body.svg = {
      model: data.metadata.svg.model,
      ...(data.metadata.svg.reasoning ? { reasoning: data.metadata.svg.reasoning } : {}),
    };
  }
  // 标注引导编辑：markup_url 优先，其次 markup
  if (data.metadata?.markup_url) body.markup_url = data.metadata.markup_url;
  else if (data.metadata?.markup) body.markup = data.metadata.markup;

  return {
    method: "POST",
    url: `${baseUrl}/v1/images/generations`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    config: {
      resultPath: "data.0.task_id",
      errorResult: { errorPath: "error.message" },
    },
    getQueryTaskData: (taskId: string | number) => ({
      method: "GET",
      url: `${baseUrl}/v1/tasks/${taskId}?language=zh`,
      header: { Authorization: `Bearer ${apiKey}` },
      config: {
        resultPath: "data.result.images.0.url.0",
        errorResult: { errorPath: "data.error.message" },
      },
    }),
  };
};

// ── Muse Video（muse-video-ext）────────────────────────────────────────────
// 固定约 10 秒、720p、带声音；最多 9 张参考图；结果地址是字符串数组 videos[0].url[0]。
const MUSE_RATIOS = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"];

// ACT: 桌面端把参考素材放在 metadata.references 里，API 直调则放在 images。
const collectVideoImages = (data: { images?: string[] | null; metadata?: Record<string, any> }): string[] => {
  const out: string[] = [];
  const meta = data.metadata ?? {};
  const refs = Array.isArray(meta.references) ? meta.references : [];
  for (const ref of refs) {
    const url = ref?.image_url?.url;
    if (typeof url === "string" && url) out.push(url);
  }
  if (Array.isArray(data.images)) {
    for (const url of data.images) {
      if (typeof url === "string" && url) out.push(url);
    }
  }
  return out;
};

// ── generateVideo（视频生成）───────────────────────────────────────────────
// 支持 Grok-Imagine-1.5、MiniMax-H3/Hailuo、Muse Video 等
// 提交：POST /v1/videos/generations → { code:200, data:[{task_id}] }
// 轮询：GET  /v1/tasks/{task_id}   → { code:200, data:{status,result:{videos:[{url}]}} }
const generateVideo = (data: {
  model: string;
  prompt: string;
  duration?: number;
  resolution?: string;
  images?: string[] | null;
  videos?: string[] | null;
  audios?: string[] | null;
  metadata?: Record<string, any>;
}): ReturnAllBody | null => {
  const body: Record<string, any> = {
    model: data.model,
    prompt: data.prompt,
  };

  const meta = data.metadata ?? {};
  const isMuse = String(data.model ?? "").toLowerCase().includes("muse-video");

  if (isMuse) {
    // ACT: muse-video-ext 的规格是固定的，任何越界参数上游都会直接 400。
    body.duration = 10;
    body.resolution = "720p";
    body.n = 1;
    // 比例只接受上游支持的这 7 种；不合法就省略，由上游按参考图构图或默认 16:9 决定
    const rawRatio = String(meta.aspect_ratio ?? meta.ratio ?? meta.size ?? "").trim();
    if (MUSE_RATIOS.includes(rawRatio)) body.aspect_ratio = rawRatio;
    const museImages = collectVideoImages(data).slice(0, 9);
    if (museImages.length) body.image_urls = museImages;
  } else {
    if (data.duration) body.duration = Math.round(data.duration);
    if (data.resolution) body.resolution = data.resolution;

    // 宽高比：优先用 aspect_ratio，备选 size
    if (meta.aspect_ratio) body.aspect_ratio = meta.aspect_ratio;
    else if (meta.size) body.size = meta.size;
    else if (meta.ratio) body.aspect_ratio = meta.ratio;

    // MiniMax 系列：first_frame_image / last_frame_image
    if (data.images?.length === 1) {
      body.first_frame_image = data.images[0];
    } else if (data.images?.length === 2) {
      body.first_frame_image = data.images[0];
      body.last_frame_image = data.images[1];
    } else if (data.images?.length) {
      body.image_urls = data.images.filter(Boolean);
    }

    // 参考视频（多模态参考）
    if (data.videos?.length) {
      body.video_urls = data.videos.filter(Boolean);
    }

    // 参考音频（多模态参考）
    if (data.audios?.length) {
      body.audio_urls = data.audios.filter(Boolean);
    }

    // 其他透传字段
    if (meta.review) body.review = meta.review;
    if (meta.aigc_watermark !== undefined) body.aigc_watermark = meta.aigc_watermark;
  }

  return {
    method: "POST",
    url: `${baseUrl}/v1/videos/generations`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    config: {
      resultPath: "data.0.task_id",
      errorResult: { errorPath: "error.message" },
    },
    getQueryTaskData: (taskId: string | number) => ({
      method: "GET",
      url: `${baseUrl}/v1/tasks/${taskId}?language=zh`,
      header: { Authorization: `Bearer ${apiKey}` },
      config: {
        // ACT: muse 的结果地址是字符串数组（videos[0].url[0]），Grok/MiniMax 是单个字符串
        resultPath: isMuse ? "data.result.videos.0.url.0" : "data.result.videos.0.url",
        errorResult: { errorPath: "data.error.message" },
      },
    }),
  };
};

// ── 导出 ──────────────────────────────────────────────────────────────────
exports.generateText = generateText;
exports.generateResponses = generateResponses;
exports.generateImage = generateImage;
exports.generateVideo = generateVideo;

export {};
