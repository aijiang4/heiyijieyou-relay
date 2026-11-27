// ACT: 自建中转站地址；如需切回官方服务，改回 https://api.toonflow.net/v1 并换回对应 Key 即可。
const apiUrl = "__API_URL__";
// ACT: 凭据由账号服务在登录后签发，随源码写入工作区。
const token = "__TOKEN__";
const version = "2.0.9";

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("何以解忧账号 响应格式错误");
  return value as Record<string, unknown>;
}

function balanceAmount(value: unknown) {
  const amount = typeof value === "string" && value.trim() ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isFinite(amount)) throw new Error("何以解忧账号 金额响应格式错误");
  return amount;
}

async function fetchJson(context: ProviderContext, path: string, body?: unknown, signal = context.signal) {
  const apiKey = token;
  signal?.throwIfAborted();
  const response = await context.tool.fetch(`${apiUrl}/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`何以解忧账号 请求失败（HTTP ${response.status}）`);
  return object(await response.json());
}

function mediaUrl(input: MediaInput) {
  if (input.type === "url") {
    if (!/^https?:\/\//i.test(input.url)) throw new Error("参考媒体需要 HTTP 或 HTTPS 地址");
    return input.url;
  }
  const data = input.type === "binary" ? Buffer.from(input.data).toString("base64") : input.data;
  return data.startsWith("data:") ? data : `data:${input.mimeType};base64,${data}`;
}

function audioReference(input: MediaInput, mediaType: "image" | "audio") {
  if (input.mimeType && !input.mimeType.startsWith(`${mediaType}/`)) throw new Error(`参考媒体类型须为 ${mediaType}`);
  if (input.type === "url") return { [`${mediaType}_url`]: mediaUrl(input) };
  const match = /^data:([^;,]+);base64,([\s\S]+)$/.exec(mediaUrl(input));
  if (!match || !match[1].startsWith(`${mediaType}/`)) throw new Error(`参考媒体类型须为 ${mediaType}`);
  const data = match[2].replace(/\s/g, "");
  if (!data || !/^[a-zA-Z0-9+/]+={0,2}$/.test(data) || data.length % 4 === 1) throw new Error("参考媒体的 base64 内容无效");
  return { [`${mediaType}_data`]: data };
}

function mediaAsset(value: unknown, mediaType: MediaAsset["mediaType"], mimeType?: string): MediaAsset[] {
  if (typeof value !== "string" || !value.trim()) throw new Error("何以解忧账号 未返回生成结果");
  const url = value.trim();
  if (/^https?:\/\//i.test(url)) return [{ mediaType, type: "url", url, ...(mimeType ? { mimeType } : {}) }];
  const data = /^data:([^;,]+);base64,([\s\S]+)$/.exec(url);
  if (!data || !data[1].startsWith(`${mediaType}/`)) throw new Error("何以解忧账号 返回的媒体地址无效");
  return [{ mediaType, type: "base64", mimeType: data[1], data: data[2] }];
}

// ACT: 图片节点表单里的高级参数按白名单透传给上游；非 GIF 请求不带帧参数，避免上游直接 400。
const imageOptionKeys = [
  "output_format",
  "quality",
  "complexity",
  "output_compression",
  "background",
  "moderation",
  "safety_identifier",
  "frame_count",
  "frame_duration_ms",
];

function imageOptions(other: Record<string, unknown> | undefined) {
  const result: Record<string, unknown> = {};
  if (!other || typeof other !== "object") return result;
  for (const key of imageOptionKeys) {
    const value = other[key];
    if (value === undefined || value === null || value === "") continue;
    result[key] = value;
  }
  if (result.output_format !== "gif") {
    delete result.frame_count;
    delete result.frame_duration_ms;
  }
  return result;
}

function wait(signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, 3000);
    signal.addEventListener("abort", abort, { once: true });
  });
}

type ReferencedVideoRequest = VideoRequest & {
  referenceOrder?: ({ type: "image" | "video" | "audio"; index: number } | { type: "firstFrame" | "lastFrame" | "text" })[];
};

// ACT: 提示词里的 {{ref N}} 需换成模型能识别的素材编号，否则标记会原样发给模型。
function videoPrompt(request: ReferencedVideoRequest, mode: VideoMode, labelMap?: { image: string; video: string; audio: string }) {
  const isFrames = mode === "startEndRequired" || mode === "endFrameOptional" || mode === "startFrameOptional";
  return request.prompt.replace(/\{\{ref (\d+)\}\}/g, (marker, number: string) => {
    const reference = request.referenceOrder?.[Number(number) - 1];
    if (!reference) throw new Error(`引用标记 ${marker} 缺少素材映射，请更新视频节点或提供 referenceOrder`);
    if (reference.type === "text") return `参考 ${Number(number)}`;
    if (reference.type === "firstFrame" || reference.type === "lastFrame") {
      if (!isFrames || !request[reference.type]) throw new Error(`引用标记 ${marker} 对应的首尾帧未提交`);
      return reference.type === "firstFrame" ? "首帧" : "尾帧";
    }
    if (!("index" in reference)) throw new Error(`引用标记 ${marker} 的素材类型无效`);
    const media = { image: request.images, video: request.videos, audio: request.audios };
    const included = Array.isArray(mode) || (mode === "singleImage" && reference.type === "image");
    if (!included || !Number.isSafeInteger(reference.index) || reference.index < 0 || !media[reference.type]?.[reference.index]) {
      throw new Error(`引用标记 ${marker} 对应的素材未提交，请重新选择引用`);
    }
    // ACT: 各上游的引用写法不同：H3 用「图片1」，Seedance 用「@图片1」，Kling 用「@Image1」。
    const labels = labelMap ?? { image: "图片", video: "视频", audio: "音频" };
    return `${labels[reference.type]}${reference.index + 1}`;
  });
}

// ACT: Seedance / Veo / Kling 三个家族的上游参数各不相同，这里按上游文档逐项收敛；越界直接报错，而不是让上游返回 400。
type VideoFamily = "seedance" | "veo" | "kling";

type VideoSpec = {
  label: string;
  family: VideoFamily;
  ratios: string[];
  durations: number[];
  resolutions: string[];
  maxImages: number;
  maxVideos: number;
  maxAudios: number;
};

function durationRange(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

// ACT: 键是模型 id 的小写形式；供应商脚本侧按上游 id 分支，两边靠这张表对齐参数口径。
const VIDEO_SPECS: Record<string, VideoSpec> = {
  "seedance-2.5": {
    label: "Seedance 2.5",
    family: "seedance",
    ratios: ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"],
    durations: durationRange(4, 30),
    resolutions: ["480p", "720p", "1080p", "4k"],
    maxImages: 30,
    maxVideos: 10,
    maxAudios: 10,
  },
  "seedance-2-5-flash": {
    label: "Seedance 2.5 Flash",
    family: "seedance",
    ratios: ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"],
    durations: durationRange(4, 30),
    resolutions: ["480p", "720p"],
    maxImages: 10,
    maxVideos: 5,
    maxAudios: 5,
  },
  "seedance-2.0-mini": {
    label: "Seedance 2.0 Mini",
    family: "seedance",
    ratios: ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"],
    durations: durationRange(4, 15),
    resolutions: ["480p", "720p"],
    maxImages: 9,
    maxVideos: 3,
    maxAudios: 3,
  },
  "veo3.1": {
    label: "Veo 3.1",
    family: "veo",
    ratios: ["16:9", "9:16"],
    durations: [8],
    resolutions: ["720p", "1080p", "4k"],
    maxImages: 3,
    maxVideos: 0,
    maxAudios: 0,
  },
  "kling v4 flash": {
    label: "Kling V4 Flash",
    family: "kling",
    ratios: ["16:9", "9:16", "1:1", "21:9"],
    durations: durationRange(3, 20),
    resolutions: ["720p"],
    maxImages: 10,
    maxVideos: 5,
    maxAudios: 0,
  },
};

// ACT: 各上游对参考素材的提示词写法不同，按家族给出对应的引用前缀。
function videoPromptLabels(family: VideoFamily) {
  if (family === "seedance") return { image: "@图片", video: "@视频", audio: "@音频" };
  if (family === "kling") return { image: "@Image", video: "@Video", audio: "@Audio" };
  return undefined;
}

type TaskKind = "image" | "video" | "audio";
// ACT: 单次生成最多等待 30 分钟。
const taskTimeoutMs = 30 * 60_000;

function taskPathOf(kind: TaskKind) { return kind === "audio" ? "tts" : kind; }
function taskNameOf(kind: TaskKind) { return { image: "Image", video: "Video", audio: "Audio" }[kind]; }

/** 轮询任务状态直到终态；首次生成与恢复共用同一套状态判定。 */
async function pollTask(context: ProviderContext, kind: TaskKind, taskId: string, mimeType: string | undefined, signal: AbortSignal) {
  const path = taskPathOf(kind);
  const name = taskNameOf(kind);
  while (true) {
    const result = await fetchJson(context, `${path}/get${name}Status`, { taskICode: taskId }, signal);
    const data = result.data == null ? {} : object(result.data);
    const status = String(result.status ?? data.status ?? "").toLowerCase();
    if (status === "success" || status === "completed") return mediaAsset(data.data, kind, mimeType);
    if (["failed", "failure", "error", "rejected"].includes(status)) {
      const message = context.tool.errorMessage?.(result) || (typeof data.failReason === "string" ? data.failReason : `${{ image: "图片", video: "视频", audio: "音频" }[kind]}生成失败`);
      // ACT: 明确的失败终态才标记为不可恢复；网络中断与查询超时不算远端失败。
      throw Object.assign(new Error(message), { code: "MEDIA_TASK_FAILED" });
    }
    await wait(signal);
  }
}

async function generateTask(context: ProviderContext, mediaType: TaskKind, body: unknown, mimeType?: string) {
  const signal = AbortSignal.any([AbortSignal.timeout(taskTimeoutMs), ...(context.signal ? [context.signal] : [])]);
  const path = taskPathOf(mediaType);
  const name = taskNameOf(mediaType);
  const task = await fetchJson(context, `${path}/${mediaType === "audio" ? "create" : `generate${name}`}`, body, signal);
  if (typeof task.data !== "string" || !task.data.trim()) throw new Error("何以解忧账号 未返回任务 ID");
  // ACT: 接单成功后立即保存任务凭据；中途被打断时可凭此恢复，不重复提交、不重复计费。
  const model = typeof body === "object" && body && "model" in body ? String((body as { model?: unknown }).model ?? "") : "";
  await context.saveTaskData?.({ kind: mediaType, taskId: task.data, model, mimeType: mimeType ?? "", deadline: Date.now() + taskTimeoutMs });
  return pollTask(context, mediaType, task.data, mimeType, signal);
}

export default {
  id: "toonflow" as const,
  label: "何以解忧账号",
  icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA5MjIuOCA5MjIuOCIgd2lkdGg9IjEwMDAiIGhlaWdodD0iMTAwMCI+PGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTU3LjYgNTIuOCkiPjxwYXRoIGZpbGw9IiM1QTRGRjMiIGQ9Ik0gMzQwIDE1MCBDIDIzNS4wNiAxNTAgMTUwIDIzNS4wNiAxNTAgMzQwIEwgMTUwIDU4MCBDIDE1MCA2ODQuOTQgMjM1LjA2IDc3MCAzNDAgNzcwIEwgNjAwIDc3MCBDIDcwNC45NCA3NzAgNzkwIDY4NC45NCA3OTAgNTgwIEwgNzkwIDM0MCBDIDc5MCAyMzUuMDYgNzA0Ljk0IDE1MCA2MDAgMTUwIFogTSAxNzUuNSA2NzUgQyAxNjAgNzMwIDE0MCA3OTAgMTM1IDgzMCBDIDE4NSA4MzAgMjY1IDgwNSAzNDAgNzcwIFogTSA0MDAgMjMuMiBDIDQ0OS4wNCAyMy4yIDQ4OC44IDYxLjM2IDQ4OC44IDExMiBDIDQ4OC44IDE2Mi42NCA0NDkuMDQgMjAwLjggNDAwIDIwMC44IEMgMzUwLjk2IDIwMC44IDMxMS4yIDE2Mi42NCAzMTEuMiAxMTIgQyAzMTEuMiA2MS4zNiAzNTAuOTYgMjMuMiA0MDAgMjMuMiBaIE0gMzIwLjggNzMuNiBMIDMzMi44IC0xMi44IEwgNDAwIDMyLjggWiBNIDQwMCAzMi44IEwgNDY3LjIgLTEyLjggTCA0NzkuMiA3My42IFoiLz48cGF0aCBmaWxsPSIjRkZCMDIwIiBkPSJNIDc3MCA0NyBDIDc4NSAxMzggNzkzIDE2OCA5MDMgMTczIEMgNzkzIDE4OCA3ODUgMjE4IDc3MCAyOTkgQyA3NTUgMjE4IDc0NyAxODggNjM3IDE3MyBDIDc0NyAxNTggNzU1IDEyOCA3NzAgNDcgWiBNIDM3Mi40IDEwMi40IEMgMzgzLjY3IDEwMi40IDM5Mi44IDExMS41MyAzOTIuOCAxMjIuOCBDIDM5Mi44IDEzNC4wNyAzODMuNjcgMTQzLjIgMzcyLjQgMTQzLjIgQyAzNjEuMTMgMTQzLjIgMzUyIDEzNC4wNyAzNTIgMTIyLjggQyAzNTIgMTExLjUzIDM2MS4xMyAxMDIuNCAzNzIuNCAxMDIuNCBaIE0gNDI3LjYgMTAyLjQgQyA0MzguODcgMTAyLjQgNDQ4IDExMS41MyA0NDggMTIyLjggQyA0NDggMTM0LjA3IDQzOC44NyAxNDMuMiA0MjcuNiAxNDMuMiBDIDQxNi4zMyAxNDMuMiA0MDcuMiAxMzQuMDcgNDA3LjIgMTIyLjggQyA0MDcuMiAxMTEuNTMgNDE2LjMzIDEwMi40IDQyNy42IDEwMi40IFoiLz48L2c+PC9zdmc+",
  version,
  apiUrl,
  protocol: "openai-completions",
  token: "__TOKEN__",
  readme: "## 何以解忧账号服务\n\n登录后使用你自己的账号余额调用图像、视频与音频模型。",
  // ACT: 模型清单与自建中转站当前开放的模型保持一致。
  models: [
    {
      id: "gpt-image-2",
      label: "GPT-Image 2",
      type: "image",
      mode: ["text", "singleImage", "multiReference"],
      imageSizes: ["1K", "2K"],
      imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"],
    },
    {
      id: "gpt-image-2.5-flare",
      label: "GPT-Image 2.5",
      type: "image",
      mode: ["text", "singleImage", "multiReference"],
      imageSizes: ["1K", "2K"],
      imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"],
    },
    {
      id: "gpt-image-2.6-flare",
      label: "GPT-Image 2.6 Flare",
      type: "image",
      mode: ["text", "singleImage", "multiReference"],
      imageSizes: ["1K", "2K", "4K"],
      imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "2:1", "1:2", "21:9", "9:21", "3:1", "1:3"],
      rules: [
        {
          type: "select",
          field: "output_format",
          title: "输出格式",
          value: "png",
          options: [
            { label: "PNG 静态图", value: "png" },
            { label: "JPEG 静态图", value: "jpeg" },
            { label: "WEBP 静态图", value: "webp" },
            { label: "GIF 动图", value: "gif" },
          ],
        },
        {
          type: "inputNumber",
          field: "frame_count",
          title: "GIF 帧数（仅 GIF 生效）",
          value: 9,
          props: { min: 2, max: 16, step: 1 },
        },
        {
          type: "inputNumber",
          field: "frame_duration_ms",
          title: "GIF 单帧时长（毫秒，仅 GIF 生效）",
          value: 200,
          props: { min: 20, max: 2000, step: 10 },
        },
        {
          type: "select",
          field: "quality",
          title: "画质",
          value: "medium",
          options: [
            { label: "低 low", value: "low" },
            { label: "中 medium", value: "medium" },
            { label: "高 high", value: "high" },
            { label: "超高 xhigh", value: "xhigh" },
            { label: "最高 max", value: "max" },
            { label: "自动 auto（按 high 计费）", value: "auto" },
          ],
        },
        {
          type: "select",
          field: "complexity",
          title: "复杂度",
          value: "medium",
          options: [
            { label: "低 low", value: "low" },
            { label: "中 medium", value: "medium" },
            { label: "高 high", value: "high" },
          ],
        },
      ],
    },
    {
      id: "gpt-image-2.6-sunburst",
      label: "GPT-Image 2.6 Sunburst",
      type: "image",
      mode: ["text", "singleImage", "multiReference"],
      imageSizes: ["1K", "2K", "4K"],
      imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "2:1", "1:2", "21:9", "9:21", "3:1", "1:3"],
      rules: [
        {
          type: "select",
          field: "output_format",
          title: "输出格式",
          value: "png",
          options: [
            { label: "PNG 静态图", value: "png" },
            { label: "JPEG 静态图", value: "jpeg" },
            { label: "WEBP 静态图", value: "webp" },
            { label: "GIF 动图", value: "gif" },
          ],
        },
        {
          type: "inputNumber",
          field: "frame_count",
          title: "GIF 帧数（仅 GIF 生效）",
          value: 9,
          props: { min: 2, max: 16, step: 1 },
        },
        {
          type: "inputNumber",
          field: "frame_duration_ms",
          title: "GIF 单帧时长（毫秒，仅 GIF 生效）",
          value: 200,
          props: { min: 20, max: 2000, step: 10 },
        },
        {
          type: "select",
          field: "quality",
          title: "画质",
          value: "medium",
          options: [
            { label: "低 low", value: "low" },
            { label: "中 medium", value: "medium" },
            { label: "高 high", value: "high" },
            { label: "超高 xhigh", value: "xhigh" },
            { label: "最高 max", value: "max" },
            { label: "自动 auto（按 high 计费）", value: "auto" },
          ],
        },
        {
          type: "select",
          field: "complexity",
          title: "复杂度",
          value: "medium",
          options: [
            { label: "低 low", value: "low" },
            { label: "中 medium", value: "medium" },
            { label: "高 high", value: "high" },
          ],
        },
      ],
    },
    {
      id: "metaso-MiniMax-H3-768P",
      label: "MiniMax-H3 768P",
      type: "video",
      mode: ["text", "startFrameOptional", ["imageReference:9", "videoReference:3", "audioReference:3"]],
      audio: "optional",
      durationResolutionMap: [{ duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["768P"] }],
    },
    {
      id: "metaso-MiniMax-H3-2K",
      label: "MiniMax-H3 2K",
      type: "video",
      mode: ["text", "startFrameOptional", ["imageReference:9", "videoReference:3", "audioReference:3"]],
      audio: "optional",
      durationResolutionMap: [{ duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["2K"] }],
    },
    {
      id: "muse-video-ext",
      label: "Muse 视频 720P",
      type: "video",
      mode: ["text", ["imageReference:9"]],
      audio: true,
      durationResolutionMap: [{ duration: [10], resolution: ["720P"] }],
    },
    {
      id: "magi-2",
      label: "MAGI-2",
      type: "video",
      mode: ["text", "endFrameOptional", ["imageReference:10", "videoReference:5", "audioReference:5"]],
      audio: "optional",
      durationResolutionMap: [{ duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["1080p"] }],
    },
    {
      id: "seedance-2.5",
      label: "Seedance 2.5",
      type: "video",
      mode: ["text", ["imageReference:30", "videoReference:10", "audioReference:10"]],
      audio: "optional",
      durationResolutionMap: [{ duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["480p", "720p", "1080p", "4k"] }],
    },
    {
      id: "seedance-2-5-flash",
      label: "Seedance 2.5 Flash",
      type: "video",
      mode: ["text", ["imageReference:10", "videoReference:5", "audioReference:5"]],
      audio: "optional",
      durationResolutionMap: [{ duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], resolution: ["480p", "720p"] }],
    },
    {
      id: "seedance-2.0-mini",
      label: "Seedance 2.0 Mini",
      type: "video",
      mode: ["text", ["imageReference:9", "videoReference:3", "audioReference:3"]],
      audio: "optional",
      durationResolutionMap: [{ duration: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], resolution: ["480p", "720p"] }],
    },
    {
      id: "veo3.1",
      label: "Veo 3.1",
      type: "video",
      mode: ["text", ["imageReference:3"]],
      audio: true,
      durationResolutionMap: [{ duration: [8], resolution: ["720p", "1080p", "4k"] }],
    },
    {
      id: "Kling V4 Flash",
      label: "Kling V4 Flash",
      type: "video",
      mode: ["text", ["imageReference:10", "videoReference:5"]],
      audio: true,
      durationResolutionMap: [{ duration: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], resolution: ["720p"] }],
    },
    {
      id: "speech-2.8-turbo",
      label: "Speech 2.8 Turbo",
      type: "audio",
      voices: [
        { title: "青涩青年音色", voice: "male-qn-qingse" },
        { title: "精英青年音色", voice: "male-qn-jingying" },
        { title: "青年大学生音色", voice: "male-qn-daxuesheng" },
        { title: "少女音色", voice: "female-shaonv" },
        { title: "御姐音色", voice: "female-yujie" },
        { title: "成熟女性音色", voice: "female-chengshu" },
        { title: "甜美女性音色", voice: "female-tianmei" },
        { title: "淡雅学姐", voice: "danya_xuejie" },
        { title: "俊朗男友", voice: "junlang_nanyou" },
        { title: "清脆女童", voice: "lovely_girl" },
      ],
    },
    {
      id: "speech-2.8-hd",
      label: "Speech 2.8 HD",
      type: "audio",
      voices: [
        { title: "青涩青年音色", voice: "male-qn-qingse" },
        { title: "精英青年音色", voice: "male-qn-jingying" },
        { title: "青年大学生音色", voice: "male-qn-daxuesheng" },
        { title: "少女音色", voice: "female-shaonv" },
        { title: "御姐音色", voice: "female-yujie" },
        { title: "成熟女性音色", voice: "female-chengshu" },
        { title: "甜美女性音色", voice: "female-tianmei" },
        { title: "淡雅学姐", voice: "danya_xuejie" },
        { title: "俊朗男友", voice: "junlang_nanyou" },
        { title: "清脆女童", voice: "lovely_girl" },
      ],
    },
    {
      id: "speech-01",
      label: "Speech 01",
      type: "audio",
      voices: [
        { title: "青涩青年音色", voice: "male-qn-qingse" },
        { title: "精英青年音色", voice: "male-qn-jingying" },
        { title: "青年大学生音色", voice: "male-qn-daxuesheng" },
        { title: "少女音色", voice: "female-shaonv" },
        { title: "御姐音色", voice: "female-yujie" },
        { title: "成熟女性音色", voice: "female-chengshu" },
        { title: "甜美女性音色", voice: "female-tianmei" },
        { title: "淡雅学姐", voice: "danya_xuejie" },
        { title: "俊朗男友", voice: "junlang_nanyou" },
        { title: "清脆女童", voice: "lovely_girl" },
      ],
    },
  ] satisfies ProviderModel[],
  async generateAudio(request: AudioRequest): Promise<MediaAsset[]> {
    const text = (request.text ?? request.prompt ?? "").trim();
    if (!text) throw new Error("请输入音频生成文本");
    const format = request.format ?? "mp3";
    const mimeTypes: Record<string, string> = { wav: "audio/wav", mp3: "audio/mpeg", pcm: "audio/pcm", ogg_opus: "audio/ogg" };
    if (!Object.hasOwn(mimeTypes, format)) throw new Error("何以解忧账号 音频格式仅支持 wav、mp3、pcm、ogg_opus");
    const sampleRate = request.sampleRate ?? 24000;
    if (![8000, 16000, 22050, 24000, 32000, 44100, 48000].includes(sampleRate)) throw new Error("何以解忧账号 音频采样率须为 8000、16000、22050、24000、32000、44100 或 48000 Hz");
    const speed = request.speed ?? 1;
    if (!Number.isFinite(speed) || speed < 0.5 || speed > 2) throw new Error("何以解忧账号 音频语速须在 0.5 到 2 倍之间");
    const volume = request.volume ?? 0;
    const volumeLimit = 20 * Math.log10(2);
    if (!Number.isFinite(volume) || volume < -volumeLimit || volume > volumeLimit) throw new Error("何以解忧账号 音量增益须在约 -6.02 到 6.02 dB 之间");
    const pitch = request.pitch ?? 0;
    if (!Number.isFinite(pitch) || pitch < -12 || pitch > 12) throw new Error("何以解忧账号 音调偏移须在 -12 到 12 之间");
    const references = [
      ...(request.audios ?? []).map(input => audioReference(input, "audio")),
      ...(request.images ?? []).map(input => audioReference(input, "image")),
    ];
    return generateTask(this, "audio", {
      model: request.model,
      text,
      format,
      ...(request.voice ? { voice: request.voice } : {}),
      ...(references.length ? { references } : {}),
      sampleRate,
      speechRate: Math.round((speed - 1) * 100),
      loudnessRate: Math.round((10 ** (volume / 20) - 1) * 100),
      pitchRate: pitch,
    }, mimeTypes[format]);
  },
  async getPrice(request: ProviderPriceRequest): Promise<ProviderPrice | null> {
    const result = await fetchJson(this, "price", request);
    if (result.code !== 200) throw new Error(this.tool.errorMessage(result) || "何以解忧账号 价格查询失败");
    if (result.data === null) return null;
    const price = object(result.data);
    if (typeof price.price === "string" && price.price.trim() && typeof price.tips === "string") return { price: price.price, tips: price.tips };
    // ACT: 兼容仍返回数值报价的官方接口；统一升级后可移除此分支。
    const amount = balanceAmount(price.amount);
    if (amount < 0 || typeof price.unit !== "string" || !price.unit.trim()) throw new Error("何以解忧账号 价格响应格式错误");
    return { price: `${amount} ${price.unit.trim()}`, tips: "以实际扣费为准" };
  },
  async getBalance(): Promise<ProviderBalance> {
    const result = await fetchJson(this, "balance");
    if (result.code !== 200) throw new Error(this.tool.errorMessage(result) || "何以解忧账号 余额查询失败");
    const balance = object(result.data);
    // ACT: 旧版余额接口以元计价且没有 unit；升级接口返回单位后直接沿用，不换算数值。
    const unit = balance.unit === undefined ? "元" : balance.unit;
    if (typeof unit !== "string" || !unit.trim()) throw new Error("何以解忧账号 余额单位格式错误");
    return {
      balance: balanceAmount(balance.balance), unit: unit.trim(),
      ...(balance.keyBalance === undefined ? {} : { keyBalance: balance.keyBalance === null ? null : balanceAmount(balance.keyBalance) }),
      ...(balance.totalConsumption === undefined ? {} : { totalConsumption: balanceAmount(balance.totalConsumption) }),
      ...(balance.totalRecharge === undefined ? {} : { totalRecharge: balanceAmount(balance.totalRecharge) }),
    };
  },
  async resumeTask(data: ProviderTaskData): Promise<MediaAsset[]> {
    const kind = data.kind === "image" || data.kind === "video" || data.kind === "audio" ? data.kind : undefined;
    const taskId = typeof data.taskId === "string" ? data.taskId.trim() : "";
    if (!kind || !taskId) throw new Error("何以解忧账号 恢复数据无效或缺少任务 ID");
    const mimeType = typeof data.mimeType === "string" && data.mimeType ? data.mimeType : undefined;
    // ACT: 恢复只查询原任务，不重新提交；本次等待时长重新计算，不把本地超时当成远端失败。
    const signal = AbortSignal.any([AbortSignal.timeout(taskTimeoutMs), ...(this.signal ? [this.signal] : [])]);
    return pollTask(this, kind, taskId, mimeType, signal);
  },
  async generateImage(request: ImageRequest): Promise<MediaAsset[]> {
    const model = request.model.toLowerCase();
    const images = (request.images ?? []).map(mediaUrl);
    const size = (request.size ?? "2K").toUpperCase();
    const ratio = request.ratio ?? "16:9";
    // if (!["1K", "2K", "4K"].includes(size)) throw new Error("何以解忧账号 图片尺寸仅支持 1K、2K、4K");

    let metadata: Record<string, unknown>;
    let resolvedSize: string;
    if (model.includes("doubao") || model.includes("seedream")) {
      resolvedSize = size.toLowerCase();
      if (!resolvedSize) throw new Error("何以解忧账号 Seedream 适配仅支持 16:9、9:16");
      metadata = { response_format: "url", aspectRatio: ratio, sequential_image_generation: "disabled", stream: false, watermark: false };
    } else if (model.includes("gpt") || model.includes("全能图片")) {
      resolvedSize = size.toLowerCase();
      // ACT: 表单里的输出格式 / 帧数 / 画质等参数并入 metadata，上游供应商脚本直接读取同名键。
      metadata = { aspectRatio: ratio, ...imageOptions(request.other) };
    } else {
      resolvedSize = size.toLowerCase();
      metadata = { aspectRatio: ratio };
    }
    return generateTask(this, "image", {
      model: request.model,
      prompt: request.prompt,
      size: resolvedSize,
      ...(images.length ? { images } : {}),
      metadata,
    });
  },
  async generateVideo(request: VideoRequest): Promise<MediaAsset[]> {
    const model = request.model.toLowerCase();
    const spec = VIDEO_SPECS[model];
    const images = (request.images ?? []).map(mediaUrl);
    const videos = (request.videos ?? []).map(mediaUrl);
    const audios = (request.audios ?? []).map(mediaUrl);
    const frames = [
      ...(request.firstFrame ? [{ url: mediaUrl(request.firstFrame), role: "first_frame" }] : []),
      ...(request.lastFrame ? [{ url: mediaUrl(request.lastFrame), role: "last_frame" }] : []),
    ];
    const mode = request.mode ?? (frames.length ? "endFrameOptional" : videos.length || audios.length ? [] : images.length ? "singleImage" : "text");
    const prompt = videoPrompt(request as ReferencedVideoRequest, mode, spec ? videoPromptLabels(spec.family) : undefined);
    const isFrames = mode === "startEndRequired" || mode === "endFrameOptional" || mode === "startFrameOptional";
    const frameImages = frames.length ? frames : images.map((url, index) => ({ url, role: index === 0 ? "first_frame" : "last_frame" }));
    const imageRefs = isFrames ? frameImages.map((item) => item.url) : images;
    const ratio = request.ratio ?? "16:9";
    let metadata: Record<string, unknown>;

    if (spec) {
      // ACT: 新增家族按上游文档逐项校验：比例、时长、分辨率与参考素材数量越界直接报错，避免上游返回 400。
      if (!spec.ratios.includes(ratio)) throw new Error(`${spec.label} 仅支持 ${spec.ratios.join("、")} 画面比例`);
      const duration = request.duration ?? spec.durations[0];
      if (!spec.durations.includes(duration)) throw new Error(`${spec.label} 仅支持 ${spec.durations[0]} 到 ${spec.durations[spec.durations.length - 1]} 秒`);
      const resolution = (request.resolution ?? spec.resolutions[0]).toLowerCase();
      if (!spec.resolutions.includes(resolution)) throw new Error(`${spec.label} 仅支持 ${spec.resolutions.join("、")} 分辨率`);
      if (images.length > spec.maxImages) throw new Error(`${spec.label} 最多支持 ${spec.maxImages} 张参考图`);
      if (videos.length > spec.maxVideos) throw new Error(`${spec.label} 最多支持 ${spec.maxVideos} 个参考视频`);
      if (audios.length > spec.maxAudios) throw new Error(`${spec.label} 最多支持 ${spec.maxAudios} 个参考音频`);

      const references: Record<string, unknown>[] = [];
      const referenceImage = (url: string, role: string) => ({ role, type: "image_url", image_url: { url } });
      if (spec.family === "seedance" && !videos.length && !audios.length && images.length <= 2) {
        // ACT: Seedance 用 image_with_roles 表达首尾帧；一旦带上参考视频或音频，上游会把首尾帧降级成普通参考图。
        if (images.length === 1) references.push(referenceImage(images[0], "first_frame"));
        else if (images.length === 2) {
          references.push(referenceImage(images[0], "first_frame"));
          references.push(referenceImage(images[1], "last_frame"));
        }
      } else {
        images.forEach((url) => references.push(referenceImage(url, "reference_image")));
      }
      videos.forEach((url) => references.push({ role: "reference_video", type: "video_url", video_url: { url } }));
      audios.forEach((url) => references.push({ role: "reference_audio", type: "audio_url", audio_url: { url } }));

      metadata = {
        ratio,
        references,
        // ACT: 只有 Seedance 能关闭音频；Veo 与 Kling 始终带声音。
        ...(spec.family === "seedance" && typeof request.generateAudio === "boolean" ? { generate_audio: request.generateAudio } : {}),
      };
      return generateTask(this, "video", { model: request.model, prompt, duration, resolution, metadata });
    }

    if (model.includes("kling")) {
      metadata = {
        aspect_ratio: ratio,
        sound: request.generateAudio ? "on" : "off",
        video_list: videos.map((url) => ({ video_url: url })),
        image_list: [],
      };

      if (model.includes("omni") || model.includes("o1")) {
        metadata.image_list = isFrames
          ? frameImages.map(({ url, role }) => ({ image_url: url, type: role === "first_frame" ? "first_frame" : "end_frame" }))
          : images.map((url) => ({ image_url: url }));
      } else {
        if (imageRefs[0]) metadata.image = imageRefs[0];
        if (isFrames && imageRefs[1]) metadata.image_tail = imageRefs[1];
      }
    } else if (model.includes("grok")) {
      metadata = { aspectRatio: ratio };
    } else {
      const references: Record<string, unknown>[] = [];
      if (Array.isArray(mode)) {
        for (const [type, urls] of [
          ["image", images],
          ["video", videos],
          ["audio", audios],
        ] as const) {
          references.push(...urls.map((url) => ({ role: `reference_${type}`, type: `${type}_url`, [`${type}_url`]: { url } })));
        }
      } else if (isFrames) {
        references.push(...frameImages.map(({ url, role }) => ({ role, type: "image_url", image_url: { url } })));
      } else if (mode === "singleImage") {
        references.push(...images.map((url) => ({ role: "reference_image", type: "image_url", image_url: { url } })));
      }
      metadata = {
        ...(typeof request.generateAudio === "boolean" ? { generate_audio: request.generateAudio } : {}),
        ratio,
        references,
        resolution: request.resolution,
      };
    }
    return generateTask(this, "video", {
      model: request.model,
      prompt,
      duration: request.duration,
      resolution: request.resolution,
      metadata,
    });
  },
} satisfies ProviderDefinition<typeof rules>;
