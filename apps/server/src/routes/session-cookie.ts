import type { FastifyReply, FastifyRequest } from "fastify";

import { SESSION_DAYS } from "../accounts/sessions.js";

const COOKIE_NAME = "session";
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

export function sessionCookie(webOrigin: string) {
  const attributes = [
    "Path=/api",
    "HttpOnly",
    "SameSite=Lax",
    ...(new URL(webOrigin).protocol === "https:" ? ["Secure"] : []),
  ].join("; ");

  return {
    issue(token: string): string {
      return `${COOKIE_NAME}=${token}; ${attributes}; Max-Age=${SESSION_SECONDS}`;
    },
    clear(): string {
      return `${COOKIE_NAME}=; ${attributes}; Max-Age=0`;
    },
  };
}

export function readSessionToken(header: string | undefined): string | null {
  for (const pair of header?.split(";") ?? []) {
    const [name, value] = pair.trim().split("=", 2);

    if (name === COOKIE_NAME && value !== undefined && value !== "") {
      return value;
    }
  }

  return null;
}

// 브라우저가 쿠키를 저절로 실어 보내므로, 다른 사이트의 페이지가 보낸 요청을 Origin 으로 거릅니다(ADR 0006).
export function fromWebOnly(webOrigin: string) {
  return async function (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | undefined> {
    return request.headers.origin === webOrigin
      ? undefined
      : reply.code(403).send();
  };
}
