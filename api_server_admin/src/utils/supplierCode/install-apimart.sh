#!/bin/bash
# APIMart 供应商完整安装脚本 v2（视频+图片+文本）
# 支持: Grok视频、MiniMax-H3视频、GPT-Image-2.5/2.6图片、DeepSeek/GPT-6.1 LLM
#
# ⚠️ 警告：这是一次性「全新安装」脚本，会先 DELETE FROM t_model WHERE supplierId=APIMart
#    再按下面的清单全量重插。在线上实例跑它会抹掉管理员手工做的模型增删/调价，
#    请只在全新数据库上使用；线上增量改动请走定点 UPDATE / UPSERT。
set -e

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=tf-router
DB_PASS=tf-router-pass-2026
DB_NAME=tf-router
MYSQL="mysql -h $DB_HOST -P $DB_PORT -u $DB_USER -p$DB_PASS $DB_NAME"

# ── 读取供应商脚本 ──────────────────────────────────────────────────────
SCRIPT=$(cat /www/wwwroot/api.fcgjsm.com/packages/api_server_admin/src/utils/supplierCode/apimart.ts)
ESC_SCRIPT=$(echo "$SCRIPT" | sed "s/'/''/g" | sed ':a;N;$!ba;s/\n/\\n/g')

echo "→ 更新供应商 APIMart 代码 ..."
$MYSQL -e "UPDATE t_supplier SET code='$ESC_SCRIPT' WHERE name='APIMart';"
SUPPLIER_ID=$($MYSQL -N -e "SELECT id FROM t_supplier WHERE name='APIMart' LIMIT 1;" 2>/dev/null)
echo "  → supplierId = $SUPPLIER_ID"

# ── 清理旧模型 ─────────────────────────────────────────────────────────
echo "→ 清理旧模型 ..."
$MYSQL -e "DELETE FROM t_model WHERE supplierId=$SUPPLIER_ID;"

# ═══════════════════════════════════════════════════════════════════════════
# 视频模型
# Grok-Imagine-1.5:  按次计费(billingType=1)，model=grok-imagine-1.5-video-ext
#   resolution: 480p=0.08元/次, 720p=0.15元/次
# MiniMax-H3:       规则计费(billingType=4)，按秒×分辨率计价
#   multiply_by=duration, resolution 字段匹配 plans
# ═══════════════════════════════════════════════════════════════════════════

echo "→ 插入视频模型 ..."

# Grok 1.5 Video 480P (按次)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('Grok 1.5 Video 480P', 'grok-imagine-1.5-video-ext-480p', $SUPPLIER_ID, 'video', 1,
    JSON_OBJECT('fixedPrice', 0.08),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Grok 1.5 Video 480P (0.08元/次)"

# Grok 1.5 Video 720P (按次)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('Grok 1.5 Video 720P', 'grok-imagine-1.5-video-ext-720p', $SUPPLIER_ID, 'video', 1,
    JSON_OBJECT('fixedPrice', 0.15),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Grok 1.5 Video 720P (0.15元/次)"

# MiniMax-H3 768P (规则: duration×分辨率)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-H3 768P', 'MiniMax-H3-768P', $SUPPLIER_ID, 'video', 4,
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

# MiniMax-H3 2K (规则: duration×分辨率)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-H3 2K', 'MiniMax-H3-2K', $SUPPLIER_ID, 'video', 4,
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

# MiniMax-Hailuo-02 768P
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-Hailuo-02 768P', 'MiniMax-Hailuo-02-768P', $SUPPLIER_ID, 'video', 4,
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
echo "  ✓ MiniMax-Hailuo-02 768P (0.09元/秒)"

# MiniMax-Hailuo-02 1080P
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-Hailuo-02 1080P', 'MiniMax-Hailuo-02-1080P', $SUPPLIER_ID, 'video', 4,
    JSON_OBJECT('multiply_by', 'duration',
      'plans', JSON_ARRAY(
        JSON_OBJECT(
          'description', '1080P每秒',
          'conditions', JSON_ARRAY(JSON_OBJECT('field', 'resolution', 'op', 'eq', 'value', '1080P', 'source', 'request')),
          'price', 0.15
        )
      )
    ),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ MiniMax-Hailuo-02 1080P (0.15元/秒)"

