import createRabbitMQ from "@/plugins/rabbitmq";
import { logger } from "@/core/logger";

const rebbit = createRabbitMQ({
  url: process.env.RABBIT_BASE_URL as string,
  success: () => {
    logger.mq.debug(["MQ", "RabbitMQ"], "RabbitMQ连接成功");
  },
  error: (err) => {
    logger.mq.warn(["MQ", "RabbitMQ"], "RabbitMQ连接失败" + err.message);
  },
});
export default rebbit;
