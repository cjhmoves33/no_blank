#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const APP = join(ROOT, "apps/workbench");
const VERIFY_DIR = join(ROOT, ".claude/verify/workbench");
const STATE = join(VERIFY_DIR, "server.json");
const LOG = join(VERIFY_DIR, "server.log");
const UP_LOCK = join(VERIFY_DIR, "up.lock");
const USER_DEV_PORT = 3200;
const PORTS = { first: USER_DEV_PORT + 1, last: 3299 };
const TITLE = "<title>no_blank 작업대</title>";
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const COMMANDS = { up, doctor, down };
const command = COMMANDS[process.argv[2]];

if (!command) {
  console.error("usage: node server.mjs up|doctor|down");
  process.exit(2);
}

process.exitCode = (await command()) ? 0 : 1;

async function up() {
  mkdirSync(VERIFY_DIR, { recursive: true });

  while (!takeUpLock()) {
    await wait(500);
  }

  try {
    return await startOrReuse();
  } finally {
    rmSync(UP_LOCK, { force: true });
  }
}

function takeUpLock() {
  try {
    writeFileSync(UP_LOCK, String(process.pid), { flag: "wx" });

    return true;
  } catch (error) {
    if (error.code !== "EEXIST") {
      throw error;
    }

    if (!isAlive(Number(readFileSync(UP_LOCK, "utf8")))) {
      rmSync(UP_LOCK, { force: true });
    }

    return false;
  }
}

async function startOrReuse() {
  const recorded = readState();

  if (recorded && servesHere(recorded.pid)) {
    console.log(`reusing ${recorded.owner} server ${recorded.url}`);

    return doctor();
  }

  rmSync(STATE, { force: true });

  const users = listenersIn(APP);

  if (users.length > 0) {
    const { pid, port } = users[0];

    writeState({ owner: "user", pid, port, url: urlOf(port) });
    console.log(`reusing user server ${urlOf(port)} (left running by down)`);

    return doctor();
  }

  const port = freePort();

  if (!port) {
    console.error(`Error: no free port in ${PORTS.first}-${PORTS.last}`);

    return false;
  }

  const log = openSync(LOG, "w");
  // 새 프로세스 그룹으로 띄워서, down 이 next dev 가 낳은 자식까지 그룹째 끌 수 있게 합니다.
  const server = spawn(
    process.execPath,
    [
      join(APP, "node_modules/next/dist/bin/next"),
      "dev",
      "--port",
      String(port),
    ],
    { cwd: APP, detached: true, stdio: ["ignore", log, log] },
  );

  server.unref();
  writeState({ owner: "verify", pid: server.pid, port, url: urlOf(port) });
  console.log(`starting ${urlOf(port)} (pid ${server.pid}, log ${LOG})`);

  // next dev 는 /room 을 처음 열 때 컴파일하므로, 그 응답이 올 때까지가 준비입니다.
  for (let i = 0; i < 120; i++) {
    if (!isAlive(server.pid)) {
      console.error("Error: next dev exited. Last lines of the log:");
      console.error(tail(LOG));
      rmSync(STATE, { force: true });

      return false;
    }

    if ((await roomPage(port)).ok) {
      return doctor();
    }

    await wait(1000);
  }

  console.error(`Error: ${urlOf(port)}/room did not answer in 120s`);

  return false;
}

