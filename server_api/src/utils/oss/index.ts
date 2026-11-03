// index.ts
import type { OSSProvider } from "./types";
import { AliyunProvider } from "./providers/aliyun";
// import { LocalProvider } from "./providers/local";


let ossInstance: OSSProvider | null = null;

function createOSS(): OSSProvider {
  const type = process.env.OSS_PROVIDER || "aliyun";
  switch (type) {
    // case "local":
      // return new LocalProvider();
    case "aliyun":
      return new AliyunProvider();
    default:
      throw new Error(`不支持的 OSS 类型: ${type}`);
  }
}

function getOSS(): OSSProvider {
  if (!ossInstance) {
    ossInstance = createOSS();
  }
  return ossInstance;
}

export default new Proxy({} as OSSProvider, {
  get(_, prop) {
    return (getOSS() as any)[prop];
  }
});