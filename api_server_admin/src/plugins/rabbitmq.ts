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
  const pub = rabbit.createPublisher({
    confirm: true,
    maxAttempts: 1,
  });
  return { rabbit, pub };
}
