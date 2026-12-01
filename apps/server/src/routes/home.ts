import { randomUUID } from "node:crypto";

import { type ClientMessage, parseClientMessage } from "@no-blank/shared";
import type { FastifyPluginAsync } from "fastify";
import type { WebSocket } from "ws";

import {
  type ConnectionId,
  emptyHome,
  type HomeEvent,
  step,
} from "../home/home.js";

const TICK_MILLISECONDS = 1000;
const PING_MILLISECONDS = 30_000;

export const homeRoutes: FastifyPluginAsync = async (app) => {
  let home = emptyHome();
  const sockets = new Map<ConnectionId, WebSocket>();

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

  app.get("/home", { websocket: true }, (socket) => {
    const connection = randomUUID();

    sockets.set(connection, socket);
    keepAlive(socket);
    apply({ kind: "connected", connection });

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
  });
};

/**
 * 노트북 덮개를 닫거나 네트워크가 끊기면 닫기 신호 없이 연결이 사라져서, 그 사람이 방문자 자리를 계속 차지합니다.
 * 그래서 PING_MILLISECONDS 마다 ping 을 보내고, 다음 ping 때까지 pong 이 없으면 연결을 끊습니다.
 */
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
  if (message.kind === "wentAway") {
    return { kind: "wentAway", connection, now: performance.now() };
  }

  return { ...message, connection };
}