# MiniMax-Hailuo-2.3 768P
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-Hailuo-2.3 768P', 'MiniMax-Hailuo-2.3-768P', $SUPPLIER_ID, 'video', 4,
    JSON_OBJECT('multiply_by', 'duration',
      'plans', JSON_ARRAY(
        JSON_OBJECT(
          'description', '768P每秒',
          'conditions', JSON_ARRAY(JSON_OBJECT('field', 'resolution', 'op', 'eq', 'value', '768P', 'source', 'request')),
          'price', 0.10
        )
      )
    ),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ MiniMax-Hailuo-2.3 768P (0.10元/秒)"

# MiniMax-Hailuo-2.3 1080P
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('MiniMax-Hailuo-2.3 1080P', 'MiniMax-Hailuo-2.3-1080P', $SUPPLIER_ID, 'video', 4,
    JSON_OBJECT('multiply_by', 'duration',
      'plans', JSON_ARRAY(
        JSON_OBJECT(
          'description', '1080P每秒',
          'conditions', JSON_ARRAY(JSON_OBJECT('field', 'resolution', 'op', 'eq', 'value', '1080P', 'source', 'request')),
          'price', 0.18
        )
      )
    ),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ MiniMax-Hailuo-2.3 1080P (0.18元/秒)"

# ═══════════════════════════════════════════════════════════════════════════
# 图片模型
# GPT-Image-2.5-flare/sunburst: 按次计费(billingType=1)
#   价格参考文档 token 表估算（quality=medium 为基准）
#   flare: 速度款，便宜些; sunburst: 精度款，贵些
# 其他 GPT-Image 系列: 按次计费
# ═══════════════════════════════════════════════════════════════════════════

echo "→ 插入图片模型 ..."

# GPT-Image-2.5-flare (1k/medium 约 439 output tokens ≈ $0.013 + $0.005 ≈ ¥0.13)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-2.5-Flare', 'gpt-image-2.5-flare', $SUPPLIER_ID, 'image', 1,
    JSON_OBJECT('fixedPrice', 0.15),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-2.5-Flare (0.15元/张)"

# GPT-Image-2.5-sunburst (精度更高，token 更多，约贵 30%)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-2.5-Sunburst', 'gpt-image-2.5-sunburst', $SUPPLIER_ID, 'image', 1,
    JSON_OBJECT('fixedPrice', 0.20),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-2.5-Sunburst (0.20元/张)"

# GPT-Image-1 (上一代)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-1', 'gpt-image-1', $SUPPLIER_ID, 'image', 1,
    JSON_OBJECT('fixedPrice', 0.30),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-1 (0.30元/张)"

# GPT-Image-1.5
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-1.5', 'gpt-image-1.5', $SUPPLIER_ID, 'image', 1,
    JSON_OBJECT('fixedPrice', 0.30),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-1.5 (0.30元/张)"

# GPT-Image-2
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-2', 'gpt-image-2', $SUPPLIER_ID, 'image', 1,
    JSON_OBJECT('fixedPrice', 0.20),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-2 (0.20元/张)"

# GPT-Image-2.6-Flare（按量 token 计费：文本输入 28.8 + 参考图输入 46.08 + 图片输出 172.8 元/百万）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-2.6-Flare', 'gpt-image-2.6-flare', $SUPPLIER_ID, 'image', 0,
    JSON_OBJECT(
      'inputPrice', 28.8, 'outputPrice', 172.8, 'imageInputPrice', 46.08,
      'preDeductByResolution', JSON_OBJECT('1k', 0.30, '2k', 0.65, '4k', 0.90),
      'preDeductDefault', 0.35),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-2.6-Flare (按量token)"

# GPT-Image-2.6-Sunburst（与 Flare 单价一致，细节与编辑一致性更好）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-2.6-Sunburst', 'gpt-image-2.6-sunburst', $SUPPLIER_ID, 'image', 0,
    JSON_OBJECT(
      'inputPrice', 28.8, 'outputPrice', 172.8, 'imageInputPrice', 46.08,
      'preDeductByResolution', JSON_OBJECT('1k', 0.30, '2k', 0.65, '4k', 0.90),
      'preDeductDefault', 0.35),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-2.6-Sunburst (按量token)"

# GPT-4o-Image
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-4o-Image', 'gpt-4o-image', $SUPPLIER_ID, 'image', 1,
    JSON_OBJECT('fixedPrice', 0.25),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-4o-Image (0.25元/张)"

# ═══════════════════════════════════════════════════════════════════════════
# 文本模型（LLM）
# DeepSeek 系列: 按 token 计费(billingType=0)
#   deepseek-chat:   ¥0.001/千输入 + ¥0.002/千输出
#   deepseek-reasoner: 推理模型，费率更高
# ═══════════════════════════════════════════════════════════════════════════

echo "→ 插入文本模型 ..."

# DeepSeek-Chat (标准对话)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('DeepSeek-Chat', 'deepseek-chat', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 0.10, 'outputPrice', 0.20),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ DeepSeek-Chat (¥0.10/千输入 + ¥0.20/千输出)"

# DeepSeek-Coder (编程)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('DeepSeek-Coder', 'deepseek-coder', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 0.14, 'outputPrice', 0.28),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ DeepSeek-Coder (¥0.14/千输入 + ¥0.28/千输出)"

# DeepSeek-V3 (最新大模型)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('DeepSeek-V3', 'deepseek-v3', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 0.10, 'outputPrice', 0.20),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ DeepSeek-V3 (¥0.10/千输入 + ¥0.20/千输出)"

# DeepSeek-R1 (推理模型，思考 token 按 outputPrice)
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('DeepSeek-R1', 'deepseek-reasoner', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 0.10, 'outputPrice', 1.00),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ DeepSeek-R1 (¥0.10/千输入 + ¥1.00/千输出)"

# GPT-6.1-Sol（上游折后价×7.2：输入 11.52 / 输出 57.6 元每百万 token）
# 上游对总输入 >272000 的请求单价翻倍，故用 tiers 表达阶梯
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-6.1-Sol', 'gpt-6.1-sol', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT(
      'inputPrice', 11.52, 'outputPrice', 57.6,
      'tiers', JSON_ARRAY(
        JSON_OBJECT('upToInputTokens', 272000, 'inputPrice', 11.52, 'outputPrice', 57.6),
        JSON_OBJECT('upToInputTokens', 922000, 'inputPrice', 23.04, 'outputPrice', 86.4))),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-6.1-Sol (¥11.52/百万输入 + ¥57.60/百万输出)"

