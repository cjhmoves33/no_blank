import { migrate } from "drizzle-orm/node-postgres/migrator";

import { parseEnv } from "../env.js";
import { createDb, migrationsFolder } from "./client.js";

const env = parseEnv(process.env);
const { db, pool } = createDb(env.DATABASE_URL);

try {
  await migrate(db, { migrationsFolder });
  console.log(`마이그레이션을 적용했습니다: ${migrationsFolder}`);
} catch (err) {
  console.error("마이그레이션에 실패했습니다.", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
