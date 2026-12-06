# 캐릭터로 걷기

"캐릭터로 걷기"를 누르면 시작 칸에 자기 캐릭터가 나타나고, 그 등 뒤에서 따라가는 3인칭 시점이 됩니다. WASD 로 시점이 바라보는 쪽을 앞으로 삼아 걷고, 벽과 막는 가구에 막힙니다. 오른쪽 버튼으로 끌거나, C 로 마우스 잠금을 켜고 마우스를 움직여 시점을 돌립니다. 휠로 캐릭터와의 거리를 ±20% 안에서 바꿉니다. 카메라가 벽 앞으로 당겨져 캐릭터에 가까워지면 캐릭터가 흐려지거나 사라집니다. 오른쪽 아래에 조작 안내 글이 있습니다.

## 세부 기능

- `walk-enter` 캐릭터가 시작 칸에 나타나고, 안내 글이 Next.js 개발 표시에 가리지 않습니다(`7ef9e4d`). 꾸미기 체크박스는 꺼집니다(disabled).
- `walk-keys` W 로 걷고, 벽에 막힙니다.
- `walk-focus` 체크박스(칸 겹쳐 보기)를 누른 뒤에도 WASD 와 C 가 됩니다(`4c93ee1`).
- `walk-modifier` Ctrl, Cmd, Alt 와 함께 누른 키로는 걷거나 마우스 잠금을 켜지 않습니다(`8e23138`).
- `walk-turn` 오른쪽 버튼으로 끌어 시점을 돌립니다. 왼쪽 버튼을 섞어 눌렀다 뗀 뒤에는 마우스만 움직여도 돌지 않고, 왼쪽을 먼저 눌렀어도 오른쪽으로 끌면 돕니다(`cde9a6d`).
- `walk-lock` C 로 마우스 잠금을 켜고 끄며, 잠긴 동안 마우스를 움직여 시점을 돌립니다. 오른쪽으로 끌던 중에 잠가도 두 배로 돌지 않습니다(`4c93ee1`).
- `walk-wheel` 휠로 캐릭터와의 거리를 바꿉니다.
- `walk-wall-fade` 벽에 붙어 방 쪽을 보면 캐릭터가 흐려지거나 사라집니다(`7ca04d1`).

## 가는 길

- 위쪽 도구 줄의 "캐릭터로 걷기" 버튼을 누릅니다. 디오라마 시점과 자유 시점에서 누를 수 있습니다.
- 걷는 동안 W, A, S, D, C 를 누르고, 캔버스 위에서 오른쪽 끌기와 휠을 씁니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/workbench/walk/` 를 비우고 시작합니다.
- 캐릭터 모델을 받는 데 시간이 걸리므로 "캐릭터로 걷기"를 누른 뒤 3초 기다립니다.
- 캐릭터는 서 있을 때도 움직이므로, 시점이 바뀌었는지는 캐릭터가 없는 위쪽 띠 `0,60,1280,300` 만 비교합니다.

- **들어가기.** 걷기로 바꾸고 안내 글의 왼쪽 끝이 보이는지 봅니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 shot:enter \
    check:'(() => { const hint = [...document.querySelectorAll("div")].find((div) => div.textContent.startsWith("WASD로 걷기")); const box = hint.getBoundingClientRect(); return document.elementFromPoint(box.left + 4, box.top + box.height / 2) === hint; })()' \
    check:'[...document.querySelectorAll("label")].find((label) => label.textContent.trim() === "꾸미기").control.disabled'
  ```

  `enter` 의 가운데에 캐릭터의 등이 보이고, 그 앞에 러그와 침대가 보입니다.

