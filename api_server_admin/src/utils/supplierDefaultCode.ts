// 该文件由 supplierDefault.ts 内容同步而来，供接口返回默认代码模板使用
// 修改默认模板时，请同步修改 supplierDefault.ts 和本文件的 code 字符串

const code = `// ============================================================
// 全局声明
// ============================================================

declare const logger: (msg: string) => void;
declare const exports: {
  generateText: (openaiOptions: CreateChatCompletionRequest) => ReturnAllBody | null;
  generateImage: (data: ImageRequest) => ReturnAllBody | null;
  generateVideo: (data: VideoRequest) => ReturnAllBody | null;
};

/**
 * OpenAI Chat Completion API 类型定义
 */

/** 消息内容的文本块 */
interface TextContentBlock {
  type: "text";
  text: string;
}

/** 消息内容的图片URL块 */
interface ImageUrlContentBlock {
  type: "image_url";
  image_url: {
    url: string;
    detail?: "auto" | "low" | "high";
  };
}

/** 消息内容块类型 */
type ContentBlock = TextContentBlock | ImageUrlContentBlock;

/** 工具调用函数定义 */
interface ToolCallFunction {
  name: string;
  arguments: string;
}

/** 工具调用对象 */
interface ToolCall {
  id: string;
  type: "function";
  function: ToolCallFunction;
}

/** 聊天消息对象 */
interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool" | "function";
  content: string | ContentBlock[] | null;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

/** 函数定义 */
interface FunctionDefinition {
  name: string;
  description?: string;
  parameters?: Record<string, unknown>;
}

/** 工具定义 */
interface Tool {
  type: "function";
  function: FunctionDefinition;
}

/** 工具选择配置 */
type ToolChoice =
  | "none"
  | "auto"
  | "required"
  | {
      type: "function";
      function: {
        name: string;
      };
    };

/** 响应格式配置 */
interface ResponseFormat {
  type: "text" | "json_object" | "json_schema";
  json_schema?: {
    name: string;
    schema: Record<string, unknown>;
    strict?: boolean;
  };
}

/** 流式选项 */
interface StreamOptions {
  include_usage?: boolean;
}

/** Chat Completion 请求体 */
interface CreateChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
  temperature?: number;
  top_p?: number;
  n?: number;
  max_tokens?: number;
  max_completion_tokens?: number;
  stop?: string | string[];
  presence_penalty?: number;
  frequency_penalty?: number;
  logit_bias?: Record<string, number>;
  user?: string;
  tools?: Tool[];
  tool_choice?: ToolChoice;
  response_format?: ResponseFormat;
  seed?: number;
  stream_options?: StreamOptions;
}

interface ReturnAllBody {
  body?: any;
  url: string;
  header: any;
  method?: "POST" | "GET";
  type?: "openai" | "claude" | "gemini";
  getQueryTaskData?: (taskId: string | number) => ReturnAllBody;
  config?: {
    resultPath?: string;
    errorResult?: {
      errorPath?: string;
      errorRegx?: string;
    };
  };
}

interface ImageRequest {
  model: string; // 模型名称
  prompt: string; // 提示词
  images?: string[]; // 输入图片（可选）
  size: string; // 图片尺寸
  metadata: Record<string, any>; // 其他数据（可含图片等）
}
interface VideoRequest {
  model: string;
  prompt: string;
  images?: string[] | null;
  videos?: string[] | null;
  audios?: string[] | null;
  duration?: number;
  resolution?: string;
  metadata?: any;
}
// ============================================================
// 供应商配置
// ============================================================
const apiKey = "";
const baseUrl = "";

const generateText = (openaiOptions: CreateChatCompletionRequest): ReturnAllBody | null => {
  return null;
};

const generateImage = (data: ImageRequest): ReturnAllBody | null => {
  return null;
};
//获取视频创建任务地址
const generateVideo = (data: VideoRequest): ReturnAllBody | null => {
  return null;
};

// ============================================================
// 导出
// ============================================================

exports.generateText = generateText;
exports.generateImage = generateImage;
exports.generateVideo = generateVideo;

export {};
`;

export default code;
