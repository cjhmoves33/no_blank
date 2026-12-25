import { once } from "node:events";
import { createServer, type Socket } from "node:net";

import type { ClientMessage, HealthResponse } from "@no-blank/shared";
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
import { WebSocket } from "ws";

import { createSoleAccount } from "./accounts/accounts.js";
import { buildApp } from "./app.js";
import { createDb } from "./db/client.js";
import { accounts } from "./db/schema.js";
import { createTestDb } from "./test/create-test-db.js";
import { waitWithinFakeTime } from "./test/wait-within-fake-time.js";

const WEB = "http://localhost:3000";

describe("API", () => {
  let testDb: Awaited<ReturnType<typeof createTestDb>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    testDb = await createTestDb();
  });

  afterAll(async () => {
    await testDb.close();
  });

  beforeEach(async () => {
    app = await buildApp({ db: testDb.db, webOrigin: WEB });
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET /api/health 는 200 과 status: ok 를 반환한다", async () => {
    const res = await app.inject({ method: "GET", url: "/api/health" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      status: "ok",
    } satisfies HealthResponse);
  });

  it("정의되지 않은 경로는 404 를 반환한다", async () => {
    const res = await app.inject({ method: "GET", url: "/api/unknown" });

    expect(res.statusCode).toBe(404);
  });

  describe("GET /api/home WebSocket", () => {
    const AT = { x: 2.25, z: 4.75 };
    const FACING = -2.4;

    let origin: string;

    beforeEach(async () => {
      // @fastify/websocket 의 injectWS 는 메모리 안의 스트림으로 연결해서, 닫기 핸드셰이크가 끝나도
      // 서버의 close 이벤트가 ws 의 닫기 제한 시간(30초)이 지나야 옵니다. 그래서 실제 포트로 연결합니다.
      origin = await app.listen({ host: "127.0.0.1", port: 0 });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function homeUrl(): URL {
      const url = new URL("/api/home", origin);

      url.protocol = "ws:";

      return url;
    }

    async function connect({
      autoPong = true,
      cookie,
    }: { autoPong?: boolean; cookie?: string } = {}) {
      const socket = new WebSocket(homeUrl(), {
        autoPong,
        origin: WEB,
        headers: cookie === undefined ? {} : { cookie },
      });
      const inbox: unknown[] = [];
      const closes: number[] = [];

      socket.addEventListener("message", ({ data }) => {
        if (typeof data !== "string") {
          throw new Error("서버는 텍스트 메시지만 보내야 합니다");
        }

        inbox.push(JSON.parse(data));
      });
      socket.addEventListener("close", (event) => {
        closes.push(event.code);
      });
      await once(socket, "open");
      await vi.waitFor(() => {
        expect(inbox).toContainEqual(
          expect.objectContaining({ kind: "welcome" }),
        );
      });

      return { socket, inbox, closes };
    }

    type Client = Awaited<ReturnType<typeof connect>>;

    function hasKind(message: unknown, kind: string): boolean {
      return (
        typeof message === "object" &&
        message !== null &&
        "kind" in message &&
        message.kind === kind
      );
    }

    async function enter(client: Client, name: string) {
      return sendUntilEntered(client, {
        kind: "enter",
        name,
        at: AT,
        facing: FACING,
      });
    }

    async function enterAsOwner(client: Client) {
      return sendUntilEntered(client, {
        kind: "enterAsOwner",
        at: AT,
        facing: FACING,
      });
    }

    async function sendUntilEntered(
      { socket, inbox }: Client,
      message: ClientMessage,
    ) {
      socket.send(JSON.stringify(message));

      return vi.waitFor(() => {
        const entered = inbox.find(
          (received): received is { kind: "entered"; id: number } =>
            hasKind(received, "entered"),
        );

        if (entered === undefined) {
          throw new Error("아직 입장하지 못했습니다");
        }

        return entered.id;
      });
    }

    it.each([
      ["다른 사이트", "https://evil.example"],
      ["Origin 이 없는 연결", undefined],
    ])("%s 은 업그레이드 전에 403 으로 거절한다", async (_label, from) => {
      const socket = new WebSocket(
        homeUrl(),
        from === undefined ? {} : { origin: from },
      );
      const status = await new Promise<number | undefined>((resolve) => {
        socket.on("unexpected-response", (_request, response) => {
          resolve(response.statusCode);
        });
      });

      expect(status).toBe(403);
    });

    describe("주인", () => {
      async function ownerCookie(): Promise<string> {
        await testDb.db.delete(accounts);
        await createSoleAccount(testDb.db, {
          loginId: "operator",
          name: "운영자",
          password: "correct horse battery",
        });

        const response = await app.inject({
          method: "POST",
          url: "/api/login",
          headers: { origin: WEB },
          payload: { loginId: "operator", password: "correct horse battery" },
        });

        return String(response.headers["set-cookie"]).split(";")[0] ?? "";
      }

      it("로그인한 세션 쿠키로 연결하면 welcome 에서 주인이라고 듣고, 계정의 이름으로 주인 자리에 입장한다", async () => {
        const owner = await connect({ cookie: await ownerCookie() });
        const visitor = await connect();

        expect(owner.inbox).toEqual([
          { kind: "welcome", occupants: [], asOwner: true },
        ]);

        const id = await enterAsOwner(owner);

        await vi.waitFor(() => {
          expect(visitor.inbox).toContainEqual({
            kind: "occupantArrived",
            id,
            name: "운영자",
            at: AT,
            facing: FACING,
            owner: true,
          });
        });
      });

      it("모르는 쿠키로 연결하면 방문자로 시작한다", async () => {
        const visitor = await connect({ cookie: "session=forged" });

        expect(visitor.inbox).toEqual([
          { kind: "welcome", occupants: [], asOwner: false },
        ]);
      });
    });

    it("연결한 사람은 관중으로 시작하고, 입장하면 다른 사람이 그 이름과 위치를 듣는다", async () => {
      const first = await connect();
      const second = await connect();

      expect(first.inbox).toEqual([
        { kind: "welcome", occupants: [], asOwner: false },
      ]);

      const id = await enter(first, "민수");

      await vi.waitFor(() => {
        expect(second.inbox).toContainEqual({
          kind: "occupantArrived",
          id,
          name: "민수",
          at: AT,
          facing: FACING,
          owner: false,
        });
      });
    });

    it("입장한 사람의 움직임은 다른 사람에게 전해진다", async () => {
      const first = await connect();
      const second = await connect();
      const id = await enter(first, "민수");

      first.socket.send(
        JSON.stringify({ kind: "moved", at: { x: 3, z: 1 }, facing: 0.5 }),
      );

      await vi.waitFor(() => {
        expect(second.inbox).toContainEqual({
          kind: "moved",
          id,
          at: { x: 3, z: 1 },
          facing: 0.5,
        });
      });
    });

    it("입장한 사람의 말은 다른 사람에게 전해지고, 1초 안에 다시 한 말은 전해지지 않는다", async () => {
      const first = await connect();
      const second = await connect();
      const id = await enter(first, "민수");

      first.socket.send(JSON.stringify({ kind: "say", text: "안녕" }));
      first.socket.send(JSON.stringify({ kind: "say", text: "또 안녕" }));
      first.socket.send(
        JSON.stringify({ kind: "moved", at: { x: 3, z: 1 }, facing: 0.5 }),
      );

      await vi.waitFor(() => {
        expect(second.inbox).toContainEqual(
          expect.objectContaining({ kind: "moved", id }),
        );
      });
      expect(
        second.inbox.filter((message) => hasKind(message, "said")),
      ).toEqual([{ kind: "said", id, text: "안녕" }]);
    });

    it.each([
      ["JSON 이 아닌 메시지", "moved"],
      ["모양이 맞지 않는 메시지", JSON.stringify({ kind: "moved" })],
      [
        "이름이 비어 있는 enter",
        JSON.stringify({ kind: "enter", name: "", at: AT, facing: FACING }),
      ],
      [
        "글이 쉰한 글자인 say",
        JSON.stringify({ kind: "say", text: "가".repeat(51) }),
      ],
    ])(
      "%s 를 보낸 연결은 1008 로 끊기고, 남은 사람은 그 사람이 나갔다고 듣는다",
      async (_label, text) => {
        const first = await connect();
        const second = await connect();
        const id = await enter(first, "민수");

        first.socket.send(text);

        await vi.waitFor(() => {
          expect(first.closes).toEqual([1008]);
          expect(second.inbox).toContainEqual({ kind: "occupantLeft", id });
        });
      },
    );

    it("1008 로 끊기는 연결이 그 뒤에 보낸 enter 는 무시하고, 다른 사람은 아무것도 듣지 않는다", async () => {
      const offender = await connect();
      const listener = await connect();

      offender.socket.send("moved");
      offender.socket.send(
        JSON.stringify({ kind: "enter", name: "민수", at: AT, facing: FACING }),
      );
      await vi.waitFor(() => {
        expect(offender.closes).toEqual([1008]);
      });

      const id = await enter(listener, "지수");

      expect(listener.inbox).toEqual([
        { kind: "welcome", occupants: [], asOwner: false },
        { kind: "entered", id },
      ]);
    });

    it("1 KiB 를 넘는 메시지를 보낸 연결은 끊기고, 남은 사람은 그 사람이 나갔다고 듣는다", async () => {
      const first = await connect();
      const second = await connect();
      const id = await enter(first, "민수");

      first.socket.send(
        JSON.stringify({
          kind: "moved",
          at: AT,
          facing: FACING,
          note: "x".repeat(1024),
        }),
      );

      await vi.waitFor(() => {
        expect(first.closes).toHaveLength(1);
        expect(second.inbox).toContainEqual({ kind: "occupantLeft", id });
      });
    });

    it("자리를 비운 지 10분이 지나면 저절로 나가고, 남은 사람은 그 사람이 나갔다고 듣는다", async () => {
      vi.useFakeTimers({ toFake: ["performance"] });

      const first = await connect();
      const second = await connect();
      const id = await enter(first, "민수");

      first.socket.send(JSON.stringify({ kind: "wentAway" }));
      await vi.waitFor(() => {
        expect(second.inbox).toContainEqual({ kind: "wentAway", id });
      });
      vi.advanceTimersByTime(10 * 60 * 1000);

      // 홈은 1초마다 자리 비움 시간을 확인하므로, 실제 시간으로 1초 남짓 기다립니다.
      await vi.waitFor(
        () => {
          expect(second.inbox).toContainEqual({ kind: "occupantLeft", id });
        },
        { timeout: 2000 },
      );
    });

    describe("신호 없이 끊긴 연결", () => {
      const PING_INTERVAL = 30_000;

      beforeEach(() => {
        // 연결마다 ping 타이머를 걸므로, 연결하기 전에 setInterval 만 가짜로 바꿉니다.
        vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
      });

      it("ping 에 답하지 않는 연결은 다음 ping 때 끊기고, 남은 사람은 그 사람이 나갔다고 듣는다", async () => {
        const silent = await connect({ autoPong: false });
        const id = await enter(silent, "민수");

        vi.advanceTimersByTime(PING_INTERVAL);

        const listener = await connect();

        vi.advanceTimersByTime(PING_INTERVAL);

        await vi.waitFor(() => {
          expect(silent.closes).toHaveLength(1);
          expect(listener.inbox).toContainEqual({ kind: "occupantLeft", id });
        });
      });

      it("ping 에 답하는 연결은 ping 이 몇 번 지나도 남는다", async () => {
        const answering = await connect();
        const id = await enter(answering, "민수");
        const ping = once(answering.socket, "ping");

        vi.advanceTimersByTime(PING_INTERVAL);
        await ping;

        // ws 는 ping 이벤트를 알리기 전에 pong 을 보냅니다. 그 뒤에 보낸 움직임이 다른 사람에게
        // 닿았다면, 서버는 같은 연결의 pong 을 이미 받은 것입니다.
        const listener = await connect();
        const heard = async (facing: number) => {
          answering.socket.send(
            JSON.stringify({ kind: "moved", at: AT, facing }),
          );
          await vi.waitFor(() => {
            expect(listener.inbox).toContainEqual({
              kind: "moved",
              id,
              at: AT,
              facing,
            });
          });
        };

        await heard(1);
        vi.advanceTimersByTime(PING_INTERVAL);
        await heard(2);

        expect(answering.closes).toEqual([]);
      });
    });

    it("연결을 닫은 사람은 나간 것이고, 남은 사람은 그 사람이 나갔다고 듣는다", async () => {
      const first = await connect();
      const second = await connect();
      const id = await enter(second, "지우");

      second.socket.close();

      await vi.waitFor(() => {
        expect(first.inbox).toContainEqual({ kind: "occupantLeft", id });
      });
    });
  });
});

