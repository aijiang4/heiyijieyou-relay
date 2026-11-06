# 插件市场自动同步（官网 → 自建中转站）

中转站的插件市场是**自建快照**，不是实时代理：官网（`api.toonflow.net`）新上架的插件不会自动出现，
需要由定时任务把官网目录、插件包与封面拉下来，同步进 `t_plugin` 表。

## 定时任务

| 项 | 值 |
|---|---|
| systemd 服务 | `tf-plugin-sync.service` |
| systemd 定时器 | `tf-plugin-sync.timer` |
| 执行时间 | 每天 **04:05（Asia/Shanghai）**，另加 0–10 分钟随机延迟 |
| 工作目录 | `/www/wwwroot/api.fcgjsm.com/packages/server_api` |
| 脚本 | `server_api/scripts/syncOfficialPlugins.ts` |
| 官网 token | `/etc/tf-plugin-sync.env`（`root:root` `600`，**不在仓库里**） |
| 日志 | `/var/log/tf-plugin-sync.log`（另有 journald 记录） |

服务器系统时区是 UTC，unit 里写的是 `OnCalendar=*-*-* 04:05:00 Asia/Shanghai`，所以是北京时间凌晨 4 点。

## 怎么查

```bash
# 最近一次运行的结果（最后一行是机器可读摘要）
tail -40 /var/log/tf-plugin-sync.log

# 只看同步摘要
grep 'SYNC_SUMMARY' /var/log/tf-plugin-sync.log | tail -5

# systemd 视角：成功/失败、退出码
systemctl status tf-plugin-sync.service
journalctl -u tf-plugin-sync.service -n 50 --no-pager

# 下次什么时候跑
systemctl list-timers tf-plugin-sync.timer --no-pager
```

摘要行形如：

```
SYNC_SUMMARY {"imported":0,"updated":0,"unchanged":31,"reused":31,"failed":0,"skipped":1,"total":32,"dryRun":false}
```

- `imported` 新写入、`updated` 更新、`unchanged` 无变化、`reused` 跳过下载的文件数、
  `failed` 下载失败、`skipped` 因不合规/未上架被跳过的条目数。

## 手动触发一次

```bash
systemctl start tf-plugin-sync.service
tail -5 /var/log/tf-plugin-sync.log
```

也可以只比对不写库（试跑）：

```bash
cd /www/wwwroot/api.fcgjsm.com/packages/server_api
PLUGIN_SYNC_DRY_RUN=1 NODE_ENV=prod ./node_modules/.bin/tsx scripts/syncOfficialPlugins.ts
```

## 换官网 token（必看）

官网 token 是 30 天左右的 JWT，**过期后官网目录接口会返回 401，同步全部失败**。
当前这份 token **2026-11-29 13:43 过期**。换 token 的步骤：

1. 浏览器登录官网控制台（`api.toonflow.net/console/plugIn`），从请求头里取 `Authorization: Bearer ...`；
2. 覆盖服务器上的文件（注意别带 BOM、不要多余空格）：

```bash
cat > /etc/tf-plugin-sync.env <<'EOF'
# 官网插件市场同步用的上游控制台 token（JWT，约 30 天有效）。
TOONFLOW_OFFICIAL_TOKEN=<新的 token>
EOF
chown root:root /etc/tf-plugin-sync.env
chmod 600 /etc/tf-plugin-sync.env
```

3. 手动跑一次验证：`systemctl start tf-plugin-sync.service && tail -5 /var/log/tf-plugin-sync.log`。
   定时器不需要重启。

脚本在开跑前会先解 JWT 的 `exp`：已过期直接报错退出；剩不到 7 天会在日志里打印
「官网 token 还剩 N 天过期」的警告。**建议每周扫一眼日志里的这条警告。**

上游登录强制图形验证码，所以没有自动续期，必须手动换 token。

## 市场列表排序：最近发布的排前面

`server_api/src/routes/web/plugIn/getPlugIn.ts` 按 `t_plugin.updateTime DESC, id ASC` 排序，
所以**新上架和新版本的插件会顶到第一页**，用户不用翻到第二页才能看到更新。

`t_plugin.updateTime` 存的是**官网的发布时间**（官网每次发新版本都会新建一条记录，其 `creationTime`
就是发布时刻），不是「我们同步时写库的时刻」。这一点很关键：早先把它当成本地写入时间时，
一次全量同步会在几十秒内把全部行写成同一批时间戳，排序就完全失去意义。
同步脚本只在 `updateTime` 等字段真的变化时才写库，所以没变化的插件顺序是稳定的。

## 增量逻辑

每次同步只下载**真正变化**的文件：

- 官网返回的 `fileHash` 会记进 `public/plugin-files/.upstream-manifest.json`（连同本地文件大小）；
- 下次同步时，若官网 `fileHash` 与上次记录一致、且本地文件大小没变 → 跳过下载；
- 另一路判据是直接比对本地文件的 sha256 与官网 `fileHash`，命中即跳过；
- 封面和演示视频按官网的 `coverKey` / `demoVideoKey` 判断是否变化。

⚠️ **官网 `fileHash` 不总是文件本身的 sha256**：实测 32 个插件里只有 12 个对得上（2026-11-02 那批老
skill 包都对不上，新上传的能对上）。所以主判据是「官网 `fileHash` 与上次记录一致 + 本地大小没变」，
而不是拿 `fileHash` 当内容哈希用。

下载先写 `.download` 临时文件再改名，下载中断不会把能用的旧文件换成半截文件。

## 已知的取舍

- **官网把 ComfyUI 插件的文件名改成了 `ComfyUI本地工作流.umd.js`（首字母大写 + 中文）**，
  客户端安装时强制校验 `^[a-z][a-zA-Z0-9]*\.umd\.js$`（`apps/server/src/utils/plugins/install.ts`），
  所以这个文件谁都装不上。同步脚本会跳过它，市场继续供应可用的旧版 `comfyuiNode.umd.js`（v0.10.7）。
  等官网改成合规文件名后会自动跟上。
- 官网条目被删除时脚本**只提示、不自动下架**（日志里「本地存在但官网已无」），避免官网列表临时不完整时
  误伤用户能装的插件；确认后手工把 `t_plugin.state` 置 0 即可。
- 单个插件下载失败不会中断整轮同步，该条会跳过并且**不写库**，保留旧行继续对外服务。
