// ACT: gpt-6.1 / gpt-6.2 系列上游（APIMart）在 /v1/chat/completions 上不支持 function tools，
// 带不带 reasoning_effort 都会被拒（400），只有 /v1/responses 能带工具调用。
// 模型清单里下发协议，客户端据此按模型选择接口，而不是整个供应商共用一种协议。
const responsesApiModels = new Set(["gpt-6.1-sol", "gpt-6.1-terra", "gpt-6.2-sol"]);

export type ModelProtocol = "openai-completions" | "openai-responses";

/** 返回该模型应使用的协议；未声明时返回 undefined，由客户端沿用供应商默认协议 */
export function getModelProtocol(codeName: string): ModelProtocol | undefined {
  return responsesApiModels.has(codeName) ? "openai-responses" : undefined;
}
