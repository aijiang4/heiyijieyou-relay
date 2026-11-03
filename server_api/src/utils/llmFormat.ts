/**
 * LLM Format Conversion Types & Functions
 *
 * 对应后端的全部格式转换逻辑：
 *   - ClaudeRequest  <-> OpenAI (双向)                    ← §6–§7
 *   - GeminiRequest  <-> OpenAI (双向)                    ← §7–§8
 *   - OpenAI Response -> Claude Response (非流式 + 流式) ← §9–§10
 *   - OpenAI Response -> Gemini Response (非流式 + 流式) ← §11–§12
 *   - Claude Response -> OpenAI Response (非流式 + 流式)  ← §13–§14
 *   - Gemini Response -> OpenAI Response (非流式 + 流式)  ← §15–§16
 *   - 图片 & 视频处理 (Image, Video DTO 和转换)          ← §17–§20
 */

// ─────────────────────────────────────────────
// §1  公共基础类型
// ─────────────────────────────────────────────

export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  prompt_tokens_details?: {
    cached_tokens?: number;
    cached_creation_tokens?: number;
    audio_tokens?: number;
  };
}

export interface FunctionRequest {
  name: string;
  description?: string;
  parameters?: unknown;
  arguments?: string;
}

export interface ToolCallRequest {
  id?: string;
  type: string;
  function: FunctionRequest;
}

export interface ToolCallResponse {
  index?: number;
  id?: string;
  type?: unknown;
  function: {
    name?: string;
    description?: string;
    arguments: string;
  };
}

export interface MessageImageUrl {
  url: string;
  detail?: string;
  mime_type?: string;
}

export interface MediaContent {
  type: string;
  text?: string;
  image_url?: MessageImageUrl | unknown;
  input_audio?: unknown;
  file?: unknown;
  video_url?: unknown;
  cache_control?: unknown;
}

export interface Message {
  role: string;
  content: string | MediaContent[] | null;
  name?: string;
  prefix?: boolean;
  reasoning_content?: string;
  reasoning?: string;
  tool_calls?: ToolCallResponse[];
  tool_call_id?: string;
}

// ─────────────────────────────────────────────
// §2  OpenAI 格式
// ─────────────────────────────────────────────

export interface OpenAIRequest {
  model: string;
  messages: Message[];
  stream?: boolean;
  max_tokens?: number;
  max_completion_tokens?: number;
  temperature?: number;
  top_p?: number;
  top_k?: number;
  stop?: string | string[];
  n?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  tools?: ToolCallRequest[];
  tool_choice?: unknown;
  response_format?: { type?: string; json_schema?: unknown };
  seed?: number;
  user?: string;
  reasoning_effort?: string;
  [key: string]: unknown;
}

export interface OpenAITextResponseChoice {
  index: number;
  message: Message;
  finish_reason: string;
}

export interface OpenAITextResponse {
  id: string;
  model: string;
  object: string;
  created: number | string;
  choices: OpenAITextResponseChoice[];
  usage: Usage;
  error?: unknown;
}

export interface ChatCompletionsStreamResponseChoiceDelta {
  content?: string;
  reasoning_content?: string;
  reasoning?: string;
  role?: string;
  tool_calls?: ToolCallResponse[];
}

export interface ChatCompletionsStreamResponseChoice {
  delta: ChatCompletionsStreamResponseChoiceDelta;
  finish_reason?: string | null;
  index: number;
  logprobs?: unknown;
}

export interface ChatCompletionsStreamResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  system_fingerprint?: string;
  choices: ChatCompletionsStreamResponseChoice[];
  usage?: Usage;
}

// ─────────────────────────────────────────────
// §3  Claude 格式
// ─────────────────────────────────────────────

export interface ClaudeMessageSource {
  type: string;
  media_type?: string;
  data?: unknown;
  url?: string;
}

export interface ClaudeUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  /** 5 分钟 Cache 创建 token */
  claude_cache_creation_5_m_tokens?: number;
  /** 1 小时 Cache 创建 token */
  claude_cache_creation_1_h_tokens?: number;
  cache_creation?: {
    ephemeral_5m_input_tokens?: number;
    ephemeral_1h_input_tokens?: number;
  };
  server_tool_use?: { web_search_requests?: number };
}

export interface ClaudeMediaMessage {
  type?: string;
  text?: string;
  model?: string;
  source?: ClaudeMessageSource;
  usage?: ClaudeUsage;
  /** 非流式顶层字段；流式 message_delta.delta 里也有 */
  stop_reason?: string;
  partial_json?: string;
  role?: string;
  thinking?: string;
  signature?: string;
  delta?: string;
  cache_control?: unknown;
  // tool_use
  id?: string;
  name?: string;
  input?: unknown;
  content?: unknown;
  tool_use_id?: string;
}

export interface ClaudeMessage {
  role: string;
  content: string | ClaudeMediaMessage[];
}

export interface ClaudeTool {
  name: string;
  description?: string;
  input_schema: Record<string, unknown>;
}

export interface ClaudeThinking {
  type: "enabled" | "disabled" | "adaptive";
  budget_tokens?: number;
}

export interface ClaudeRequest {
  model: string;
  messages: ClaudeMessage[];
  system?: string | ClaudeMediaMessage[];
  max_tokens?: number;
  stop_sequences?: string[];
  temperature?: number;
  top_p?: number;
  top_k?: number;
  stream?: boolean;
  tools?: ClaudeTool[];
  tool_choice?: unknown;
  thinking?: ClaudeThinking;
  metadata?: unknown;
}

export interface ClaudeResponse {
  id?: string;
  type: string;
  role?: string;
  model?: string;
  content?: ClaudeMediaMessage[];
  stop_reason?: string;
  usage?: ClaudeUsage;
  /** SSE streaming fields */
  index?: number;
  /** SSE delta 对象（content_block_delta / message_delta 事件中使用）*/
  delta?: ClaudeMediaMessage & {
    /** message_delta 事件中表示结束原因 */
    stop_reason?: string;
    stop_sequence?: string | null;
  };
  content_block?: ClaudeMediaMessage;
  message?: ClaudeMediaMessage & {
    id?: string;
    role?: string;
    model?: string;
    content?: unknown[];
    usage?: ClaudeUsage;
  };
}

// ─────────────────────────────────────────────
// §4  Gemini 格式
// ─────────────────────────────────────────────

export interface GeminiInlineData {
  mimeType: string;
  data: string;
}

export interface GeminiFunctionCall {
  name: string;
  args: unknown;
}

export interface GeminiFunctionResponse {
  name: string;
  response: Record<string, unknown>;
}

export interface GeminiPart {
  text?: string;
  thought?: boolean;
  inlineData?: GeminiInlineData;
  functionCall?: GeminiFunctionCall;
  functionResponse?: GeminiFunctionResponse;
  fileData?: { mimeType?: string; fileUri?: string };
  [key: string]: unknown;
}

