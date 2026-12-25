#!/usr/bin/env node
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { constants, tmpdir } from "node:os";
import { join } from "node:path";

import { createOtherPeople } from "./other-people.mjs";
import { cwdOf } from "./processes.mjs";
import { TARGETS, verifyDir } from "./targets.mjs";

const [address, outDir, ...args] = process.argv.slice(2);

if (!address || !outDir) {
  console.error(
    "usage: node driver.mjs <workbench:/path, home:/path or url> <evidence-dir> [step ...]",
  );
  process.exit(2);
}

const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SIZE = process.env.SIZE ?? "1280x800";
const [width, height] = parseSize(SIZE);
const READY = process.env.READY ?? "canvas";
const KNOWN_WARNINGS = [
  // 앱이 아니라 @react-three/fiber 가 three 의 Clock 을 써서 늘 남깁니다.
  "THREE.Clock: This module has been deprecated.",
  // next/image 가 dev 에서만 남기는 성능 제안입니다.
  'Image with src "/owner-character.png" was detected as the Largest Contentful Paint (LCP).',
];
const ANSWER_TIMEOUT_MS = 30_000;
// next dev 는 처음 여는 경로를 그때 컴파일하므로 짧게 자르지 않습니다.
const WAIT_FOR_MS = 60_000;
// 마우스 이동을 이만큼 나눠 보내야 three.js 의 컨트롤과 R3F 가 끌기와 가리키기로 받습니다.
const MOVE_PARTS = 10;
// 같은 장면도 안티에일리어싱 때문에 경계의 픽셀 값이 조금씩 달라지므로, same 과 differ 는 한 채널이라도
// 이보다 크게 다른 픽셀만 바뀐 것으로 셉니다.
const SHADE_STEP = 16;
const SCENE_SETTLE_MS = 3000;
const LATE_ERROR_GRACE_MS = 1000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const recorded = recordedServers(address);
const url = recorded?.url ?? address;

const BUTTON_BITS = { left: 1, right: 2 };

const MODIFIERS = {
  Alt: { bit: 1, code: "AltLeft", key: "Alt", windowsVirtualKeyCode: 18 },
  Control: {
    bit: 2,
    code: "ControlLeft",
    key: "Control",
    windowsVirtualKeyCode: 17,
  },
  Meta: { bit: 4, code: "MetaLeft", key: "Meta", windowsVirtualKeyCode: 91 },
  Shift: { bit: 8, code: "ShiftLeft", key: "Shift", windowsVirtualKeyCode: 16 },
};

const NAMED_KEYS = {
  Escape: { key: "Escape", windowsVirtualKeyCode: 27 },
  Enter: { key: "Enter", windowsVirtualKeyCode: 13 },
  Tab: { key: "Tab", windowsVirtualKeyCode: 9 },
  Space: { key: " ", windowsVirtualKeyCode: 32 },
  Backspace: { key: "Backspace", windowsVirtualKeyCode: 8 },
  Delete: { key: "Delete", windowsVirtualKeyCode: 46 },
  ArrowLeft: { key: "ArrowLeft", windowsVirtualKeyCode: 37 },
  ArrowUp: { key: "ArrowUp", windowsVirtualKeyCode: 38 },
  ArrowRight: { key: "ArrowRight", windowsVirtualKeyCode: 39 },
  ArrowDown: { key: "ArrowDown", windowsVirtualKeyCode: 40 },
};

