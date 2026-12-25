# 자유 시점

작업대에서만 쓰는 개발용 시점입니다. 범위의 제한 없이 왼쪽 버튼으로 끌어 옮기고, 오른쪽 버튼으로 끌어 돌리고, 휠로 커서 쪽으로 다가갑니다. 가구에 바짝 다가가도 보려던 곳이 잘려 나가지 않습니다. 디오라마 시점이나 캐릭터로 걷기에서 넘어오면, 언제나 확대하지 않은 디오라마 시점의 자리와 화각에서 시작합니다.

## 세부 기능

- `free-enter` 디오라마 시점, 확대한 디오라마 시점(`5a7e9d4`), 캐릭터로 걷기(`47b5534`) 어디서 넘어와도 같은 화면에서 시작합니다. 자유 시점에서 돌린 뒤 캐릭터로 걷기를 거쳐 돌아와도 같은 화면에서 시작합니다(`be1f260` 에서 더한 동작). 꾸미기 체크박스는 꺼집니다(disabled).
- `free-pan` 왼쪽 버튼으로 끌어 옮깁니다.
- `free-rotate` 오른쪽 버튼으로 끌어 돌립니다.
- `free-dolly` 휠로 커서 쪽으로 다가가거나 물러납니다.
- `free-close` 가구에 바짝 다가가도 잘려 나가지 않습니다(`5ed1638`, `f988a4d`).

## 가는 길

- 위쪽 도구 줄의 "자유 시점" 버튼을 누릅니다. 어느 시점에서든 누를 수 있습니다.
- 캔버스 위에서 왼쪽 끌기, 오른쪽 끌기, 휠을 씁니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/workbench/free-view/` 를 비우고 시작합니다.

- **넘어오기.** 디오라마 시점, 확대한 디오라마 시점, 캐릭터로 걷기, 자유 시점에서 돌린 뒤 캐릭터로 걷기에서 각각 자유 시점으로 넘어와 비교합니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/free-view \
    click-text:'자유 시점' wait:2000 shot:from-diorama \
    check:'[...document.querySelectorAll("label")].find((label) => label.textContent.trim() === "꾸미기").control.disabled'
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/free-view \
    move-to:640,400 wheel:-500 wait:3000 click-text:'자유 시점' wait:2000 shot:from-zoomed same:from-diorama,from-zoomed
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/free-view \
    click-text:'캐릭터로 걷기' wait:3000 click-text:'자유 시점' wait:2000 shot:from-walk same:from-diorama,from-walk
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/free-view \
    click-text:'자유 시점' wait:2000 move-to:640,400 drag-right:300,0 wait:2000 shot:free-rotated differ:from-diorama,free-rotated \
    click-text:'캐릭터로 걷기' wait:3000 click-text:'자유 시점' wait:2000 shot:from-free-walk same:from-diorama,from-free-walk
  ```

  세 `same` 이 0 px 입니다. 확대한 화각이 남으면 `5a7e9d4`, 3인칭 시점의 화각과 자리가 남으면 `47b5534` 의 결함입니다. `from-free-walk` 가 `free-rotated` 처럼 돌린 구도로 돌아오면 `be1f260` 에서 더한 동작이 깨진 것입니다.

- **옮기고, 돌리고, 다가가기.** 왼쪽 끌기, 오른쪽 끌기, 휠을 차례로 씁니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/free-view \
    click-text:'자유 시점' wait:2000 shot:start move-to:640,400 \
    drag-left:200,0 wait:1000 shot:panned differ:start,panned \
    drag-right:200,0 wait:1000 shot:rotated differ:panned,rotated \
    wheel:-300 wait:1000 shot:dollied differ:rotated,dollied
  ```

  `panned` 은 방이 오른쪽으로 옮겨져 있고, `rotated` 는 방을 다른 방향에서 봅니다. `dollied` 는 방이 더 크게 보입니다.

- **바짝 다가가기.** 선반을 가리키고 휠을 더 다가가지 않을 때까지 굴립니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/free-view \
    click-text:'자유 시점' wait:2000 move-to:793,320 shot:close-start \
    wheel:-3000 wheel:-3000 wheel:-3000 wheel:-3000 wheel:-3000 wheel:-3000 wait:2000 shot:close differ:close-start,close \
    wheel:-3000 wait:2000 shot:close-again same:close,close-again
  ```

  `same` 이 0 px 이면 가장 가까운 거리에서 더 다가가지 않고 멈춘 것입니다. `close` 는 선반의 앞면과 손잡이가 화면을 채우고, 선반이 잘려 그 뒤의 벽이나 바닥이 비쳐 보이지 않습니다. 잘려 보이면 `5ed1638` 이나 `f988a4d` 의 결함입니다.

## 함정

- 자유 시점은 끌기를 놓은 뒤에도 잠깐 미끄러지므로(damping), 찍기 전에 1초 기다립니다.
- 자유 시점은 커서를 따라 기울지 않지만, 넘어오기 전 디오라마 시점에서 생긴 기울기는 자유 시점으로 넘어올 때 지워집니다. 그래서 넘어온 직후의 화면은 8초를 기다리지 않아도 비교할 수 있습니다.
