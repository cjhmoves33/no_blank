import { randomUUID } from "node:crypto";

import { type ClientMessage, parseClientMessage } from "@no-blank/shared";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { WebSocket } from "ws";

import { findSessionAccount } from "../accounts/sessions.js";
import type { Db } from "../db/client.js";
import {
  type ConnectionId,
  emptyHome,
  type HomeEvent,
  type Owner,
  step,
} from "../home/home.js";
import { fromWebOnly, readSessionToken } from "./session-cookie.js";

export interface HomeRoutesOptions {
  readonly db: Db;
  readonly webOrigin: string;
}

const TICK_MILLISECONDS = 1000;
const PING_MILLISECONDS = 30_000;
const SESSION_LOOKUP_LIMIT_MILLISECONDS = 3000;

export const homeRoutes: FastifyPluginAsync<HomeRoutesOptions> = async (
  app,
  { db, webOrigin },
) => {
  let home = emptyHome();
  const sockets = new Map<ConnectionId, WebSocket>();
  const ownersFoundBeforeUpgrade = new WeakMap<FastifyRequest, Owner | null>();

  async function findOwnerBeforeUpgrade(
    request: FastifyRequest,
  ): Promise<void> {
    ownersFoundBeforeUpgrade.set(request, await ownerOf(db, request));
  }

  function apply(event: HomeEvent): void {
    const stepped = step(home, event);

    home = stepped.home;

    for (const { to, message } of stepped.deliveries) {
      sockets.get(to)?.send(JSON.stringify(message));
    }
  }

  const ticker = setInterval(() => {
    apply({ kind: "ticked", now: performance.now() });
  }, TICK_MILLISECONDS);

  app.addHook("onClose", async () => {
    clearInterval(ticker);
  });

  app.get(
    "/home",
    {
      websocket: true,
      preValidation: [fromWebOnly(webOrigin), findOwnerBeforeUpgrade],
    },
    (socket, request) => {
      const connection = randomUUID();

      sockets.set(connection, socket);
      keepAlive(socket);
      apply({
        kind: "connected",
        connection,
        owner: ownersFoundBeforeUpgrade.get(request) ?? null,
      });

      socket.on("message", (data) => {
        // ws 는 닫기를 시작한 뒤에도 닫기 핸드셰이크가 끝날 때까지 메시지를 넘깁니다.
        if (socket.readyState !== socket.OPEN) {
          return;
        }

        // binaryType 이 기본값(nodebuffer)이므로 ws 는 메시지를 늘 Buffer 하나로 줍니다.
        const message = Buffer.isBuffer(data)
          ? readMessage(data.toString())
          : null;

        if (message === null) {
          socket.close(1008);

          return;
        }

        apply(eventOf(connection, message));
      });

      socket.on("close", () => {
        sockets.delete(connection);
        apply({ kind: "disconnected", connection });
      });
    },
  );
};

async function ownerOf(db: Db, request: FastifyRequest): Promise<Owner | null> {
  const token = readSessionToken(request.headers.cookie);

  if (token === null) {
    return null;
  }

  try {
    const account = await withinLookupLimit(findSessionAccount(db, token));

    return account === null ? null : { name: account.name };
  } catch (err) {
    request.log.warn(
      { err },
      "session lookup failed or timed out; connecting as a visitor",
    );

    return null;
  }
}

function withinLookupLimit<T>(lookup: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(
        new Error(
          `session lookup took over ${SESSION_LOOKUP_LIMIT_MILLISECONDS}ms`,
        ),
      );
    }, SESSION_LOOKUP_LIMIT_MILLISECONDS);
  });

  return Promise.race([lookup, timedOut]).finally(() => {
    clearTimeout(timer);
  });
}

/** 노트북 덮개를 닫거나 네트워크가 끊기면 닫기 신호 없이 연결이 사라져서, 그 사람이 자기 자리를 계속 차지합니다. */
function keepAlive(socket: WebSocket): void {
  let awaitingPong = false;
  const pinger = setInterval(() => {
    if (awaitingPong) {
      socket.terminate();

      return;
    }

    awaitingPong = true;
    socket.ping();
  }, PING_MILLISECONDS);

  socket.on("pong", () => {
    awaitingPong = false;
  });
  socket.on("close", () => {
    clearInterval(pinger);
  });
}

function readMessage(text: string): ClientMessage | null {
  try {
    return parseClientMessage(JSON.parse(text));
  } catch {
    return null;
  }
}

function eventOf(connection: ConnectionId, message: ClientMessage): HomeEvent {
  if (message.kind === "wentAway" || message.kind === "say") {
    return { ...message, connection, now: performance.now() };
  }

  return { ...message, connection };
}
