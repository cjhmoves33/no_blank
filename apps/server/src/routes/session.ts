import {
  type LoginRequest,
  parseLoginId,
  parseLoginRequestShape,
  parsePassword,
  type SessionResponse,
} from "@no-blank/shared";
import type { FastifyPluginAsync } from "fastify";

import { type Account, checkLogin } from "../accounts/accounts.js";
import { createLoginThrottle } from "../accounts/login-throttle.js";
import {
  endSession,
  findSessionAccount,
  startSession,
} from "../accounts/sessions.js";
import type { Db } from "../db/client.js";
import {
  fromWebOnly,
  readSessionToken,
  sessionCookie,
} from "./session-cookie.js";

export interface SessionRoutesOptions {
  readonly db: Db;
  readonly webOrigin: string;
}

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
  const cookie = sessionCookie(webOrigin);
  const fromWeb = fromWebOnly(webOrigin);

  async function attempt(request: LoginRequest): Promise<Attempt> {
    const possible = possibleCredentials(request);

    if (possible === null) {
      return { kind: "wrong" };
    }

    const admission = throttle.countUnlessBlocked(possible.loginId);

    if (admission.kind === "blocked") {
      return admission;
    }

    let account: Account | null;

    try {
      account = await checkLogin(db, possible.loginId, possible.password);
    } catch (err) {
      throttle.uncount(possible.loginId);
      throw err;
    }

    if (account === null) {
      return { kind: "wrong" };
    }

    throttle.forgive(possible.loginId);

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
    { onRequest: fromWeb, bodyLimit: LOGIN_BODY_LIMIT_BYTES },
    async (request, reply) => {
      let credentials: LoginRequest;

      try {
        credentials = parseLoginRequestShape(request.body);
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

  app.post("/logout", { onRequest: fromWeb }, async (request, reply) => {
    const token = readSessionToken(request.headers.cookie);

    if (token !== null) {
      await endSession(db, token);
    }

    return reply.header("set-cookie", cookie.clear()).code(204).send();
  });

  app.get("/session", async (request, reply) => {
    const token = readSessionToken(request.headers.cookie);
    const account = token === null ? null : await findSessionAccount(db, token);

    reply.header("cache-control", "no-store");

    return {
      account: account === null ? null : { name: account.name },
    } satisfies SessionResponse;
  });
};

function possibleCredentials({
  loginId,
  password,
}: LoginRequest): LoginRequest | null {
  try {
    return {
      loginId: parseLoginId(loginId),
      password: parsePassword(password),
    };
  } catch {
    return null;
  }
}
