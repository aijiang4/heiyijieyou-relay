import "@/core/loadEnv";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import path from "node:path";
import knexClient from "knex";

// ACT: 把官网插件市场（api.toonflow.net）的目录、插件包与封面同步到自建中转站的插件市场。
// 官网的插件文件托管在私有 TOS，接口返回的是带签名的一次性直链，因此必须现拉现存：
// 下载后转存到本站 public/plugin-files，市场里的 link/coverUrl 一律指向本站，避免链接过期。
// 用法一（可重复同步）：TOONFLOW_OFFICIAL_TOKEN=<官网控制台 token> NODE_ENV=prod ./node_modules/.bin/tsx scripts/syncOfficialPlugins.ts
// 用法二（一次性导入）：OFFICIAL_CATALOG_FILE=/tmp/official-plugIn.json NODE_ENV=prod ./node_modules/.bin/tsx scripts/syncOfficialPlugins.ts
//   该文件可以是官网 getPlugIn 的完整响应体、其中的 data，或直接是数组。
// ACT: 定时任务用上面两种方式之一即可；配合 systemd 单元使用见仓库 docs 目录说明。

const catalogFile = process.env.OFFICIAL_CATALOG_FILE?.trim();
const token = process.env.TOONFLOW_OFFICIAL_TOKEN?.trim();
// ACT: 试跑模式只下载与比对、不写库，用于人工核对后再正式同步。
const dryRun = process.env.PLUGIN_SYNC_DRY_RUN === "1";
if (!catalogFile && !token) {
  console.error("缺少环境变量 TOONFLOW_OFFICIAL_TOKEN 或 OFFICIAL_CATALOG_FILE");
  process.exit(1);
}

const officialApi = "https://api.toonflow.net/web/web/plugIn/getPlugIn";
const publicBase = (process.env.PLUGIN_PUBLIC_BASE?.trim() || "https://api.fcgjsm.com/plugin-files").replace(/\/+$/, "");
const filesDir = path.resolve("public/plugin-files");
const pageSize = 20;
// ACT: 增量同步用：记录上次同步到的上游文件哈希与素材 key，用来跳过没变化的文件。
const manifestPath = path.join(filesDir, ".upstream-manifest.json");

// 客户端安装插件时会校验文件名，命名不合规的插件直接跳过，避免同步进来装不上
const filePatterns: Record<string, RegExp> = {
  node: /^[a-z][a-zA-Z0-9]*\.umd\.js$/,
  ext: /^ext-[a-z][a-zA-Z0-9]*\.umd\.js$/,
  tool: /^[a-z][a-zA-Z0-9]*\.tool\.js$/,
  skill: /\.(md|zip|tar|tar\.gz|tgz)$/i,
  agent: /^[a-z][a-zA-Z0-9]*\.agent\.zip$/,
};

type OfficialPlugin = {
  id?: number;
  identifier?: string;
  name?: string;
  type?: string;
  state?: number;
  version?: string;
  desc?: string;
  supplier?: string;
  link?: string;
  fileName?: string;
  fileHash?: string;
  /** 官网发布时间（官网每次发新版本都会新建一条记录） */
  creationTime?: number;
  coverKey?: string | null;
  demoVideoKey?: string | null;
  coverUrl?: string;
  demoVideoUrl?: string;
  tags?: { text: string; color: string }[];
};

type ManifestEntry = { upstreamHash?: string | null; size?: number | null; coverKey?: string | null; demoVideoKey?: string | null };

