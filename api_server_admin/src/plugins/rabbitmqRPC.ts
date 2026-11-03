import { Connection } from "rabbitmq-client";

interface Config {
  url: string;
  success: () => void;
  error: (err: Error) => void;
}

export default function createRabbitMQ(config: Config) {
  const rabbit = new Connection(config.url);
  rabbit.on("error", (err) => {
    config.error(err);
  });
  rabbit.on("connection", () => {
    config.success();
  });
  const pub = rabbit.createRPCClient({
    confirm: true,
    maxAttempts: 1,
    timeout: 1000 * 60 * 60 * 24 * 3, // 3天过期时间
  });
  return { rabbit, pub };
}
