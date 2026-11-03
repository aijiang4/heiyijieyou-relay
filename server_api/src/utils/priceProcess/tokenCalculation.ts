import { encoding_for_model, TiktokenModel } from "tiktoken";
import Anthropic from "@anthropic-ai/tokenizer";
import { ChatMessage, ContentBlock } from "types/chat";

// 支持的模型类型
type ModelFamily = "openai" | "claude" | "unknown";

function getModelFamily(model: string): ModelFamily {
  if (model.includes("claude")) return "claude";
  if (model.includes("gpt") || model.includes("o1") || model.includes("o3") || model.includes("text-")) return "openai";
  return "unknown";
}

// Claude token计算
function countClaudeTokens(text: string): number {
  return Anthropic.countTokens(text);
}

// OpenAI token计算
function countOpenAITokens(text: string, model: string): number {
  try {
    const enc = encoding_for_model(model as TiktokenModel);
    const count = enc.encode(text).length;
    enc.free();
    return count;
  } catch {
    // 未知模型降级到 cl100k_base
    const enc = encoding_for_model("gpt-4");
    const count = enc.encode(text).length;
    enc.free();
    return count;
  }
}

// 统一对外接口
export function countTokens(text: string, model: string): number {
  const family = getModelFamily(model);
  switch (family) {
    case "claude":
      return countClaudeTokens(text);
    case "openai":
      return countOpenAITokens(text, model);
    default:
      // 未知模型用 cl100k_base 估算
      return countOpenAITokens(text, "gpt-4");
  }
}

// 判断是否超出上下文限制
export function isWithinLimit(messages: ChatMessage[], model: string, limit: number): boolean {
  return countMessagesTokens(messages, model) <= limit;
}

type MessageContent = string | ContentBlock[] | null | undefined;

// 图片token计算（OpenAI规则）
function countImageTokens(detail: "auto" | "low" | "high" = "auto"): number {
  if (detail === "low") return 85;
  // high/auto: 固定基础 + 分块计算，无法知道图片尺寸时用默认估算
  // 实际high模式: 85 + 170 * tiles，默认估算按512x512一块
  return 85 + 170;
}

// 提取content中的纯文本
function extractTextFromContent(content: MessageContent): string {
  if (!content) return "";
  if (typeof content === "string") return content;
  return content
    .filter((c) => c.type === "text")
    .map((c) => (c as { type: "text"; text: string }).text)
    .join("");
}

// 计算content中图片token
function countImageTokensFromContent(content: MessageContent): number {
  if (!content || typeof content === "string") return 0;
  return content
    .filter((c) => c.type === "image_url")
    .reduce((sum, c) => {
      const img = c as { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" | "high" } };
      return sum + countImageTokens(img.image_url.detail);
    }, 0);
}

export function countMessagesTokens(messages: ChatMessage[], model: string): number {
  let enc: ReturnType<typeof encoding_for_model>;
  try {
    enc = encoding_for_model(model as TiktokenModel);
  } catch {
    enc = encoding_for_model("gpt-4");
  }

  const encode = (text: string) => enc.encode(text).length;

  let total = 3; // 回复固定开销

  for (const msg of messages) {
    total += 4; // 每条消息固定开销
    total += encode(msg.role);

    // content
    total += encode(extractTextFromContent(msg.content));
    total += countImageTokensFromContent(msg.content);

    // name
    if (msg.name) {
      total += encode(msg.name) + 1;
    }

    // tool_calls
    if (msg.tool_calls?.length) {
      for (const tc of msg.tool_calls) {
        total += encode(tc.id);
        total += encode(tc.function.name);
        total += encode(tc.function.arguments);
        total += 3; // function call格式开销
      }
    }

    // tool_call_id (tool角色回复)
    if (msg.tool_call_id) {
      total += encode(msg.tool_call_id);
    }
  }

  enc.free();
  return total;
}
