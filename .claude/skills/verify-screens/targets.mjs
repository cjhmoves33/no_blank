import { join, resolve } from "node:path";

export const ROOT = resolve(import.meta.dirname, "../../..");

const nextDev = (folder, port) => [
  join(folder, "node_modules/next/dist/bin/next"),
  "dev",
  "--port",
  String(port),
];

function workbench() {
  const folder = join(ROOT, "apps/workbench");

  return {
    name: "workbench",
    folder,
    ports: { first: 3201, last: 3299 },
    path: "/room",
    contains: "<title>no_blank 작업대</title>",
    start: (ports) => ({ args: nextDev(folder, ports.workbench) }),
  };
}

// 메모리 안의 Postgres 는 메모리를 800 MB 쯤 더 쓰므로(2026-12-25 측정), 주인으로 로그인할 때만 띄웁니다.
const API_ENTRY = process.env.WITH_OWNER
  ? join(import.meta.dirname, "home-api-with-owner.mjs")
  : "src/server.ts";

function api() {
  return {
    name: "api",
    folder: join(ROOT, "apps/server"),
    ports: { first: 4001, last: 4099 },
    path: "/api/health",
    contains: '"status":"ok"',
    start: (ports) => ({
      args: ["--conditions=source", "--import", "tsx", API_ENTRY],
      env: {
        PORT: String(ports.api),
        WEB_ORIGIN: `http://localhost:${ports.web}`,
      },
    }),
  };
}

function web() {
  const folder = join(ROOT, "apps/web");

  return {
    name: "web",
    folder,
    ports: { first: 3101, last: 3199 },
    path: "/",
    contains: "<title>no_blank</title>",
    start: (ports) => ({
      args: nextDev(folder, ports.web),
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${ports.api}` },
    }),
  };
}

// 마지막 서버가 드라이버가 여는 페이지의 서버입니다.
export const TARGETS = {
  workbench: { servers: [workbench()] },
  home: { servers: [api(), web()] },
};

export function verifyDir(targetName) {
  return join(ROOT, ".claude/verify", targetName);
}