describe("세션을 찾는 DB 가 연결만 받고 답하지 않으면", () => {
  it("세션 쿠키가 있는 홈 WebSocket 연결도 오래 기다리지 않고 방문자로 welcome 을 받는다", async () => {
    const held: Socket[] = [];
    const silentDb = createServer((socket) => {
      held.push(socket);
    });

    silentDb.listen(0, "127.0.0.1");
    await once(silentDb, "listening");

    const address = silentDb.address();

    if (address === null || typeof address === "string") {
      throw new Error("답하지 않는 DB 의 포트를 알 수 없습니다");
    }

    const { db, pool } = createDb(
      `postgres://postgres:postgres@127.0.0.1:${address.port}/postgres`,
    );
    const app = await buildApp({ db, webOrigin: WEB });
    const url = new URL(
      "/api/home",
      await app.listen({ host: "127.0.0.1", port: 0 }),
    );

    url.protocol = "ws:";
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const socket = new WebSocket(url, {
      origin: WEB,
      headers: { cookie: "session=token-from-yesterday" },
    });
    const inbox: unknown[] = [];

    socket.addEventListener("message", ({ data }) => {
      if (typeof data !== "string") {
        throw new Error("서버는 텍스트 메시지만 보내야 합니다");
      }

      inbox.push(JSON.parse(data));
    });

    try {
      const received = await waitWithinFakeTime(3000 + 1000, () =>
        inbox.length > 0 ? inbox : undefined,
      );

      expect(received).toEqual([
        { kind: "welcome", occupants: [], asOwner: false },
      ]);
    } finally {
      socket.terminate();
      vi.useRealTimers();

      for (const waiting of held) {
        waiting.destroy();
      }

      silentDb.close();
      await app.close();
      await pool.end();
    }
  });
});
