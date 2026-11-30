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
// 단계를 주지 않으면 shot:page 하나만 합니다.
// 환경 변수: CHROME(Chrome 실행 파일), SIZE(예: 1280x800), PORT(디버깅 포트, 기본 9333)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, outDir, ...steps] = process.argv.slice(2);

if (!url || !outDir) {
  console.error("usage: node driver.mjs <url> <out-dir> [step ...]");
  process.exit(2);
}

const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [width, height] = (process.env.SIZE ?? "1280x800").split("x").map(Number);
const PORT = Number(process.env.PORT ?? 9333);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

mkdirSync(outDir, { recursive: true });

// WebGL 이 headless 에서 그려지려면 SwiftShader 를 켜야 합니다.
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), "run-workbench-"))}`,
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-gpu-sandbox",
    "--hide-scrollbars",
    `--window-size=${width},${height}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let socket;

try {
  // 서버가 꺼져 있으면 캔버스를 60초 기다리지 않고 바로 실패합니다.
  await fetch(url).catch(() => {
    throw new Error(`no server answers ${url}`);
  });
  await untilChromeAnswers();

  const target = await (
    await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, {
      method: "PUT",
    })
  ).json();

  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) =>
    socket.addEventListener("open", resolve, { once: true }),
  );

  const { send, problems } = connect(socket);
  const evaluate = async (expression) =>
    (
      await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })
    ).result.value;

  await send("Page.enable");
  await send("Runtime.enable");
  // --screenshot 로 찍으면 R3F 캔버스 아래에 검은 띠가 남으므로, 화면 크기를 프로토콜로 정합니다.
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url });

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

  for (const step of steps.length > 0 ? steps : ["shot:page"]) {
    const [command, ...rest] = step.split(":");
    const argument = rest.join(":");

    if (command === "shot") {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      const file = join(outDir, `${argument}.png`);

      writeFileSync(file, Buffer.from(data, "base64"));
      console.log("shot", file);
    } else if (command === "wait") {
      await wait(Number(argument));
    } else if (command === "click") {
      await evaluate(
        `document.querySelector(${JSON.stringify(argument)}).click()`,
      );
      console.log("click", argument);
    } else if (command === "click-text") {
      await evaluate(
        `[...document.querySelectorAll('button')].find((b) => b.textContent.includes(${JSON.stringify(argument)})).click()`,
      );
      console.log("click-text", argument);
    } else if (command === "eval") {
      console.log("eval", JSON.stringify(await evaluate(argument)));
    } else {
      throw new Error(`unknown step: ${step}`);
    }
  }

  if (problems.length > 0) {
    console.log("console errors:");
    problems.forEach((problem) => console.log("  ", problem));
    process.exitCode = 1;
  } else {
    console.log("console errors: none");
  }
} finally {
  socket?.close();
  chrome.kill();
}

async function untilChromeAnswers() {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://127.0.0.1:${PORT}/json/version`);
      return;
    } catch {
      await wait(100);
    }
  }

  throw new Error(`Chrome did not open the debugging port ${PORT}`);
}

function connect(ws) {
  let nextId = 1;
  const pending = new Map();
  const problems = [];

  ws.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);

    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }

    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;

      problems.push(details.exception?.description ?? details.text);
    }

    if (
      message.method === "Runtime.consoleAPICalled" &&
      message.params.type === "error"
    ) {
      problems.push(
        message.params.args
          .map((arg) => arg.value ?? arg.description)
          .join(" "),
      );
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;

      pending.set(id, (message) =>
        message.error
          ? reject(new Error(`${method}: ${message.error.message}`))
          : resolve(message.result),
      );
      ws.send(JSON.stringify({ id, method, params }));
    });

  return { send, problems };
}
