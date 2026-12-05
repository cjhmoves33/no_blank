import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

import * as schema from "./schema.js";

export const migrationsFolder = fileURLToPath(
  new URL("../../drizzle", import.meta.url),
);

// pg 는 기본값으로 시간 제한이 없어서, DB 가 연결만 받고 답하지 않으면 요청이 끝없이 기다립니다.
const CONNECTION_LIMIT_MILLISECONDS = 3000;
const QUERY_LIMIT_MILLISECONDS = 3000;

export function createDb(connectionString: string) {
  const pool = new pg.Pool({
    connectionString,
    connectionTimeoutMillis: CONNECTION_LIMIT_MILLISECONDS,
    query_timeout: QUERY_LIMIT_MILLISECONDS,
  });
  const db = drizzle({ client: pool, schema });

  return { db, pool };
}

export type Db = ReturnType<typeof createDb>["db"];
