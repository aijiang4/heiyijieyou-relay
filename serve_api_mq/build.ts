import esbuild from "esbuild";
import chalk from "chalk";
import { rm } from "node:fs/promises";
import { createWriteStream, statSync } from "node:fs";
import archiver from "archiver";
import readline from "node:readline/promises";
import path from "node:path";
import fs from "fs";

const outdir = "build";

const buildConfig: esbuild.BuildOptions = {
  entryPoints: ["src/app.ts"],
  bundle: true,
  minify: false,
  format: "esm",
  outfile: `${outdir}/app.js`,
  allowOverwrite: true,
  platform: "node",
  target: "esnext",
  tsconfig: "./tsconfig.json",
  alias: {
    "@": "./src",
  },
};

const pm2FileName = "run.json";
const pm2Config = {
  apps: [
    {
      name: "taskmq",
      script: "./app.js",
      instances: "6",
      exec_mode: "cluster",
      max_memory_restart: "2G",
      env: {
        NODE_ENV: "prod",
      },
    },
  ],
};

const pkg = JSON.parse(fs.readFileSync("./package.json", "utf-8"));
const allDeps = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});
let shouldClear = false;
try {
  const answer = await rl.question(chalk.yellow(`是否清空输出目录 "${outdir}"? (Y/N): `));
  shouldClear = /^y(?:es)?$/i.test(answer.trim());
} finally {
  rl.close();
}

if (shouldClear) {
  await rm(outdir, { recursive: true, force: true });
  console.log(chalk.redBright(`已清空 ${outdir} 目录。\n`));
} else {
  console.log(chalk.gray(`未清空 ${outdir} 目录。\n`));
}

const start = performance.now();
const end = performance.now();
esbuild
  .build({
    ...buildConfig,
    external: [...allDeps, "./src/buildRoute", "src/buildRoute"],
  })
  .then(() => {
    const duration = end - start;
    let msg = `🎉 构建成功!\n`;
    msg += `构建耗时: ${duration.toFixed(2)} ms`;
    console.log(msg + "\n");
    copyFiles();
    askCompress();
  })
  .catch((err) => {
    console.log(err);
    console.log(chalk.redBright("构建失败!"));
    process.exit(1);
  });

async function copyFiles() {
  const pkg = JSON.parse(fs.readFileSync("./package.json", "utf-8"));
  const packageJson = {
    type: "module",
    scripts: { test: "node app.js" },
    devDependencies: pkg.devDependencies,
    dependencies: pkg.dependencies,
  };
  fs.writeFileSync("./build/package.json", JSON.stringify(packageJson, null, 2));
  fs.writeFileSync(`./build/${pm2FileName}`, JSON.stringify(pm2Config, null, 2));
  // 复制 env 文件夹
  const envSrc = "./env";
  const envDest = "./build/env";
  if (fs.existsSync(envSrc) && fs.lstatSync(envSrc).isDirectory()) {
    fs.cpSync(envSrc, envDest, { recursive: true });
    console.log("env 文件夹已复制到 build/env");
  }
}

async function askCompress() {
  const rl2 = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  async function question(query: string) {
    return rl2.question(query);
  }

  try {
    const answer = await question(chalk.yellow(`是否将 "${outdir}" 目录下所有内容压缩为 zip 包? (Y/N): `));
    if (/^y(?:es)?$/i.test(answer.trim())) {
      let zipName = "";
      while (true) {
        zipName = (await question(chalk.yellow(`请输入压缩包文件名: `))).trim();
        if (!zipName) {
          console.log(chalk.red("文件名不能为空，请重新输入。"));
          continue;
        }
        break;
      }

      const zipPath = path.join(outdir, zipName + ".zip");

      const zipStart = performance.now();
      await compressDirContentToZip(outdir, zipPath);
      const zipEnd = performance.now();
      const zipDuration = zipEnd - zipStart;

      // 获取并打印压缩包大小
      const { size } = statSync(zipPath);
      const sizeKB = (size / 1024).toFixed(2);

      console.log(chalk.magentaBright(`已压缩为: ${zipPath}`));
      console.log(chalk.cyanBright(`压缩包大小: ${sizeKB} KB`));
      console.log(chalk.greenBright(`压缩耗时: ${zipDuration.toFixed(2)} ms\n`));
    } else {
      console.log(chalk.gray("未进行压缩。\n"));
    }
  } finally {
    rl2.close();
  }
}

async function compressDirContentToZip(srcDir: string, zipPath: string) {
  return new Promise<void>((resolve, reject) => {
    const output = createWriteStream(zipPath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", resolve);
    archive.on("error", (err) => reject(err));

    archive.pipe(output);

    // 排除压缩包本身
    const zipBaseName = path.basename(zipPath);

    archive.directory(srcDir, false, (entry) => {
      if (entry.name === zipBaseName) return false;
      return entry;
    });

    archive.finalize();
  });
}
