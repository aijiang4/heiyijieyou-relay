/**
 * OpenAI Chat Completion API 类型定义
 */

/** 消息内容的文本块 */
export interface TextContentBlock {
  type: "text";
  text: string;
}

/** 消息内容的图片URL块 */
export interface ImageUrlContentBlock {
  type: "image_url";
  image_url: {
    url: string;
    detail?: "auto" | "low" | "high";
  };
}

/** 消息内容块类型 */
export type ContentBlock = TextContentBlock | ImageUrlContentBlock;

/** 工具调用函数定义 */
export interface ToolCallFunction {
  name: string;
  arguments: string;
}

/** 工具调用对象 */
export interface ToolCall {
  id: string;
  type: "function";
  function: ToolCallFunction;
}

/** 聊天消息对象 */
export interface ChatMessage {
  role: string;
  content?: string | ContentBlock[] | null | undefined;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

/** 函数定义 */
export interface FunctionDefinition {
  name: string;
  description?: string;
  parameters?: Record<string, unknown>;
}

/** 工具定义 */
export interface Tool {
  type: "function";
  function: FunctionDefinition;
}

/** 工具选择配置 */
export type ToolChoice =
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
export interface ResponseFormat {
  type: "text" | "json_object" | "json_schema";
  json_schema?: {
    name: string;
    schema: Record<string, unknown>;
    strict?: boolean;
  };
}

/** 流式选项 */
export interface StreamOptions {
  include_usage?: boolean;
}

/** Chat Completion 请求体 */
export interface CreateChatCompletionRequest {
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

/** 消息对象 */
export interface Message {
  role: "assistant";
  content: string | null;
  tool_calls?: any[];
}

/** 完成选择 */
export interface CompletionChoice {
  index: number;
  message: Message;
  finish_reason: string | null;
}

/** 使用情况统计 */
export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

/** Chat Completion 响应 */
export interface OpenAIChatResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: CompletionChoice[];
  usage?: Usage;
}

/** 流式 Delta 信息 */
export interface StreamDelta {
  role?: string;
  content?: string;
  tool_calls?: any[];
}

/** 流式完成选择 */
export interface StreamCompletionChoice {
  index: number;
  delta: StreamDelta;
  finish_reason: string | null;
}

/** Chat Completion 流式 Chunk */
export interface OpenAIStreamChunk {
  id: string;
  object: "chat.completion.chunk";
  created: number;
  model: string;
  choices: StreamCompletionChoice[];
  usage?: Usage | null;
}
