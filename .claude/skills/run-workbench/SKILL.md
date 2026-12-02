---
name: run-workbench
description: no_blank 의 작업대(apps/workbench)를 띄우고 headless Chrome 으로 움직여 화면을 찍습니다. 방(/room)이나 체육관의 부분(/ring 등)을 run, start, screenshot, drive 하거나, 3D 화면을 바꾼 PR 의 증거 이미지를 찍을 때, 버튼과 체크박스를 눌러 보거나, 키보드와 마우스로 캐릭터를 걷게 하고 시점을 돌려 본 뒤의 화면을 확인할 때 씁니다.
---

# run-workbench

작업대는 체육관의 한 부분이나 방을 따로 꺼내 보는 개발용 Next.js 앱입니다. 에이전트는 `.claude/skills/run-workbench/driver.mjs` 로 움직입니다. 이 드라이버는 headless Chrome 을 직접 띄우고, DevTools 프로토콜로 페이지를 열고 누르고 찍은 뒤 Chrome 을 닫습니다. chromium-cli 나 Playwright 는 쓰지 않습니다.

모든 경로와 명령은 저장소 루트에서 실행합니다. macOS(Apple Silicon)에서 확인했습니다.

## 준비

- Google Chrome 이 `/Applications/Google Chrome.app` 에 있어야 합니다. 다른 곳에 있으면 `CHROME` 에 실행 파일 경로를 줍니다.
- Node 24 이상이 필요합니다. 드라이버가 Node 에 내장된 `fetch` 와 `WebSocket` 을 씁니다.
- 의존성을 설치해 둡니다.

```bash
pnpm install
```

## 실행 (에이전트)

### 1. 이 worktree 의 작업대 서버를 찾습니다

사용자가 `pnpm --filter @no-blank/workbench dev` 로 3200 에 띄워 둔 경우가 많습니다. 3200 을 듣는 프로세스의 폴더를 확인합니다.

```bash
P=$(lsof -ti tcp:3200 -sTCP:LISTEN | head -1); [ -n "$P" ] && lsof -a -d cwd -p "$P" -Fn | sed -n 's/^n//p'
```

- 이 worktree 의 `apps/workbench` 가 나오면 그 서버를 그대로 씁니다. 사용자의 서버이므로 끄지 않습니다.
- 아무것도 나오지 않거나 다른 체크아웃의 폴더가 나오면, 이 worktree 의 서버를 3201 에 띄웁니다(백그라운드로 실행). 먼저 `lsof -ti tcp:3201 -sTCP:LISTEN` 이 아무것도 출력하지 않는지, 즉 3201 이 비어 있는지 확인합니다.

```bash
cd apps/workbench && pnpm exec next dev --port 3201
```

```bash
for i in $(seq 60); do curl -sf -o /dev/null http://localhost:3201/ && break; sleep 1; done
curl -sf -o /dev/null http://localhost:3201/ && echo ready
```

### 2. 드라이버로 움직이고 찍습니다

주소의 포트는 1단계에서 고른 서버의 포트입니다. 3201 에 직접 띄웠다면 `http://localhost:3201/room` 으로 바꿉니다.

```bash
node .claude/skills/run-workbench/driver.mjs http://localhost:3200/room "${TMPDIR:-/tmp}/run-workbench" shot:room click:'input[type=checkbox]' wait:1000 shot:room-no-cells click-text:'자유 시점'
```

출력은 이렇게 나옵니다. 찍은 파일은 반드시 Read 로 열어 봅니다.

```
shot /var/folders/.../T/run-workbench/room.png
click input[type=checkbox]
shot /var/folders/.../T/run-workbench/room-no-cells.png
click-text 자유 시점
console errors: none
```

드라이버는 페이지를 열고 `<canvas>` 가 생길 때까지 최대 60초 기다린 뒤, 첫 프레임과 그림자를 위해 3초 더 기다리고 나서 단계를 차례로 실행합니다. 마지막 단계 뒤에는 1초 더 기다려서 그 단계가 다음 프레임이나 effect 에서 일으킨 오류까지 모읍니다.

- 브라우저 콘솔에 오류가 있으면 끝에 출력하고 종료 코드 1 로 끝납니다. 404 같은 리소스 오류와 `console.assert` 실패도 셉니다. 브라우저가 스스로 요청하는 `favicon.ico` 의 404 는 세지 않습니다.
- 단계가 실패하거나(클릭할 대상이 없음, `eval` 식이 예외를 던짐), 서버가 응답하지 않거나, Chrome 이나 탭이 죽으면 `Error: ...` 를 출력하고 종료 코드 1 로 끝납니다. 실패한 단계 뒤의 단계는 실행하지 않습니다.
- 단계 이름이나 인자(`wait` 의 밀리초, 키 이름, 픽셀)가 틀리면 Chrome 을 띄우기 전에 종료 코드 2 로 끝납니다.
- `kill -9` 가 아니라면 어떻게 끝나든 Chrome 과 그 profile 폴더를 지웁니다.