- **보조 키와 포커스.** 칸 겹쳐 보기를 눌러 체크박스에 포커스를 두고, Cmd+C 와 Ctrl+W 를 누른 뒤, W 와 C 를 누릅니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 click-text:'칸 겹쳐 보기' check:'document.activeElement?.type === "checkbox"' \
    wait:1000 shot:focus-start \
    press:Meta+KeyC check:'document.pointerLockElement === null' \
    key-down:Control+KeyW wait:1500 key-up:Control+KeyW wait:1000 shot:focus-ctrl-w same:focus-start,focus-ctrl-w,0,60,1280,300 \
    key-down:KeyW wait:1500 key-up:KeyW wait:1000 shot:focus-walked differ:focus-ctrl-w,focus-walked,0,60,1280,300 \
    move-to:640,400 press:KeyC check:'document.pointerLockElement?.tagName === "CANVAS"' \
    press:KeyC check:'document.pointerLockElement === null'
  ```

  모든 `check`, `same`, `differ` 가 통과합니다. `focus-walked` 에서는 침대가 더 가깝습니다.

- **오른쪽 끌기와 섞어 누르기.** 오른쪽으로 끌다가 왼쪽을 섞어 누르고 모두 뗀 뒤 마우스만 움직이고, 이어서 왼쪽을 먼저 누른 채 오른쪽으로 끕니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 move-to:640,400 shot:turn-start \
    mouse-down:right move-by:100,0 mouse-down:left mouse-up:right mouse-up:left wait:1000 shot:turn-released \
    differ:turn-start,turn-released,0,60,1280,300 \
    move-by:200,0 wait:1000 shot:turn-moved same:turn-released,turn-moved,0,60,1280,300 \
    mouse-down:left mouse-down:right move-by:200,0 mouse-up:right mouse-up:left wait:1000 shot:turn-left-first \
    differ:turn-moved,turn-left-first,0,60,1280,300
  ```

  첫 `differ` 는 끌어서 돈 것이고, `same` 이 0 px 이면 버튼을 다 뗀 뒤에는 돌지 않은 것입니다. 마지막 `differ` 는 왼쪽을 먼저 눌렀어도 돈 것입니다.

- **마우스 잠금으로 돌리기.** 잠금만으로 200 px 돌린 화면과, 오른쪽으로 누른 채 잠그고 200 px 돌린 화면을 비교합니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 move-to:640,400 wait:1000 shot:lock-start \
    press:KeyC move-by:200,0 wait:1000 shot:lock-turn differ:lock-start,lock-turn,0,60,1280,300
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 move-to:640,400 \
    mouse-down:right press:KeyC move-by:200,0 mouse-up:right wait:1000 shot:drag-lock-turn \
    same:lock-turn,drag-lock-turn,0,60,1280,300
  ```

  `same` 이 0 px 이면 끌던 중에 잠가도 한 번만 돌았습니다. 두 배로 돌면 `4c93ee1` 의 결함입니다.

- **휠로 거리.** 가운데에서 휠을 끝까지 굴려 다가가고 물러납니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 move-to:640,400 wait:1000 shot:wheel-start \
    wheel:-1000 wait:2000 shot:wheel-closer wheel:2000 wait:2000 shot:wheel-farther
  ```

  `wheel-closer` 의 캐릭터는 `wheel-start` 보다 크고, `wheel-farther` 의 캐릭터는 작습니다.

- **벽 앞에서 흐리기.** 뒤쪽 벽까지 걸어간 뒤 시점을 180° 돌려 방 쪽을 봅니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/walk \
    click-text:'캐릭터로 걷기' wait:3000 key-down:KeyW wait:5000 key-up:KeyW wait:1000 shot:wall-reached \
    move-to:640,400 drag-right:600,0 wait:1500 shot:wall-facing-room
  ```

  `wall-reached` 에서 캐릭터는 벽 앞에 멈춰 있습니다. `wall-facing-room` 에서는 캐릭터가 보이지 않거나 반투명하고, 바닥과 러그, 시작 칸이 보입니다. 화면이 머리로 가득 차면 `7ca04d1` 의 결함입니다.

## 함정

- `Escape` 로 마우스 잠금이 풀리는지는 드라이버로 확인할 수 없습니다([SKILL.md](../SKILL.md#함정)). 드라이버로는 `C` 로 풉니다.
- macOS 에서 Cmd 를 누른 채 뗀 키의 keyup 이 오지 않는 문제(`8e23138`)는 브라우저가 키를 만드는 방식이라 드라이버로 재현할 수 없습니다. 드라이버는 보조 키와 함께 누른 키를 무시하는지만 확인합니다.
- 서 있기와 걷기를 섞는 도중의 자세 튐(`6f1d07a`)은 한 프레임 안의 뼈 움직임이라 스크린샷으로는 확인할 수 없습니다.
- headless 의 걷기 시점은 초당 10프레임쯤입니다. 키를 누른 시간만큼 걷지만 화면이 띄엄띄엄 갱신되므로, 키를 뗀 뒤 1초 기다리고 찍습니다.
