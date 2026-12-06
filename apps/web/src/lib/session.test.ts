import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { currentAccount, logIn, logOut } from "./session";

interface SentRequest {
  readonly url: string;
  readonly method: string;
  readonly credentials: RequestCredentials | undefined;
  readonly body: unknown;
}

let sent: SentRequest[] = [];
let answer: () => Response = () => new Response(null, { status: 204 });

function fakeFetch(input: URL | string, init: RequestInit = {}) {
  sent.push({
    url: String(input),
    method: init.method ?? "GET",
    credentials: init.credentials,
    body: typeof init.body === "string" ? JSON.parse(init.body) : init.body,
  });

  return Promise.resolve(answer());
}

describe("session", () => {
  beforeEach(() => {
    sent = [];
    answer = () => new Response(null, { status: 204 });
    vi.stubGlobal("fetch", fakeFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("logIn", () => {
    it("아이디와 비밀번호를 쿠키를 받을 수 있게 server 의 /api/login 에 보낸다", async () => {
      await logIn({ loginId: "operator", password: "correct horse battery" });

      expect(sent).toEqual([
        {
          url: "http://localhost:4000/api/login",
          method: "POST",
          credentials: "include",
          body: { loginId: "operator", password: "correct horse battery" },
        },
      ]);
    });

    it.each([
      [204, "loggedIn"],
      [401, "wrong"],
      [429, "blocked"],
      [403, "failed"],
      [500, "failed"],
    ])("응답이 %i 이면 %s 이다", async (status, result) => {
      answer = () => new Response(null, { status });

      expect(await logIn({ loginId: "operator", password: "pw" })).toBe(result);
    });

    it("server 에 닿지 못하면 failed 이다", async () => {
      vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));

      expect(await logIn({ loginId: "operator", password: "pw" })).toBe(
        "failed",
      );
    });
  });

  describe("currentAccount", () => {
    it("쿠키를 실어 /api/session 에 묻고, 로그인한 계정의 이름을 돌려준다", async () => {
      answer = () => Response.json({ account: { name: "운영자" } });

      expect(await currentAccount()).toEqual({ name: "운영자" });
      expect(sent).toMatchObject([
        {
          url: "http://localhost:4000/api/session",
          method: "GET",
          credentials: "include",
        },
      ]);
    });

    it("로그인하지 않았으면 null 이다", async () => {
      answer = () => Response.json({ account: null });

      expect(await currentAccount()).toBeNull();
    });

    it("server 가 실패하면 오류를 던진다", async () => {
      answer = () => new Response(null, { status: 500 });

      await expect(currentAccount()).rejects.toThrow("500");
    });
  });

  describe("logOut", () => {
    it("쿠키를 실어 /api/logout 에 보낸다", async () => {
      await logOut();

      expect(sent).toMatchObject([
        {
          url: "http://localhost:4000/api/logout",
          method: "POST",
          credentials: "include",
        },
      ]);
    });

    it("server 가 거절하면 오류를 던진다", async () => {
      answer = () => new Response(null, { status: 403 });

      await expect(logOut()).rejects.toThrow("403");
    });
  });

  describe("세션 store", () => {
    async function freshSession() {
      vi.resetModules();

      return import("./session");
    }

    it("처음 구독하면 /api/session 에 묻고, 답을 받으면 구독자에게 알린다", async () => {
      answer = () => Response.json({ account: { name: "운영자" } });
      const { subscribeToAccount, accountSnapshot } = await freshSession();
      const seen: unknown[] = [];

      subscribeToAccount(() => {
        seen.push(accountSnapshot());
      });

      expect(accountSnapshot()).toBeNull();
      await vi.waitFor(() => {
        expect(seen).toEqual([{ name: "운영자" }]);
      });
      expect(sent.map(({ url }) => url)).toEqual([
        "http://localhost:4000/api/session",
      ]);
    });

    it("다시 물었는데 server 가 실패하면 로그인하지 않은 것(null)으로 둔다", async () => {
      answer = () => Response.json({ account: { name: "운영자" } });
      const { subscribeToAccount, accountSnapshot } = await freshSession();
      const leave = subscribeToAccount(() => {});

      await vi.waitFor(() => {
        expect(accountSnapshot()).toEqual({ name: "운영자" });
      });
      leave();
      answer = () => new Response(null, { status: 500 });
      subscribeToAccount(() => {});

      await vi.waitFor(() => {
        expect(accountSnapshot()).toBeNull();
      });
    });

    it("이미 구독 중일 때 더 구독해도 다시 묻지 않는다", async () => {
      answer = () => Response.json({ account: null });
      const { subscribeToAccount } = await freshSession();

      subscribeToAccount(() => {});
      subscribeToAccount(() => {});

      expect(sent).toHaveLength(1);
    });

    it("구독이 모두 풀렸다가 다시 구독하면 다시 묻는다", async () => {
      answer = () => Response.json({ account: null });
      const { subscribeToAccount } = await freshSession();
      const leaveFirst = subscribeToAccount(() => {});
      const leaveSecond = subscribeToAccount(() => {});

      leaveFirst();
      leaveSecond();
      subscribeToAccount(() => {});

      expect(sent).toHaveLength(2);
    });

    it("늦게 온 옛 답이 새 답을 덮지 않는다", async () => {
      const replies: ((response: Response) => void)[] = [];

      vi.stubGlobal(
        "fetch",
        () =>
          new Promise<Response>((resolve) => {
            replies.push(resolve);
          }),
      );
      const { subscribeToAccount, accountSnapshot } = await freshSession();
      const leave = subscribeToAccount(() => {});

      leave();
      subscribeToAccount(() => {});
      replies[1]?.(Response.json({ account: { name: "운영자" } }));
      await vi.waitFor(() => {
        expect(accountSnapshot()).toEqual({ name: "운영자" });
      });
      replies[0]?.(Response.json({ account: null }));
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(accountSnapshot()).toEqual({ name: "운영자" });
    });
  });
});
