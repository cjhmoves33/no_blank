// headless Chrome 을 띄워 작업대(또는 web) 페이지를 DevTools 프로토콜로 움직이고 화면을 찍습니다.
// chromium-cli 나 Playwright 없이 Node 내장 fetch, WebSocket 만 씁니다.
//
// 사용법: node .claude/skills/run-workbench/driver.mjs <주소> <저장 폴더> [단계 ...]
// 단계:
//   shot:<이름>        <저장 폴더>/<이름>.png 로 찍습니다.
//   wait:<밀리초>      기다립니다.
//   click:<CSS 선택자> 그 요소를 클릭합니다. React 의 onChange 도 불립니다.
//   click-text:<글자>  글자가 들어 있는 첫 button 을 클릭합니다.
//   eval:<JS 식>       페이지에서 식을 계산하고 값을 출력합니다.
//   key-down:<키>      키를 누른 채로 둡니다. 키는 KeyboardEvent.code 로 적습니다(KeyW, Escape).
//   key-up:<키>        누른 키를 뗍니다.
//   press:<키>         키를 눌렀다 뗍니다.
//   drag-right:<x>,<y> 화면 가운데에서 오른쪽 버튼을 누른 채 x, y 픽셀만큼 끌고 뗍니다.
//   mouse-move:<x>,<y> 버튼을 누르지 않고 마우스를 x, y 픽셀만큼 움직입니다.
// 키와 마우스는 DevTools 프로토콜의 실제 입력으로 보내므로, 브라우저가 사용자 동작으로 인정합니다.
// 단계를 주지 않으면 shot:page 하나만 합니다.
// 클릭할 대상이 없거나 식이 예외를 던지면 그 단계에서 실패합니다.
// 환경 변수: CHROME(Chrome 실행 파일), SIZE(예: 1280x800)
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { constants, tmpdir } from "node:os";
import { join } from "node:path";

const [url, outDir, ...args] = process.argv.slice(2);

if (!url || !outDir) {
  console.error("usage: node driver.mjs <url> <out-dir> [step ...]");
  process.exit(2);
}

// 키와 마우스를 보내는 단계입니다. argument 는 단계가 받는 인자의 종류입니다.
const INPUT_STEPS = {
  "key-down": { argument: "key", run: (code) => sendKey("rawKeyDown", code) },
  "key-up": { argument: "key", run: (code) => sendKey("keyUp", code) },
  press: {
    argument: "key",
    run: async (code) => {
      await sendKey("rawKeyDown", code);
      await sendKey("keyUp", code);
    },
  },
  "drag-right": { argument: "pixels", run: dragRight },
  "mouse-move": { argument: "pixels", run: (pixels) => moveMouse(pixels, 0) },
};
const steps = (args.length > 0 ? args : ["shot:page"]).map(parseStep);
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [width, height] = (process.env.SIZE ?? "1280x800").split("x").map(Number);
// Chrome 이 요청 하나에 이보다 오래 답하지 않으면 페이지가 멈춘 것으로 봅니다.
const ANSWER_TIMEOUT_MS = 30_000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// 마우스 단계가 이어서 움직일 수 있도록 마지막 마우스 위치를 기억합니다.
let mouse = { x: width / 2, y: height / 2 };

mkdirSync(outDir, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), "run-workbench-"));
// 디버깅 포트를 0 으로 주면 Chrome 이 빈 포트를 골라 profile 에 적습니다. 고정 포트를 쓰면 동시에
// 돌린 드라이버나 남은 Chrome 에 붙습니다. WebGL 이 headless 에서 그려지려면 SwiftShader 가 필요합니다.
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-gpu-sandbox",
    "--hide-scrollbars",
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
  // 서버가 꺼져 있으면 바로, 연결만 받고 답하지 않으면 60초 뒤 실패합니다.
  // next dev 는 처음 여는 경로를 이 요청에서 컴파일하므로 짧게 자르지 않습니다.
  await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch((error) => {
    throw new Error(
      error.name === "TimeoutError"
        ? `${url} did not answer in 60s`
        : `no server answers ${url}`,
    );
  });

  const port = await devToolsPort();
  const target = await (
    await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
      method: "PUT",
    })
  ).json();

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

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await page.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });

    if (exceptionDetails) {
      throw new Error(
        (
          exceptionDetails.exception?.description ?? exceptionDetails.text
        ).split("\n")[0],
      );
    }

    return result.value;
  };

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

  // next dev 는 처음 여는 경로를 그때 컴파일하므로, 캔버스가 생길 때까지 최대 60초 기다립니다.
  for (
    let i = 0;
    i < 120 && !(await evaluate("Boolean(document.querySelector('canvas'))"));
    i++
  ) {
    await wait(500);
  }

  if (!(await evaluate("Boolean(document.querySelector('canvas'))"))) {
    throw new Error(`no <canvas> on ${url} after 60s`);
  }

  // 그림자와 첫 프레임이 자리 잡을 때까지 기다립니다.
  await wait(3000);

  for (const step of steps) {
    await runStep(step, evaluate).catch((error) => {
      throw new Error(`${step.text}: ${error.message}`);
    });
  }

  // 마지막 단계가 다음 프레임(useFrame)이나 effect 에서 일으킨 오류까지 모읍니다.
  await wait(1000);
} catch (error) {
  failure = error;
} finally {
  if (!stopping) {
    if (page) {
      if (page.problems.length > 0) {
        console.log("console errors:");
        page.problems.forEach((problem) => console.log("  ", problem));
      } else {
        console.log("console errors: none");
      }
    }

    if (failure) {
      console.error(`Error: ${failure.message}`);
    }

    process.exitCode = failure || page?.problems.length > 0 ? 1 : 0;
    await closeChrome();
  }
}

