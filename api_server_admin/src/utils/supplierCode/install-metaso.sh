#!/bin/bash
# METASO 供应商安装脚本（MiniMax-H3 视频）
# 端点：POST https://metaso.cn/api/minimax/v2/video_generation
# 轮询：GET  https://metaso.cn/api/minimax/v2/query/video_generation/{task_id}
set -e

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=tf-router
DB_PASS=tf-router-pass-2026
DB_NAME=tf-router
MYSQL="mysql -h $DB_HOST -P $DB_PORT -u $DB_USER -p$DB_PASS $DB_NAME"

SCRIPT=$(cat <<'TS_EOF'
// ============================================================
// METASO 供应商脚本 - V4
// 严格对齐 MiniMax Video Generation V2 API 协议 + 官方 Toonflow-app tfRouter.ts references 协议
// 端点：POST https://metaso.cn/api/minimax/v2/video_generation
// 轮询：GET  https://metaso.cn/api/minimax/v2/query/video_generation/{task_id}
//
// 入参解析优先级（向后兼容）：
//   1. metadata.references[]  （官方 Toonflow-app tfRouter.ts 协议，role = first_frame/last_frame/reference_*）
//   2. content[]              （V2 直传，role 同上）
//   3. images/videos/audios   （V1 平铺）
// 模式判断：
//   r2va  = 任一 reference_video 或 reference_audio 存在
//   i2va  = 存在 first_frame / last_frame（首尾帧）
//   t2va  = 仅 text
// ratio  = i2va 固定 "adaptive"；其它用 metadata.ratio（缺省 16:9）
// ============================================================

interface ReturnAllBody {
  url: string;
  header: Record<string, string>;
  method?: "POST" | "GET";
  body?: Record<string, any>;
  getQueryTaskData?: (taskId: string | number) => ReturnAllBody;
  config?: {
    resultPath?: string;
    errorResult?: { errorPath?: string; errorRegx?: string };
  };
}

interface ContentItem {
  type: string;
  role?: string;
  text?: string;
  image_url?: { url: string };
  video_url?: { url: string };
  audio_url?: { url: string };
}

interface ReferenceItem {
  role?: string;
  type?: string;
  image_url?: { url: string };
  video_url?: { url: string };
  audio_url?: { url: string };
}

interface VideoRequest {
  // V1 字段
  model?: string;
  prompt?: string;
  images?: string[] | null;
  videos?: string[] | null;
  audios?: string[] | null;
  duration?: number;
  resolution?: string;
  metadata?: any;
  // V2 直传 content
  content?: ContentItem[] | null;
  // 其它可能字段
  ratio?: string;
}

// ── 供应商配置 ─────────────────────────────────────────────────────────────
const apiKey = "mk-CA47A7F6F8CF242EB86D6E267CF21051";
const baseUrl = "https://metaso.cn/api/minimax";

// 从入参中归一化提取 prompt / images / videos / audios
// 解析顺序：metadata.references[] → content[] → 平铺字段
function parseInput(data: VideoRequest) {
  let prompt = (data.prompt ?? "").trim();
  const images: string[] = [];
  const videos: string[] = [];
  const audios: string[] = [];
  let hasFrameRole = false; // 是否出现 first_frame / last_frame（i2va 标志）

  // 1) 官方 Toonflow-app tfRouter.ts 协议：metadata.references[]
  const refs: ReferenceItem[] | null = Array.isArray(data.metadata?.references)
    ? data.metadata.references
    : null;
  if (refs && refs.length > 0) {
    for (const ref of refs) {
      const role = ref.role ?? "";
      if (role === "first_frame" || role === "last_frame") {
        if (ref.image_url?.url) {
          images.push(ref.image_url.url);
          hasFrameRole = true;
        }
      } else if (role === "reference_image") {
        if (ref.image_url?.url) images.push(ref.image_url.url);
      } else if (role === "reference_video") {
        if (ref.video_url?.url) videos.push(ref.video_url.url);
      } else if (role === "reference_audio") {
        if (ref.audio_url?.url) audios.push(ref.audio_url.url);
      }
    }
    // 兜底：text 从 metadata 拿不到的话，prompt 仍用顶层 data.prompt（按官方协议，text 是单独的，不在 references 里）
    return { prompt, images, videos, audios, isFrameMode: hasFrameRole };
  }

  // 2) V2 直传 content 数组
  if (Array.isArray(data.content) && data.content.length > 0) {
    for (const item of data.content) {
      if (item.type === "text" && typeof item.text === "string") {
        if (!prompt) prompt = item.text;
      } else if (item.type === "image_url" && item.image_url?.url) {
        images.push(item.image_url.url);
        if (item.role === "first_frame" || item.role === "last_frame") hasFrameRole = true;
      } else if (item.type === "video_url" && item.video_url?.url) {
        videos.push(item.video_url.url);
      } else if (item.type === "audio_url" && item.audio_url?.url) {
        audios.push(item.audio_url.url);
      }
    }
    return { prompt, images, videos, audios, isFrameMode: hasFrameRole };
  }

  // 3) V1 平铺字段
  if (Array.isArray(data.images)) {
    images.push(...data.images.filter(Boolean));
    // V1 平铺：1 张→i2va first_frame / 2 张→first+last_frame / 多张→r2va
    if (data.images.length > 0 && data.images.length <= 2 && (!videos.length && !audios.length)) {
      hasFrameRole = true;
    }
  }
  if (Array.isArray(data.videos)) videos.push(...data.videos.filter(Boolean));
  if (Array.isArray(data.audios)) audios.push(...data.audios.filter(Boolean));

  return { prompt, images, videos, audios, isFrameMode: hasFrameRole };
}

// ── generateVideo ──────────────────────────────────────────────────────────
const generateVideo = (data: VideoRequest): ReturnAllBody | null => {
  const { prompt, images, videos, audios, isFrameMode } = parseInput(data);
  const meta = data.metadata ?? {};

  // 模式判断
  // r2va：解析到任一 reference_*（image/video/audio），或解析到 image 但无 first_frame/last_frame 角色
  // i2va：解析到 first_frame/last_frame 角色
  // t2va：仅 text
  // ACT: 修复「仅图参考」时 r2va 被误判成 t2va 导致图丢失的 bug。优先看 references[] 是否有 reference_image。
  const isRefMode = !isFrameMode && (videos.length > 0 || audios.length > 0 || images.length > 0);
  // i2va：解析到 first_frame/last_frame 角色，且无 r2va（r2va 与 i2va 互斥）
  const isFrame = !isRefMode && isFrameMode && images.length > 0;
  const isText = !isRefMode && !isFrame;

  // content 数组
  const content: Array<Record<string, any>> = [];
  if (prompt) content.push({ type: "text", text: prompt });

  if (isRefMode) {
    // r2va：所有 images 均为 reference_image；videos/audios 走对应 role
    images.slice(0, 9).forEach((url) => {
      content.push({ type: "image_url", image_url: { url }, role: "reference_image" });
    });
    videos.slice(0, 3).forEach((url) => {
      content.push({ type: "video_url", video_url: { url }, role: "reference_video" });
    });
    audios.slice(0, 3).forEach((url) => {
      content.push({ type: "audio_url", audio_url: { url }, role: "reference_audio" });
    });
  } else if (isFrame) {
    // i2va：首帧 / 尾帧（按解析时记录的 role 顺序）
    // 重新解析一次 references / content 拿顺序
    const refs: ReferenceItem[] | null = Array.isArray(meta.references) ? meta.references : null;
    if (refs && refs.length > 0) {
      for (const ref of refs) {
        if (ref.role === "first_frame" && ref.image_url?.url) {
          content.push({ type: "image_url", image_url: { url: ref.image_url.url }, role: "first_frame" });
        } else if (ref.role === "last_frame" && ref.image_url?.url) {
          content.push({ type: "image_url", image_url: { url: ref.image_url.url }, role: "last_frame" });
        }
      }
    } else {
      // content[] 或 V1 平铺的回退
      if (Array.isArray(data.content)) {
        for (const item of data.content) {
          if (item.type === "image_url" && (item.role === "first_frame" || item.role === "last_frame") && item.image_url?.url) {
            content.push({ type: "image_url", image_url: { url: item.image_url.url }, role: item.role });
          }
        }
      } else {
        // V1 平铺
        if (images.length >= 1) content.push({ type: "image_url", image_url: { url: images[0] }, role: "first_frame" });
        if (images.length >= 2) content.push({ type: "image_url", image_url: { url: images[1] }, role: "last_frame" });
      }
    }
  }
  // t2va：仅 text

  // 兜底：content 不能空
  if (content.length === 0) {
    content.push({ type: "text", text: prompt || " " });
  }

  // ratio 选择
  let ratio: string;
  if (isFrame) {
    // i2va 固定 adaptive（由图片实际比例决定）
    ratio = "adaptive";
  } else {
    ratio = meta.ratio || data.ratio || meta.aspect_ratio || meta.size || "16:9";
  }

  const body: Record<string, any> = {
    model: "MiniMax-H3",
    content,
  };
  if (data.duration) body.duration = Math.round(data.duration);
  if (data.resolution) body.resolution = data.resolution;
  body.ratio = ratio;

  return {
    method: "POST",
    url: `${baseUrl}/v2/video_generation`,
    header: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    config: {
      resultPath: "task_id",
      errorResult: { errorPath: "error.message" },
    },
    getQueryTaskData: (taskId: string | number) => ({
      method: "GET",
      url: `${baseUrl}/v2/query/video_generation/${taskId}`,
      header: { Authorization: `Bearer ${apiKey}` },
      config: {
        resultPath: "task.content.url",
        errorResult: { errorPath: "task.error.message" },
      },
    }),
  };
};

exports.generateVideo = generateVideo;
export {};
TS_EOF
)
ESC_SCRIPT=$(echo "$SCRIPT" | sed "s/'/''/g" | sed ':a;N;$!ba;s/\n/\\n/g')

