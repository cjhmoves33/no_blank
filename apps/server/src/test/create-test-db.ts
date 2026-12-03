import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import { createDb, migrationsFolder } from "../db/client.js";

/** 메모리 안의 Postgres(PGlite)를 운영과 같은 node-postgres 드라이버로 열고, 마이그레이션을 적용합니다. */
export async function createTestDb() {
  const pglite = await PGlite.create();
  const socket = new PGLiteSocketServer({
    db: pglite,
    host: "127.0.0.1",
    port: 0,
    // 기본값(1)이면 node-postgres 커넥션 풀이 여는 두 번째 연결부터 거부됩니다.
    maxConnections: 10,
  });

  await socket.start();

  const url = `postgres://postgres:postgres@${socket.getServerConn()}/postgres`;
  const { db, pool } = createDb(url);

  await migrate(db, { migrationsFolder });

  return {
    db,
    url,
    async close() {
      await pool.end();
      await socket.stop();
      await pglite.close();
    },
  };
}
