import { VM } from "vm2";
import axios from "axios";
import jsonwebtoken from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { CreateChatCompletionRequest } from "types/chat";
import u from "@/utils";
import oss from "@/utils/oss";
import uploadAssets from "@/utils/volcengine/uploadAssets";
interface NextStepSuperRes {
  type: "superResolution";
  requestHeaders: Record<string, string>;
  submitUrl: string;
  submitBody: Record<string, any>;
  taskIdPath?: string;
  pollUrl: string;
  pollMethod?: "GET" | "POST";
  pollBody?: Record<string, any>;
  resultUrlPath?: string;
  errorMsgPath?: string;
}

interface ReturnAllBody {
  body?: any;
  url: string;
  header: any;
  method?: "POST" | "GET";
  getQueryTaskData?: (taskId: string | number) => ReturnAllBody;
  type?: "openai" | "claude" | "gemini";
  config?: {
    resultPath?: string;
    errorResult?: {
      errorPath?: string;
      errorRegx?: string;
    };
  };
  nextStep?: NextStepSuperRes;
}

interface ImageRequest {
  model: string; // 模型名称
  prompt: string; // 提示词
  images?: (string | null)[] | null | undefined; // 输入图片（可选）
  size?: string; // 图片尺寸
  metadata?: Record<string, any>; // 其他数据（可含图片等）
}
interface VideoRequest {
  model: string;
  prompt: string;
  images?: string[] | null;
  duration?: number;
  resolution?: string;
  metadata?: Record<string, any>;
  target_width?: number;
  target_height?: number;
  auto_orientation?: boolean;
  preserve_audio?: boolean;
  output_base_name?: string;
  output_quality_mode?: string;
}

export default function runCode(code: string) {
  code = code.replace(/export\s*\{\s*\};?/g, ""); // 去掉 export {} 以免沙盒环境报错
  // 创建一个沙盒
  const exports = {};
  const sandbox: Record<string, any> = {
    exports,
    axios,
    logger,
    jsonwebtoken,
    fetch,
    uploadFileToOss,
    deleteFileUrl,
    setTimeout,
    uploadAssets,
    // Supplier scripts use console.log; map to logger so output goes to app.log
    console: {
      log: (...args: any[]) => logger(args),
      info: (...args: any[]) => logger(args),
      error: (...args: any[]) => console.error(...args),
      warn: (...args: any[]) => console.warn(...args),
    },
  };
  const vm = new VM({
    timeout: 0,
    sandbox,
    compiler: "javascript",
    eval: false,
    wasm: false,
  });

  vm.run(code);

  return exports as {
    generateText: (openaiOptions: CreateChatCompletionRequest) => ReturnAllBody | null;
    generateImage: (data: ImageRequest) => ReturnAllBody | null;
    generateVideo: (data: VideoRequest) => ReturnAllBody | null;
    generateAudio: (data: any) => ReturnAllBody | null;
  };
}
export function logger(logstring: any) {
  try {
    console.info("vm", JSON.stringify(logstring, null, 2));
  } catch (e) {
    console.info("vm2", logstring);
  }
}
/**
 * 上传图片/视频/音频（base64）到 OSS，返回可访问的 URL
 * @param base64 - 带或不带 data URI 前缀的 base64 字符串，例如 "data:image/png;base64,..." 或纯 base64
 * @param dir   - OSS 存储目录，默认 "uploads"
 */
export async function uploadFileToOss(base64: string, dir = "uploads"): Promise<string> {
  // 解析 MIME 类型与纯 base64 数据
  const match = base64.match(/^data:([^;]+);base64,(.+)$/s);
  let mimeType: string;
  let pureBase64: string;

  if (match) {
    mimeType = match[1];
    pureBase64 = match[2];
  } else {
    // 无前缀时默认按 jpeg 处理
    mimeType = "image/jpeg";
    pureBase64 = base64;
  }

  // 根据 MIME 推断扩展名
  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
  };
  const ext = extMap[mimeType] ?? mimeType.split("/")[1] ?? "bin";

  const buf = Buffer.from(pureBase64, "base64");
  const ossPath = `${dir}/${uuidv4()}.${ext}`;

  await oss.writeFile(ossPath, buf);
  const url = await oss.getSignedUrl(ossPath);

  return url;
}

async function deleteFileUrl(urls: string[]) {
  if (!urls || !Array.isArray(urls) || urls.length === 0) return;
  for (const item of urls) {
    oss.deleteFile(item).catch(() => {}); // 删除失败不抛错
  }
}

/**
 * 兼容 data:URL 和公网 HTTP URL；data:URL 走 uploadFileToOss 转 OSS，HTTP URL 透传。
 * 用于中转站 server_api 路由层在调 supplier 之前批量预处理 req.body 里的媒体引用。
 */
export async function uploadDataUrlToOss(url: string, dir = "media-refs"): Promise<string> {
  if (typeof url !== "string" || !url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  if (!/^data:/i.test(url)) return url; // 既不是 http(s) 也不是 data:，原样返回（防御）
  return uploadFileToOss(url, dir);
}
