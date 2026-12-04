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

  await app.register(websocket, { options: { maxPayload: MAX_MESSAGE_BYTES } });
  await app.register(healthRoutes, { prefix: "/api" });
  await app.register(homeRoutes, { prefix: "/api", db, webOrigin });
  await app.register(sessionRoutes, { prefix: "/api", db, webOrigin });

  return app;
}