function parseStep(text) {
  const [command, ...rest] = text.split(":");
  const argument = rest.join(":");
  const known = [
    ...["shot", "wait", "click", "click-text", "eval"],
    ...Object.keys(INPUT_STEPS),
  ];

  if (!known.includes(command)) {
    console.error(`Error: unknown step: ${text}`);
    process.exit(2);
  }

  if (command === "wait" && !/^\d+$/.test(argument)) {
    console.error(`Error: ${text}: wait takes milliseconds, like wait:1000`);
    process.exit(2);
  }

  const input = INPUT_STEPS[command];

  if (input?.argument === "key" && !keyOf(argument)) {
    console.error(`Error: ${text}: give a key code like KeyW or Escape`);
    process.exit(2);
  }

  if (input?.argument === "pixels" && !/^-?\d+,-?\d+$/.test(argument)) {
    console.error(`Error: ${text}: give pixels like ${command}:300,0`);
    process.exit(2);
  }

  return { text, command, argument };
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

  return code === "Escape"
    ? { code, key: "Escape", windowsVirtualKeyCode: 27 }
    : undefined;
}

async function sendKey(type, code) {
  await page.send("Input.dispatchKeyEvent", { type, ...keyOf(code) });
}

// 한 번에 옮기면 움직임이 한 이벤트로 끝나므로, 열 번에 나눠 옮깁니다.
// Chrome 은 처음 오는 이동과 마우스 잠금을 켜거나 푼 직후의 이동에서 movementX 를 0 으로 주므로,
// 나눠 옮기기 전에 제자리에서 한 번 움직입니다(i = 0).
async function moveMouse(argument, buttons) {
  const [dx, dy] = argument.split(",").map(Number);
  const from = mouse;

  for (let i = 0; i <= 10; i++) {
    mouse = { x: from.x + (dx * i) / 10, y: from.y + (dy * i) / 10 };
    await page.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      ...mouse,
      button: buttons === 0 ? "none" : "right",
      buttons,
    });
    await wait(16);
  }
}

async function dragRight(argument) {
  const press = { button: "right", clickCount: 1 };

  mouse = { x: width / 2, y: height / 2 };
  await page.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    ...mouse,
    ...press,
    buttons: 2,
  });
  await moveMouse(argument, 2);
  await page.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    ...mouse,
    ...press,
    buttons: 0,
  });
}

async function runStep({ command, argument }, evaluate) {
  if (command === "shot") {
    const { data } = await page.send("Page.captureScreenshot", {
      format: "png",
    });
    const file = join(outDir, `${argument}.png`);

    writeFileSync(file, Buffer.from(data, "base64"));
    console.log("shot", file);
  } else if (command === "wait") {
    await wait(Number(argument));
  } else if (command === "click") {
    const clicked = await evaluate(
      `(() => { const element = document.querySelector(${JSON.stringify(argument)}); element?.click(); return Boolean(element); })()`,
    );

    if (!clicked) {
      throw new Error("no element matches the selector");
    }

    console.log("click", argument);
  } else if (command === "click-text") {
    const clicked = await evaluate(
      `(() => { const button = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(${JSON.stringify(argument)})); button?.click(); return Boolean(button); })()`,
    );

    if (!clicked) {
      throw new Error("no button contains the text");
    }

    console.log("click-text", argument);
  } else if (command in INPUT_STEPS) {
    await INPUT_STEPS[command].run(argument);
    console.log(command, argument);
  } else {
    console.log("eval", JSON.stringify(await evaluate(argument)));
  }
}

// Chrome 이 고른 디버깅 포트는 profile 의 DevToolsActivePort 첫 줄에 적힙니다.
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
  const problems = [];

  // 연결이 끊기거나 탭이 죽으면 기다리던 요청은 답을 받지 못하므로 모두 실패로 끝냅니다.
  const breakWith = (error) => {
    broken ??= error;

    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(broken);
    }

    pending.clear();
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

    if (message.method === "Inspector.targetCrashed") {
      breakWith(new Error("the page crashed"));
    }

    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;

      problems.push(details.exception?.description ?? details.text);
    }

    if (
      message.method === "Runtime.consoleAPICalled" &&
      ["error", "assert"].includes(message.params.type)
    ) {
      const text = message.params.args
        .map((arg) => arg.value ?? arg.description)
        .join(" ");

      problems.push(
        message.params.type === "assert" ? `Assertion failed: ${text}` : text,
      );
    }

    // 404 같은 리소스 오류는 Runtime 이 아니라 Log 로 옵니다. 브라우저가 스스로 요청하는
    // favicon.ico 의 404 는 앱의 오류가 아니므로 세지 않습니다.
    if (message.method === "Log.entryAdded") {
      const { level, text, url: source } = message.params.entry;

      if (level === "error" && !source?.endsWith("/favicon.ico")) {
        problems.push(source ? `${text} ${source}` : text);
      }
    }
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

  return { send, problems };
}
