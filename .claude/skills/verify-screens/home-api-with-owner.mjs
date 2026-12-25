import { createSoleAccount } from "../../../apps/server/src/accounts/accounts.ts";
import { buildApp } from "../../../apps/server/src/app.ts";
import { createTestDb } from "../../../apps/server/src/test/create-test-db.ts";

// 메모리 안의 DB 에만 있는 계정이라서, features/home/owner.md 의 명령이 이 값으로 로그인합니다.
const OWNER = {
  loginId: "operator",
  name: "운영자",
  password: "verify-home-owner",
};

const { db } = await createTestDb();

await createSoleAccount(db, OWNER);

const app = await buildApp({
  logger: true,
  db,
  webOrigin: process.env.WEB_ORIGIN,
});

await app.listen({ host: "localhost", port: Number(process.env.PORT) });
