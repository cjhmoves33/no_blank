# 디오라마 시점

`/room` 을 열면 방 밖의 먼 자리에서 방 전체를 내려다보는 디오라마 시점으로 그려집니다. 바닥, 뒤쪽 벽 두 면, 가구, 그림자가 보이고, 카메라 쪽 벽과 천장은 걷어 내어 안이 보입니다. 커서를 따라 살짝 기울고, 커서가 캔버스를 떠나면 제자리로 돌아옵니다. 휠로 커서 쪽을 0.95~1.15배 사이에서 조금 확대하거나 축소할 수 있고, 범위의 끝에서는 멈춥니다.

## 세부 기능

- `diorama-room` 기본 방을 그리고, three.js 의 그림자 경고를 남기지 않습니다(`3080c07`). 바닥판이 벽 아래까지 이어집니다(`f988a4d`).
- `diorama-entry` 작업대 목록의 "방" 링크로 들어와도 `/room` 을 바로 연 것과 같은 화면입니다.
- `diorama-tilt` 커서를 따라 기울고, 커서가 캔버스를 떠나면 제자리로 돌아옵니다.
- `diorama-wheel` 휠 한 칸에 8%씩 확대하거나 축소하고, 1.15배와 0.95배에서 멈춥니다.
- `diorama-ctrl-wheel` Ctrl 을 누른 휠 한 칸은 한 칸만큼만 확대하고(`5a7e9d4`), 페이지는 확대하지 않습니다.

## 가는 길

- `/room` 을 엽니다.
- 작업대 목록(`/`)에서 "방" 링크를 누릅니다.
- 자유 시점이나 캐릭터로 걷기에서 "디오라마 시점" 버튼을 누릅니다.
- 캔버스 위에서 커서를 움직이고, 휠이나 트랙패드 핀치(Ctrl+휠)를 씁니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/workbench/diorama/` 를 비우고 시작합니다.
- 기울기와 줌은 천천히 따라오므로, 화면을 비교하기 전에 8초 기다립니다.

- **목록에서 들어가기.** 목록을 열고 "방"을 누른 뒤, `/room` 을 바로 연 화면과 비교합니다.

  ```bash
  READY='a[href="/room"]' node .claude/skills/verify-workbench/driver.mjs / .claude/verify/workbench/diorama \
    shot:list click-text:방 wait-for:canvas wait:3000 check:'location.pathname === "/room"' shot:room-from-list
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/diorama \
    shot:room same:room,room-from-list
  ```

  `same` 이 0 px 입니다. `room` 을 열어 바닥 위의 침대, 선반, 책상, 의자, 화분, 러그와 왼쪽 벽의 창, 가구의 그림자가 보이는지, 벽의 앞쪽 끝 아래에 홈이 없는지 봅니다. `run.log` 의 `console warnings` 에 `PCFSoftShadowMap` 이 없어야 합니다.

- **커서를 따라 기울기.** 커서를 가운데, 오른쪽 끝에 두고, 위쪽 도구 줄로 옮겨 캔버스를 떠납니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/diorama \
    move-to:640,400 wait:8000 shot:tilt-center \
    move-to:1270,400 wait:3000 shot:tilt-right differ:tilt-center,tilt-right \
    move-to:300,27 wait:8000 shot:tilt-left-canvas same:tilt-center,tilt-left-canvas,0,60,1280,800
  ```

  `tilt-right` 에서는 방이 커서 쪽으로 살짝 돌아 보입니다. 마지막 `same` 이 도구 줄 아래에서 0 px 이면 캔버스를 떠난 뒤 제자리로 돌아온 것입니다.

- **휠로 확대와 축소.** 가운데에서 한 칸 확대하고, 끝까지 확대하고, 끝까지 축소합니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/diorama \
    move-to:640,400 wait:8000 shot:zoom-1x \
    wheel:-100 wait:8000 shot:zoom-one-notch differ:zoom-1x,zoom-one-notch \
    wheel:-1000 wait:8000 shot:zoom-max wheel:-100 wait:8000 shot:zoom-max-again same:zoom-max,zoom-max-again \
    wheel:2000 wait:8000 shot:zoom-min wheel:100 wait:8000 shot:zoom-min-again same:zoom-min,zoom-min-again
  ```

  `zoom-max` 는 방이 화면을 더 채우고, `zoom-min` 은 `zoom-1x` 보다 조금 작습니다. 두 `same` 이 0 px 이면 끝에서 멈춘 것입니다.

- **Ctrl+휠 한 칸.** 휠 한 칸과 Ctrl+휠 한 칸의 결과를 비교합니다.

  ```bash
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/diorama \
    move-to:640,400 wheel:-100 wait:8000 shot:notch
  node .claude/skills/verify-workbench/driver.mjs /room .claude/verify/workbench/diorama \
    move-to:640,400 ctrl-wheel:-100 wait:8000 shot:ctrl-notch same:notch,ctrl-notch \
    check:'visualViewport.scale === 1'
  ```

  `same` 이 0 px 이면 Ctrl+휠 한 칸이 한 칸만큼만 확대한 것입니다. 끝까지 확대되면 `5a7e9d4` 의 결함입니다. `check` 가 통과하면 페이지는 확대되지 않았습니다.

## 함정

- 목록 페이지에는 캔버스가 없으므로, 목록에서 시작할 때는 `READY` 를 바꿉니다.
- 버튼을 누르러 가는 마우스가 캔버스를 지나면 화면이 잠깐 기웁니다. `same` 의 기준 화면과 비교 화면 모두 8초 기다린 뒤 찍습니다.
- Safari 의 트랙패드 핀치는 Chrome 과 다른 이벤트로 올 수 있어서, 드라이버의 `ctrl-wheel` 로는 확인할 수 없습니다. 사용자가 2026-12-05 에 Safari 에서 확인했습니다.