export interface GeminiChatContent {
  role?: string;
  parts: GeminiPart[];
}

export interface GeminiChatSafetyRating {
  category: string;
  probability: string;
}

export interface GeminiChatCandidate {
  content: GeminiChatContent;
  finishReason?: string;
  index: number;
  safetyRatings: GeminiChatSafetyRating[];
}

export interface GeminiUsageMetadata {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
  thoughtsTokenCount?: number;
}

export interface GeminiChatResponse {
  candidates: GeminiChatCandidate[];
  usageMetadata: GeminiUsageMetadata;
  promptFeedback?: unknown;
}

export interface GeminiChatGenerationConfig {
  temperature?: number;
  topP?: number;
  topK?: number;
  maxOutputTokens?: number;
  candidateCount?: number;
  stopSequences?: string[];
  responseMimeType?: string;
  responseSchema?: unknown;
  thinkingConfig?: { includeThoughts?: boolean; thinkingBudget?: number };
  [key: string]: unknown;
}

export interface GeminiTool {
  functionDeclarations?: unknown;
  googleSearch?: unknown;
  codeExecution?: unknown;
  [key: string]: unknown;
}

export interface GeminiChatRequest {
  contents: GeminiChatContent[];
  generationConfig?: GeminiChatGenerationConfig;
  systemInstruction?: GeminiChatContent;
  tools?: GeminiTool[];
  safetySettings?: unknown[];
  cachedContent?: string;
}

// ─────────────────────────────────────────────
// §5  辅助工具函数
// ─────────────────────────────────────────────

function toJSONString(v: unknown): string {
  try {
    return JSON.stringify(v) ?? "{}";
  } catch {
    return "{}";
  }
}

function getContentString(delta: ChatCompletionsStreamResponseChoiceDelta): string {
  return delta.content ?? "";
}

function getReasoningContent(delta: ChatCompletionsStreamResponseChoiceDelta): string {
  return delta.reasoning_content ?? delta.reasoning ?? "";
}

/** OpenAI finish_reason -> Claude stop_reason */
function openAIFinishReasonToClaudeStopReason(reason: string): string {
  switch (reason) {
    case "stop":
      return "end_turn";
    case "length":
      return "max_tokens";
    case "tool_calls":
      return "tool_use";
    case "content_filter":
      return "end_turn";
    default:
      return "end_turn";
  }
}

/** OpenAI finish_reason -> Gemini finishReason */
function openAIFinishReasonToGeminiFinishReason(reason: string): string {
  switch (reason) {
    case "stop":
      return "STOP";
    case "length":
      return "MAX_TOKENS";
    case "content_filter":
      return "SAFETY";
    case "tool_calls":
      return "STOP";
    default:
      return "STOP";
  }
}

/** Gemini role -> OpenAI role */
function geminiRoleToOpenAI(role: string): string {
  switch (role) {
    case "user":
      return "user";
    case "model":
      return "assistant";
    case "function":
      return "function";
    default:
      return "user";
  }
}

// ─────────────────────────────────────────────
// §6  请求转换：Claude -> OpenAI
//     对应 service/convert.go ClaudeToOpenAIRequest()
// ─────────────────────────────────────────────

export function claudeToOpenAIRequest(
  claudeRequest: ClaudeRequest,
  options?: {
    /** 上游模型名称（用于判断是否追加 -thinking 后缀） */
    originModelName?: string;
    /** 是否为 OpenRouter 渠道 */
    isOpenRouter?: boolean;
  },
): OpenAIRequest {
  const { originModelName, isOpenRouter = false } = options ?? {};

  const openAIRequest: OpenAIRequest = {
    model: claudeRequest.model,
    messages: [],
    temperature: claudeRequest.temperature,
    max_tokens: claudeRequest.max_tokens,
    top_p: claudeRequest.top_p,
    top_k: claudeRequest.top_k,
    stream: claudeRequest.stream,
  };

  // thinking 处理
  if (claudeRequest.thinking?.type === "enabled") {
    if (isOpenRouter) {
      (openAIRequest as Record<string, unknown>).reasoning = {
        max_tokens: claudeRequest.thinking.budget_tokens,
      };
    } else {
      const thinkingSuffix = "-thinking";
      if (originModelName?.endsWith(thinkingSuffix) && !openAIRequest.model.endsWith(thinkingSuffix)) {
        openAIRequest.model = openAIRequest.model + thinkingSuffix;
      }
    }
  }

  // stop sequences
  if (claudeRequest.stop_sequences?.length === 1) {
    openAIRequest.stop = claudeRequest.stop_sequences[0];
  } else if ((claudeRequest.stop_sequences?.length ?? 0) > 1) {
    openAIRequest.stop = claudeRequest.stop_sequences;
  }

  // tools
  const openAITools: ToolCallRequest[] = (claudeRequest.tools ?? []).map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.input_schema,
    },
  }));
  if (openAITools.length > 0) {
    openAIRequest.tools = openAITools;
  }

  // messages
  const openAIMessages: Message[] = [];

  // system
  if (claudeRequest.system != null) {
    if (typeof claudeRequest.system === "string") {
      if (claudeRequest.system !== "") {
        openAIMessages.push({ role: "system", content: claudeRequest.system });
      }
    } else {
      // 数组形式 system
      const systems = claudeRequest.system as ClaudeMediaMessage[];
      if (systems.length > 0) {
        const isOpenRouterClaude = isOpenRouter; // 简化处理
        if (isOpenRouterClaude) {
          const systemMediaMessages: MediaContent[] = systems.map((s) => ({
            type: "text",
            text: s.text ?? "",
            cache_control: s.cache_control,
          }));
          openAIMessages.push({ role: "system", content: systemMediaMessages });
        } else {
          const systemStr = systems.map((s) => s.text ?? "").join("");
          openAIMessages.push({ role: "system", content: systemStr });
        }
      }
    }
  }

  // 用户/助手消息
  for (const claudeMessage of claudeRequest.messages) {
    const openAIMessage: Message = { role: claudeMessage.role, content: null };

    if (typeof claudeMessage.content === "string") {
      openAIMessage.content = claudeMessage.content;
    } else {
      const contents = claudeMessage.content as ClaudeMediaMessage[];
      const toolCalls: ToolCallRequest[] = [];
      const mediaMessages: MediaContent[] = [];

      for (const mediaMsg of contents) {
        switch (mediaMsg.type) {
          case "text":
          case "input_text":
            mediaMessages.push({
              type: "text",
              text: mediaMsg.text ?? "",
              cache_control: mediaMsg.cache_control,
            });
            break;
          case "image": {
            const source = mediaMsg.source!;
            const imageData = `data:${source.media_type};base64,${source.data}`;
            mediaMessages.push({
              type: "image_url",
              image_url: { url: imageData },
            });
            break;
          }
          case "tool_use":
            toolCalls.push({
              id: mediaMsg.id,
              type: "function",
              function: {
                name: mediaMsg.name ?? "",
                arguments: toJSONString(mediaMsg.input),
              },
            });
            break;
          case "tool_result": {
            const toolName = mediaMsg.name ?? "";
            const oaiToolMessage: Message = {
              role: "tool",
              name: toolName || undefined,
              tool_call_id: mediaMsg.tool_use_id,
              content: typeof mediaMsg.content === "string" ? (mediaMsg.content as string) : toJSONString(mediaMsg.content),
            };
            openAIMessages.push(oaiToolMessage);
            break;
          }
        }
      }

      if (toolCalls.length > 0) {
        openAIMessage.tool_calls = toolCalls as unknown as ToolCallResponse[];
        openAIMessage.content = null;
      } else if (mediaMessages.length > 0) {
        openAIMessage.content = mediaMessages;
      }
    }

    // 只有非空时才加入
    const hasContent =
      openAIMessage.content !== null && openAIMessage.content !== "" && !(Array.isArray(openAIMessage.content) && openAIMessage.content.length === 0);
    const hasToolCalls = (openAIMessage.tool_calls?.length ?? 0) > 0;
    if (hasContent || hasToolCalls) {
      openAIMessages.push(openAIMessage);
    }
  }

  openAIRequest.messages = openAIMessages;
  return openAIRequest;
}

