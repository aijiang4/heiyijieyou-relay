import knexClient from "knex";
import { Client } from "@rmp135/sql-ts";
import fs from "fs/promises";
import type { Knex } from "knex";
import type { DB } from "types/database";
// 提取所有表名和相关类型
type TableName = keyof DB & string;
type RowType<TName extends TableName> = DB[TName];

interface Config {
  config: {
    client?: string;
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
  success: () => void;
  error: (error: Error) => void;
  sqlLog: (sql: string) => void;
  sqlError: (error: Error) => void;
}

export default function createKnex(config: Config) {
  const { client, ...dbConfig } = config.config;
  const knex = knexClient({
    client: client ?? "mysql2",
    connection: {
      ...dbConfig,
    },
    pool: { min: 4, max: 500 },
  }) as Knex;

  knex
    .raw("SELECT 1")
    .then(() => {
      initKnexType(knex);
      config.success();
    })
    .catch((err: Error) => {
      config.error(err);
    });

  knex.on("query-response", (res: any, query: any, req: any) => {
    let log = query.sql;
    if (query.bindings && query.bindings.length) log += `[参数]:${JSON.stringify(query.bindings)}`;
    config.sqlLog(log);
  });

  knex.on("query-error", (error: Error, query: any, res: any) => {
    let log = query.sql;
    if (query.bindings && query.bindings.length) log += `[参数]:${JSON.stringify(query.bindings)}`;
    config.sqlError(log);
  });

  knex.on("error", (error: Error) => {
    config.error(error);
  });

  function db<TName extends TableName>(table: TName) {
    return knex<RowType<TName>, RowType<TName>[]>(table);
  }
  const eknex = Object.assign(db, knex);
  eknex.raw = knex.raw;
  eknex.unionAll = knex.unionAll;
  eknex.transaction = knex.transaction;
  eknex.queryBuilder = knex.queryBuilder;
  return eknex;
}

async function initKnexType(knexDb: Knex) {
  if (process.env.NODE_ENV !== "dev") return;
  const outFile = "types/database.d.ts";

  const dbClient = Client.fromConfig({
    interfaceNameFormat: "${table}",
    typeMap: {
      number: ["bigint"],
    },
  }).fetchDatabase(knexDb);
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

  await fs.writeFile(outFile, declarationsWithCustomHeader + aggregateTypes, "utf8");
}
