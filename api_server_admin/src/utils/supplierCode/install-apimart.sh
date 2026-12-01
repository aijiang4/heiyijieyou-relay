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

# Muse 视频（muse-video-ext）：固定 10 秒 / 720p / 带声音，按次计费
#   上游折后价 0.024 USD × 7.2 = 0.1728 元/次
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('Muse 视频 720P', 'muse-video-ext', $SUPPLIER_ID, 'video', 1,
    JSON_OBJECT('fixedPrice', 0.1728),
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Muse 视频 720P (0.1728元/次)"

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
    '{\"inputPrice\":28.8,\"outputPrice\":172.8,\"imageInputPrice\":46.08,\"preDeductByResolution\":{\"1k\":1.517184,\"2k\":3.082752,\"4k\":5.123304},\"preDeductDefault\":1.517184,\"preDeductTable\":{\"fallback\":{\"1k\":1.517184,\"2k\":3.082752,\"4k\":5.123304},\"items\":{\"16:9\":{\"1k\":{\"auto\":0.931392,\"high\":0.232848,\"low\":0.108864,\"max\":0.931392,\"medium\":0.199584,\"xhigh\":0.414072},\"2k\":{\"auto\":1.2204,\"high\":0.305208,\"low\":0.14256,\"max\":1.2204,\"medium\":0.261792,\"xhigh\":0.542376},\"4k\":{\"auto\":2.881872,\"high\":0.720576,\"low\":0.336744,\"max\":2.881872,\"medium\":0.61668,\"xhigh\":1.28088}},\"1:1\":{\"1k\":{\"auto\":1.517184,\"high\":0.379296,\"low\":0.177984,\"max\":1.517184,\"medium\":0.312984,\"xhigh\":0.674352},\"2k\":{\"auto\":3.082752,\"high\":0.770688,\"low\":0.360288,\"max\":3.082752,\"medium\":0.635904,\"xhigh\":1.370088},\"4k\":{\"auto\":5.123304,\"high\":1.28088,\"low\":0.597888,\"max\":5.123304,\"medium\":1.057104,\"xhigh\":2.277072}},\"1:2\":{\"1k\":{\"auto\":1.01952,\"high\":0.25488,\"low\":0.11988,\"max\":1.01952,\"medium\":0.210384,\"xhigh\":0.453168},\"2k\":{\"auto\":1.396656,\"high\":0.349272,\"low\":0.163296,\"max\":1.396656,\"medium\":0.288792,\"xhigh\":0.620784},\"4k\":{\"auto\":2.332368,\"high\":0.5832,\"low\":0.27216,\"max\":2.332368,\"medium\":0.481248,\"xhigh\":1.036584}},\"1:3\":{\"1k\":{\"auto\":0.46224,\"high\":0.11556,\"low\":0.050976,\"max\":0.46224,\"medium\":0.095688,\"xhigh\":0.202392},\"2k\":{\"auto\":0.853632,\"high\":0.213408,\"low\":0.093528,\"max\":0.853632,\"medium\":0.176256,\"xhigh\":0.373464},\"4k\":{\"auto\":1.147176,\"high\":0.286848,\"low\":0.126144,\"max\":1.147176,\"medium\":0.236736,\"xhigh\":0.501984}},\"21:9\":{\"1k\":{\"auto\":0.795312,\"high\":0.203688,\"low\":0.095256,\"max\":0.795312,\"medium\":0.160488,\"xhigh\":0.349272},\"2k\":{\"auto\":1.083456,\"high\":0.27756,\"low\":0.129816,\"max\":1.083456,\"medium\":0.21816,\"xhigh\":0.475632},\"4k\":{\"auto\":1.770336,\"high\":0.453384,\"low\":0.212328,\"max\":1.770336,\"medium\":0.3564,\"xhigh\":0.777168}},\"2:1\":{\"1k\":{\"auto\":1.01952,\"high\":0.25488,\"low\":0.11988,\"max\":1.01952,\"medium\":0.210384,\"xhigh\":0.453168},\"2k\":{\"auto\":1.396656,\"high\":0.349272,\"low\":0.163296,\"max\":1.396656,\"medium\":0.288792,\"xhigh\":0.620784},\"4k\":{\"auto\":2.332368,\"high\":0.5832,\"low\":0.27216,\"max\":2.332368,\"medium\":0.481248,\"xhigh\":1.036584}},\"2:3\":{\"1k\":{\"auto\":1.185408,\"high\":0.296352,\"low\":0.143424,\"max\":1.185408,\"medium\":0.244512,\"xhigh\":0.531144},\"2k\":{\"auto\":1.587816,\"high\":0.397008,\"low\":0.191592,\"max\":1.587816,\"medium\":0.327888,\"xhigh\":0.694656},\"4k\":{\"auto\":3.391848,\"high\":0.848016,\"low\":0.40824,\"max\":3.391848,\"medium\":0.700056,\"xhigh\":1.48392}},\"3:1\":{\"1k\":{\"auto\":0.46224,\"high\":0.11556,\"low\":0.050976,\"max\":0.46224,\"medium\":0.095688,\"xhigh\":0.202392},\"2k\":{\"auto\":0.853632,\"high\":0.213408,\"low\":0.093528,\"max\":0.853632,\"medium\":0.176256,\"xhigh\":0.373464},\"4k\":{\"auto\":1.147176,\"high\":0.286848,\"low\":0.126144,\"max\":1.147176,\"medium\":0.236736,\"xhigh\":0.501984}},\"3:2\":{\"1k\":{\"auto\":1.185408,\"high\":0.296352,\"low\":0.143424,\"max\":1.185408,\"medium\":0.244512,\"xhigh\":0.531144},\"2k\":{\"auto\":1.587816,\"high\":0.397008,\"low\":0.191592,\"max\":1.587816,\"medium\":0.327888,\"xhigh\":0.694656},\"4k\":{\"auto\":3.391848,\"high\":0.848016,\"low\":0.40824,\"max\":3.391848,\"medium\":0.700056,\"xhigh\":1.48392}},\"3:4\":{\"1k\":{\"auto\":1.04004,\"high\":0.260064,\"low\":0.121608,\"max\":1.04004,\"medium\":0.214704,\"xhigh\":0.46224},\"2k\":{\"auto\":1.920672,\"high\":0.480168,\"low\":0.224208,\"max\":1.920672,\"medium\":0.39636,\"xhigh\":0.853632},\"4k\":{\"auto\":3.8124,\"high\":0.953208,\"low\":0.445608,\"max\":3.8124,\"medium\":0.787104,\"xhigh\":1.69452}},\"4:3\":{\"1k\":{\"auto\":1.04004,\"high\":0.260064,\"low\":0.121608,\"max\":1.04004,\"medium\":0.214704,\"xhigh\":0.46224},\"2k\":{\"auto\":1.920672,\"high\":0.480168,\"low\":0.224208,\"max\":1.920672,\"medium\":0.39636,\"xhigh\":0.853632},\"4k\":{\"auto\":3.8124,\"high\":0.953208,\"low\":0.445608,\"max\":3.8124,\"medium\":0.787104,\"xhigh\":1.69452}},\"4:5\":{\"1k\":{\"auto\":1.321704,\"high\":0.32616,\"low\":0.157032,\"max\":1.321704,\"medium\":0.269568,\"xhigh\":0.583632},\"2k\":{\"auto\":2.89116,\"high\":0.713448,\"low\":0.342144,\"max\":2.89116,\"medium\":0.588816,\"xhigh\":1.276776},\"4k\":{\"auto\":4.105296,\"high\":1.01304,\"low\":0.485352,\"max\":4.105296,\"medium\":0.836136,\"xhigh\":1.812888}},\"5:4\":{\"1k\":{\"auto\":1.321704,\"high\":0.32616,\"low\":0.157032,\"max\":1.321704,\"medium\":0.269568,\"xhigh\":0.583632},\"2k\":{\"auto\":2.89116,\"high\":0.713448,\"low\":0.342144,\"max\":2.89116,\"medium\":0.588816,\"xhigh\":1.276776},\"4k\":{\"auto\":4.105296,\"high\":1.01304,\"low\":0.485352,\"max\":4.105296,\"medium\":0.836136,\"xhigh\":1.812888}},\"9:16\":{\"1k\":{\"auto\":0.931392,\"high\":0.232848,\"low\":0.108864,\"max\":0.931392,\"medium\":0.199584,\"xhigh\":0.414072},\"2k\":{\"auto\":1.2204,\"high\":0.305208,\"low\":0.14256,\"max\":1.2204,\"medium\":0.261792,\"xhigh\":0.542376},\"4k\":{\"auto\":2.881872,\"high\":0.720576,\"low\":0.336744,\"max\":2.881872,\"medium\":0.61668,\"xhigh\":1.28088}},\"9:21\":{\"1k\":{\"auto\":0.795312,\"high\":0.203688,\"low\":0.095256,\"max\":0.795312,\"medium\":0.160488,\"xhigh\":0.349272},\"2k\":{\"auto\":1.083456,\"high\":0.27756,\"low\":0.129816,\"max\":1.083456,\"medium\":0.21816,\"xhigh\":0.475632},\"4k\":{\"auto\":1.770336,\"high\":0.453384,\"low\":0.212328,\"max\":1.770336,\"medium\":0.3564,\"xhigh\":0.777168}}}}}',

    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-Image-2.6-Flare (按量token)"

# GPT-Image-2.6-Sunburst（与 Flare 单价一致，细节与编辑一致性更好）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('GPT-Image-2.6-Sunburst', 'gpt-image-2.6-sunburst', $SUPPLIER_ID, 'image', 0,
    '{\"inputPrice\":28.8,\"outputPrice\":172.8,\"imageInputPrice\":46.08,\"preDeductByResolution\":{\"1k\":1.517184,\"2k\":3.082752,\"4k\":5.123304},\"preDeductDefault\":1.517184,\"preDeductTable\":{\"fallback\":{\"1k\":1.517184,\"2k\":3.082752,\"4k\":5.123304},\"items\":{\"16:9\":{\"1k\":{\"auto\":0.931392,\"high\":0.232848,\"low\":0.108864,\"max\":0.931392,\"medium\":0.199584,\"xhigh\":0.414072},\"2k\":{\"auto\":1.2204,\"high\":0.305208,\"low\":0.14256,\"max\":1.2204,\"medium\":0.261792,\"xhigh\":0.542376},\"4k\":{\"auto\":2.881872,\"high\":0.720576,\"low\":0.336744,\"max\":2.881872,\"medium\":0.61668,\"xhigh\":1.28088}},\"1:1\":{\"1k\":{\"auto\":1.517184,\"high\":0.379296,\"low\":0.177984,\"max\":1.517184,\"medium\":0.312984,\"xhigh\":0.674352},\"2k\":{\"auto\":3.082752,\"high\":0.770688,\"low\":0.360288,\"max\":3.082752,\"medium\":0.635904,\"xhigh\":1.370088},\"4k\":{\"auto\":5.123304,\"high\":1.28088,\"low\":0.597888,\"max\":5.123304,\"medium\":1.057104,\"xhigh\":2.277072}},\"1:2\":{\"1k\":{\"auto\":1.01952,\"high\":0.25488,\"low\":0.11988,\"max\":1.01952,\"medium\":0.210384,\"xhigh\":0.453168},\"2k\":{\"auto\":1.396656,\"high\":0.349272,\"low\":0.163296,\"max\":1.396656,\"medium\":0.288792,\"xhigh\":0.620784},\"4k\":{\"auto\":2.332368,\"high\":0.5832,\"low\":0.27216,\"max\":2.332368,\"medium\":0.481248,\"xhigh\":1.036584}},\"1:3\":{\"1k\":{\"auto\":0.46224,\"high\":0.11556,\"low\":0.050976,\"max\":0.46224,\"medium\":0.095688,\"xhigh\":0.202392},\"2k\":{\"auto\":0.853632,\"high\":0.213408,\"low\":0.093528,\"max\":0.853632,\"medium\":0.176256,\"xhigh\":0.373464},\"4k\":{\"auto\":1.147176,\"high\":0.286848,\"low\":0.126144,\"max\":1.147176,\"medium\":0.236736,\"xhigh\":0.501984}},\"21:9\":{\"1k\":{\"auto\":0.795312,\"high\":0.203688,\"low\":0.095256,\"max\":0.795312,\"medium\":0.160488,\"xhigh\":0.349272},\"2k\":{\"auto\":1.083456,\"high\":0.27756,\"low\":0.129816,\"max\":1.083456,\"medium\":0.21816,\"xhigh\":0.475632},\"4k\":{\"auto\":1.770336,\"high\":0.453384,\"low\":0.212328,\"max\":1.770336,\"medium\":0.3564,\"xhigh\":0.777168}},\"2:1\":{\"1k\":{\"auto\":1.01952,\"high\":0.25488,\"low\":0.11988,\"max\":1.01952,\"medium\":0.210384,\"xhigh\":0.453168},\"2k\":{\"auto\":1.396656,\"high\":0.349272,\"low\":0.163296,\"max\":1.396656,\"medium\":0.288792,\"xhigh\":0.620784},\"4k\":{\"auto\":2.332368,\"high\":0.5832,\"low\":0.27216,\"max\":2.332368,\"medium\":0.481248,\"xhigh\":1.036584}},\"2:3\":{\"1k\":{\"auto\":1.185408,\"high\":0.296352,\"low\":0.143424,\"max\":1.185408,\"medium\":0.244512,\"xhigh\":0.531144},\"2k\":{\"auto\":1.587816,\"high\":0.397008,\"low\":0.191592,\"max\":1.587816,\"medium\":0.327888,\"xhigh\":0.694656},\"4k\":{\"auto\":3.391848,\"high\":0.848016,\"low\":0.40824,\"max\":3.391848,\"medium\":0.700056,\"xhigh\":1.48392}},\"3:1\":{\"1k\":{\"auto\":0.46224,\"high\":0.11556,\"low\":0.050976,\"max\":0.46224,\"medium\":0.095688,\"xhigh\":0.202392},\"2k\":{\"auto\":0.853632,\"high\":0.213408,\"low\":0.093528,\"max\":0.853632,\"medium\":0.176256,\"xhigh\":0.373464},\"4k\":{\"auto\":1.147176,\"high\":0.286848,\"low\":0.126144,\"max\":1.147176,\"medium\":0.236736,\"xhigh\":0.501984}},\"3:2\":{\"1k\":{\"auto\":1.185408,\"high\":0.296352,\"low\":0.143424,\"max\":1.185408,\"medium\":0.244512,\"xhigh\":0.531144},\"2k\":{\"auto\":1.587816,\"high\":0.397008,\"low\":0.191592,\"max\":1.587816,\"medium\":0.327888,\"xhigh\":0.694656},\"4k\":{\"auto\":3.391848,\"high\":0.848016,\"low\":0.40824,\"max\":3.391848,\"medium\":0.700056,\"xhigh\":1.48392}},\"3:4\":{\"1k\":{\"auto\":1.04004,\"high\":0.260064,\"low\":0.121608,\"max\":1.04004,\"medium\":0.214704,\"xhigh\":0.46224},\"2k\":{\"auto\":1.920672,\"high\":0.480168,\"low\":0.224208,\"max\":1.920672,\"medium\":0.39636,\"xhigh\":0.853632},\"4k\":{\"auto\":3.8124,\"high\":0.953208,\"low\":0.445608,\"max\":3.8124,\"medium\":0.787104,\"xhigh\":1.69452}},\"4:3\":{\"1k\":{\"auto\":1.04004,\"high\":0.260064,\"low\":0.121608,\"max\":1.04004,\"medium\":0.214704,\"xhigh\":0.46224},\"2k\":{\"auto\":1.920672,\"high\":0.480168,\"low\":0.224208,\"max\":1.920672,\"medium\":0.39636,\"xhigh\":0.853632},\"4k\":{\"auto\":3.8124,\"high\":0.953208,\"low\":0.445608,\"max\":3.8124,\"medium\":0.787104,\"xhigh\":1.69452}},\"4:5\":{\"1k\":{\"auto\":1.321704,\"high\":0.32616,\"low\":0.157032,\"max\":1.321704,\"medium\":0.269568,\"xhigh\":0.583632},\"2k\":{\"auto\":2.89116,\"high\":0.713448,\"low\":0.342144,\"max\":2.89116,\"medium\":0.588816,\"xhigh\":1.276776},\"4k\":{\"auto\":4.105296,\"high\":1.01304,\"low\":0.485352,\"max\":4.105296,\"medium\":0.836136,\"xhigh\":1.812888}},\"5:4\":{\"1k\":{\"auto\":1.321704,\"high\":0.32616,\"low\":0.157032,\"max\":1.321704,\"medium\":0.269568,\"xhigh\":0.583632},\"2k\":{\"auto\":2.89116,\"high\":0.713448,\"low\":0.342144,\"max\":2.89116,\"medium\":0.588816,\"xhigh\":1.276776},\"4k\":{\"auto\":4.105296,\"high\":1.01304,\"low\":0.485352,\"max\":4.105296,\"medium\":0.836136,\"xhigh\":1.812888}},\"9:16\":{\"1k\":{\"auto\":0.931392,\"high\":0.232848,\"low\":0.108864,\"max\":0.931392,\"medium\":0.199584,\"xhigh\":0.414072},\"2k\":{\"auto\":1.2204,\"high\":0.305208,\"low\":0.14256,\"max\":1.2204,\"medium\":0.261792,\"xhigh\":0.542376},\"4k\":{\"auto\":2.881872,\"high\":0.720576,\"low\":0.336744,\"max\":2.881872,\"medium\":0.61668,\"xhigh\":1.28088}},\"9:21\":{\"1k\":{\"auto\":0.795312,\"high\":0.203688,\"low\":0.095256,\"max\":0.795312,\"medium\":0.160488,\"xhigh\":0.349272},\"2k\":{\"auto\":1.083456,\"high\":0.27756,\"low\":0.129816,\"max\":1.083456,\"medium\":0.21816,\"xhigh\":0.475632},\"4k\":{\"auto\":1.770336,\"high\":0.453384,\"low\":0.212328,\"max\":1.770336,\"medium\":0.3564,\"xhigh\":0.777168}}}}}',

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

# ── 新增 LLM 模型（2026-12）────────────────────────────────────────────────────
# 计价口径：上游 effective_rates（已含分组折扣）× 7.2 元/百万 token，与 gpt-6.1 系列一致。
# ACT: name 必须与 codeName 一致——结算时缓存折扣按 name 查行，名字不一致会回落默认比例。
# ACT: token / cacheRead / cacheWrite 必须显式写入：token 是上下文上限，缓存比例直接参与计费。

# Gemini 4 Hydrogen（极速档）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, token, cacheRead, cacheWrite, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('gemini-4-hydrogen', 'gemini-4-hydrogen', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 8.64, 'outputPrice', 43.2),
    1048576, 0.05, NULL,
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Gemini 4 Hydrogen (¥8.64/百万输入 + ¥43.20/百万输出)"

# Gemini 4 Argon（标准档）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, token, cacheRead, cacheWrite, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('gemini-4-argon', 'gemini-4-argon', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 11.52, 'outputPrice', 57.6),
    1048576, 0.05, NULL,
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Gemini 4 Argon (¥11.52/百万输入 + ¥57.60/百万输出)"

# Gemini 4 Carbon（旗舰档）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, token, cacheRead, cacheWrite, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('gemini-4-carbon', 'gemini-4-carbon', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 23.04, 'outputPrice', 115.2),
    1048576, 0.05, NULL,
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Gemini 4 Carbon (¥23.04/百万输入 + ¥115.20/百万输出)"

# GPT-6.2-Sol（上游折后价×7.2；总输入超 272000 单价翻倍，用 tiers 表达阶梯）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, token, cacheRead, cacheWrite, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('gpt-6.2-sol', 'gpt-6.2-sol', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT(
      'inputPrice', 11.52, 'outputPrice', 57.6,
      'tiers', JSON_ARRAY(
        JSON_OBJECT('upToInputTokens', 272000, 'inputPrice', 11.52, 'outputPrice', 57.6),
        JSON_OBJECT('upToInputTokens', 922000, 'inputPrice', 23.04, 'outputPrice', 86.4))),
    922000, 0.05, 1.25,
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ GPT-6.2-Sol (¥11.52/百万输入 + ¥57.60/百万输出)"

