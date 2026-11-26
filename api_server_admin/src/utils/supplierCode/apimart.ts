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

// ── 视频家族参数（Seedance / Veo / Kling）────────────────────────────────────
// ACT: 这三个家族的上游字段名各不相同，这里按上游文档逐项映射，越界参数一律收敛到合法值。
const SEEDANCE_LIMITS: Record<string, { durations: [number, number]; resolutions: string[] }> = {
  "seedance-2.5": { durations: [4, 30], resolutions: ["480p", "720p", "1080p", "4k"] },
  "seedance-2-5-flash": { durations: [4, 30], resolutions: ["480p", "720p"] },
  "seedance-2.0": { durations: [4, 15], resolutions: ["480p", "720p", "1080p", "4k"] },
  "seedance-2.0-fast": { durations: [4, 15], resolutions: ["480p", "720p"] },
  "seedance-2.0-mini": { durations: [4, 15], resolutions: ["480p", "720p"] },
};
const SEEDANCE_RATIOS = ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9", "adaptive"];
const VEO_RATIOS = ["16:9", "9:16"];
const VEO_RESOLUTIONS = ["720p", "1080p", "4k"];
const KLING_RATIOS = ["16:9", "9:16", "1:1", "21:9"];
// ACT: MAGI-2 固定 1080p、时长 4–30 秒；文生与混合参考支持 21:9，图生视频只支持前五种比例。
const MAGI_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
const MAGI_FRAME_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4"];

// ACT: 桌面端把参考素材放在 metadata.references 里，按角色拆成首尾帧、参考图、参考视频、参考音频。
const collectReferences = (data: { images?: string[] | null; videos?: string[] | null; audios?: string[] | null; metadata?: Record<string, any> }) => {
  const meta = data.metadata ?? {};
  const frames: { url: string; role: string }[] = [];
  const images: string[] = [];
  const videos: string[] = [];
  const audios: string[] = [];
  const refs = Array.isArray(meta.references) ? meta.references : [];
  for (const ref of refs) {
    const role = String(ref?.role ?? "");
    const image = ref?.image_url?.url;
    if (typeof image === "string" && image) {
      if (role === "first_frame" || role === "last_frame") frames.push({ url: image, role });
      else images.push(image);
      continue;
    }
    const video = ref?.video_url?.url;
    if (typeof video === "string" && video) {
      videos.push(video);
      continue;
    }
    const audio = ref?.audio_url?.url;
    if (typeof audio === "string" && audio) audios.push(audio);
  }
  // API 直调没有 references 时退回顶层字段。
  if (!refs.length) {
    for (const url of data.images ?? []) if (url) images.push(url);
    for (const url of data.videos ?? []) if (url) videos.push(url);
    for (const url of data.audios ?? []) if (url) audios.push(url);
  }
  return { frames, images, videos, audios };
};

const clampDuration = (value: unknown, min: number, max: number, fallback: number) => {
  const duration = Math.round(Number(value));
  if (!Number.isFinite(duration)) return fallback;
  return Math.min(Math.max(duration, min), max);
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
  const modelId = String(data.model ?? "").toLowerCase();
  const isMuse = modelId.includes("muse-video");
  const isSeedance = modelId.includes("seedance");
  const isVeo = modelId.includes("veo");
  const isKlingFlash = modelId.includes("kling-v4-flash");
  // ACT: 用词边界匹配，避免 "grok-imagine-1.5" 这类模型名里的 "magi" 子串被误判。
  const isMagi = /(^|[^a-z])magi(-|$)/.test(modelId);
  const refs = collectReferences(data);
  const ratio = String(meta.ratio ?? meta.aspect_ratio ?? meta.size ?? "").trim();

  if (isSeedance) {
    // ACT: Seedance 用 size 表达比例、image_with_roles 表达首尾帧；首尾帧任务上游只接受 adaptive 比例。
    const limits = SEEDANCE_LIMITS[modelId] ?? SEEDANCE_LIMITS["seedance-2.5"];
    body.duration = clampDuration(data.duration, limits.durations[0], limits.durations[1], 5);
    const resolution = String(data.resolution ?? "720p").toLowerCase();
    body.resolution = limits.resolutions.includes(resolution) ? resolution : "720p";
    if (refs.frames.length) {
      body.size = "adaptive";
      body.image_with_roles = refs.frames;
    } else {
      if (SEEDANCE_RATIOS.includes(ratio)) body.size = ratio;
      if (refs.images.length) body.image_urls = refs.images;
    }
    if (refs.videos.length) body.video_urls = refs.videos;
    if (refs.audios.length) body.audio_urls = refs.audios;
    body.generate_audio = meta.generate_audio === false ? false : true;
  } else if (isVeo) {
    // ACT: Veo 3.1 固定 8 秒、只认 16:9 与 9:16；1~2 张图按首尾帧，3 张图按参考图。
    body.duration = 8;
    const resolution = String(data.resolution ?? "720p").toLowerCase();
    body.resolution = VEO_RESOLUTIONS.includes(resolution) ? resolution : "720p";
    if (VEO_RATIOS.includes(ratio)) body.aspect_ratio = ratio;
    const images = (refs.frames.length ? refs.frames.map((item) => item.url) : refs.images).slice(0, 3);
    if (images.length) {
      body.image_urls = images;
      body.generation_type = images.length >= 3 ? "reference" : "frame";
    }
  } else if (isKlingFlash) {
    // ACT: Kling V4 Flash 只支持 720p、3~20 秒；单图走图生视频（不给比例），多图或带参考视频走参考生成。
    body.duration = clampDuration(data.duration, 3, 20, 5);
    body.resolution = "720p";
    const images = refs.frames.length ? refs.frames.map((item) => item.url) : refs.images;
    if (!refs.videos.length && images.length === 1) {
      // 图生视频：上游不接受 aspect_ratio，比例跟随首帧。
      body.first_frame_image = images[0];
    } else if (images.length || refs.videos.length) {
      if (images.length) body.image_urls = images;
      if (refs.videos.length) body.video_urls = refs.videos;
      body.omni_reference_task_type = "reference";
      if (KLING_RATIOS.includes(ratio)) body.aspect_ratio = ratio;
    } else if (KLING_RATIOS.includes(ratio)) {
      body.aspect_ratio = ratio;
    }
  } else if (isMagi) {
    // ACT: MAGI-2 固定 1080p、时长 4–30 秒；首尾帧用 image_with_roles，混合参考必须显式声明 reference。
    body.duration = clampDuration(data.duration, 4, 30, 5);
    body.resolution = "1080p";
    if (refs.frames.length) {
      // 图生视频：首帧必填、尾帧可选；上游不接受 21:9，省略比例让其跟随首帧。
      if (MAGI_FRAME_RATIOS.includes(ratio)) body.aspect_ratio = ratio;
      body.image_with_roles = refs.frames;
    } else if (refs.images.length || refs.videos.length || refs.audios.length) {
      body.omni_reference_task_type = "reference";
      if (refs.images.length) body.image_with_roles = refs.images.map((url) => ({ url, role: "reference_image" }));
      if (refs.videos.length) body.video_urls = refs.videos;
      if (refs.audios.length) body.audio_urls = refs.audios;
      if (MAGI_RATIOS.includes(ratio)) body.aspect_ratio = ratio;
    } else if (MAGI_RATIOS.includes(ratio)) {
      body.aspect_ratio = ratio;
    }
    body.generate_audio = meta.generate_audio === false ? false : true;
  } else if (isMuse) {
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
