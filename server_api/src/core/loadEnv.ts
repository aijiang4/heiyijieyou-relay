import { config } from "dotenv";
import chalk from "chalk";

//加载环境变量
const env = process.env.NODE_ENV ?? "dev";
if (!env) {
  console.log(chalk.bgRedBright.black("[环境变量为空]"));
  process.exit(1);
} else {
  config({ path: `env/.env.${env}`, quiet: true });
  console.log(chalk.bgGreenBright.black(`[环境变量]`) + " " + chalk.greenBright(env));
}