// ─────────────────────────────────────────────
// §7  请求转换：Gemini -> OpenAI
//     对应 service/convert.go GeminiToOpenAIRequest()
// ─────────────────────────────────────────────

export function geminiToOpenAIRequest(
  geminiRequest: GeminiChatRequest,
  options?: {
    modelName?: string;
    isStream?: boolean;
  },
): OpenAIRequest {
  const { modelName = "", isStream = false } = options ?? {};

  const openAIRequest: OpenAIRequest = {
    model: modelName,
    messages: [],
    stream: isStream,
  };

  const messages: Message[] = [];

  for (const content of geminiRequest.contents) {
    const message: Message = {
      role: geminiRoleToOpenAI(content.role ?? "user"),
      content: null,
    };

    const mediaContents: MediaContent[] = [];
    const toolCalls: ToolCallRequest[] = [];

    for (const part of content.parts) {
      if (part.text) {
        mediaContents.push({ type: "text", text: part.text });
      } else if (part.inlineData) {
        mediaContents.push({
          type: "image_url",
          image_url: {
            url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
            detail: "auto",
            mime_type: part.inlineData.mimeType,
          },
        });
      } else if (part.fileData) {
        mediaContents.push({
          type: "image_url",
          image_url: {
            url: part.fileData.fileUri ?? "",
            detail: "auto",
            mime_type: part.fileData.mimeType ?? "",
          },
        });
      } else if (part.functionCall) {
        toolCalls.push({
          id: `call_${toolCalls.length + 1}`,
          type: "function",
          function: {
            name: part.functionCall.name,
            arguments: toJSONString(part.functionCall.args),
          },
        });
      } else if (part.functionResponse) {
        // tool 响应作为独立消息插入
        const toolMessage: Message = {
          role: "tool",
          tool_call_id: `call_${toolCalls.length}`,
          content: toJSONString(part.functionResponse.response),
        };
        messages.push(toolMessage);
      }
    }

    if (toolCalls.length > 0) {
      message.tool_calls = toolCalls as unknown as ToolCallResponse[];
      message.content = null;
    } else if (mediaContents.length === 1 && mediaContents[0].type === "text") {
      message.content = mediaContents[0].text ?? "";
    } else if (mediaContents.length > 0) {
      message.content = mediaContents;
    }

    const hasContent = message.content !== null && message.content !== "" && !(Array.isArray(message.content) && message.content.length === 0);
    const hasToolCalls = (message.tool_calls?.length ?? 0) > 0;
    if (hasContent || hasToolCalls) {
      messages.push(message);
    }
  }

  const cfg = geminiRequest.generationConfig ?? {};
  if (cfg.temperature != null) openAIRequest.temperature = cfg.temperature;
  if ((cfg.topP ?? 0) > 0) openAIRequest.top_p = cfg.topP;
  if ((cfg.topK ?? 0) > 0) openAIRequest.top_k = cfg.topK as unknown as number;
  if ((cfg.maxOutputTokens ?? 0) > 0) openAIRequest.max_tokens = cfg.maxOutputTokens;
  if ((cfg.stopSequences?.length ?? 0) > 0) {
    // Gemini 最多 5 个，OpenAI 最多 4 个
    openAIRequest.stop = cfg.stopSequences!.slice(0, 4);
  }
  if ((cfg.candidateCount ?? 0) > 0) openAIRequest.n = cfg.candidateCount;

  // 工具
  const geminiTools = geminiRequest.tools ?? [];
  const openAITools: ToolCallRequest[] = [];
  for (const tool of geminiTools) {
    if (tool.functionDeclarations) {
      const decls = tool.functionDeclarations as FunctionRequest[];
      for (const fn of decls) {
        openAITools.push({
          type: "function",
          function: { name: fn.name, description: fn.description, parameters: fn.parameters },
        });
      }
    }
  }
  if (openAITools.length > 0) {
    openAIRequest.tools = openAITools;
  }

  // system instruction
  if (geminiRequest.systemInstruction) {
    const systemText = geminiRequest.systemInstruction.parts
      .map((p) => p.text ?? "")
      .filter(Boolean)
      .join("\n");
    messages.unshift({ role: "system", content: systemText });
  }

  openAIRequest.messages = messages;
  return openAIRequest;
}

// ─────────────────────────────────────────────
// §8  响应转换：OpenAI -> Claude（非流式）
//     对应 service/convert.go ResponseOpenAI2Claude()
// ─────────────────────────────────────────────

export function responseOpenAI2Claude(openAIResponse: OpenAITextResponse): ClaudeResponse {
  const contents: ClaudeMediaMessage[] = [];
  let stopReason = "end_turn";

  for (const choice of openAIResponse.choices) {
    stopReason = openAIFinishReasonToClaudeStopReason(choice.finish_reason);

    if (choice.finish_reason === "tool_calls") {
      const toolCalls: ToolCallResponse[] = Array.isArray(choice.message.tool_calls) ? (choice.message.tool_calls as ToolCallResponse[]) : [];
      for (const toolCall of toolCalls) {
        let mapParams: Record<string, unknown> | string;
        try {
          mapParams = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;
        } catch {
          mapParams = toolCall.function.arguments;
        }
        contents.push({
          type: "tool_use",
          id: toolCall.id,
          name: toolCall.function.name,
          input: mapParams,
        });
      }
    } else {
      const textContent =
        typeof choice.message.content === "string"
          ? choice.message.content
          : ((choice.message.content as MediaContent[])?.map((c) => c.text).join("") ?? "");
      contents.push({ type: "text", text: textContent });
    }
  }

  return {
    id: openAIResponse.id,
    type: "message",
    role: "assistant",
    model: openAIResponse.model,
    content: contents,
    stop_reason: stopReason,
    usage: {
      input_tokens: openAIResponse.usage.prompt_tokens,
      output_tokens: openAIResponse.usage.completion_tokens,
    },
  };
}

