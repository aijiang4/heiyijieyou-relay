import { config } from "dotenv";
import chalk from "chalk";

//加载环境变量
const env = process.env.NODE_ENV ?? "dev";
if (!env) {
  console.log(chalk.bgRedBright.black("[环境变量为空]"));
  process.exit(1);
} else {
  config({ path: `env/.env.${env}`, quiet: true });
  // ACT: 密钥只放在未纳入版本库的 env/.env.secrets，且优先级高于基础配置，避免密钥进入仓库。
  config({ path: "env/.env.secrets", quiet: true, override: true });
  console.log(chalk.bgGreenBright.black(`[环境变量]`) + " " + chalk.greenBright(env));
}
