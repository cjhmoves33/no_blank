import {
  type LoginRequest,
  parseLoginId,
  parseLoginRequest,
  parsePassword,
  type SessionResponse,
} from "@no-blank/shared";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";

import { checkLogin } from "../accounts/accounts.js";
import { createLoginThrottle } from "../accounts/login-throttle.js";
import {
  endSession,
  findSessionAccount,
  SESSION_DAYS,
  startSession,
} from "../accounts/sessions.js";
import type { Db } from "../db/client.js";

export interface SessionRoutesOptions {
  readonly db: Db;
  readonly webOrigin: string;
}

const COOKIE_NAME = "session";
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;
const LOGIN_BODY_LIMIT_BYTES = 1024;

type Attempt =
  | { readonly kind: "loggedIn"; readonly token: string }
  | { readonly kind: "wrong" }
  | { readonly kind: "blocked"; readonly until: number };

export const sessionRoutes: FastifyPluginAsync<SessionRoutesOptions> = async (
  app,
  { db, webOrigin },
) => {
  const throttle = createLoginThrottle();
  const cookie = sessionCookie(new URL(webOrigin).protocol === "https:");

  // 브라우저가 쿠키를 저절로 실어 보내므로, 다른 사이트의 페이지가 보낸 요청을 Origin 으로 거릅니다(ADR 0006).
  async function fromWebOnly(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | undefined> {
    return request.headers.origin === webOrigin
      ? undefined
      : reply.code(403).send();
  }

  async function attempt({
    loginId,
    password,
  }: LoginRequest): Promise<Attempt> {
    const validId = parsedOrNull(parseLoginId, loginId);
    const validPassword = parsedOrNull(parsePassword, password);

    // 규칙에 맞지 않는 아이디나 비밀번호는 어떤 계정의 것도 될 수 없으므로 세지 않습니다.
    // 세면 해시를 확인하지 않는 값싼 요청만으로 실패 기록을 한없이 늘릴 수 있습니다.
    if (validId === null || validPassword === null) {
      return { kind: "wrong" };
    }

    const until = throttle.admit(validId);

    if (until !== null) {
      return { kind: "blocked", until };
    }

    const account = await checkLogin(db, validId, validPassword);

    if (account === null) {
      return { kind: "wrong" };
    }

    throttle.forgive(validId);

    return { kind: "loggedIn", token: await startSession(db, account) };
  }

  app.addHook("onRequest", async (request, reply) => {
    reply.header("vary", "Origin");

    if (request.headers.origin === webOrigin) {
      reply.header("access-control-allow-origin", webOrigin);
      reply.header("access-control-allow-credentials", "true");
    }
  });

  for (const path of ["/login", "/logout"]) {
    app.options(path, async (_request, reply) => {
      return reply
        .header("access-control-allow-methods", "POST")
        .header("access-control-allow-headers", "content-type")
        .header("access-control-max-age", "600")
        .code(204)
        .send();
    });
  }

  app.post(
    "/login",
    { onRequest: fromWebOnly, bodyLimit: LOGIN_BODY_LIMIT_BYTES },
    async (request, reply) => {
      let credentials: LoginRequest;

      try {
        credentials = parseLoginRequest(request.body);
      } catch {
        return reply.code(400).send();
      }

      const result = await attempt(credentials);

      switch (result.kind) {
        case "loggedIn":
          return reply
            .header("set-cookie", cookie.issue(result.token))
            .code(204)
            .send();
        case "wrong":
          return reply.code(401).send();
        case "blocked":
          return reply
            .header(
              "retry-after",
              Math.ceil((result.until - Date.now()) / 1000),
            )
            .code(429)
            .send();
      }
    },
  );

  app.post("/logout", { onRequest: fromWebOnly }, async (request, reply) => {
    const token = cookie.read(request.headers.cookie);

    if (token !== null) {
      await endSession(db, token);
    }

    return reply.header("set-cookie", cookie.clear()).code(204).send();
  });

  app.get("/session", async (request, reply) => {
    const token = cookie.read(request.headers.cookie);
    const account = token === null ? null : await findSessionAccount(db, token);

    reply.header("cache-control", "no-store");

    return {
      account: account === null ? null : { name: account.name },
    } satisfies SessionResponse;
  });
};

function parsedOrNull(
  parse: (input: unknown) => string,
  input: string,
): string | null {
  try {
    return parse(input);
  } catch {
    return null;
  }
}

function sessionCookie(secure: boolean) {
  const attributes = [
    "Path=/api",
    "HttpOnly",
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ].join("; ");

  return {
    issue(token: string): string {
      return `${COOKIE_NAME}=${token}; ${attributes}; Max-Age=${SESSION_SECONDS}`;
    },
    clear(): string {
      return `${COOKIE_NAME}=; ${attributes}; Max-Age=0`;
    },
    read(header: string | undefined): string | null {
      for (const pair of header?.split(";") ?? []) {
        const [name, value] = pair.trim().split("=", 2);

        if (name === COOKIE_NAME && value !== undefined && value !== "") {
          return value;
        }
      }

      return null;
    },
  };
}
