import { sLogger } from "@/core/logger";
import chalk from "chalk";
import closeWithGrace from "close-with-grace";
import PrettyError from "pretty-error";

function log(tag: string[], msg: string) {
  const tagsString = tag.map((t) => `[${t}]`).join("");
  sLogger.app.fatal(tag, msg);
  console.log(chalk.bgRedBright.black(tagsString) + chalk.redBright(msg));
}

// 创建一个关闭回调函数
const close = closeWithGrace({ delay: 500 }, async ({ signal, err, manual }) => {
  if (err) {
    log(["Node", "后端进程", "错误", "未处理的错误"], `未处理的错误`);
    console.error("\n" + new PrettyError().render(err as any).trimStart());
  }
  if (signal) {
    log(["Node", "后端进程", "错误", `SIGNAL:${signal}`, "结束"], "接收到结束信号");
  }
  if (manual) {
    log(["Node", "后端进程", "结束"], "手动触发结束");
  }
  process.exit(0);
});

// 捕捉意外错误
process.on("uncaughtException", (err) => {
  log(["Node", "后端进程", "错误"], `意外错误`);
  console.error(new PrettyError().render(err).trimStart());
  close.close();
});

// 捕捉未处理的 promise 拒绝
process.on("unhandledRejection", async (reason, promise) => {
  log(["Node", "后端进程", "错误"], `未处理的 Promise 拒绝:${reason}`);
  console.error(new PrettyError().render(promise).trimStart());
  close.close();
});