const ARGUMENTS = {
  text: { example: "room", parse: (text) => text || undefined },
  ms: {
    example: "1000",
    parse: (text) => (/^\d+$/.test(text) ? Number(text) : undefined),
  },
  pixels: { example: "640,400", parse: parsePixels },
  delta: {
    example: "-100",
    parse: (text) => (/^-?\d+$/.test(text) ? Number(text) : undefined),
  },
  keys: { example: "KeyW or Control+KeyA", parse: parseKeys },
  button: {
    example: "right",
    parse: (text) => (text in BUTTON_BITS ? text : undefined),
  },
  switch: {
    example: "on",
    parse: (text) => ({ on: true, off: false })[text],
  },
  rate: {
    example: "0.1",
    parse: (text) =>
      /^\d+(\.\d+)?$/.test(text) && Number(text) > 0 ? Number(text) : undefined,
  },
  person: { example: "민수", parse: (text) => text || undefined },
  personAt: { example: "민수,3.25,4.75", parse: parsePersonAt },
  personSaying: { example: "민수,안녕하세요", parse: parsePersonSaying },
  shots: {
    example: "before,after or before,after,0,60,1280,300",
    parse: parseShots,
  },
};

const STEPS = {
  shot: { takes: "text", run: shoot },
  wait: { takes: "ms", run: wait },
  "wait-for": { takes: "text", run: waitFor },
  eval: {
    takes: "text",
    run: async (expression) => JSON.stringify(await evaluate(expression)),
  },
  check: { takes: "text", run: check },
  same: { takes: "shots", run: (shots) => compareShots(shots, false) },
  differ: { takes: "shots", run: (shots) => compareShots(shots, true) },
  click: {
    takes: "text",
    sendsInput: true,
    run: (selector) =>
      clickElement(`document.querySelector(${JSON.stringify(selector)})`),
  },
  "click-text": {
    takes: "text",
    sendsInput: true,
    run: (text) =>
      clickElement(
        `[...document.querySelectorAll("button, a, label")].find((element) => element.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(text)})`,
      ),
  },
  "click-at": { takes: "pixels", sendsInput: true, run: clickAt },
  "move-to": { takes: "pixels", sendsInput: true, run: moveTo },
  "jump-to": { takes: "pixels", sendsInput: true, run: jumpTo },
  "move-by": {
    takes: "pixels",
    sendsInput: true,
    run: (by) => moveTo(offset(by)),
  },
  "drag-left": {
    takes: "pixels",
    sendsInput: true,
    run: (by) => drag("left", by),
  },
  "drag-right": {
    takes: "pixels",
    sendsInput: true,
    run: (by) => drag("right", by),
  },
  "mouse-down": { takes: "button", sendsInput: true, run: pressButton },
  "mouse-up": { takes: "button", sendsInput: true, run: releaseButton },
  wheel: {
    takes: "delta",
    sendsInput: true,
    run: (deltaY) => turnWheel(deltaY, 0),
  },
  "ctrl-wheel": {
    takes: "delta",
    sendsInput: true,
    run: (deltaY) => turnWheel(deltaY, MODIFIERS.Control.bit),
  },
  "key-down": { takes: "keys", sendsInput: true, run: holdKeys },
  "key-up": { takes: "keys", sendsInput: true, run: releaseKeys },
  press: {
    takes: "keys",
    sendsInput: true,
    run: async (keys) => {
      await holdKeys(keys);
      await releaseKeys(keys);
    },
  },
  type: {
    takes: "text",
    sendsInput: true,
    run: (text) => page.send("Input.insertText", { text }),
  },
  "reduced-motion": { takes: "switch", run: emulateReducedMotion },
  "animation-speed": { takes: "rate", run: setAnimationSpeed },
  "other-enter": {
    takes: "personAt",
    run: async ({ name, at }) => people().enter(name, at),
  },
  "other-walk": {
    takes: "personAt",
    run: async ({ name, at }) => people().walk(name, at),
  },
  "other-say": {
    takes: "personSaying",
    run: async ({ name, text }) => people().say(name, text),
  },
  "other-away": { takes: "person", run: async (name) => people().goAway(name) },
  "other-back": {
    takes: "person",
    run: async (name) => people().comeBack(name),
  },
  "other-leave": { takes: "person", run: async (name) => people().leave(name) },
};

const steps = (args.length > 0 ? args : ["shot:page"]).map(parseStep);
let mouse = { x: width / 2, y: height / 2 };
let pressed = 0;
let otherPeople;

