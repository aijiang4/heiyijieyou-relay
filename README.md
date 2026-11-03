# 何以解忧 中转站服务端

`api.fcgjsm.com` 的服务端代码：**server_api**（业务 API 与供应商调度）、**serve_api_mq**（消息队列任务回调）、**api_admin**（管理后台前端）、**api_server_admin**（后台服务端）、**api_web**（用户门户前端）。

## ⚠️ 仓库含生产凭据

本仓库**原样保留了生产环境的密钥与口令**，包括供应商 API Key、数据库口令、OSS / 短信 / 支付 / 对象存储等凭据。这是为了保证从仓库拉下来的代码可直接部署、不需要二次填值。

**因此本仓库必须保持私有。** 一旦转公开或凭据外泄，需要立即轮换下列凭据：

| 凭据 | 位置 |
| --- | --- |
| APIMart Key | `api_server_admin/src/utils/supplierCode/apimart.ts` |
| MiniMax 官方 Key | `api_server_admin/src/utils/supplierCode/minimax-official.ts` |
| MiniMax Key（语音路由） | `server_api/src/routes/v1/voice_clone.ts`、`voice_design.ts`、`t2a_v2.ts` |
| 秘塔 Key | `api_server_admin/src/utils/supplierCode/install-metaso.sh` |
| 数据库口令 | `api_server_admin/src/utils/supplierCode/install-apimart.sh`、`install-metaso.sh`；`server_api/src/routes/voice.ts`、`server_api/src/routes/voice/admin.ts`、`list.ts` |
| 环境变量凭据 | `server_api/env/.env.prod`、`api_server_admin/env/.env.prod`、`serve_api_mq/env/.env.prod` |

轮换方式见下文「凭据轮换」。

## 部署

### 前置

- **Node.js 24**（服务端运行时，生产服务器上位于 `/opt/node24/bin`，实测 v24.15.0）
- **pnpm 10**（各包 `packageManager` 字段声明 `pnpm@10.33.0`）
- **MySQL 5.7+**、**Redis**、**RabbitMQ**（消息队列任务回调链路）
- systemd 单元：`tf-server-api`、`tf-api-mq`、`tf-api-admin`
- 生产用 `tsx` 直接运行 TypeScript 源码（依赖 `tsx` 已在 `devDependencies` 中），无需预编译

### 安装与启动

```sh
# 每个包独立安装依赖
cd server_api && pnpm install --frozen-lockfile
cd ../serve_api_mq && pnpm install --frozen-lockfile
cd ../api_admin && pnpm install --frozen-lockfile
cd ../api_server_admin && pnpm install --frozen-lockfile
cd ../api_web && pnpm install --frozen-lockfile

# 构建前端（Vite，产物在 dist/，由 public_root 软链对外）
cd ../api_web && pnpm build
cd ../api_admin && pnpm build

# 启动服务端（生产环境用 tsx 直跑 TS 源码，无需预编译）
cd ../server_api && NODE_ENV=prod node_modules/.bin/tsx src/app.ts
cd ../serve_api_mq && NODE_ENV=prod node_modules/.bin/tsx src/app.ts
cd ../api_server_admin && NODE_ENV=prod node_modules/.bin/tsx src/app.ts
```

生产环境由 systemd 托管三个单元，实际 `ExecStart` 均为 `node_modules/.bin/tsx src/app.ts`，`NODE_ENV=prod`，`WorkingDirectory` 为对应包目录：

| 单元 | 对应包 | 作用 |
| --- | --- | --- |
| `tf-server-api` | `server_api` | 业务 API：聊天、余额、价格、媒体生成与结算 |
| `tf-api-mq` | `serve_api_mq` | RabbitMQ 消费端：轮询上游任务、回写结算与回调 |
| `tf-api-admin` | `api_server_admin` | 管理后台服务端 |

```sh
systemctl cat tf-server-api
systemctl restart tf-server-api
```

各包可用的脚本：

| 包 | 开发 | 生产 | 构建 | 类型检查 |
| --- | --- | --- | --- | --- |
| `server_api` | `pnpm dev` | `pnpm prod` | `pnpm build` | `pnpm lint` |
| `serve_api_mq` | `pnpm dev` | `pnpm prod` | `pnpm build` | `pnpm lint` |
| `api_server_admin` | `pnpm dev` | `pnpm prod` | `pnpm build` | `pnpm lint` |
| `api_web` | `pnpm dev` | — | `pnpm build` | `pnpm type-check` |
| `api_admin` | `pnpm dev` | `pnpm prod` | `pnpm build` | `pnpm type-check` |

