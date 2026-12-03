import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { accounts } from "../db/schema.js";
import { createTestDb } from "../test/create-test-db.js";
import { changePassword, checkLogin, createSoleAccount } from "./accounts.js";

const OPERATOR = {
  loginId: "operator",
  name: "운영자",
  password: "correct horse battery",
};

describe("계정", () => {
  let testDb: Awaited<ReturnType<typeof createTestDb>>;

  beforeAll(async () => {
    testDb = await createTestDb();
  });

  afterAll(async () => {
    await testDb.close();
  });

  beforeEach(async () => {
    await testDb.db.delete(accounts);
  });

  it("만든 계정의 아이디와 비밀번호로 로그인하면 그 계정을 돌려준다", async () => {
    expect(await createSoleAccount(testDb.db, OPERATOR)).toBe("created");

    expect(
      await checkLogin(testDb.db, OPERATOR.loginId, OPERATOR.password),
    ).toMatchObject({ loginId: "operator", name: "운영자" });
  });

  it("비밀번호는 평문으로 남기지 않는다", async () => {
    await createSoleAccount(testDb.db, OPERATOR);

    const [stored] = await testDb.db.select().from(accounts);

    expect(stored?.passwordHash).not.toContain(OPERATOR.password);
  });

  it("비밀번호가 틀리거나 아이디가 없으면 null 을 돌려준다", async () => {
    await createSoleAccount(testDb.db, OPERATOR);

    expect(
      await checkLogin(testDb.db, OPERATOR.loginId, "wrong horse battery"),
    ).toBeNull();
    expect(await checkLogin(testDb.db, "nobody", OPERATOR.password)).toBeNull();
  });

  it("계정이 이미 있으면 다른 아이디로도 만들지 않는다", async () => {
    await createSoleAccount(testDb.db, OPERATOR);

    expect(
      await createSoleAccount(testDb.db, { ...OPERATOR, loginId: "second" }),
    ).toBe("accountExists");
    expect(await checkLogin(testDb.db, "second", OPERATOR.password)).toBeNull();
  });

  it("비밀번호를 바꾸면 새 비밀번호로만 로그인된다", async () => {
    await createSoleAccount(testDb.db, OPERATOR);

    expect(
      await changePassword(testDb.db, OPERATOR.loginId, "new horse battery"),
    ).toBe("changed");
    expect(
      await checkLogin(testDb.db, OPERATOR.loginId, OPERATOR.password),
    ).toBeNull();
    expect(
      await checkLogin(testDb.db, OPERATOR.loginId, "new horse battery"),
    ).toMatchObject({ loginId: "operator" });
  });

  it("없는 아이디의 비밀번호는 바꾸지 않는다", async () => {
    expect(await changePassword(testDb.db, "nobody", "new horse battery")).toBe(
      "noAccount",
    );
  });
});
