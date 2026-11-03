import createRabbitMQ from "@/plugins/rabbitmqRPC";
import { logger } from "@/core/logger";

const mq = createRabbitMQ({
  url: process.env.RABBITMQ_URL as string,
  success: () => {
    logger.mq.debug(["MQ", "RabbitMQ"], "RabbitMQRPC连接成功");
  },
  error: (err) => {
    logger.mq.warn(["MQ", "RabbitMQ"], "RabbitMQRPC连接失败" + err);
  },
});

export default mq;
