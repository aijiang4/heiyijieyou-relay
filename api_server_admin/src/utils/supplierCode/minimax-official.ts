// ============================================================
// MiniMax 官方供应商脚本
// 文本转语音：POST https://api.minimax.cn/v1/t2a_v2
// 注意：MiniMax TTS 是同步 API，直接返回音频，不需要轮询
// ============================================================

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

interface AudioRequest {
  model: string;
  prompt: string;
  metadata?: {
    voice_id?: string;
    speed?: number;
    vol?: number;
    pitch?: number;
    audio_sample_rate?: number;
    bitrate?: number;
    format?: string;
    emotion?: string; // 仅 speech-2.8 系列支持
    language_boost?: string;
    channel?: number;
  };
}

// ── voice_id 处理：Canvas 传入的 voiceId 直接透传给 MiniMax，不做限制
// 已通过 /v1/get_voice API 验证，以下为该 API Key 账号下全部可用的系统音色（含粤语/普通话/英文/日语等）
// 未知音色原样传给 MiniMax（MiniMax不认识时会自动 fallback，不阻塞请求）
const resolveVoiceId = (voiceId?: string): string => voiceId ?? "";

// ── 供应商配置 ──────────────────────────────────────────────────────────────
const apiKey = "sk-api--vYwGJIZy8XjmfVIo6pmGr1PE7H5SdkZQwx6lQA-CxCf_9hLBDZ0D8m1en_Z3HKDcgD-H_Qh0kS42rbFxndPapbPz9_pf1VhhqgPAwbWtug_1e4tmxJbuOU";
const baseUrl = "https://api.minimax.cn";

// ── generateAudio（文本转语音）─────────────────────────────────────────────
const generateAudio = (data: AudioRequest): ReturnAllBody | null => {
  // 映射旧模型名
  let model = data.model;
  if (model === "speech-01" || model === "speech-01-hd") {
    model = "speech-02-hd";
  } else if (model === "speech-01-turbo") {
    model = "speech-02-turbo";
  }
  // speech-2.8 系列直接使用，不做映射

  const voice_setting: Record<string, any> = {
    voice_id: resolveVoiceId(data.metadata?.voice_id),
    speed: data.metadata?.speed || 1,
    vol: data.metadata?.vol || 1,
    pitch: data.metadata?.pitch || 0,
  };
  
  // 仅 speech-2.8 系列支持 emotion
  if (data.metadata?.emotion && (model.startsWith("speech-2.8"))) {
    voice_setting.emotion = data.metadata.emotion;
  }

  const body: Record<string, any> = {
    model,
    text: data.prompt,
    stream: false,
    voice_setting,
    audio_setting: {
      sample_rate: data.metadata?.audio_sample_rate || 32000,
      bitrate: data.metadata?.bitrate || 128000,
      format: data.metadata?.format || "mp3",
      channel: data.metadata?.channel || 1,
    },
  };

  // 语言增强
  if (data.metadata?.language_boost) {
    body.language_boost = data.metadata.language_boost;
  }

  // MiniMax TTS 是同步 API，直接返回音频
  return {
    method: "POST",
    url: `${baseUrl}/v1/t2a_v2`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    responseType: "audio",
    config: {
      // 音频在 data.audio 字段
      resultPath: "data.audio",
      errorResult: { errorPath: "base_resp.status_msg" },
    },
    // 假的轮询函数（实际不会用到，因为是同步 API）
    getQueryTaskData: (_taskId: string | number) => ({
      method: "GET",
      url: "dummy",
      header: {},
      config: {
        resultPath: "",
      },
    }),
  };
};

exports.generateAudio = generateAudio;
export {};
