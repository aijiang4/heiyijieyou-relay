// ============================================================
// MiniMax 供应商脚本（V2 API）
// 文档：https://platform.minimax.cn/docs/api-reference/video-generation-v2-create
// 认证：Bearer Token
// 音频合成：https://platform.minimax.cn/docs/api-reference/speech-t2a-http
// 声音克隆：https://platform.minimax.cn/docs/api-reference/voice-cloning-uploadcloneaudio
// ============================================================

// ── 类型声明（沙箱抹掉，仅编辑器提示）───────────────────────────────────────
interface ReturnAllBody {
  url: string;
  header: Record<string, string>;
  method?: "POST" | "GET";
  body?: Record<string, any>;
  getQueryTaskData?: (taskId: string | number) => PollRequest;
  config?: {
    resultPath?: string;
    errorResult?: { errorPath?: string; errorRegx?: string };
  };
}

interface PollRequest {
  method: "GET" | "POST";
  url: string;
  header: Record<string, string>;
  body?: Record<string, any>;
  config: {
    resultPath?: string | null;
    errorResult?: { errorPath?: string; errorRegx?: string };
  };
  // 轮询成功后的自定义处理（如音频需要用 file_id 获取 download_url）
  afterSuccess?: (pollData: any) => Promise<string>;
}

// ── 供应商配置（admin 后台可覆盖）───────────────────────────────────────────
const apiKey = "";
const baseUrl = "https://api.minimax.cn";

// ── generateVideo（视频生成 V2，MiniMax-H3 / H3-Max）────────────────────────
// 支持：文生视频、图生视频（首帧/尾帧/首尾帧）、多模态参考（参考图/视频/音频）
// MiniMax-H3：resolution = 768P / 2K，duration = 4~15
// MiniMax-H3-Max：resolution = 480P / 768P，duration = 5~15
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
  const meta = data.metadata ?? {};
  const content: Record<string, any>[] = [];

  // text（必填，所有场景）
  if (!data.prompt || !data.prompt.trim()) return null;
  content.push({ type: "text", text: data.prompt.trim() });

  // image_url（首帧/尾帧 图生视频 OR 参考图）
  const images = data.images ?? [];
  if (images.length > 0) {
    // ACT: 同时支持 metadata.references 数组（V2 协议）和 meta.reference_image 字段（V1 平铺）
    const refs: Array<{ role?: string; image_url?: { url?: string } }> | undefined
      = Array.isArray(meta.references) ? meta.references : undefined;
    const refImageCount = (refs?.filter((r) => r.role === "reference_image" && r.image_url?.url).length)
      ?? (Array.isArray(meta.reference_image) ? meta.reference_image.length : 0);
    const refVideoCount = (refs?.filter((r) => r.role === "reference_video").length)
      ?? (Array.isArray(meta.reference_video) ? meta.reference_video.length : 0);
    const refAudioCount = (refs?.filter((r) => r.role === "reference_audio").length)
      ?? (Array.isArray(meta.reference_audio) ? meta.reference_audio.length : 0);

    const isReferenceMode = refImageCount > 0 || refVideoCount > 0 || refAudioCount > 0;

    if (isReferenceMode) {
      // 多模态参考模式：参考图片（按 references 顺序或 V1 平铺顺序）
      if (refs && refs.length > 0) {
        for (const ref of refs) {
          if (ref.role === "reference_image" && ref.image_url?.url) {
            content.push({ type: "image_url", image_url: { url: ref.image_url.url }, role: "reference_image" });
          }
        }
      } else {
        images.forEach((url) => {
          content.push({ type: "image_url", image_url: { url }, role: "reference_image" });
        });
      }
    } else {
      // 图生视频模式：首帧/尾帧
      images.slice(0, 1).forEach((url) => {
        content.push({ type: "image_url", image_url: { url }, role: "first_frame" });
      });
      if (images.length >= 2) {
        images.slice(1, 2).forEach((url) => {
          content.push({ type: "image_url", image_url: { url }, role: "last_frame" });
        });
      }
    }
  }

  // video_url（参考视频）
  const videos = data.videos ?? [];
  videos.forEach((url) => {
    content.push({ type: "video_url", video_url: { url }, role: "reference_video" });
  });

  // audio_url（参考音频）
  const audios = data.audios ?? [];
  audios.forEach((url) => {
    content.push({ type: "audio_url", audio_url: { url }, role: "reference_audio" });
  });

  const body: Record<string, any> = {
    model: data.model,
    content,
  };
  console.log("MINIMAX_SUBMIT_BODY:", JSON.stringify({ content, body }, null, 2));

  if (data.duration) body.duration = Math.round(data.duration);
  if (data.resolution) body.resolution = data.resolution;

  // ratio：图生视频固定 adaptive；其他场景优先用 meta.ratio，备选 meta.aspect_ratio / meta.size
  if (images.length > 0 && !videos.length && !audios.length) {
    // 图生视频（首尾帧）：由上游按图片比例自适应，ratio 固定为 adaptive
    body.ratio = "adaptive";
  } else {
    if (meta.ratio) body.ratio = meta.ratio;
    else if (meta.aspect_ratio) body.ratio = meta.aspect_ratio;
    else if (meta.size) body.ratio = meta.size;
  }

  // 提示词扩写（仅 H3-Max）
  if (meta.prompt_expansion_mode) {
    body.extra = { prompt_expansion_mode: meta.prompt_expansion_mode };
  }

  // 水印
  if (meta.aigc_watermark !== undefined) body.aigc_watermark = meta.aigc_watermark;

  // 回调地址
  if (meta.callback_url) body.callback_url = meta.callback_url;

  return {
    method: "POST",
    url: `${baseUrl}/v2/video_generation`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    config: {
      resultPath: "task_id",
      errorResult: { errorPath: "error.message" },
    },
    getQueryTaskData: (taskId: string | number) => ({
      method: "GET",
      url: `${baseUrl}/v1/tasks/${taskId}?language=zh`,
      header: { Authorization: `Bearer ${apiKey}` },
      config: {
        // MiniMax V2 查询成功时 data.content.url
        resultPath: "task.content.url",
        errorResult: { errorPath: "error.message" },
      },
    }),
  };
};