// ─────────────────────────────────────────────
// §9  响应转换：OpenAI -> Claude（流式 SSE）
//     对应 service/convert.go StreamResponseOpenAI2Claude()
//
//     调用方需维护 ClaudeStreamState，每个 SSE chunk 调用一次
//     本函数返回该 chunk 对应的所有 ClaudeResponse 事件列表
// ─────────────────────────────────────────────

export type LastMessageType = "none" | "text" | "thinking" | "tools";

export interface ClaudeStreamState {
  done: boolean;
  sendResponseCount: number;
  /** 当前 content block 全局下标 */
  index: number;
  lastMessagesType: LastMessageType;
  toolCallBaseIndex: number;
  toolCallMaxIndexOffset: number;
  /** 用于最终 usage 补充 */
  usage?: Usage;
  finishReason: string;
  /** 预估 prompt tokens */
  estimatePromptTokens: number;
}

export function createClaudeStreamState(estimatePromptTokens = 0): ClaudeStreamState {
  return {
    done: false,
    sendResponseCount: 0,
    index: 0,
    lastMessagesType: "none",
    toolCallBaseIndex: 0,
    toolCallMaxIndexOffset: 0,
    finishReason: "",
    estimatePromptTokens,
  };
}

export function streamResponseOpenAI2Claude(openAIResponse: ChatCompletionsStreamResponse, state: ClaudeStreamState): ClaudeResponse[] {
  if (state.done) return [];

  const claudeResponses: ClaudeResponse[] = [];

  /** 关闭当前打开的 content block(s)，生成 content_block_stop */
  const stopOpenBlocks = () => {
    switch (state.lastMessagesType) {
      case "text":
      case "thinking":
        claudeResponses.push({ type: "content_block_stop", index: state.index });
        break;
      case "tools":
        for (let offset = 0; offset <= state.toolCallMaxIndexOffset; offset++) {
          claudeResponses.push({
            type: "content_block_stop",
            index: state.toolCallBaseIndex + offset,
          });
        }
        break;
    }
  };

  /** 关闭当前 block 并推进全局下标 */
  const stopOpenBlocksAndAdvance = () => {
    if (state.lastMessagesType === "none") return;
    stopOpenBlocks();
    if (state.lastMessagesType === "tools") {
      state.index = state.toolCallBaseIndex + state.toolCallMaxIndexOffset + 1;
      state.toolCallBaseIndex = 0;
      state.toolCallMaxIndexOffset = 0;
    } else {
      state.index++;
    }
    state.lastMessagesType = "none";
  };

  state.sendResponseCount++;

  // ── 第一个 chunk（message_start）──────────────────────────────
  if (state.sendResponseCount === 1) {
    claudeResponses.push({
      type: "message_start",
      message: {
        id: openAIResponse.id,
        model: openAIResponse.model,
        type: "message",
        role: "assistant",
        content: [],
        usage: {
          input_tokens: state.estimatePromptTokens,
          output_tokens: 0,
        },
      },
    });

    const firstChoice = openAIResponse.choices[0];
    const isToolCall = firstChoice && (firstChoice.delta.tool_calls?.length ?? 0) > 0;

    if (isToolCall) {
      // 工具调用首块
      state.lastMessagesType = "tools";
      state.toolCallBaseIndex = 0;
      state.toolCallMaxIndexOffset = 0;
      const toolCall = firstChoice.delta.tool_calls![0];
      claudeResponses.push({
        type: "content_block_start",
        index: 0,
        content_block: {
          id: toolCall.id,
          type: "tool_use",
          name: toolCall.function.name ?? "",
          input: {},
        },
      });
      if (toolCall.function.arguments) {
        claudeResponses.push({
          type: "content_block_delta",
          index: 0,
          delta: { type: "input_json_delta", partial_json: toolCall.function.arguments },
        });
      }
    } else if (firstChoice) {
      const reasoning = getReasoningContent(firstChoice.delta);
      const content = getContentString(firstChoice.delta);

      if (reasoning) {
        stopOpenBlocksAndAdvance();
        const idx = state.index;
        claudeResponses.push({
          type: "content_block_start",
          index: idx,
          content_block: { type: "thinking", thinking: "" },
        });
        claudeResponses.push({
          type: "content_block_delta",
          index: idx,
          delta: { type: "thinking_delta", thinking: reasoning },
        });
        state.lastMessagesType = "thinking";
      } else if (content) {
        stopOpenBlocksAndAdvance();
        const idx = state.index;
        claudeResponses.push({
          type: "content_block_start",
          index: idx,
          content_block: { type: "text", text: "" },
        });
        claudeResponses.push({
          type: "content_block_delta",
          index: idx,
          delta: { type: "text_delta", text: content },
        });
        state.lastMessagesType = "text";
      }
    }

    // 首块就有 finish_reason（极少见）
    if (firstChoice?.finish_reason != null && firstChoice.finish_reason !== "") {
      state.finishReason = firstChoice.finish_reason;
      stopOpenBlocks();
      const oaiUsage = openAIResponse.usage ?? state.usage;
      if (oaiUsage) {
        claudeResponses.push({
          type: "message_delta",
          usage: {
            input_tokens: oaiUsage.prompt_tokens,
            output_tokens: oaiUsage.completion_tokens,
            cache_creation_input_tokens: oaiUsage.prompt_tokens_details?.cached_creation_tokens,
            cache_read_input_tokens: oaiUsage.prompt_tokens_details?.cached_tokens,
          },
          delta: {
            stop_reason: openAIFinishReasonToClaudeStopReason(state.finishReason),
          },
        });
      }
      claudeResponses.push({ type: "message_stop" });
      state.done = true;
    }

    return claudeResponses;
  }

  // ── 无 choices 时（可能为 usage-only chunk）───────────────────
  if (openAIResponse.choices.length === 0) {
    if (state.done) {
      stopOpenBlocks();
      const oaiUsage = state.usage;
      if (oaiUsage) {
        claudeResponses.push({
          type: "message_delta",
          usage: {
            input_tokens: oaiUsage.prompt_tokens,
            output_tokens: oaiUsage.completion_tokens,
          },
          delta: {
            stop_reason: openAIFinishReasonToClaudeStopReason(state.finishReason),
          },
        });
      }
      claudeResponses.push({ type: "message_stop" });
    }
    return claudeResponses;
  }

  // ── 后续普通 chunk ────────────────────────────────────────────
  const chosenChoice = openAIResponse.choices[0];
  const doneChunk = chosenChoice.finish_reason != null && chosenChoice.finish_reason !== "";
  if (doneChunk) {
    state.finishReason = chosenChoice.finish_reason!;
  }

  if ((chosenChoice.delta.tool_calls?.length ?? 0) > 0) {
    // 工具调用增量
    if (state.lastMessagesType !== "tools") {
      stopOpenBlocksAndAdvance();
      state.toolCallBaseIndex = state.index;
      state.toolCallMaxIndexOffset = 0;
    }
    state.lastMessagesType = "tools";
    const base = state.toolCallBaseIndex;
    let maxOffset = state.toolCallMaxIndexOffset;

    for (let i = 0; i < chosenChoice.delta.tool_calls!.length; i++) {
      const toolCall = chosenChoice.delta.tool_calls![i];
      const offset = toolCall.index ?? i;
      if (offset > maxOffset) maxOffset = offset;
      const blockIndex = base + offset;

      if (toolCall.function.name) {
        claudeResponses.push({
          type: "content_block_start",
          index: blockIndex,
          content_block: {
            id: toolCall.id,
            type: "tool_use",
            name: toolCall.function.name,
            input: {},
          },
        });
      }
      if (toolCall.function.arguments) {
        claudeResponses.push({
          type: "content_block_delta",
          index: blockIndex,
          delta: {
            type: "input_json_delta",
            partial_json: toolCall.function.arguments,
          },
        });
      }
    }

    state.toolCallMaxIndexOffset = maxOffset;
    state.index = base + maxOffset;
  } else {
    const reasoning = getReasoningContent(chosenChoice.delta);
    const textContent = getContentString(chosenChoice.delta);

    if (reasoning) {
      if (state.lastMessagesType !== "thinking") {
        stopOpenBlocksAndAdvance();
        const idx = state.index;
        claudeResponses.push({
          type: "content_block_start",
          index: idx,
          content_block: { type: "thinking", thinking: "" },
        });
      }
      state.lastMessagesType = "thinking";
      claudeResponses.push({
        type: "content_block_delta",
        index: state.index,
        delta: { type: "thinking_delta", thinking: reasoning },
      });
    } else if (textContent) {
      if (state.lastMessagesType !== "text") {
        stopOpenBlocksAndAdvance();
        const idx = state.index;
        claudeResponses.push({
          type: "content_block_start",
          index: idx,
          content_block: { type: "text", text: "" },
        });
      }
      state.lastMessagesType = "text";
      claudeResponses.push({
        type: "content_block_delta",
        index: state.index,
        delta: { type: "text_delta", text: textContent },
      });
    }
  }

  if (doneChunk || state.done) {
    stopOpenBlocks();
    const oaiUsage = openAIResponse.usage ?? state.usage;
    if (oaiUsage) {
      claudeResponses.push({
        type: "message_delta",
        usage: {
          input_tokens: oaiUsage.prompt_tokens,
          output_tokens: oaiUsage.completion_tokens,
          cache_creation_input_tokens: oaiUsage.prompt_tokens_details?.cached_creation_tokens,
          cache_read_input_tokens: oaiUsage.prompt_tokens_details?.cached_tokens,
        },
        delta: {
          stop_reason: openAIFinishReasonToClaudeStopReason(state.finishReason),
        },
      });
    }
    claudeResponses.push({ type: "message_stop" });
    state.done = true;
  }

  return claudeResponses;
}

