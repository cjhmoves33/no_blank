import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { accounts } from "../db/schema.js";
import { createTestDb } from "../test/create-test-db.js";
import { checkLogin, createAccount } from "./accounts.js";

const COMMAND = fileURLToPath(new URL("./command.ts", import.meta.url));
const SERVER_ROOT = fileURLToPath(new URL("../..", import.meta.url));

describe("계정 터미널 명령", { timeout: 30_000 }, () => {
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

  /** 터미널에 한 줄씩 답한 것처럼 표준 입력으로 보내고, 끝날 때까지 기다립니다. */
  async function run(command: string, answers: readonly string[]) {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", COMMAND, command],
      {
        cwd: SERVER_ROOT,
        env: { ...process.env, DATABASE_URL: testDb.url },
      },
    );
    let output = "";

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      output += chunk;
    });
    child.stderr.pipe(process.stderr);
    child.stdin.end(answers.map((answer) => `${answer}\n`).join(""));

    const code = await new Promise<number | null>((resolve) => {
      child.on("exit", resolve);
    });

    return { code, output };
  }

  it("create 는 아이디, 이름, 비밀번호를 물어 계정을 만든다", async () => {
    const { code, output } = await run("create", [
      "operator",
      "운영자",
      "correct horse battery",
      "correct horse battery",
    ]);

    expect(code).toBe(0);
    expect(output).toContain("계정을 만들었습니다: operator (운영자)");
    expect(
      await checkLogin(testDb.db, "operator", "correct horse battery"),
    ).toMatchObject({ loginId: "operator", name: "운영자" });
  });

  it("규칙에 맞지 않는 답은 규칙을 알려 주고 다시 묻는다", async () => {
    const { code, output } = await run("create", [
      "Operator",
      "operator",
      "",
      "운영자",
      "short",
      "correct horse battery",
      "correct horse battery",
    ]);

    expect(code).toBe(0);
    expect(output).toContain(
      "로그인 아이디는 영문 소문자와 숫자로 3~20자입니다.",
    );
    expect(output).toContain("이름은 1~12자이고");
    expect(output).toContain("비밀번호는 12자 이상입니다.");
    expect(
      await checkLogin(testDb.db, "operator", "correct horse battery"),
    ).toMatchObject({ name: "운영자" });
  });

  it("확인한 비밀번호가 다르면 비밀번호를 처음부터 다시 묻는다", async () => {
    const { code, output } = await run("create", [
      "operator",
      "운영자",
      "correct horse battery",
      "correct horse batteru",
      "second horse battery",
      "second horse battery",
    ]);

    expect(code).toBe(0);
    expect(output).toContain("두 비밀번호가 다릅니다.");
    expect(
      await checkLogin(testDb.db, "operator", "second horse battery"),
    ).not.toBeNull();
  });

  it("계정이 이미 있으면 아무것도 묻지 않고 거절한다", async () => {
    await createAccount(testDb.db, {
      loginId: "operator",
      name: "운영자",
      password: "correct horse battery",
    });

    const { code, output } = await run("create", []);

    expect(code).toBe(1);
    expect(output).toContain("계정이 이미 있습니다.");
    expect(output).not.toContain("로그인 아이디:");
  });

  it("password 는 그 계정의 비밀번호를 바꾼다", async () => {
    await createAccount(testDb.db, {
      loginId: "operator",
      name: "운영자",
      password: "correct horse battery",
    });

    const { code, output } = await run("password", [
      "operator",
      "second horse battery",
      "second horse battery",
    ]);

    expect(code).toBe(0);
    expect(output).toContain("비밀번호를 바꿨습니다.");
    expect(
      await checkLogin(testDb.db, "operator", "correct horse battery"),
    ).toBeNull();
    expect(
      await checkLogin(testDb.db, "operator", "second horse battery"),
    ).not.toBeNull();
  });

  it("password 는 없는 아이디를 거절한다", async () => {
    const { code, output } = await run("password", [
      "nobody",
      "second horse battery",
      "second horse battery",
    ]);

    expect(code).toBe(1);
    expect(output).toContain("로그인 아이디가 nobody 인 계정이 없습니다.");
  });

  it("show 는 계정의 로그인 아이디, 이름, 만든 때를 보여 주고 비밀번호 해시는 보여 주지 않는다", async () => {
    await createAccount(testDb.db, {
      loginId: "operator",
      name: "운영자",
      password: "correct horse battery",
    });

    const { code, output } = await run("show", []);

    expect(code).toBe(0);
    expect(output).toMatch(
      /로그인 아이디: operator\n이름: 운영자\n만든 때: \d{4}-\d{2}-\d{2}T/,
    );
    expect(output).not.toContain("scrypt");
  });

  it("show 는 계정이 없으면 없다고 알려 준다", async () => {
    const { code, output } = await run("show", []);

    expect(code).toBe(0);
    expect(output).toContain("계정이 없습니다.");
  });

  it("명령이 없으면 쓰는 법을 알려 준다", async () => {
    const { code, output } = await run("delete", []);

    expect(code).toBe(2);
    expect(output).toContain(
      "create, password, show 가운데 하나를 붙여서 실행해 주세요.",
    );
  });

  it("답하는 도중에 입력이 끝나면 계정을 만들지 않고 멈춘다", async () => {
    const { code, output } = await run("create", ["operator", "운영자"]);

    expect(code).toBe(1);
    expect(output).toContain("입력이 끝나서 아무것도 바꾸지 않고 멈춥니다.");
    expect(await testDb.db.select().from(accounts)).toEqual([]);
  });
});