# Claude-Sonnet-5.5（旗舰档）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, token, cacheRead, cacheWrite, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('claude-sonnet-5-5', 'claude-sonnet-5-5', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT('inputPrice', 11.52, 'outputPrice', 57.6),
    1000000, 0.05, 1.25,
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Claude Sonnet 5.5 (¥11.52/百万输入 + ¥57.60/百万输出)"

# Claude-Haiku-5.5（轻量档；总输入超 100000 单价翻倍，用 tiers 表达阶梯）
$MYSQL -e "INSERT INTO t_model
  (name, codeName, supplierId, type, billingType, billingData, token, cacheRead, cacheWrite, fuse, state, visible, disconnectStrategy, incrRate)
  VALUES
  ('claude-haiku-5-5', 'claude-haiku-5-5', $SUPPLIER_ID, 'text', 0,
    JSON_OBJECT(
      'inputPrice', 0.576, 'outputPrice', 2.88,
      'tiers', JSON_ARRAY(
        JSON_OBJECT('upToInputTokens', 100000, 'inputPrice', 0.576, 'outputPrice', 2.88),
        JSON_OBJECT('upToInputTokens', 1000000, 'inputPrice', 2.88, 'outputPrice', 14.4))),
    1000000, 0.1, 1.25,
    1, 1, 1, 'deductSent', 1);"
echo "  ✓ Claude Haiku 5.5 (¥0.576/百万输入 + ¥2.88/百万输出)"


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