// ─────────────────────────────────────────────
// §10  响应转换：OpenAI -> Gemini（非流式）
//      对应 service/convert.go ResponseOpenAI2Gemini()
// ─────────────────────────────────────────────

export function responseOpenAI2Gemini(openAIResponse: OpenAITextResponse): GeminiChatResponse {
  const geminiResponse: GeminiChatResponse = {
    candidates: [],
    usageMetadata: {
      promptTokenCount: openAIResponse.usage.prompt_tokens,
      candidatesTokenCount: openAIResponse.usage.completion_tokens,
      totalTokenCount: openAIResponse.usage.prompt_tokens + openAIResponse.usage.completion_tokens,
    },
  };

  for (const choice of openAIResponse.choices) {
    const candidate: GeminiChatCandidate = {
      index: choice.index,
      safetyRatings: [],
      content: { role: "model", parts: [] },
      finishReason: openAIFinishReasonToGeminiFinishReason(choice.finish_reason),
    };

    const toolCalls: ToolCallResponse[] = Array.isArray(choice.message.tool_calls) ? (choice.message.tool_calls as ToolCallResponse[]) : [];

    if (toolCalls.length > 0) {
      for (const toolCall of toolCalls) {
        let args: Record<string, unknown>;
        try {
          args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;
        } catch {
          args = { arguments: toolCall.function.arguments };
        }
        candidate.content.parts.push({
          functionCall: { name: toolCall.function.name ?? "", args },
        });
      }
    } else {
      const textContent =
        typeof choice.message.content === "string"
          ? choice.message.content
          : ((choice.message.content as MediaContent[])?.map((c) => c.text).join("") ?? "");
      if (textContent) {
        candidate.content.parts.push({ text: textContent });
      }
    }

    geminiResponse.candidates.push(candidate);
  }

  return geminiResponse;
}

// ─────────────────────────────────────────────
// §11  响应转换：OpenAI -> Gemini（流式）
//      对应 service/convert.go StreamResponseOpenAI2Gemini()
// ─────────────────────────────────────────────

export function streamResponseOpenAI2Gemini(openAIResponse: ChatCompletionsStreamResponse, estimatePromptTokens: number): GeminiChatResponse | null {
  let hasContent = false;
  let hasFinishReason = false;

  for (const choice of openAIResponse.choices) {
    if (getContentString(choice.delta).length > 0 || (choice.delta.tool_calls?.length ?? 0) > 0) {
      hasContent = true;
    }
    if (choice.finish_reason != null) {
      hasFinishReason = true;
    }
  }

  // 跳过无实际内容且无结束标志的 chunk（OpenAI 流首个空数据）
  if (!hasContent && !hasFinishReason) return null;

  const usageMeta: GeminiUsageMetadata = {
    promptTokenCount: estimatePromptTokens,
    candidatesTokenCount: 0,
    totalTokenCount: estimatePromptTokens,
  };

  if (openAIResponse.usage) {
    usageMeta.promptTokenCount = openAIResponse.usage.prompt_tokens;
    usageMeta.candidatesTokenCount = openAIResponse.usage.completion_tokens;
    usageMeta.totalTokenCount = openAIResponse.usage.total_tokens;
  }

  const geminiResponse: GeminiChatResponse = {
    candidates: [],
    usageMetadata: usageMeta,
  };

  for (const choice of openAIResponse.choices) {
    const candidate: GeminiChatCandidate = {
      index: choice.index,
      safetyRatings: [],
      content: { role: "model", parts: [] },
    };

    if (choice.finish_reason != null) {
      candidate.finishReason = openAIFinishReasonToGeminiFinishReason(choice.finish_reason);
    }

    if ((choice.delta.tool_calls?.length ?? 0) > 0) {
      for (const toolCall of choice.delta.tool_calls!) {
        let args: Record<string, unknown>;
        try {
          args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;
        } catch {
          args = { arguments: toolCall.function.arguments };
        }
        candidate.content.parts.push({
          functionCall: { name: toolCall.function.name ?? "", args },
        });
      }
    } else {
      const textContent = getContentString(choice.delta);
      if (textContent) {
        candidate.content.parts.push({ text: textContent });
      }
    }

    geminiResponse.candidates.push(candidate);
  }

  return geminiResponse;
}

