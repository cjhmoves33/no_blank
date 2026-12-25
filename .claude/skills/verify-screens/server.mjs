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
import { join } from "node:path";

import { cwdOf, listeners } from "./processes.mjs";
import { ROOT, TARGETS, verifyDir } from "./targets.mjs";

const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const READY_TIMEOUT_SECONDS = 120;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const COMMANDS = { up, doctor, down };
const [commandName, targetName] = process.argv.slice(2);
const command = COMMANDS[commandName];
const target = TARGETS[targetName];

if (!command || !target) {
  console.error(
    `usage: node server.mjs up|doctor|down ${Object.keys(TARGETS).join("|")}`,
  );
  process.exit(2);
}

const VERIFY_DIR = verifyDir(targetName);
const STATE = join(VERIFY_DIR, "server.json");
const UP_LOCK = join(VERIFY_DIR, "up.lock");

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

  if (recorded?.servers.every(servesHere)) {
    console.log(`reusing ${recorded.owner} server ${urlOf(recorded.servers)}`);

    return doctor();
  }

  if (recorded) {
    await stopServers(recorded);
  }

  const users = target.servers.map((server) => ({
    ...server,
    ...listeners().find(({ pid }) => cwdOf(pid) === server.folder),
  }));
  const running = users.filter(({ pid }) => pid !== undefined);

  if (running.length === users.length) {
    writeState("user", users);
    console.log(`reusing user server ${urlOf(users)} (left running by down)`);

    return doctor();
  }

  if (running.length > 0) {
    console.error(
      `Error: only ${running.map(({ folder, port }) => `${folder} (port ${port})`).join(", ")} is running: start the rest with pnpm dev, or stop it so that up can start its own`,
    );

    return false;
  }

  return startServers();
}

async function startServers() {
  const taken = new Set(listeners().map(({ port }) => port));
  const servers = target.servers.map((server) => ({
    ...server,
    port: freePort(server.ports, taken),
  }));

  if (servers.some(({ port }) => port === undefined)) {
    console.error("Error: no free port for a server");

    return false;
  }

  const ports = Object.fromEntries(
    servers.map(({ name, port }) => [name, port]),
  );
  const started = servers.map((server) => start(server, ports));

  writeState("verify", started);

  for (const server of started) {
    if (!(await becameReady(server))) {
      await stopServers(readState());

      return false;
    }
  }

  return doctor();
}

function start(server, ports) {
  const { args, env } = server.start(ports);
  const log = openSync(logOf(server), "w");
  // 새 프로세스 그룹으로 띄워서, down 이 서버가 낳은 자식까지 그룹째 끌 수 있게 합니다.
  const child = spawn(process.execPath, args, {
    cwd: server.folder,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ["ignore", log, log],
  });

  child.unref();
  console.log(
    `starting ${server.name} on port ${server.port} (pid ${child.pid}, log ${logOf(server)})`,
  );

  return { ...server, pid: child.pid };
}

// next dev 는 페이지를 처음 열 때 컴파일하므로, 그 응답이 올 때까지가 준비입니다.
async function becameReady(server) {
  for (let i = 0; i < READY_TIMEOUT_SECONDS; i++) {
    if (!isAlive(server.pid)) {
      console.error(
        `Error: ${server.name} exited. Last lines of the log:\n${tail(logOf(server))}`,
      );

      return false;
    }

    if (await answers(server)) {
      return true;
    }

    await wait(1000);
  }

  console.error(
    `Error: ${server.name} did not answer in ${READY_TIMEOUT_SECONDS}s`,
  );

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
    report(
      false,
      `no server recorded: run \`server.mjs up ${targetName}\` first`,
    );

    return false;
  }

  for (const server of state.servers) {
    const { name, folder, pid, port, path } = server;

    report(
      servesHere(server),
      `${state.owner} ${name} pid ${pid} runs in ${folder} (this worktree)`,
    );
    report(
      listeners().some(
        (listener) => listener.port === port && cwdOf(listener.pid) === folder,
      ),
      `port ${port} is served from ${folder}`,
    );
    report(
      await answers(server),
      `http://localhost:${port}${path} answers 200 with the expected page`,
    );
  }

  const head = git("rev-parse", "--short", "HEAD");
  const changed = git("status", "--porcelain").split("\n").filter(Boolean);

  console.log(
    `info serving the working tree: HEAD ${head}, ${changed.length} changed files`,
  );
  console.log(`info url ${urlOf(state.servers)}`);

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
    console.log(`left the user server ${urlOf(state.servers)} running`);

    return true;
  }

  return stopServers(state);
}

async function stopServers({ owner, servers }) {
  // 기록한 서버가 이미 죽었으면 그 PID 를 다른 프로세스가 쓰고 있을 수 있으므로, 이 앱 폴더의 프로세스일 때만 끕니다.
  const ours = owner === "verify" ? servers.filter(servesHere) : [];

  await Promise.all(ours.map(({ pid }) => stopGroup(pid)));

  const left = ours.filter(({ port }) =>
    listeners().some((listener) => listener.port === port),
  );

  rmSync(STATE, { force: true });

  for (const { name, port } of ours) {
    console.log(`stopped ${name} on port ${port}`);
  }

  for (const { name, port } of left) {
    console.error(`Error: port ${port} of ${name} is still in use`);
  }

  return left.length === 0;
}

async function stopGroup(pid) {
  process.kill(-pid, "SIGTERM");

  for (let i = 0; i < 50 && isAlive(-pid); i++) {
    await wait(200);
  }

  if (isAlive(-pid)) {
    process.kill(-pid, "SIGKILL");
  }
}

async function answers({ port, path, contains }) {
  try {
    const response = await fetch(`http://localhost:${port}${path}`, {
      signal: AbortSignal.timeout(60_000),
    });

    return response.ok && (await response.text()).includes(contains);
  } catch {
    return false;
  }
}

function freePort({ first, last }, taken) {
  for (let port = first; port <= last; port++) {
    if (!taken.has(port)) {
      return port;
    }
  }

  return undefined;
}

function urlOf(servers) {
  const { port, path } = servers.at(-1);

  return `http://localhost:${port}${path}`;
}

function logOf({ name }) {
  return join(VERIFY_DIR, `${name}.log`);
}

function servesHere({ pid, folder }) {
  return isAlive(pid) && cwdOf(pid) === folder;
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

function readState() {
  if (!existsSync(STATE)) {
    return null;
  }

  const { owner, servers } = JSON.parse(readFileSync(STATE, "utf8"));

  return {
    owner,
    servers: target.servers.map((server) => ({
      ...server,
      ...servers.find(({ name }) => name === server.name),
    })),
  };
}

function writeState(owner, servers) {
  const recorded = servers.map(({ name, pid, port }) => ({ name, pid, port }));

  writeFileSync(
    STATE,
    `${JSON.stringify({ owner, servers: recorded }, null, 2)}\n`,
  );
}

function tail(file) {
  return existsSync(file)
    ? readFileSync(file, "utf8").trimEnd().split("\n").slice(-20).join("\n")
    : "(no log)";
}