mkdirSync(outDir, { recursive: true });

const log = join(outDir, "run.log");

say(`# ${new Date().toISOString()} ${url} ${SIZE}`);
say(`# steps: ${args.join(" ")}`);

const profile = mkdtempSync(join(tmpdir(), "verify-screens-"));

say(`# chrome profile: ${profile}`);

// 디버깅 포트를 0 으로 주면 Chrome 이 빈 포트를 골라 profile 에 적습니다. 고정 포트를 쓰면 동시에
// 돌린 드라이버나 남은 Chrome 에 붙습니다. WebGL 은 Mac 의 GPU(Metal)로 그립니다. SwiftShader 로 CPU 에서 그리면
// CPU 를 열 배쯤 더 씁니다(2026-12-06 측정: 4.8코어 → 0.3코어).
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--use-angle=metal",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--hide-scrollbars",
    "--disable-extensions",
    "--disable-component-update",
    "--disable-background-networking",
    "--disable-default-apps",
    "--disable-sync",
    "--no-first-run",
    "--no-default-browser-check",
    "--mute-audio",
    "--disable-breakpad",
    "--disable-features=Translate,OptimizationHints,MediaRouter,DialMediaRouteProvider,AutofillServerCommunication",
    `--window-size=${width},${height}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
let chromeError;

chrome.on("error", (error) => {
  chromeError = error;
});

let stopping = false;
let closing;

// node 만 신호를 받으면 finally 가 돌지 않아 Chrome 이 남으므로, 신호를 받아도 Chrome 을 닫고 끝냅니다.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.once(signal, () => {
    stopping = true;
    closeChrome().then(() => process.exit(128 + constants.signals[signal]));
  });
}

let socket;
let page;
let failure;

try {
  await fetch(url, { signal: AbortSignal.timeout(WAIT_FOR_MS) }).catch(
    (error) => {
      throw new Error(
        error.name === "TimeoutError"
          ? `${url} did not answer in ${WAIT_FOR_MS / 1000}s`
          : `no server answers ${url}`,
      );
    },
  );

  const port = await devToolsPort();
  // Chrome 이 처음 연 빈 탭을 그대로 씁니다. 탭을 하나 더 열면 렌더러 프로세스가 하나 더 뜹니다.
  const targets = await (
    await fetch(`http://127.0.0.1:${port}/json/list`)
  ).json();
  const target = targets.find(({ type }) => type === "page");

  if (!target) {
    throw new Error("Chrome opened no page");
  }

  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener(
      "error",
      () => reject(new Error("cannot connect to Chrome")),
      { once: true },
    );
  });

  page = connect(socket);

  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.send("Inspector.enable");
  // --screenshot 로 찍으면 R3F 캔버스 아래에 검은 띠가 남으므로, 화면 크기를 프로토콜로 정합니다.
  await page.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.send("Page.navigate", { url });
  // headless 탭은 포커스가 없어서 마우스 잠금처럼 포커스가 필요한 기능을 브라우저가 거절합니다.
  await page.send("Page.bringToFront");
  await waitFor(READY).catch(() => {
    throw new Error(
      `nothing matches ${READY} on ${url} after ${WAIT_FOR_MS / 1000}s`,
    );
  });
  await wait(SCENE_SETTLE_MS);

  for (const step of steps) {
    const { run, sendsInput } = STEPS[step.command];
    const detail = await run(step.argument).catch((error) => {
      throw new Error(`${step.text}: ${error.message}`);
    });

    if (sendsInput) {
      await nextFrames();
    }

    say(typeof detail === "string" ? `${step.text} → ${detail}` : step.text);
  }

  await wait(LATE_ERROR_GRACE_MS);

  if (page.broken) {
    throw page.broken;
  }
} catch (error) {
  failure = error;
} finally {
  if (!stopping) {
    const unknownWarnings =
      page?.warnings.filter(
        (warning) => !KNOWN_WARNINGS.some((known) => warning.startsWith(known)),
      ) ?? [];

    if (page) {
      sayList("console errors", page.errors);
      sayList("console warnings", page.warnings);
    }

    if (unknownWarnings.length > 0) {
      say(
        `Error: ${unknownWarnings.length} console warnings are not in KNOWN_WARNINGS`,
        console.error,
      );
    }

    if (failure) {
      say(`Error: ${failure.message}`, console.error);
    }

    process.exitCode =
      failure || page?.errors.length > 0 || unknownWarnings.length > 0 ? 1 : 0;
    await closeChrome();
  }
}