// ── voice_id 映射表（Canvas 格式 → MiniMax 格式）──────────────────────────
// 注意：只有在此 map 中的 voiceId 才会转换；未列出的 voiceId 原样传给 MiniMax。
// MiniMax 不认识的 voiceId 会 fallback 到默认音色（目前是 Lyrical_Voice，男声），
// 为避免此问题，下面仅列出真实存在于 MiniMax 的 ID，不放假数据。
const voiceIdMap: Record<string, string> = {
  // 本表仅用于补充那些格式与 MiniMax 原生 ID 不一致的 voiceId；
  // 所有 value 均来自 MiniMax 官方音色列表或经实际 API 调用验证过的 ID。
};

// 转换 voice_id
const resolveVoiceId = (voiceId?: string): string => {
  if (!voiceId) return "Chinese (Mandarin)_Lyrical_Voice";
  return voiceIdMap[voiceId] ?? voiceId; // 未知的 voice_id 原样传递
};

// ── generateAudio（异步语音合成，MiniMax Speech 系列）──────────────────────
// 支持：speech-2.8-hd, speech-2.8-turbo, speech-2.6-hd, speech-2.6-turbo, speech-02-hd, speech-02-turbo, speech-01-hd, speech-01-turbo
// 提交：POST https://api.minimax.cn/v1/t2a_async_v2
// 轮询：GET  https://api.minimax.cn/v1/query/t2a_async_query_v2?task_id={task_id}
// 轮询成功后：GET https://api.minimax.cn/v1/files/retrieve?file_id={file_id} 获取 download_url
const generateAudio = (data: {
  model: string;
  prompt: string;
  metadata?: Record<string, any>;
}): ReturnAllBody | null => {
  const meta = data.metadata ?? {};

  if (!data.prompt || !data.prompt.trim()) return null;

  const body: Record<string, any> = {
    model: data.model,
    text: data.prompt.trim(),
  };

  // voice_setting（音色设置）
  const voiceSetting: Record<string, any> = {};
  voiceSetting.voice_id = resolveVoiceId(meta.voice_id);
  if (meta.speed) voiceSetting.speed = meta.speed;
  if (meta.vol) voiceSetting.vol = meta.vol;
  if (meta.pitch) voiceSetting.pitch = meta.pitch;
  if (meta.emotion) voiceSetting.emotion = meta.emotion; // speech-2.8 支持情绪控制
  body.voice_setting = voiceSetting;

  // audio_setting（音频格式设置）
  const audioSetting: Record<string, any> = {};
  if (meta.format) audioSetting.format = meta.format;
  else audioSetting.format = "mp3";
  if (meta.sample_rate) audioSetting.sample_rate = meta.sample_rate;
  else audioSetting.sample_rate = 32000;
  if (meta.bitrate) audioSetting.bitrate = meta.bitrate;
  if (meta.channel) audioSetting.channel = meta.channel;
  body.audio_setting = audioSetting;

  // 语言增强
  if (meta.language_boost) body.language_boost = meta.language_boost;

  // 回调地址
  if (meta.callback_url) body.callback_url = meta.callback_url;

  return {
    method: "POST",
    url: `${baseUrl}/v1/t2a_async_v2`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    config: {
      resultPath: "task_id",
      errorResult: { errorPath: "base_resp.status_msg" },
    },
    // 轮询任务状态：task_id → status + file_id
    // 轮询成功后用 file_id 获取 download_url
    getQueryTaskData: (taskId: string | number) => {
      const pollReq = {
        method: "GET" as const,
        url: `${baseUrl}/v1/query/t2a_async_query_v2?task_id=${taskId}`,
        header: { Authorization: `Bearer ${apiKey}` },
        config: {
          // 返回完整响应，供后续提取 file_id
          resultPath: null,
          errorResult: { errorPath: "base_resp.status_msg" },
        },
      };

      return {
        ...pollReq,
        // 自定义处理：轮询成功后获取 download_url
        afterSuccess: async (pollData: any) => {
          const fileId = pollData?.file_id;
          if (!fileId) {
            throw new Error("轮询成功但未返回 file_id");
          }
          // 调用文件检索接口获取下载 URL
          const resp = await fetch(`${baseUrl}/v1/files/retrieve?file_id=${fileId}`, {
            method: "GET",
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          if (!resp.ok) {
            throw new Error(`获取音频文件失败: HTTP ${resp.status}`);
          }
          const fileData = await resp.json();
          const downloadUrl = fileData?.file?.download_url;
          if (!downloadUrl) {
            throw new Error("文件检索响应中未找到 download_url");
          }
          return downloadUrl;
        },
      };
    },
  };
};

// ── speakText（同步语音合成，MiniMax T2A V2）────────────────────────────────
// 支持模型：speech-2.8-hd, speech-2.8-turbo, speech-2.6-hd, speech-2.6-turbo, speech-02-hd, speech-02-turbo, speech-01-hd, speech-01-turbo
// API：POST https://api.minimax.cn/v1/t2a_v2
// 特点：同步返回，直接在响应中返回 hex 编码的音频数据
const speakText = (data: {
  model: string;
  text: string;
  metadata?: Record<string, any>;
}): ReturnAllBody | null => {
  const meta = data.metadata ?? {};

  if (!data.text || !data.text.trim()) return null;

  const body: Record<string, any> = {
    model: data.model,
    text: data.text.trim(),
    stream: false, // 同步模式
  };

  // voice_setting（音色设置）
  const voiceSetting: Record<string, any> = {};
  voiceSetting.voice_id = resolveVoiceId(meta.voice_id);
  if (meta.speed) voiceSetting.speed = meta.speed;
  if (meta.vol) voiceSetting.vol = meta.vol;
  if (meta.pitch) voiceSetting.pitch = meta.pitch;
  if (meta.emotion) voiceSetting.emotion = meta.emotion;
  body.voice_setting = voiceSetting;

  // audio_setting（音频格式设置）
  const audioSetting: Record<string, any> = {};
  if (meta.format) audioSetting.format = meta.format;
  else audioSetting.format = "mp3";
  if (meta.sample_rate) audioSetting.sample_rate = meta.sample_rate;
  else audioSetting.sample_rate = 32000;
  if (meta.bitrate) audioSetting.bitrate = meta.bitrate;
  if (meta.channel) audioSetting.channel = meta.channel;
  body.audio_setting = audioSetting;

  // 语言增强
  if (meta.language_boost) body.language_boost = meta.language_boost;

  // 输出格式：返回 hex 编码的音频
  body.output_format = "hex";

  return {
    method: "POST",
    url: `${baseUrl}/v1/t2a_v2`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    config: {
      // 同步音频返回路径：data.audio
      audioPath: "data.audio",
      errorResult: { errorPath: "base_resp.status_msg" },
    },
    // 同步 API 无需轮询
    getQueryTaskData: undefined,
  };
};

// ── voiceClone（声音克隆上传）───────────────────────────────────────────────
// API：POST https://api.minimax.cn/v1/files/upload
// 功能：上传音频文件用于克隆，返回 file_id（可用于后续的 voice_id）
// 注意：这是一个特殊的"任务"，返回的是 file_id 而不是 task_id
const voiceClone = (data: {
  file?: any; // 音频文件数据
  fileName?: string;
  metadata?: Record<string, any>;
}): ReturnAllBody | null => {
  // voiceClone 需要通过 multipart/form-data 上传，这里返回一个占位配置
  // 实际文件上传需要在 server_api 中特殊处理

  // 返回一个配置，告诉 server_api 这是一个文件上传任务
  return {
    method: "POST",
    url: `${baseUrl}/v1/files/upload`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      // 注意：文件上传需要 boundary，会在运行时动态生成
    },
    body: {
      purpose: "voice_clone",
    },
    config: {
      // 声音克隆返回 file_id
      resultPath: "file.file_id",
      errorResult: { errorPath: "base_resp.status_msg" },
      isFileUpload: true, // 标记为文件上传任务
    },
    // 文件上传任务无需轮询
    getQueryTaskData: undefined,
  };
};

// ── 导出 ──────────────────────────────────────────────────────────────────
exports.generateVideo = generateVideo;
exports.generateAudio = generateAudio;
exports.speakText = speakText;
exports.voiceClone = voiceClone;
export {};
