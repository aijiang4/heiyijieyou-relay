/**
 * ACT: 客户端的 OpenAI 兼容实现把系统提示发成 role: "developer"（OpenAI 新约定），
 * 但多数上游只认 "system"，收到 developer 会在反序列化阶段直接失败
 * （422 unknown variant 'developer'，中转站表现为 502）。
 * 转发前统一降级成 system：system 对 OpenAI 官方同样合法，老客户端不升级也能正常对话。
 */

type Message = Record<string, unknown>;

/** 相邻的两条消息合并内容：字符串直接拼接，数组按块拼接。 */
function joinContent(left: unknown, right: unknown): unknown {
  if (typeof left === "string" && typeof right === "string") return `${left}\n\n${right}`;
  const leftBlocks = Array.isArray(left) ? left : left === undefined || left === null ? [] : [left];
  const rightBlocks = Array.isArray(right) ? right : right === undefined || right === null ? [] : [right];
  return [...leftBlocks, ...rightBlocks];
}

function isMessage(value: unknown): value is Message {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * 把消息里的 developer 角色降级成 system，返回新消息数组与被降级的数量。
 * 相邻的 developer 会合并进前一条 system，避免只接受单条 system 的上游报错。
 * 不修改入参，未命中时原样返回。
 */
export function fallbackDeveloperMessages(messages: unknown): { messages: unknown; replaced: number } {
  if (!Array.isArray(messages)) return { messages, replaced: 0 };
  let replaced = 0;
  const next: unknown[] = [];
  for (const message of messages) {
    if (!isMessage(message) || message.role !== "developer") {
      next.push(message);
      continue;
    }
    replaced++;
    const previous = next[next.length - 1];
    if (isMessage(previous) && previous.role === "system") {
      next[next.length - 1] = { ...previous, content: joinContent(previous.content, message.content) };
      continue;
    }
    next.push({ ...message, role: "system" });
  }
  return { messages: replaced ? next : messages, replaced };
}

/**
 * 清洗整份请求体：只处理 messages 容器（Responses 协议用 instructions，不涉及角色）。
 * 返回清洗后的请求体与被降级的数量。
 */
export function withDeveloperRoleFallback(body: unknown): { body: Record<string, unknown>; replaced: number } {
  const source = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  if (!("messages" in source)) return { body: source, replaced: 0 };
  const result = fallbackDeveloperMessages(source.messages);
  if (!result.replaced) return { body: source, replaced: 0 };
  return { body: { ...source, messages: result.messages }, replaced: result.replaced };
}