function recordedServers(text) {
  const [, targetName, path] = /^([a-z]+):(\/(?!\/).*)$/.exec(text) ?? [];

  if (!targetName) {
    return null;
  }

  const file = join(verifyDir(targetName), "server.json");

  if (!TARGETS[targetName] || !existsSync(file)) {
    console.error(
      `Error: no ${targetName} server recorded: run server.mjs up ${targetName} first`,
    );
    process.exit(2);
  }

  const { servers } = JSON.parse(readFileSync(file, "utf8"));
  const urls = Object.fromEntries(
    TARGETS[targetName].servers.map(({ name, folder }) => {
      const { pid, port } = servers.find((server) => server.name === name);

      if (cwdOf(pid) !== folder) {
        console.error(
          `Error: the recorded ${name} pid ${pid} is not running in ${folder}: run server.mjs doctor ${targetName}`,
        );
        process.exit(1);
      }

      return [name, `http://localhost:${port}`];
    }),
  );
  const pageServer = TARGETS[targetName].servers.at(-1).name;

  return { urls, url: `${urls[pageServer]}${path}` };
}

function parseSize(text) {
  const match = /^([1-9]\d*)x([1-9]\d*)$/.exec(text);

  if (!match) {
    console.error(`Error: SIZE=${text}: give it like SIZE=1280x800`);
    process.exit(2);
  }

  return [Number(match[1]), Number(match[2])];
}

function say(line, print = console.log) {
  print(line);
  appendFileSync(log, `${line}\n`);
}

function sayList(title, lines) {
  say(`${title}: ${lines.length > 0 ? "" : "none"}`);
  lines.forEach((line) => say(`   ${line}`));
}

function parseStep(text) {
  const [command, ...rest] = text.split(":");
  const argument = rest.join(":");
  const step = STEPS[command];

  if (!step) {
    console.error(`Error: unknown step: ${text}`);
    process.exit(2);
  }

  const { example, parse } = ARGUMENTS[step.takes];
  const parsed = parse(argument);

  if (parsed === undefined) {
    console.error(
      `Error: ${text}: give ${step.takes} like ${command}:${example}`,
    );
    process.exit(2);
  }

  return { text, command, argument: parsed };
}

function parsePixels(text) {
  const match = /^(-?\d+),(-?\d+)$/.exec(text);

  return match ? { x: Number(match[1]), y: Number(match[2]) } : undefined;
}

function parseShots(text) {
  const [before, after, ...edges] = text.split(",");

  if (!before || !after || ![0, 4].includes(edges.length)) {
    return undefined;
  }

  if (edges.some((edge) => !/^\d+$/.test(edge))) {
    return undefined;
  }

  if (edges.length === 0) {
    return { names: [before, after], area: null };
  }

  const [left, top, right, bottom] = edges.map(Number);

  if (left >= right || top >= bottom || right > width || bottom > height) {
    return undefined;
  }

  return { names: [before, after], area: { left, top, right, bottom } };
}

function parseKeys(text) {
  const names = text.split("+");
  const key = keyOf(names.pop());

  if (!key || !names.every((name) => name in MODIFIERS)) {
    return undefined;
  }

  return { modifiers: names.map((name) => MODIFIERS[name]), key };
}

