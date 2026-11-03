import "@/core/loadEnv";
import knexClient from "knex";
import { Client } from "@rmp135/sql-ts";
import { writeFile } from "fs/promises";

// 与 src/plugins/knex.ts 的 initKnexType 保持一致：按当前库结构重建 types/database.d.ts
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

const dbClient = Client.fromConfig({
  interfaceNameFormat: "${table}",
  typeMap: {
    number: ["bigint"],
  },
}).fetchDatabase(knex);
const declarations = await dbClient.toTypescript();
const dbObject = await dbClient.toObject();

const customHeader = `//该文件由脚本自动生成，请勿手动修改`;
const declarationsWithCustomHeader = declarations.replace(/^\/\*[\s\S]*?\*\/\s*/, `${customHeader}\n\n`);

const tableInterfaces = dbObject.schemas.flatMap((schema) => schema.tables.map((table) => table.interfaceName));

const aggregateTypes = `
export interface DB {
${tableInterfaces.map((name) => `  ${JSON.stringify(name)}: ${name};`).join("\n")}
}
`;

await writeFile("types/database.d.ts", declarationsWithCustomHeader + aggregateTypes, "utf8");
console.log(`types/database.d.ts rebuilt, ${tableInterfaces.length} tables`);
await knex.destroy();
process.exit(0);
