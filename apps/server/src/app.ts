import websocket from "@fastify/websocket";
import Fastify, { type FastifyServerOptions } from "fastify";

import type { Db } from "./db/client.js";
import { healthRoutes } from "./routes/health.js";
import { homeRoutes } from "./routes/home.js";
import { sessionRoutes } from "./routes/session.js";

const MAX_MESSAGE_BYTES = 1024;

export interface AppOptions {
  readonly logger?: FastifyServerOptions["logger"];
  readonly db: Db;
  readonly webOrigin: string;
}

export async function buildApp({ logger = false, db, webOrigin }: AppOptions) {
  const app = Fastify({ logger });

  // 풀에서 쉬던 연결이 끊기면 pg 는 풀에 error 를 보냅니다. 듣는 곳이 없으면 프로세스가 끝납니다.
  function logIdleConnectionError(err: Error): void {
    app.log.warn({ err }, "an idle DB connection failed; the pool dropped it");
  }

  db.$client.on("error", logIdleConnectionError);
  app.addHook("onClose", async () => {
    db.$client.off("error", logIdleConnectionError);
  });

  await app.register(websocket, { options: { maxPayload: MAX_MESSAGE_BYTES } });
  await app.register(healthRoutes, { prefix: "/api" });
  await app.register(homeRoutes, { prefix: "/api", db, webOrigin });
  await app.register(sessionRoutes, { prefix: "/api", db, webOrigin });

  return app;
}