# GPT-6.1-Terra（上游折后价×7.2：输入 5.76 / 输出 28.8 元每百万 token）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-6.1-Terra', 'gpt-6.1-terra', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT(
      'inputPrice', 5.76, 'outputPrice', 28.8,
      'tiers', JSON_ARRAY(
        JSON_OBJECT('upToInputTokens', 272000, 'inputPrice', 5.76, 'outputPrice', 28.8),
        JSON_OBJECT('upToInputTokens', 922000, 'inputPrice', 11.52, 'outputPrice', 43.2))),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-6.1-Terra (¥5.76/百万输入 + ¥28.80/百万输出)"

# ═══════════════════════════════════════════════════════════════════════════
# 验证结果
# ═══════════════════════════════════════════════════════════════════════════
echo ""
echo "════════════════════════════════════════════"
echo " 安装完成"
echo "════════════════════════════════════════════"
echo ""
echo "视频模型 (9个):"
$MYSQL -e "SELECT id, codeName, name, billingType, billingData FROM t_model WHERE supplierId=$SUPPLIER_ID AND type='video';" 2>/dev/null | grep -v "Warning"
echo ""
echo "图片模型 (8个):"
$MYSQL -e "SELECT id, codeName, name, billingType, billingData FROM t_model WHERE supplierId=$SUPPLIER_ID AND type='image';" 2>/dev/null | grep -v "Warning"
echo ""
echo "文本模型 (6个):"
$MYSQL -e "SELECT id, codeName, name, billingType, billingData FROM t_model WHERE supplierId=$SUPPLIER_ID AND type='text';" 2>/dev/null | grep -v "Warning"
echo ""
echo "✅ 全部完成"