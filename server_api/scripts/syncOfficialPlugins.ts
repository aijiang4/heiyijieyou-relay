import "@/core/loadEnv";
import fs from "node:fs/promises";
import path from "node:path";
import knexClient from "knex";

// ACT: 把官网插件市场（api.toonflow.net）的目录、插件包与封面同步到自建中转站的插件市场。
// 官网的插件文件托管在私有 TOS，接口返回的是带签名的一次性直链，因此必须现拉现存：
// 下载后转存到本站 public/plugin-files，市场里的 link/coverUrl 一律指向本站，避免链接过期。
// 用法一（可重复同步）：TOONFLOW_OFFICIAL_TOKEN=<官网控制台 token> NODE_ENV=prod ./node_modules/.bin/tsx scripts/syncOfficialPlugins.ts
// 用法二（一次性导入）：OFFICIAL_CATALOG_FILE=/tmp/official-plugIn.json NODE_ENV=prod ./node_modules/.bin/tsx scripts/syncOfficialPlugins.ts
//   该文件可以是官网 getPlugIn 的完整响应体、其中的 data，或直接是数组。

const catalogFile = process.env.OFFICIAL_CATALOG_FILE?.trim();
const token = process.env.TOONFLOW_OFFICIAL_TOKEN?.trim();
if (!catalogFile && !token) {
  console.error("缺少环境变量 TOONFLOW_OFFICIAL_TOKEN 或 OFFICIAL_CATALOG_FILE");
  process.exit(1);
}

const officialApi = "https://api.toonflow.net/web/web/plugIn/getPlugIn";
const publicBase = (process.env.PLUGIN_PUBLIC_BASE?.trim() || "https://api.fcgjsm.com/plugin-files").replace(/\/+$/, "");
const filesDir = path.resolve("public/plugin-files");
const pageSize = 20;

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
  coverUrl?: string;
  demoVideoUrl?: string;
  tags?: { text: string; color: string }[];
};

async function fetchCatalog() {
  const list: OfficialPlugin[] = [];
  let page = 1;
  for (;;) {
    const response = await fetch(officialApi, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ page, limit: pageSize, type: "all" }),
    });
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
  await fs.writeFile(dest, bytes);
  return bytes.length;
}

async function main() {
  await fs.mkdir(filesDir, { recursive: true });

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

  const catalog = catalogFile ? await readCatalogFromFile(catalogFile) : await fetchCatalog();
  const usedFileNames = new Set<string>();
  let imported = 0;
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
    await download(item.link, filePath);
    const size = (await fs.stat(filePath)).size;
    console.log(`已下载 ${fileName}（${(size / 1024).toFixed(1)} KB）`);

    let coverUrl: string | null = null;
    if (item.coverUrl) {
      const extension = path.extname(new URL(item.coverUrl).pathname) || ".png";
      const coverName = `${fileName.replace(/\.[^.]+$/, "")}-cover${extension}`;
      try {
        await download(item.coverUrl, path.join(filesDir, coverName));
        coverUrl = `${publicBase}/${coverName}`;
        console.log(`已下载封面 ${coverName}`);
      } catch (error) {
        console.warn(`封面下载失败 ${name}：${(error as Error).message}`);
      }
    }

    let demoVideoUrl: string | null = null;
    if (item.demoVideoUrl) {
      const extension = path.extname(new URL(item.demoVideoUrl).pathname) || ".mp4";
      const videoName = `${fileName.replace(/\.[^.]+$/, "")}-demo${extension}`;
      try {
        await download(item.demoVideoUrl, path.join(filesDir, videoName));
        demoVideoUrl = `${publicBase}/${videoName}`;
        console.log(`已下载演示视频 ${videoName}`);
      } catch (error) {
        console.warn(`演示视频下载失败 ${name}：${(error as Error).message}`);
      }
    }

    const now = Date.now();
    const existing = await knex("t_plugin").where({ type, identifier }).select("id").first();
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
      updateTime: now,
    };
    if (existing) {
      await knex("t_plugin").where("id", existing.id).update(row);
      console.log(`已更新 ${name}（id=${existing.id}）`);
    } else {
      const [id] = await knex("t_plugin").insert({ ...row, creationTime: now });
      console.log(`已写入 ${name}（id=${id}）`);
    }
    imported += 1;
  }

  console.log(`同步完成：导入 ${imported} 个，跳过 ${skipped} 个`);
  await knex.destroy();
}

await main();
process.exit(0);