function keyOf(code) {
  const letter = /^Key([A-Z])$/.exec(code)?.[1];

  if (letter) {
    return {
      code,
      key: letter.toLowerCase(),
      windowsVirtualKeyCode: letter.charCodeAt(0),
    };
  }

  const digit = /^Digit(\d)$/.exec(code)?.[1];

  if (digit) {
    return { code, key: digit, windowsVirtualKeyCode: digit.charCodeAt(0) };
  }

  return NAMED_KEYS[code] && { code, ...NAMED_KEYS[code] };
}

function parsePersonAt(text) {
  const match = /^([^,]+),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/.exec(text);

  return match
    ? { name: match[1], at: { x: Number(match[2]), z: Number(match[3]) } }
    : undefined;
}

function parsePersonSaying(text) {
  const [name, ...words] = text.split(",");

  return name && words.length > 0 ? { name, text: words.join(",") } : undefined;
}

function people() {
  if (!recorded?.urls.api) {
    throw new Error("only home:/path has other people");
  }

  otherPeople ??= createOtherPeople({
    apiUrl: recorded.urls.api,
    webOrigin: recorded.urls.web,
  });

  return otherPeople;
}

async function emulateReducedMotion(on) {
  await page.send("Emulation.setEmulatedMedia", {
    features: [
      {
        name: "prefers-reduced-motion",
        value: on ? "reduce" : "no-preference",
      },
    ],
  });
}

// 어두워짐 전환처럼 Web Animations 로 움직이는 화면을 늦춰서, 그 중간의 조작을 시간에 쫓기지 않고 확인합니다.
async function setAnimationSpeed(playbackRate) {
  await page.send("Animation.enable");
  await page.send("Animation.setPlaybackRate", { playbackRate });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await page.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });

  if (exceptionDetails) {
    throw new Error(
      (exceptionDetails.exception?.description ?? exceptionDetails.text).split(
        "\n",
      )[0],
    );
  }

  return result.value;
}

// R3F 는 마우스 아래의 물체를 다음 프레임(useFrame)에서야 다시 찾으므로, 두 프레임이 지나야 입력이 장면에 반영됩니다.
// 링크를 눌러 페이지가 바뀌는 중이면 식을 계산할 수 없는데, 그때는 다음 단계의 wait-for 가 기다립니다.
async function nextFrames() {
  await evaluate(
    "new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
  ).catch(() => {});
}

async function shoot(name) {
  const { data } = await page.send("Page.captureScreenshot", {
    format: "png",
  });
  const bytes = Buffer.from(data, "base64");
  const file = join(outDir, `${name}.png`);

  writeFileSync(file, bytes);

  return `${file} sha1:${createHash("sha1").update(bytes).digest("hex").slice(0, 12)}`;
}

async function waitFor(selector) {
  const query = `Boolean(document.querySelector(${JSON.stringify(selector)}))`;

  for (const started = Date.now(); Date.now() - started < WAIT_FOR_MS;) {
    if (await evaluate(query).catch(() => false)) {
      return;
    }

    await wait(250);
  }

  throw new Error(`nothing matches ${selector} after ${WAIT_FOR_MS / 1000}s`);
}

async function check(expression) {
  const value = await evaluate(expression);

  if (value !== true) {
    throw new Error(`expected true, got ${JSON.stringify(value)}`);
  }

  return "true";
}

