import knex from "@/utils/knex";
import { logger } from "@/core/logger";

function isObjectLike(v: any): v is Record<string, any> {
  return v !== null && typeof v === "object";
}

function safeToString(v: any): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "bigint") return String(v);
  if (v instanceof Error) return v.message || String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function safePushReason(reasons: string[], v: any) {
  const s = safeToString(v).trim();
  if (!s) return;
  // 过滤明显的成功提示
  if (/^success$/i.test(s)) return;
  reasons.push(s);
}

function getByPath(obj: any, path: string[]): any {
  let cur = obj;
  for (const p of path) {
    if (!isObjectLike(cur)) return undefined;
    cur = (cur as any)[p];
  }
  return cur;
}

/**
 * 深度遍历 response，提取所有可能的错误原因字符串。
 * 常见字段：error, message, msg, detail, reason, errorReason, task_status_msg 等。
 */
export function extractErrorReasonsFromResponse(response: any): string[] {
  const reasons: string[] = [];
  const seen = new Set<any>();

  // 1) 常见优先字段/路径（先取更“像错误”的信息）
  const preferredPaths: string[][] = [
    ["data", "task_status_msg"],
    ["data", "task_status"],
    ["data", "message"],
    ["error"],
    ["errorReason"],
    ["reason"],
    ["detail"],
    ["message"],
    ["msg"],
    ["error_message"],
    ["error_msg"],
  ];
  for (const p of preferredPaths) {
    const v = getByPath(response, p);
    // task_status 单独做一层：只有 failed/FAIL 才写入
    if (p.join(".") === "data.task_status") {
      const s = safeToString(v).trim().toLowerCase();
      if (s && s !== "failed" && s !== "fail" && s !== "error") continue;
      // 只记录状态本身意义不大，交给 task_status_msg
      continue;
    }
    // 对象类型交给 walk 递归提取，避免将整个对象序列化为 JSON 字符串
    if (isObjectLike(v)) continue;
    safePushReason(reasons, v);
  }

  // 2) 深度遍历兜底
  const walk = (node: any) => {
    if (!isObjectLike(node)) return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    for (const [k, v] of Object.entries(node)) {
      // 常见字段名：只推入原始类型，对象类型交给 walk 递归提取
      if (k === "error" || k === "message" || k === "msg" || k === "detail" || k === "reason" || k === "errorReason" || k === "task_status_msg") {
        if (!isObjectLike(v)) safePushReason(reasons, v);
      }
      walk(v);
    }
  };
  walk(response);

  // 去重、保序
  const unique: string[] = [];
  const set = new Set<string>();
  for (const r of reasons) {
    const s = r.trim();
    if (!s) continue;
    if (!set.has(s)) {
      set.add(s);
      unique.push(s);
    }
  }
  return unique;
}

/**
 * 将提取到的错误原因写入 t_task.errorReason
 * - 只要提取到至少一个原因就写入
 * - 多个原因会用 \n 拼接（便于直接查看）
 */
export async function getErrorReasonToTask(taskId: number, response: any) {
  try {
    const reasons = extractErrorReasonsFromResponse(response);
    if (!reasons.length) return;
    return reasons.join("\n");
  } catch (err: any) {
    logger.http?.warn?.(["extractErrors"], `获取errorReason失败 taskId:${taskId} ${err?.message ?? err}`);
  }
}