async function doctor() {
  const results = [];
  const report = (ok, line) => {
    results.push(ok);
    console.log(`${ok ? "ok  " : "FAIL"} ${line}`);
  };
  const major = Number(process.versions.node.split(".")[0]);

  report(major >= 24, `node ${process.versions.node} (24 or later)`);
  report(existsSync(CHROME), `chrome at ${CHROME}`);

  const state = readState();

  if (!state) {
    report(false, "no server recorded: run `server.mjs up`");

    return false;
  }

  report(
    servesHere(state.pid),
    `${state.owner} server pid ${state.pid} runs in ${APP}`,
  );

  const listener = listenersIn(APP).find(({ port }) => port === state.port);

  report(
    Boolean(listener),
    `port ${state.port} is served from ${APP} (this worktree)`,
  );

  const room = await roomPage(state.port);

  report(
    room.ok && room.html.includes(TITLE),
    `${state.url}/room answers 200 with the workbench title`,
  );

  const head = git("rev-parse", "--short", "HEAD");
  const changed = git("status", "--porcelain").split("\n").filter(Boolean);

  console.log(
    `info serving the working tree: HEAD ${head}, ${changed.length} changed files`,
  );
  console.log(`info url ${state.url}/room`);

  return results.every(Boolean);
}

async function down() {
  const state = readState();

  if (!state) {
    console.log("nothing to stop");

    return true;
  }

  if (state.owner === "user") {
    rmSync(STATE, { force: true });
    console.log(`left the user server ${state.url} running`);

    return true;
  }

  // 기록한 서버가 이미 죽었으면 그 PID 를 다른 프로세스가 쓰고 있을 수 있으므로, 이 앱 폴더의 프로세스일 때만 끕니다.
  if (servesHere(state.pid)) {
    process.kill(-state.pid, "SIGTERM");

    for (let i = 0; i < 50 && isGroupAlive(state.pid); i++) {
      await wait(200);
    }

    if (isGroupAlive(state.pid)) {
      process.kill(-state.pid, "SIGKILL");
    }
  } else {
    console.log(`the recorded server pid ${state.pid} is already gone`);
  }

  const stillListening = listenersIn(APP).some(
    ({ port }) => port === state.port,
  );

  rmSync(STATE, { force: true });
  console.log(
    stillListening
      ? `Error: port ${state.port} is still in use`
      : `stopped ${state.url}`,
  );

  return !stillListening;
}

function urlOf(port) {
  return `http://localhost:${port}`;
}

async function roomPage(port) {
  try {
    const response = await fetch(`${urlOf(port)}/room`, {
      signal: AbortSignal.timeout(60_000),
    });

    return { ok: response.ok, html: await response.text() };
  } catch {
    return { ok: false, html: "" };
  }
}

function freePort() {
  for (let port = PORTS.first; port <= PORTS.last; port++) {
    if (listenersOn(port).length === 0) {
      return port;
    }
  }

  return undefined;
}

function listenersIn(folder) {
  return listeners().filter(({ pid }) => cwdOf(pid) === folder);
}

function listenersOn(port) {
  return listeners().filter((listener) => listener.port === port);
}

function listeners() {
  const found = [];
  let pid;

  for (const line of run("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", "-Fpn"])) {
    if (line.startsWith("p")) {
      pid = Number(line.slice(1));
    } else if (line.startsWith("n")) {
      const port = Number(line.slice(line.lastIndexOf(":") + 1));

      if (!found.some((seen) => seen.pid === pid && seen.port === port)) {
        found.push({ pid, port });
      }
    }
  }

  return found;
}

function cwdOf(pid) {
  return run("lsof", ["-a", "-d", "cwd", "-p", String(pid), "-Fn"])
    .find((line) => line.startsWith("n"))
    ?.slice(1);
}

// lsof 는 찾은 것이 없으면 1 로 끝나므로, 실패를 빈 결과로 봅니다.
function run(file, args) {
  try {
    return execFileSync(file, args, { encoding: "utf8" }).split("\n");
  } catch {
    return [];
  }
}

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

function isAlive(pid) {
  return signal(pid);
}

function servesHere(pid) {
  return isAlive(pid) && cwdOf(pid) === APP;
}

function isGroupAlive(pid) {
  return signal(-pid);
}

function signal(target) {
  try {
    process.kill(target, 0);

    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function readState() {
  return existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : null;
}

function writeState(state) {
  writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`);
}

function tail(file) {
  return existsSync(file)
    ? readFileSync(file, "utf8").trimEnd().split("\n").slice(-20).join("\n")
    : "(no log)";
}