async function compareShots({ names, area }, expectChange) {
  const [before, after] = names.map((name) =>
    readFileSync(join(outDir, `${name}.png`)).toString("base64"),
  );
  const { changed, box } = await evaluate(`(async () => {
    const decode = async (base64) =>
      createImageBitmap(await (await fetch("data:image/png;base64," + base64)).blob());
    const images = await Promise.all([${JSON.stringify(before)}, ${JSON.stringify(after)}].map(decode));
    const { width, height } = images[0];
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const [a, b] = images.map((image) => {
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0);

      return context.getImageData(0, 0, width, height).data;
    });
    const area = ${JSON.stringify(area)} ?? { left: 0, top: 0, right: width, bottom: height };
    const box = { left: width, top: height, right: -1, bottom: -1 };
    let changed = 0;

    for (let i = 0; i < a.length; i += 4) {
      const x = (i / 4) % width;
      const y = Math.floor(i / 4 / width);
      const inside = x >= area.left && x < area.right && y >= area.top && y < area.bottom;
      const shade = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));

      if (inside && shade > ${SHADE_STEP}) {
        changed++;
        box.left = Math.min(box.left, x);
        box.top = Math.min(box.top, y);
        box.right = Math.max(box.right, x);
        box.bottom = Math.max(box.bottom, y);
      }
    }

    return { changed, box };
  })()`);
  const detail =
    changed === 0
      ? "0 px changed"
      : `${changed} px changed in ${box.left},${box.top} to ${box.right},${box.bottom}`;

  if (changed > 0 !== expectChange) {
    throw new Error(
      `expected ${expectChange ? "a change" : "no change"}, ${detail}`,
    );
  }

  return detail;
}

async function clickElement(find) {
  const target = await evaluate(`(() => {
    const element = ${find};

    if (!element) {
      return null;
    }

    const { x, y, width, height } = element.getBoundingClientRect();
    const point = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
    const hit = document.elementFromPoint(point.x, point.y);
    const control = element.control ?? element;

    return {
      point,
      disabled: Boolean(control.disabled),
      coveredBy: hit && !element.contains(hit) ? hit.outerHTML.slice(0, 80) : null,
    };
  })()`);

  if (!target) {
    throw new Error("no element matches");
  }

  if (target.disabled) {
    throw new Error("the element is disabled");
  }

  if (target.coveredBy) {
    throw new Error(`another element covers it: ${target.coveredBy}`);
  }

  await clickAt(target.point);

  return `${target.point.x},${target.point.y}`;
}

async function clickAt(point) {
  await moveTo(point);
  await pressButton("left");
  await releaseButton("left");
}

function offset(by) {
  return { x: mouse.x + by.x, y: mouse.y + by.y };
}

// Chrome 은 처음 오는 이동과 마우스 잠금을 켜거나 푼 직후의 이동에서 movementX 를 0 으로 주므로,
// 나눠 옮기기 전에 제자리에서 한 번 움직입니다(i = 0).
async function moveTo(to) {
  const from = mouse;

  for (let i = 0; i <= MOVE_PARTS; i++) {
    mouse = {
      x: from.x + ((to.x - from.x) * i) / MOVE_PARTS,
      y: from.y + ((to.y - from.y) * i) / MOVE_PARTS,
    };
    await sendMouse("mouseMoved", heldButton());
    await wait(16);
  }
}

async function jumpTo(to) {
  mouse = to;
  await sendMouse("mouseMoved", heldButton());
}

function heldButton() {
  return (
    Object.keys(BUTTON_BITS).find((name) => pressed & BUTTON_BITS[name]) ??
    "none"
  );
}

async function drag(button, by) {
  await pressButton(button);
  await moveTo(offset(by));
  await releaseButton(button);
}

// buttons 는 누르거나 뗀 뒤의 상태여야 브라우저가 PointerEvent.buttons 를 바르게 만듭니다.
async function pressButton(button) {
  pressed |= BUTTON_BITS[button];
  await sendMouse("mousePressed", button, { clickCount: 1 });
}

async function releaseButton(button) {
  pressed &= ~BUTTON_BITS[button];
  await sendMouse("mouseReleased", button, { clickCount: 1 });
}

async function turnWheel(deltaY, modifiers) {
  await sendMouse("mouseWheel", "none", { deltaX: 0, deltaY, modifiers });
}

async function sendMouse(type, button, extra = {}) {
  await page.send("Input.dispatchMouseEvent", {
    type,
    ...mouse,
    button,
    buttons: pressed,
    ...extra,
  });
}

async function holdKeys({ modifiers, key }) {
  let held = 0;

  for (const modifier of modifiers) {
    held |= modifier.bit;
    await sendKey("rawKeyDown", modifier, held);
  }

  await sendKey("rawKeyDown", key, held);
}