// ─────────────────────────────────────────────
// §12  响应转换：Claude -> OpenAI（非流式）
//      对应 relay/channel/claude/relay-claude.go ResponseClaude2OpenAI()
// ─────────────────────────────────────────────

/** Claude stop_reason -> OpenAI finish_reason */
function claudeStopReasonToOpenAI(reason: string): string {
  switch (reason) {
    case "end_turn":
      return "stop";
    case "max_tokens":
      return "length";
    case "tool_use":
      return "tool_calls";
    case "stop_sequence":
      return "stop";
    default:
      return "stop";
  }
}

export function responseClaude2OpenAI(claudeResponse: ClaudeResponse): OpenAITextResponse {
  // 与 Go 保持一致：先用 content[0] 初始化默认值，再遍历覆盖
  let responseText = claudeResponse.content?.[0]?.text ?? "";
  let responseThinking = claudeResponse.content?.[0]?.thinking ?? "";
  let thinkingContent = "";
  const tools: ToolCallResponse[] = [];

  for (const message of claudeResponse.content ?? []) {
    switch (message.type) {
      case "tool_use": {
        const args = JSON.stringify(message.input ?? {});
        tools.push({
          id: message.id,
          type: "function",
          function: { name: message.name ?? "", arguments: args },
        });
        break;
      }
      case "thinking":
        // 只输出明文推理内容（与 Go 注释一致：加密的不管）
        if (message.thinking != null) {
          thinkingContent = message.thinking;
        }
        break;
      case "text":
        responseText = message.text ?? "";
        break;
    }
  }

  const msgContent: Message = {
    role: "assistant",
    content: responseText,
  };
  if (responseThinking) {
    msgContent.reasoning_content = responseThinking;
  }
  if (thinkingContent) {
    msgContent.reasoning_content = thinkingContent;
  }
  if (tools.length > 0) {
    msgContent.tool_calls = tools;
  }

  const choice: OpenAITextResponseChoice = {
    index: 0,
    message: msgContent,
    finish_reason: claudeStopReasonToOpenAI(claudeResponse.stop_reason ?? ""),
  };

  const usage = claudeResponse.usage;
  const promptTokens = usage?.input_tokens ?? 0;
  const completionTokens = usage?.output_tokens ?? 0;
  const promptDetails: Usage["prompt_tokens_details"] = {};
  if ((usage?.cache_read_input_tokens ?? 0) > 0) {
    promptDetails.cached_tokens = usage!.cache_read_input_tokens;
  }
  // cache_creation_input_tokens 兼容两个字段
  const cacheCreation5m = usage?.claude_cache_creation_5_m_tokens ?? 0;
  const cacheCreation1h = usage?.claude_cache_creation_1_h_tokens ?? 0;
  const cacheCreationViaField = usage?.cache_creation_input_tokens ?? 0;
  const totalCacheCreation = cacheCreationViaField > 0 ? cacheCreationViaField : cacheCreation5m + cacheCreation1h;
  if (totalCacheCreation > 0) {
    promptDetails.cached_creation_tokens = totalCacheCreation;
  }

  return {
    id: claudeResponse.id ?? `chatcmpl-${Date.now()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: claudeResponse.model ?? "",
    choices: [choice],
    usage: {
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: promptTokens + completionTokens,
      ...(Object.keys(promptDetails).length > 0 ? { prompt_tokens_details: promptDetails } : {}),
    },
  };
}

// ─────────────────────────────────────────────
// §13  响应转换：Claude -> OpenAI（流式 SSE）
//      对应 relay/channel/claude/relay-claude.go StreamResponseClaude2OpenAI()
//
//      每收到一个 Claude SSE event 调用一次，返回对应 OpenAI stream chunk
//      返回 null 表示该事件不需要向客户端转发（如 message_stop / ping）
// ─────────────────────────────────────────────

export function streamResponseClaude2OpenAI(claudeResponse: ClaudeResponse): ChatCompletionsStreamResponse | null {
  const tools: ToolCallResponse[] = [];

  // content_block 的工具调用 index：从 claude index 推算（base-0）
  // Go 源码：fcIdx = *claudeResponse.Index - 1，若 <0 则为 0
  let fcIdx = 0;
  if (claudeResponse.index != null) {
    fcIdx = claudeResponse.index - 1;
    if (fcIdx < 0) fcIdx = 0;
  }

  const choice: ChatCompletionsStreamResponseChoice = {
    index: 0,
    delta: {},
    finish_reason: null,
  };

  const response: ChatCompletionsStreamResponse = {
    id: "",
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model: claudeResponse.model ?? "",
    choices: [],
  };

  switch (claudeResponse.type) {
    case "message_start": {
      // Go: response.Id = Message.Id, response.Model = Message.Model
      // choice.Delta.SetContentString("") + choice.Delta.Role = "assistant"
      const msg = claudeResponse.message;
      if (msg) {
        response.id = msg.id ?? "";
        response.model = msg.model ?? "";
      }
      choice.delta = { role: "assistant", content: "" };
      break;
    }

    case "content_block_start": {
      const block = claudeResponse.content_block;
      // Go：ContentBlock 为 nil 时 return nil
      if (!block) return null;
      if (block.type === "text") {
        // Go：若 Text 非 nil 则 SetContentString(*Text)，否则 delta 保持空
        if (block.text != null) {
          choice.delta = { content: block.text };
        }
        // text 类型但 text 为 null：delta 仍为空对象 {}，继续往下推送（与 Go 一致）
      } else if (block.type === "tool_use") {
        // Go：push tool，choice.Delta.Content 保持 nil（不设置 content）
        tools.push({
          index: fcIdx,
          id: block.id,
          type: "function",
          function: { name: block.name ?? "", arguments: "" },
        });
      } else {
        // 其他 block 类型（如 thinking_block_start）：delta 为空
      }
      break;
    }

    case "content_block_delta": {
      const delta = claudeResponse.delta;
      // Go：Delta 为 nil 时 return nil
      if (!delta) return null;

      // 注意：必须先判断 type，因为 thinking_delta 的 delta.text 也可能不为 null
      switch (delta.type) {
        case "text_delta":
          // Go：choice.Delta.Content = claudeResponse.Delta.Text
          choice.delta = { content: delta.text ?? "" };
          break;
        case "input_json_delta":
          tools.push({
            index: fcIdx,
            type: "function",
            function: { name: "", arguments: delta.partial_json ?? "" },
          });
          break;
        case "signature_delta":
          // Go：加密的不处理，插入一个换行到 ReasoningContent
          choice.delta = { reasoning_content: "\n" };
          break;
        case "thinking_delta":
          // Go：choice.Delta.ReasoningContent = claudeResponse.Delta.Thinking
          choice.delta = { reasoning_content: delta.thinking ?? "" };
          break;
        default:
          // 未知 delta 类型，尝试用 text 字段（兜底）
          if (delta.text != null) {
            choice.delta = { content: delta.text };
          }
          break;
      }
      break;
    }

    case "content_block_stop":
      // Go 里没有处理 content_block_stop，返回 nil
      return null;

    case "message_delta": {
      // Go：Delta.StopReason 非 nil 时转换 finish_reason
      const d = claudeResponse.delta;
      if (d?.stop_reason != null) {
        const fr = claudeStopReasonToOpenAI(d.stop_reason);
        // Go 里判断 finishReason != "null" 才设置
        if (fr !== "null") {
          choice.finish_reason = fr;
        }
      }
      break;
    }

    case "message_stop":
    case "ping":
    default:
      // Go：这些事件全部 return nil
      return null;
  }

  if (tools.length > 0) {
    // Go：compatible with other OpenAI derivative applications
    choice.delta.content = undefined;
    choice.delta.tool_calls = tools;
  }

  response.choices = [choice];
  return response;
}

// ─────────────────────────────────────────────
// §14  响应转换：Gemini -> OpenAI（非流式）
//      对应 relay/channel/gemini/relay-gemini.go responseGeminiChat2OpenAI()
// ─────────────────────────────────────────────

/** Gemini finishReason -> OpenAI finish_reason */
function geminiFinishReasonToOpenAI(reason: string): string {
  switch (reason) {
    case "STOP":
      return "stop";
    case "MAX_TOKENS":
      return "length";
    case "SAFETY":
    case "RECITATION":
    case "BLOCKLIST":
    case "PROHIBITED_CONTENT":
    case "SPII":
    case "OTHER":
      return "content_filter";
    default:
      return "content_filter";
  }
}

function getGeminiToolCallFromPart(part: GeminiPart): ToolCallResponse | null {
  if (!part.functionCall) return null;
  const { name, args } = part.functionCall;
  return {
    id: `call_${name}`,
    type: "function",
    function: { name, arguments: JSON.stringify(args ?? {}) },
  };
}

export function responseGemini2OpenAI(response: GeminiChatResponse, responseId?: string): OpenAITextResponse {
  const choices: OpenAITextResponseChoice[] = [];
  let isToolCall = false;

  for (const candidate of response.candidates) {
    const choice: OpenAITextResponseChoice = {
      index: Number(candidate.index),
      message: { role: "assistant", content: "" },
      finish_reason: "stop",
    };

    if (candidate.content?.parts?.length > 0) {
      const texts: string[] = [];
      const toolCalls: ToolCallResponse[] = [];
      let reasoningContent = "";

      for (const part of candidate.content.parts) {
        if (part.inlineData) {
          if (part.inlineData.mimeType.startsWith("image")) {
            texts.push(`![image](data:${part.inlineData.mimeType};base64,${part.inlineData.data})`);
          } else {
            texts.push(`[media](data:${part.inlineData.mimeType};base64,${part.inlineData.data})`);
          }
        } else if (part.functionCall) {
          choice.finish_reason = "tool_calls";
          const call = getGeminiToolCallFromPart(part);
          if (call) toolCalls.push(call);
        } else if (part.thought) {
          // thought -> reasoning_content
          reasoningContent += (reasoningContent ? "\n" : "") + (part.text ?? "");
        } else if (part.executableCode) {
          texts.push(`\`\`\`${(part.executableCode as any).language}\n${(part.executableCode as any).code}\n\`\`\``);
        } else if (part.codeExecutionResult) {
          texts.push(`\`\`\`output\n${(part.codeExecutionResult as any).output}\n\`\`\``);
        } else if (part.text && part.text !== "\n") {
          texts.push(part.text);
        }
      }

      if (toolCalls.length > 0) {
        (choice.message as Message).tool_calls = toolCalls;
        isToolCall = true;
      }
      if (reasoningContent) {
        (choice.message as Message).reasoning_content = reasoningContent;
      }
      choice.message.content = texts.join("\n");
    }

    if (candidate.finishReason) {
      choice.finish_reason = geminiFinishReasonToOpenAI(candidate.finishReason);
    }
    if (isToolCall) {
      choice.finish_reason = "tool_calls";
    }

    choices.push(choice);
  }

  return {
    id: responseId ?? `chatcmpl-${Date.now()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: "",
    choices,
    usage: {
      prompt_tokens: response.usageMetadata.promptTokenCount,
      completion_tokens: response.usageMetadata.candidatesTokenCount,
      total_tokens: response.usageMetadata.totalTokenCount,
    },
  };
}

// ─────────────────────────────────────────────
// §15  响应转换：Gemini -> OpenAI（流式）
//      对应 relay/channel/gemini/relay-gemini.go streamResponseGeminiChat2OpenAI()
//
//      返回 [chunk, isStop]
//      isStop=true 时，调用方需在本 chunk 之后再补发一个 finish_reason="stop" 的结束块
// ─────────────────────────────────────────────

export function streamResponseGemini2OpenAI(geminiResponse: GeminiChatResponse): [ChatCompletionsStreamResponse, boolean] {
  const choices: ChatCompletionsStreamResponseChoice[] = [];
  let isStop = false;

  for (const candidate of geminiResponse.candidates) {
    let candidateFinishReason = candidate.finishReason;

    // STOP 被单独标记，不写入 finish_reason（与 Go 端行为一致）
    if (candidateFinishReason === "STOP") {
      isStop = true;
      candidateFinishReason = undefined;
    }

    const choice: ChatCompletionsStreamResponseChoice = {
      index: Number(candidate.index),
      delta: {},
      finish_reason: candidateFinishReason ? geminiFinishReasonToOpenAI(candidateFinishReason) : null,
    };

    const texts: string[] = [];
    let isTools = false;
    let isThought = false;

    for (const part of candidate.content?.parts ?? []) {
      if (part.inlineData) {
        if (part.inlineData.mimeType.startsWith("image")) {
          texts.push(`![image](data:${part.inlineData.mimeType};base64,${part.inlineData.data})`);
        }
      } else if (part.functionCall) {
        isTools = true;
        const call = getGeminiToolCallFromPart(part);
        if (call) {
          const idx = choice.delta.tool_calls?.length ?? 0;
          call.index = idx;
          if (!choice.delta.tool_calls) choice.delta.tool_calls = [];
          choice.delta.tool_calls.push(call);
        }
      } else if (part.thought) {
        isThought = true;
        texts.push(part.text ?? "");
      } else if (part.executableCode) {
        texts.push(`\`\`\`${part.executableCode.language}\n${part.executableCode.code}\n\`\`\`\n`);
      } else if (part.codeExecutionResult) {
        texts.push(`\`\`\`output\n${part.codeExecutionResult.output}\n\`\`\`\n`);
      } else if (part.text && part.text !== "\n") {
        texts.push(part.text);
      }
    }

    const joined = texts.join("\n");
    if (isThought) {
      choice.delta.reasoning_content = joined;
    } else {
      choice.delta.content = joined;
    }

    if (isTools) {
      choice.finish_reason = "tool_calls";
    }

    choices.push(choice);
  }

  const response: ChatCompletionsStreamResponse = {
    id: "",
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model: "",
    choices,
  };

  return [response, isStop];
}