echo "→ 插入供应商 METASO ..."
$MYSQL -e "INSERT INTO t_supplier (name, code, weight, fuse, state, creationTime)
  VALUES ('METASO', '$ESC_SCRIPT', 10, 1, 1, UNIX_TIMESTAMP() * 1000);"

SUPPLIER_ID=$($MYSQL -N -e "SELECT id FROM t_supplier WHERE name='METASO' ORDER BY id DESC LIMIT 1;" 2>/dev/null)
echo "  → supplierId = $SUPPLIER_ID"

# 清理可能存在的旧模型
$MYSQL -e "DELETE FROM t_model WHERE supplierId=$SUPPLIER_ID;"

echo "→ 插入视频模型 MiniMax-H3 768P ..."
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-H3 768P', 'metaso-MiniMax-H3-768P', $SUPPLIER_ID, 'video', 4,
    JSON_OBJECT('multiply_by', 'duration',
      'plans', JSON_ARRAY(
        JSON_OBJECT(
          'description', '768P每秒',
          'conditions', JSON_ARRAY(JSON_OBJECT('field', 'resolution', 'op', 'eq', 'value', '768P', 'source', 'request')),
          'price', 0.09
        )
      )
    ),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ MiniMax-H3 768P (0.09元/秒)"

echo "→ 插入视频模型 MiniMax-H3 2K ..."
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-H3 2K', 'metaso-MiniMax-H3-2K', $SUPPLIER_ID, 'video', 4,
    JSON_OBJECT('multiply_by', 'duration',
      'plans', JSON_ARRAY(
        JSON_OBJECT(
          'description', '2K每秒',
          'conditions', JSON_ARRAY(JSON_OBJECT('field', 'resolution', 'op', 'eq', 'value', '2K', 'source', 'request')),
          'price', 0.15
        )
      )
    ),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ MiniMax-H3 2K (0.15元/秒)"

echo ""
echo "════════════════════════════════════════════"
echo " METASO 安装完成"
echo "════════════════════════════════════════════"
echo ""
echo "供应商："
$MYSQL -e "SELECT id, name, state FROM t_supplier WHERE name='METASO';" 2>/dev/null | grep -v "Warning"
echo ""
echo "模型："
$MYSQL -e "SELECT id, codeName, name, type, billingType FROM t_model WHERE supplierId=$SUPPLIER_ID;" 2>/dev/null | grep -v "Warning"
echo ""
echo "✅ 全部完成"