async function releaseKeys({ modifiers, key }) {
  let held = modifiers.reduce((bits, modifier) => bits | modifier.bit, 0);

  await sendKey("keyUp", key, held);

  for (const modifier of modifiers.toReversed()) {
    held &= ~modifier.bit;
    await sendKey("keyUp", modifier, held);
  }
}

async function sendKey(type, { code, key, windowsVirtualKeyCode }, modifiers) {
  await page.send("Input.dispatchKeyEvent", {
    type,
    code,
    key,
    windowsVirtualKeyCode,
    modifiers,
  });
}

async function devToolsPort() {
  const file = join(profile, "DevToolsActivePort");

  for (let i = 0; i < 100; i++) {
    if (chromeError) {
      throw new Error(
        `cannot start Chrome (${CHROME}): ${chromeError.message}`,
      );
    }

    if (chrome.exitCode !== null || chrome.signalCode !== null) {
      throw new Error("Chrome exited before it opened DevTools");
    }

    const port = existsSync(file) && readFileSync(file, "utf8").split("\n")[0];

    if (/^\d+$/.test(port)) {
      return port;
    }

    await wait(100);
  }

  throw new Error("Chrome did not open DevTools in 10s");
}

function closeChrome() {
  closing ??= (async () => {
    otherPeople?.closeAll();
    socket?.close();

    if (
      chrome.pid !== undefined &&
      chrome.exitCode === null &&
      chrome.signalCode === null
    ) {
      const exited = once(chrome, "exit");
      const forceKill = setTimeout(() => chrome.kill("SIGKILL"), 5000);

      chrome.kill();
      await exited;
      clearTimeout(forceKill);
    }

    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  })();

  return closing;
}

function connect(ws) {
  let nextId = 1;
  let broken;
  const pending = new Map();
  const errors = [];
  const warnings = [];

  const breakWith = (error) => {
    broken ??= error;

    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(broken);
    }

    pending.clear();
  };

  const EVENTS = {
    "Inspector.targetCrashed": () => breakWith(new Error("the page crashed")),
    "Runtime.exceptionThrown": ({ exceptionDetails }) =>
      errors.push(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      ),
    "Runtime.consoleAPICalled": ({ type, args: values }) => {
      const text = values
        .map((value) => value.value ?? value.description)
        .join(" ");

      if (type === "error") {
        errors.push(text);
      } else if (type === "assert") {
        errors.push(`Assertion failed: ${text}`);
      } else if (type === "warning") {
        warnings.push(text);
      }
    },
    // 404 같은 리소스 오류는 Runtime 이 아니라 Log 로 옵니다. 브라우저가 스스로 요청하는
    // favicon.ico 의 404 는 앱의 오류가 아니므로 세지 않습니다.
    "Log.entryAdded": ({ entry: { level, text, url: source } }) => {
      if (level === "error" && !source?.endsWith("/favicon.ico")) {
        errors.push(source ? `${text} ${source}` : text);
      }
    },
  };

  ws.addEventListener("close", () =>
    breakWith(new Error("Chrome closed the DevTools connection")),
  );

  ws.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    const request = pending.get(message.id);

    if (request) {
      pending.delete(message.id);
      clearTimeout(request.timer);

      if (message.error) {
        request.reject(
          new Error(`${request.method}: ${message.error.message}`),
        );
      } else {
        request.resolve(message.result);
      }
    }

    EVENTS[message.method]?.(message.params);
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (broken) {
        reject(broken);

        return;
      }

      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(
          new Error(
            `${method}: Chrome did not answer in ${ANSWER_TIMEOUT_MS / 1000}s`,
          ),
        );
      }, ANSWER_TIMEOUT_MS);

      pending.set(id, { method, resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params }));
    });

  return {
    send,
    errors,
    warnings,
    get broken() {
      return broken;
    },
  };
}