// ─────────────────────────────────────────────
// §17  图片相关 DTO
// ─────────────────────────────────────────────

export interface ImageRequest {
  model: string;
  prompt: string;
  n?: number; // 图片数量
  size?: string; // e.g., "1024x1024"
  quality?: string; // "standard" | "hd"
  response_format?: string; // "url" | "b64_json"
  style?: string;
  user?: string;
  [key: string]: unknown;
}

export interface ImageData {
  url?: string;
  b64_json?: string;
  revised_prompt?: string;
}

export interface ImageResponse {
  created: number;
  data: ImageData[];
  metadata?: unknown;
}

// ─────────────────────────────────────────────
// §18  视频相关 DTO
// ─────────────────────────────────────────────

export interface VideoRequest {
  model: string;
  prompt: string;
  image?: string; // 图片 URL 或 Base64（图生视频）
  duration?: number;
  width?: number;
  height?: number;
  fps?: number;
  seed?: number;
  n?: number;
  response_format?: string;
  user?: string;
  metadata?: Record<string, unknown>;
}

export interface VideoResponse {
  task_id: string;
  status: string;
}

export interface OpenAIVideo {
  id: string;
  task_id?: string; // 兼容旧接口
  object: string;
  model: string;
  status: string; // "queued" | "in_progress" | "completed" | "failed"
  progress?: number;
  created_at?: number;
  completed_at?: number;
  expires_at?: number;
  seconds?: string;
  size?: string;
  remixed_from_video_id?: string;
  error?: {
    message: string;
    code: string;
  };
  metadata?: Record<string, unknown>;
}

