import _ from "lodash";
// 查找嵌套关系下的指定字段
export default function deepGet<T = unknown>(obj: object, key: string): T | undefined {
  if (typeof key !== "string") return undefined;
  key = key.trim();
  // 优先支持路径解析（如 "content.type" → obj.content.type）
  if (key.includes(".")) {
    const parts = key.split(".");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let cur: any = obj;
    for (const part of parts) {
      if (cur == null || typeof cur !== "object") return undefined;
      // 注意：这里不对数组做 map 展开，保持“路径取值”的直觉语义
      // 如需从数组子项取值，应由 matchCondition 的父级数组兼容逻辑处理
      cur = cur[part];
    }
    return cur as T;
  }
  // 普通 key：先取顶层，取不到再深度递归
  if (key in (obj as Record<string, any>)) {
    return (obj as Record<string, any>)[key] as T;
  }
  return _.reduce<object, T | undefined>(
    obj,
    (result, val) => {
      if (result !== undefined) return result;
      if (_.isObject(val) && !Array.isArray(val)) return deepGet<T>(val as object, key);
      return undefined;
    },
    undefined,
  );
}