// ACT: 官网 token 是 30 天左右的 JWT，过期后同步会 401。这里提前解出 exp，过期就直接报清楚原因，
// 临近过期也提醒一次，免得定时任务悄悄失败半个月才发现。
function tokenExpiry(value: string): number | null {
  try {
    const part = value.split(".")[1];
    if (!part) return null;
    const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const payload = JSON.parse(json) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

async function fetchCatalog() {
  const list: OfficialPlugin[] = [];
  let page = 1;
  for (;;) {
    const response = await fetch(officialApi, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ page, limit: pageSize, type: "all" }),
    });
    if (response.status === 401 || response.status === 403) {
      throw new Error(`官网目录接口拒绝访问 HTTP ${response.status}，请检查 TOONFLOW_OFFICIAL_TOKEN 是否过期`);
    }
    const body = (await response.json()) as { code?: number; data?: { list?: OfficialPlugin[]; total?: number }; message?: string };
    if (body.code !== 200) throw new Error(`官网目录接口返回 ${body.code} ${body.message ?? ""}`);
    const items = Array.isArray(body.data?.list) ? body.data.list : [];
    list.push(...items);
    const total = Number(body.data?.total ?? list.length);
    console.log(`已拉取第 ${page} 页，共 ${list.length}/${total} 条`);
    if (!items.length || list.length >= total) break;
    page += 1;
  }
  return list;
}

// 从本地 JSON 文件读目录：兼容完整响应体、data 对象或直接数组
async function readCatalogFromFile(file: string) {
  const raw = await fs.readFile(file, "utf8");
  const parsed = JSON.parse(raw) as { data?: { list?: OfficialPlugin[] }; list?: OfficialPlugin[] };
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.list) ? parsed.list : Array.isArray(parsed.data?.list) ? parsed.data.list : [];
  if (!list.length) throw new Error(`${file} 里没有找到插件列表`);
  console.log(`已从 ${file} 读取 ${list.length} 条目录`);
  return list;
}