// ─────────────────────────────────────────────
// §19  Gemini 图片响应 DTO
// ─────────────────────────────────────────────

export interface GeminiImagePrediction {
  mimeType: string;
  bytesBase64Encoded: string;
  raiFilteredReason?: string;
  safetyAttributes?: unknown;
}

export interface GeminiImageResponse {
  predictions: GeminiImagePrediction[];
}

// ─────────────────────────────────────────────
// §20  图片 & 视频转换函数
// ─────────────────────────────────────────────

/**
 * Gemini 图片响应 -> OpenAI 图片响应
 * 对应 relay/channel/gemini/relay-gemini.go: GeminiImageHandler()
 */
export function responseGeminiImage2OpenAI(geminiResponse: GeminiImageResponse, createdAt?: number): ImageResponse {
  const data: ImageData[] = [];

  for (const prediction of geminiResponse.predictions) {
    // Gemini 返回 base64，转换为 OpenAI 格式的 b64_json
    if (prediction.bytesBase64Encoded) {
      data.push({
        b64_json: prediction.bytesBase64Encoded,
      });
    }
  }

  return {
    created: createdAt ?? Math.floor(Date.now() / 1000),
    data,
  };
}

/**
 * Ali 视频状态 -> OpenAI 标准状态
 * PENDING → queued
 * RUNNING → in_progress
 * SUCCEEDED → completed
 * FAILED → failed
 */
function aliVideoStatusToOpenAI(status: string): string {
  switch (status) {
    case "PENDING":
      return "queued";
    case "RUNNING":
      return "in_progress";
    case "SUCCEEDED":
      return "completed";
    case "FAILED":
      return "failed";
    default:
      return "queued";
  }
}

/**
 * 视频转换响应转 OpenAI Video 格式
 * 用于处理上游任务响应（特别是阿里、Gemini 等）
 *
 * @param taskId - 上游任务 ID
 * @param taskData - 任务数据（解析后的响应结构）
 * @param modelName - 模型名称
 * @returns OpenAI 标准 Video 对象
 */
export function convertTaskToOpenAIVideo(taskId: string, taskData: Record<string, unknown>, modelName?: string): OpenAIVideo {
  // 为了简化，这里演示基本结构
  // 实际上不同厂商（Ali、Gemini、Sora 等）有不同的响应结构解析
  // 详见后端各个 relay/channel/task/*/adaptor.go 中的 ConvertToOpenAIVideo()

  const status = (taskData.status as string | undefined)?.toUpperCase() ?? "PENDING";

  return {
    id: taskId,
    task_id: taskId,
    object: "video",
    model: modelName ?? "",
    status: aliVideoStatusToOpenAI(status),
    progress: (taskData.progress as number | undefined) ?? 0,
    metadata: taskData.metadata ?? {},
  };
}

/**
 * 标准化视频元数据提取
 * 处理不同厂商的视频任务信息，统一为 OpenAIVideo 格式
 */
export function extractVideoMetadata(taskResponse: Record<string, unknown>): Partial<OpenAIVideo> {
  return {
    // 不同厂商可能有不同的时间戳字段名
    created_at: (taskResponse.created_at as number | undefined) ?? (taskResponse.createdAt as number | undefined) ?? Math.floor(Date.now() / 1000),
    completed_at: (taskResponse.completed_at as number | undefined) ?? (taskResponse.completedAt as number | undefined),
    // 视频时长和大小
    seconds: taskResponse.duration as string | undefined,
    size: taskResponse.size as string | undefined,
    // 错误信息
    error: taskResponse.error
      ? {
          message: (taskResponse.error as Record<string, any>).message ?? "",
          code: (taskResponse.error as Record<string, any>).code ?? "",
        }
      : undefined,
  };
}
