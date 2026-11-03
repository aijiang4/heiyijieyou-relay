import createKnex from "@/plugins/knex";
import { logger, sLogger } from "@/core/logger";

const knex = createKnex({
  config: {
    host: process.env.MYSQL_HOST as string,
    port: Number(process.env.MYSQL_PORT),
    user: process.env.MYSQL_USER as string,
    password: process.env.MYSQL_PASSWORD as string,
    database: process.env.MYSQL_DATABASE as string,
  },
  success: () => {
    logger.db.debug(["DB", "Knex"], `SQL连接成功`);
  },
  error: (err) => {
    logger.db.warn(["DB", "Knex"], `SQL连接失败 ${err.message}`);
  },
  sqlLog: (sql) => {
    sLogger.db.trace(["DB", "Knex"], sql);
  },
  sqlError: (err) => {
    logger.db.error(["DB", "Knex"], err.message);
  },
});

export default knex;