| 단계                 | 하는 일                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| `shot:<이름>`        | `<저장 폴더>/<이름>.png` 로 찍습니다. 단계를 주지 않으면 `shot:page` 만 합니다.                               |
| `wait:<밀리초>`      | 기다립니다. 클릭한 뒤 화면이 바뀔 시간을 줍니다.                                                              |
| `click:<CSS 선택자>` | 요소를 클릭합니다. React 의 `onChange` 도 불립니다.                                                           |
| `click-text:<글자>`  | 글자가 들어 있는 첫 `button` 을 클릭합니다.                                                                   |
| `eval:<JS 식>`       | 페이지에서 식을 계산해 값을 출력합니다.                                                                       |
| `key-down:<키>`      | 키를 누른 채로 둡니다. 키는 `KeyboardEvent.code` 로 적습니다(`KeyW`, `Escape`). 글자 키와 `Escape` 만 됩니다. |
| `key-up:<키>`        | 누른 키를 뗍니다.                                                                                             |
| `press:<키>`         | 키를 눌렀다 뗍니다.                                                                                           |
| `drag-right:<x>,<y>` | 화면 가운데에서 오른쪽 버튼을 누른 채 x, y 픽셀만큼 끌고 뗍니다.                                              |
| `mouse-move:<x>,<y>` | 버튼을 누르지 않고 마우스를 x, y 픽셀만큼 움직입니다. 마우스 잠금 중에 시점을 돌릴 때 씁니다.                 |

키와 마우스 단계는 DevTools 프로토콜의 실제 입력으로 보내므로, 브라우저가 사용자 동작으로 인정합니다. 드라이버는 페이지를 연 뒤 탭을 앞으로 가져와 포커스를 줍니다. 포커스가 없으면 브라우저가 마우스 잠금을 거절합니다.

방 화면에서 캐릭터로 걸어 보는 예입니다. 앞으로 1.5초 걷고, 시점을 90° 돌리고, 마우스 잠금을 켜서 마우스로 60° 더 돌립니다.

```bash
node .claude/skills/run-workbench/driver.mjs http://localhost:3200/room "${TMPDIR:-/tmp}/run-workbench" click-text:'캐릭터로 걷기' wait:3000 key-down:KeyW wait:1500 key-up:KeyW shot:walked drag-right:300,0 shot:turned press:KeyC eval:'document.pointerLockElement !== null' mouse-move:200,0 shot:locked-turn
```

환경 변수로 `SIZE`(기본 `1280x800`)와 `CHROME` 을 바꿀 수 있습니다. Chrome 디버깅 포트는 Chrome 이 빈 포트를 고르므로, 여러 worktree 에서 동시에 돌려도 서로의 Chrome 에 붙지 않습니다.

### 3. 끕니다

직접 띄운 3201 서버만 끕니다.

```bash
lsof -ti tcp:3201 -sTCP:LISTEN | xargs -r kill
```

## 실행 (사람)

```bash
pnpm --filter @no-blank/workbench dev   # http://localhost:3200 에서 목록, 방, 체육관의 부분을 봅니다. Ctrl-C 로 끕니다.
```

## 검사

작업대에는 테스트가 없고, 방과 체육관의 테스트는 각 패키지에 있습니다.

```bash
pnpm --filter @no-blank/workbench lint && pnpm --filter @no-blank/workbench typecheck
pnpm --filter @no-blank/room-scene test
```

## 함정

- **같은 앱 폴더에서 `next dev` 를 두 번 띄울 수 없습니다.** Next.js 16 은 두 번째 서버를 `⨯ Another next dev server is already running.` 로 거부하고 종료합니다. 포트만 바꿔도 마찬가지입니다. 이미 떠 있는 서버를 쓰세요.
- **3200 이 다른 체크아웃의 서버일 수 있습니다.** main 체크아웃이나 다른 worktree 의 작업대가 3200 을 쓰고 있으면 그 코드의 화면을 찍게 됩니다. 1단계처럼 `lsof` 로 폴더를 확인합니다.
- **macOS 에는 `timeout` 이 없습니다.** `timeout 30 bash -c 'until ...'` 는 `command not found` 로 실패합니다. 위의 `for ... seq` 반복을 쓰고, 반복이 끝난 뒤 `curl` 로 한 번 더 확인합니다. 반복만으로는 서버가 끝내 뜨지 않아도 다음 줄로 넘어갑니다.
- **Chrome 의 `--screenshot` 으로 찍지 마세요.** R3F 캔버스 아래쪽에 검은 띠가 남습니다. 드라이버는 화면 크기를 DevTools 프로토콜로 정하고 찍어서 이 문제가 없습니다.
- **headless 에서 WebGL 을 그리려면 SwiftShader 가 필요합니다.** 드라이버가 `--use-angle=swiftshader --enable-unsafe-swiftshader` 를 넘깁니다.
- **캔버스가 없는 페이지는 찍을 수 없습니다.** 작업대 목록(`/`)처럼 `<canvas>` 가 없으면 60초 뒤 실패합니다.
- **화면 왼쪽 아래의 "N" 동그라미는 Next.js 개발 표시입니다.** 앱의 일부가 아닙니다.

## 문제 해결

- **`Error: no <canvas> on <주소> after 60s`**: 서버가 떠 있지 않거나, 주소가 틀렸거나, 캔버스가 없는 페이지입니다. 1단계로 서버를 확인하고 주소의 경로를 확인합니다. 페이지가 서버에서 그리다가 오류를 던졌다면 바로 위 `console errors:` 에 그 오류가 나옵니다.
- **`Error: <주소> did not answer in 60s`**: 서버가 연결은 받지만 답하지 않습니다. 터미널에서 Ctrl-Z 로 멈춘 서버가 아닌지 확인합니다.
