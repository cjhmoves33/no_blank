import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  changePassword,
  checkLogin,
  createSoleAccount,
} from "../accounts/accounts.js";
import { findSessionAccount, startSession } from "../accounts/sessions.js";
import { buildApp } from "../app.js";
import { createDb } from "../db/client.js";
import { accounts } from "../db/schema.js";
import { createDbRelay } from "../test/create-db-relay.js";
import { createTestDb } from "../test/create-test-db.js";
import { waitWithinFakeTime } from "../test/wait-within-fake-time.js";

const WEB = "http://localhost:3000";
const PASSWORD = "correct horse battery";
const RIGHT = { loginId: "operator", password: PASSWORD };
const WRONG = { loginId: "operator", password: "wrong horse battery" };
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

describe("로그인과 세션 API", { timeout: 30_000 }, () => {
  let testDb: Awaited<ReturnType<typeof createTestDb>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    testDb = await createTestDb();
  });

  afterAll(async () => {
    await testDb.close();
  });

  beforeEach(async () => {
    await testDb.db.delete(accounts);
    await createSoleAccount(testDb.db, {
      loginId: "operator",
      name: "운영자",
      password: PASSWORD,
    });
    app = await buildApp({ db: testDb.db, webOrigin: WEB });
  });

  afterEach(async () => {
    vi.useRealTimers();
    await app.close();
  });

  function logIn(
    body: object,
    headers: Record<string, string> = { origin: WEB },
  ) {
    return app.inject({
      method: "POST",
      url: "/api/login",
      headers,
      payload: body,
    });
  }

  function cookieOf(response: Awaited<ReturnType<typeof logIn>>): string {
    const setCookie = response.headers["set-cookie"];

    if (typeof setCookie !== "string") {
      throw new Error("세션 쿠키를 받지 못했습니다");
    }

    return setCookie.split(";")[0] ?? "";
  }

  function checkSession(cookie: string | undefined) {
    return app.inject({
      method: "GET",
      url: "/api/session",
      headers: cookie === undefined ? {} : { cookie },
    });
  }

  async function sessionWith(cookie: string | undefined) {
    return (await checkSession(cookie)).json<unknown>();
  }

  it("맞는 아이디와 비밀번호로 로그인하면 HttpOnly 세션 쿠키를 받고, 그 쿠키로 계정 이름을 받는다", async () => {
    const response = await logIn({ loginId: "operator", password: PASSWORD });

    expect(response.statusCode).toBe(204);
    expect(response.headers["set-cookie"]).toMatch(
      /^session=[\w-]+; Path=\/api; HttpOnly; SameSite=Lax; Max-Age=2592000$/,
    );
    expect(await sessionWith(cookieOf(response))).toEqual({
      account: { name: "운영자" },
    });
  });

  it("쿠키가 없거나 모르는 쿠키면 로그인하지 않은 것이다", async () => {
    expect(await sessionWith(undefined)).toEqual({ account: null });
    expect(await sessionWith("session=forged")).toEqual({ account: null });
  });

  it("web 이 https 이면 쿠키에 Secure 를 붙인다", async () => {
    const secureApp = await buildApp({
      db: testDb.db,
      webOrigin: "https://example.com",
    });
    const response = await secureApp.inject({
      method: "POST",
      url: "/api/login",
      headers: { origin: "https://example.com" },
      payload: { loginId: "operator", password: PASSWORD },
    });

    await secureApp.close();

    expect(response.headers["set-cookie"]).toContain("; Secure");
  });

  it.each([
    ["틀린 비밀번호", { loginId: "operator", password: "wrong horse battery" }],
    ["없는 로그인 아이디", { loginId: "nobody", password: PASSWORD }],
    ["규칙에 맞지 않는 아이디", { loginId: "Operator", password: PASSWORD }],
    ["12자보다 짧은 비밀번호", { loginId: "operator", password: "short" }],
  ])("%s 는 모두 같은 401 을 받고 쿠키는 받지 않는다", async (_label, body) => {
    const response = await logIn(body);

    expect(response.statusCode).toBe(401);
    expect(response.body).toBe("");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("모양이 틀린 본문은 400 을 받는다", async () => {
    expect((await logIn({ loginId: "operator" })).statusCode).toBe(400);
  });

  it.each([
    ["다른 사이트에서 온 로그인", { origin: "https://evil.example" }],
    ["Origin 이 없는 로그인", {}],
  ])(
    "%s 은 403 을 받고 쿠키는 받지 않는다",
    async (_label, headers: Record<string, string>) => {
      const response = await logIn(
        { loginId: "operator", password: PASSWORD },
        headers,
      );

      expect(response.statusCode).toBe(403);
      expect(response.headers["set-cookie"]).toBeUndefined();
    },
  );

  it("로그아웃하면 쿠키를 지우고, 그 세션으로는 더 이상 로그인한 것이 아니다", async () => {
    const cookie = cookieOf(
      await logIn({ loginId: "operator", password: PASSWORD }),
    );
    const response = await app.inject({
      method: "POST",
      url: "/api/logout",
      headers: { origin: WEB, cookie },
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers["set-cookie"]).toMatch(/^session=; .*Max-Age=0$/);
    expect(await sessionWith(cookie)).toEqual({ account: null });
  });

  it("다른 사이트에서 온 로그아웃은 403 을 받고 세션은 그대로다", async () => {
    const cookie = cookieOf(
      await logIn({ loginId: "operator", password: PASSWORD }),
    );
    const response = await app.inject({
      method: "POST",
      url: "/api/logout",
      headers: { origin: "https://evil.example", cookie },
    });

    expect(response.statusCode).toBe(403);
    expect(await sessionWith(cookie)).toEqual({ account: { name: "운영자" } });
  });

  it("세션은 로그인부터 30일이 지나면 끝난다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });

    const cookie = cookieOf(
      await logIn({ loginId: "operator", password: PASSWORD }),
    );

    vi.setSystemTime(Date.now() + 30 * DAY - MINUTE);
    expect(await sessionWith(cookie)).toEqual({ account: { name: "운영자" } });

    vi.setSystemTime(Date.now() + 2 * MINUTE);
    expect(await sessionWith(cookie)).toEqual({ account: null });
  });

  it("비밀번호를 바꾸면 그 계정의 세션이 모두 끝난다", async () => {
    const first = cookieOf(
      await logIn({ loginId: "operator", password: PASSWORD }),
    );
    const second = cookieOf(
      await logIn({ loginId: "operator", password: PASSWORD }),
    );

    await changePassword(testDb.db, "operator", "second horse battery");

    expect(await sessionWith(first)).toEqual({ account: null });
    expect(await sessionWith(second)).toEqual({ account: null });
  });

  it("비밀번호를 바꾸기 전에 확인한 로그인으로, 바꾼 뒤에 만든 세션은 인정하지 않는다", async () => {
    const checked = await checkLogin(testDb.db, "operator", PASSWORD);

    if (checked === null) {
      throw new Error("로그인을 확인하지 못했습니다");
    }

    await changePassword(testDb.db, "operator", "second horse battery");

    const token = await startSession(testDb.db, checked);

    expect(await findSessionAccount(testDb.db, token)).toBeNull();
  });

  describe("잇따른 실패", () => {
    async function failTimes(count: number, body: object = WRONG) {
      for (let i = 0; i < count; i++) {
        expect((await logIn(body)).statusCode).toBe(401);
      }
    }

    it("같은 아이디로 5번 잇따라 틀리면, 맞는 비밀번호도 5분 동안 429 를 받는다", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      await failTimes(5);

      const blocked = await logIn(RIGHT);

      expect(blocked.statusCode).toBe(429);
      expect(blocked.headers["retry-after"]).toBe("300");
      expect(blocked.headers["set-cookie"]).toBeUndefined();

      vi.setSystemTime(Date.now() + 5 * MINUTE);
      expect((await logIn(RIGHT)).statusCode).toBe(204);
    });

    it("없는 로그인 아이디도 똑같이 막아서, 막히는지로 계정이 있는지 알 수 없다", async () => {
      await failTimes(5, { loginId: "nobody", password: PASSWORD });

      expect(
        (await logIn({ loginId: "nobody", password: PASSWORD })).statusCode,
      ).toBe(429);
    });

    it("다른 로그인 아이디의 실패는 세지 않는다", async () => {
      await failTimes(5, { loginId: "nobody", password: PASSWORD });

      expect((await logIn(RIGHT)).statusCode).toBe(204);
    });

    it("동시에 보낸 시도도 5번까지만 비밀번호를 확인하고, 나머지는 429 를 받는다", async () => {
      const responses = await Promise.all([
        ...Array.from({ length: 19 }, () => logIn(WRONG)),
        logIn(RIGHT),
      ]);
      const statuses = responses.map((response) => response.statusCode);

      expect(statuses.filter((status) => status === 401)).toHaveLength(5);
      expect(statuses.filter((status) => status === 429)).toHaveLength(15);
      expect(statuses.at(-1)).toBe(429);
    });

    it("막힘이 풀려도 마지막으로 틀린 지 15분이 지나기 전에는, 한 번 더 틀리면 다시 막힌다", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      await failTimes(5);
      vi.setSystemTime(Date.now() + 5 * MINUTE);
      await failTimes(1);

      expect((await logIn(RIGHT)).statusCode).toBe(429);
    });

    it("규칙에 맞지 않는 아이디나 비밀번호는 어떤 계정의 것도 될 수 없으므로 세지 않는다", async () => {
      await failTimes(6, { loginId: "Not An Id", password: PASSWORD });
      await failTimes(6, { loginId: "operator", password: "short" });

      expect((await logIn(RIGHT)).statusCode).toBe(204);
    });

    it("로그인에 성공하면 처음부터 다시 센다", async () => {
      await failTimes(4);
      expect((await logIn(RIGHT)).statusCode).toBe(204);
      await failTimes(4);

      expect((await logIn(RIGHT)).statusCode).toBe(204);
    });

    it("마지막으로 틀린 지 15분이 지나면 처음부터 다시 센다", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      await failTimes(4);
      vi.setSystemTime(Date.now() + 15 * MINUTE);
      await failTimes(1);

      expect((await logIn(RIGHT)).statusCode).toBe(204);
    });
  });

  describe("CORS", () => {
    it("web 에서 온 요청에만 응답을 읽고 쿠키를 보낼 수 있게 허락한다", async () => {
      const fromWeb = await app.inject({
        method: "GET",
        url: "/api/session",
        headers: { origin: WEB },
      });
      const fromElsewhere = await app.inject({
        method: "GET",
        url: "/api/session",
        headers: { origin: "https://evil.example" },
      });

      expect(fromWeb.headers).toMatchObject({
        "access-control-allow-origin": WEB,
        "access-control-allow-credentials": "true",
      });
      expect(fromElsewhere.headers["access-control-allow-origin"]).toBe(
        undefined,
      );
    });

    it("로그인 전에 브라우저가 묻는 preflight 에 POST 와 content-type 을 허락한다", async () => {
      const response = await app.inject({
        method: "OPTIONS",
        url: "/api/login",
        headers: {
          origin: WEB,
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type",
        },
      });

      expect(response.statusCode).toBe(204);
      expect(response.headers).toMatchObject({
        "access-control-allow-origin": WEB,
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "POST",
        "access-control-allow-headers": "content-type",
      });
    });
  });

  describe("DB 가 답하지 않거나 연결을 끊으면", () => {
    const FAIL_WITHIN_MILLISECONDS = 3000 + 1000;
    let relay: Awaited<ReturnType<typeof createDbRelay>>;
    let relayedPool: ReturnType<typeof createDb>["pool"];

    beforeEach(async () => {
      relay = await createDbRelay(testDb.url);

      const relayed = createDb(relay.url);

      relayedPool = relayed.pool;
      await app.close();
      app = await buildApp({ db: relayed.db, webOrigin: WEB });
    });

    afterEach(async () => {
      await relayedPool.end();
      await relay.close();
    });

    async function statusCodesOf(
      send: () => ReturnType<typeof checkSession>[],
    ): Promise<number[]> {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

      let statusCodes: number[] | undefined;

      void Promise.all(send()).then((responses) => {
        statusCodes = responses.map((response) => response.statusCode);
      });

      return waitWithinFakeTime(FAIL_WITHIN_MILLISECONDS, () => statusCodes);
    }

    it("새 연결을 맺을 때 답하지 않으면 로그인과 세션 확인은 오래 기다리지 않고 500 을 받는다", async () => {
      relay.stopAnswering();

      expect(
        await statusCodesOf(() => [
          logIn(RIGHT),
          checkSession("session=token-from-yesterday"),
        ]),
      ).toEqual([500, 500]);
    });

    it("맺어 둔 연결로 물을 때 답하지 않게 되면 로그인과 세션 확인은 오래 기다리지 않고 500 을 받는다", async () => {
      const cookie = cookieOf(await logIn(RIGHT));

      relay.stopAnswering();

      expect(
        await statusCodesOf(() => [logIn(RIGHT), checkSession(cookie)]),
      ).toEqual([500, 500]);
    });

    it("답하지 않는 동안 실패한 로그인은 틀린 시도로 세지 않아서, 네 번 틀린 뒤라도 다시 답하면 맞는 비밀번호로 로그인할 수 있다", async () => {
      for (let i = 0; i < 4; i++) {
        expect((await logIn(WRONG)).statusCode).toBe(401);
      }

      relay.stopAnswering();

      for (let i = 0; i < 5; i++) {
        expect(await statusCodesOf(() => [logIn(RIGHT)])).toEqual([500]);
      }

      vi.useRealTimers();
      relay.restart();

      expect((await logIn(RIGHT)).statusCode).toBe(204);
    });

    it("쉬고 있던 연결을 DB 가 끊어도 server 는 멈추지 않고, 다음 세션 확인은 정상으로 처리된다", async () => {
      const cookie = cookieOf(await logIn(RIGHT));

      relay.dropConnections();
      await vi.waitFor(() => {
        expect(relayedPool.totalCount).toBe(0);
      });

      expect(await sessionWith(cookie)).toEqual({
        account: { name: "운영자" },
      });
    });
  });
});