> `pnpm prod` 用的是 nodemon + tsx watch，只适合开发调试；生产由 systemd 直接跑 `tsx src/app.ts`。

### 环境变量

各包的 `.env.prod` 已随代码入库（`server_api/env/`、`api_server_admin/env/`、`serve_api_mq/env/`）。`api_web` 与 `api_admin` 使用 Vite 变量（`VITE_BASE_URL`、`VITE_TYPE`）。

密钥类变量：`MYSQL_*`、`REDIS_*`、`RABBITMQ_URL`、`OSS_*`、`TENCENT_*`、`VOLC_*`、`SMTP_*`、`USER_TOKEN_SECRET`、`ADMIN_TOKEN_SECRET`、`KEY_SALT`、`PRIVATE_KEY`。

## 目录结构

```text
server_api/        业务 API、供应商调度、媒体生成与结算、回调处理
  src/routes/v1/   对外接口（聊天、余额、价格、图片、视频、语音、TTS）
  src/routes/web/  门户接口（充值、插件、供应商管理、用量统计）
  src/templates/   下发给客户端的供应商模板（账号通道）
  src/utils/       数据库、对象存储、鉴权等基础设施
  env/             生产与开发环境变量
serve_api_mq/      RabbitMQ 消费端：轮询上游任务、回写结算与回调
api_admin/         管理后台前端（Vue + Vite）
api_server_admin/  管理后台服务端（供应商脚本、OSS、账号体系）
api_web/           用户门户前端（Vue + Vite）
```

## 计费结算口径

图片模型的「按次计费」里，`fixedPrice` 是**每张图**的价格，实际扣费按**上游真实产出的图片张数**结算：

- **预扣费**（`advancePrice`）：按请求参数 `n` 预扣（`n` 在 `metadata` 内也兼容），任务完成时多退少补。
- **实扣费**（`settleActualPrice`）：解析回调体里的上游响应取张数。回调体形状是 `{ taskICode, instanceId, output, extractUrl }`，图片数组在 `output` **内部**，各供应商层级不同——线上为 `output.data.result.images[]`，同时兼容 OpenAI 风格 `data[]`、`b64_json`、`content[]`、裸 url 数组等形状。解析逻辑集中在 `server_api/src/utils/priceProcess/imageCount.ts`。
- **兜底**：解析不到张数时按 **1 张**计费并打 warn 日志。**不要**回退成按 5 张结算——那会造成静默多扣。

> 历史教训：早期实现用 lodash 的 `_.get` 只查回调体顶层的 `data/images/content`，而 `_.get` 不会穿透 `output`，永远取不到数组、落进硬编码的 5 张兜底，导致 1 张图被按 5 张实扣（¥0.17 → ¥0.85）。

## 供应商脚本

`api_server_admin/src/utils/supplierCode/` 下每个供应商一份脚本，由后台维护并写入 `t_supplier` 表（字段 `code`）。`install-apimart.sh`、`install-metaso.sh` 是把脚本与供应商记录写入数据库的安装脚本，内含数据库连接信息，**执行前请确认目标库**。

上游供应商脚本在运行时经 `transform()` 编译并放入 vm2 沙箱执行，因此脚本里可以写完整业务逻辑。

## 凭据轮换

1. 数据库口令：`t_supplier` 表与 `server_api/src/routes/voice*/` 中的 fallback 需同步更新；`env/.env.prod` 的 `MYSQL_PASSWORD` 也要改。
2. 供应商 Key：改 `supplierCode/` 下的脚本，同时更新 `t_supplier.code`（`install-*.sh` 可整份重跑以对齐）。
3. 语音 Key：`server_api/src/routes/v1/voice_*.ts`、`t2a_v2.ts` 的 `MINIMAX_API_KEY` 常量。
4. 环境变量类：`env/.env.prod` 内对应字段，改后重启对应 systemd 单元。

> 注意：数据库口令在 `server_api/src/routes/voice.ts`、`voice/admin.ts`、`voice/list.ts` 里是 `process.env.MYSQL_PASSWORD ?? "<硬编码>"` 的形式——环境变量缺失时会静默回退到硬编码值。轮换时两处都要改，否则会以为已轮换、实际仍在用旧口令。

## 与客户端仓库的关系

客户端（桌面应用与 Web 前端）在独立仓库 `aijiang4/heiyijieyou`。客户端通过本中转站的 `/v1/*` 接口调用模型与媒体能力，账号通道的供应商模板由本仓库的 `server_api/src/templates/account/` 下发。