async function download(url: string, dest: string) {
  const response = await fetch(url, { headers: { Accept: "*/*" } });
  if (!response.ok) throw new Error(`下载失败 HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error("下载内容为空");
  // ACT: 先写临时文件再改名。定时任务每天都会跑，下载中断时不能把能用的旧文件换成半截文件。
  const temp = `${dest}.download`;
  await fs.writeFile(temp, bytes);
  await fs.rename(temp, dest);
  return bytes.length;
}

// ACT: 官网 fileHash 就是插件文件的 sha256，和本地文件算出来的一致时可确认内容没变。
async function sha256File(file: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

async function readManifest(): Promise<Record<string, ManifestEntry>> {
  try {
    const parsed = JSON.parse(await fs.readFile(manifestPath, "utf8")) as Record<string, ManifestEntry>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const normalize = (value: unknown) => (value === undefined || value === null ? "" : String(value));

async function main() {
  await fs.mkdir(filesDir, { recursive: true });
  const manifest = await readManifest();

  const knex = knexClient({
    client: "mysql2",
    connection: {
      host: process.env.MYSQL_HOST as string,
      port: Number(process.env.MYSQL_PORT),
      user: process.env.MYSQL_USER as string,
      password: process.env.MYSQL_PASSWORD as string,
      database: process.env.MYSQL_DATABASE as string,
    },
  });

  if (!catalogFile && token) {
    const exp = tokenExpiry(token);
    if (exp) {
      const days = (exp * 1000 - Date.now()) / 86400000;
      if (days <= 0) {
        throw new Error(`官网 token 已于 ${new Date(exp * 1000).toISOString()} 过期，请更新 TOONFLOW_OFFICIAL_TOKEN`);
      }
      if (days < 7) console.warn(`官网 token 还剩 ${days.toFixed(1)} 天过期（${new Date(exp * 1000).toISOString()}），请尽快更换`);
    }
  }

  const catalog = catalogFile ? await readCatalogFromFile(catalogFile) : await fetchCatalog();
  const usedFileNames = new Set<string>();
  let imported = 0;
  let updated = 0;
  let unchanged = 0;
  let reused = 0;
  let failed = 0;
  let skipped = 0;

  for (const item of catalog) {
    const type = String(item.type ?? "");
    const identifier = String(item.identifier ?? "").trim();
    const name = String(item.name ?? "").trim() || identifier;
    const fileName = String(item.fileName ?? "").trim();
    const pattern = filePatterns[type];

    if (!identifier || !pattern) {
      console.warn(`跳过 ${name}：类型 ${type} 不支持`);
      skipped += 1;
      continue;
    }
    if (Number(item.state ?? 1) !== 1) {
      console.warn(`跳过 ${name}：官网状态 ${item.state}（未上架）`);
      skipped += 1;
      continue;
    }
    if (!item.link || !fileName) {
      console.warn(`跳过 ${name}：官网未提供下载地址`);
      skipped += 1;
      continue;
    }
    if (!pattern.test(fileName)) {
      console.warn(`跳过 ${name}：文件名 ${fileName} 不符合 ${type} 命名规范`);
      skipped += 1;
      continue;
    }
    if (usedFileNames.has(fileName)) {
      console.warn(`跳过 ${name}：文件名 ${fileName} 与其它插件重复`);
      skipped += 1;
      continue;
    }
    usedFileNames.add(fileName);

    const filePath = path.join(filesDir, fileName);
    const upstreamHash = typeof item.fileHash === "string" ? item.fileHash.trim() : "";
    const known = manifest[fileName];
    const localStat = await fs.stat(filePath).catch(() => null);
    // ACT: 增量判断分两路。上游 fileHash 对老插件并不是文件 sha256（实测 32 个里只有 12 个对得上），
    // 所以主判据是「上游 fileHash 与上次同步记录一致且本地文件大小没变」，
    // 另一路是直接比对 sha256，命中说明内容确实一模一样。
    let fileReused = false;
    if (localStat) {
      if (upstreamHash && known && known.upstreamHash === upstreamHash && known.size === localStat.size) {
        fileReused = true;
      } else if (upstreamHash && (await sha256File(filePath)) === upstreamHash) {
        fileReused = true;
      }
    }
    if (fileReused) {
      reused += 1;
      console.log(`内容未变化，跳过下载 ${fileName}`);
    }
    if (!fileReused) {
      try {
        await download(item.link, filePath);
        const size = (await fs.stat(filePath)).size;
        console.log(`已下载 ${fileName}（${(size / 1024).toFixed(1)} KB）`);
      } catch (error) {
        // ACT: 单个插件下载失败不能中断整轮同步，也不写库，保留旧行继续用。
        console.error(`下载失败，跳过 ${name}：${(error as Error).message}`);
        failed += 1;
        continue;
      }
    }

    let coverUrl: string | null = null;
    if (item.coverUrl) {
      const extension = path.extname(new URL(item.coverUrl).pathname) || ".png";
      const coverName = `${fileName.replace(/\.[^.]+$/, "")}-cover${extension}`;
      const coverPath = path.join(filesDir, coverName);
      const coverUnchanged = known && known.coverKey === (item.coverKey ?? null) && (await fs.stat(coverPath).catch(() => null));
      if (coverUnchanged) {
        coverUrl = `${publicBase}/${coverName}`;
        console.log(`封面已一致，跳过下载 ${coverName}`);
      } else {
        try {
          await download(item.coverUrl, coverPath);
          coverUrl = `${publicBase}/${coverName}`;
          console.log(`已下载封面 ${coverName}`);
        } catch (error) {
          console.warn(`封面下载失败 ${name}：${(error as Error).message}`);
        }
      }
    }

    let demoVideoUrl: string | null = null;
    if (item.demoVideoUrl) {
      const extension = path.extname(new URL(item.demoVideoUrl).pathname) || ".mp4";
      const videoName = `${fileName.replace(/\.[^.]+$/, "")}-demo${extension}`;
      const videoPath = path.join(filesDir, videoName);
      const demoUnchanged = known && known.demoVideoKey === (item.demoVideoKey ?? null) && (await fs.stat(videoPath).catch(() => null));
      if (demoUnchanged) {
        demoVideoUrl = `${publicBase}/${videoName}`;
        console.log(`演示视频已一致，跳过下载 ${videoName}`);
      } else {
        try {
          await download(item.demoVideoUrl, videoPath);
          demoVideoUrl = `${publicBase}/${videoName}`;
          console.log(`已下载演示视频 ${videoName}`);
        } catch (error) {
          console.warn(`演示视频下载失败 ${name}：${(error as Error).message}`);
        }
      }
    }

    const now = Date.now();
    const existing = await knex("t_plugin").where({ type, identifier }).first();
    // ACT: 官网每次发新版本都会新建一条记录，它的 creationTime 就是官网的发布时刻。
    // 用它当 updateTime，市场按更新时间倒序就能把新上架/新版本的插件顶到第一页。
    const publishTime = typeof item.creationTime === "number" ? item.creationTime : null;
    const row = {
      identifier,
      name,
      type,
      // ACT: 官网版本号可能带 v 前缀，客户端按 SemVer 比较，去掉前缀更稳妥。
      version: item.version ? String(item.version).trim().replace(/^v/i, "") : null,
      desc: item.desc ? String(item.desc) : null,
      supplier: item.supplier ? String(item.supplier) : null,
      link: `${publicBase}/${fileName}`,
      fileName,
      coverUrl,
      demoVideoUrl,
      tags: Array.isArray(item.tags) && item.tags.length ? JSON.stringify(item.tags) : null,
      state: 1,
      source: "official",
      updateTime: publishTime ?? now,
    };
    const fields = ["identifier", "name", "type", "version", "desc", "supplier", "link", "fileName", "coverUrl", "demoVideoUrl", "tags", "state", "updateTime"];
    const same = Boolean(existing) && fields.every(field => normalize(existing[field]) === normalize(row[field as keyof typeof row]));
    if (same) {
      unchanged += 1;
      console.log(`无变化，跳过写入 ${name}`);
    } else if (dryRun) {
      console.log(`试跑模式：将会${existing ? "更新" : "写入"} ${name}`);
    } else if (existing) {
      await knex("t_plugin").where("id", existing.id).update(row);
      updated += 1;
      console.log(`已更新 ${name}（id=${existing.id}）`);
    } else {
      const [id] = await knex("t_plugin").insert({ ...row, creationTime: now });
      imported += 1;
      console.log(`已写入 ${name}（id=${id}）`);
    }

    manifest[fileName] = {
      upstreamHash: upstreamHash || null,
      size: (await fs.stat(filePath).catch(() => null))?.size ?? null,
      coverKey: item.coverKey ?? null,
      demoVideoKey: item.demoVideoKey ?? null,
    };
    // ACT: 每处理完一个插件就落一次 manifest，中途异常退出也不会丢掉已完成的增量记录。
    if (!dryRun) await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  }

  // ACT: 本地有、官网已经没有了的插件只提示不自动下架，避免官网列表临时不完整时误伤用户能装的插件。
  const catalogKeys = new Set(catalog.map(item => `${String(item.type ?? "")}|${String(item.identifier ?? "").trim()}`));
  const officialRows = await knex("t_plugin").where({ source: "official" }).select("id", "identifier", "name", "type");
  for (const row of officialRows) {
    if (!catalogKeys.has(`${row.type}|${String(row.identifier ?? "").trim()}`)) {
      console.log(`提示：本地存在但官网已无：${row.name}（${row.type}/${row.identifier}），确认后手工把 state 置 0`);
    }
  }

  if (!dryRun) await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  const summary = { imported, updated, unchanged, reused, failed, skipped, total: catalog.length, dryRun };
  console.log(`同步完成：导入 ${imported}，更新 ${updated}，无变化 ${unchanged}，跳过下载 ${reused}，下载失败 ${failed}，跳过 ${skipped}`);
  console.log(`SYNC_SUMMARY ${JSON.stringify(summary)}`);
  await knex.destroy();
}

await main();
process.exit(0);
