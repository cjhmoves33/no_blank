# 칸 겹쳐 보기

작업대에서만 있는 보기입니다. 켜면 방의 바닥 위에 칸을 초록 선으로 그리고, 막힌 칸(막는 가구가 차지한 칸)은 주황, 시작 칸은 파랑으로 칠합니다. 러그처럼 밟을 수 있는 가구 아래 칸은 칠하지 않습니다. 처음에는 켜져 있고, 위쪽 도구 줄의 체크박스로 끕니다. 모든 시점에서 보이며, 꾸미는 동안에는 든 가구를 뺀 방의 칸을 그립니다.

## 세부 기능

- `cells-toggle` 체크박스로 켜고 끕니다. 디오라마 시점, 자유 시점, 캐릭터로 걷기 어디서든 됩니다.
- `cells-colors` 막힌 칸은 주황, 시작 칸은 파랑이고, 러그 아래는 칠하지 않습니다.
- `cells-walk` 캐릭터로 걷기에서도 바닥에 칸이 보입니다.
- `cells-held` 꾸미는 동안 든 가구의 원래 칸은 막힌 칸으로 칠하지 않습니다(`1972838`). [꾸미기](decorating.md)의 "들고 옮겨 내려놓기"가 확인합니다.

## 가는 길

- 위쪽 도구 줄의 "칸 겹쳐 보기" 체크박스를 누릅니다. 어느 시점에서든 누를 수 있습니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/workbench/cell-overlay/` 를 비우고 시작합니다.

- **끄고 다시 켜기.** 처음 화면을 찍고, 체크박스를 껐다가 다시 켭니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/cell-overlay \
    shot:cells-on click-text:'칸 겹쳐 보기' wait:8000 shot:cells-off differ:cells-on,cells-off,0,60,1280,800 \
    check:'document.querySelector("input[type=checkbox]").checked === false' \
    click-text:'칸 겹쳐 보기' wait:8000 shot:cells-on-again same:cells-on,cells-on-again,0,60,1280,800
  ```

  `cells-on` 에는 바닥 전체에 초록 선이 있고, 침대, 선반, 책상, 의자, 화분 아래가 주황, 러그 앞쪽의 한 칸이 파랑이며, 러그 아래는 칠하지 않았습니다. `cells-off` 에는 선과 색이 없습니다. `differ` 와 `same` 은 체크 표시가 바뀌는 도구 줄을 빼고 그 아래만 비교합니다.

- **자유 시점에서 끄고 켜기.** 자유 시점으로 바꾼 뒤 체크박스를 껐다가 다시 켭니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/cell-overlay \
    click-text:'자유 시점' wait:2000 shot:free-cells-on \
    click-text:'칸 겹쳐 보기' wait:1000 shot:free-cells-off differ:free-cells-on,free-cells-off,0,60,1280,800 \
    click-text:'칸 겹쳐 보기' wait:1000 shot:free-cells-on-again same:free-cells-on,free-cells-on-again,0,60,1280,800
  ```

  자유 시점은 커서를 따라 기울지 않으므로 8초 기다리지 않습니다.

- **걷기에서 보고 끄기.** 캐릭터로 걷기로 바꾸고, 체크박스를 껐다가 다시 켭니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/cell-overlay \
    click-text:'캐릭터로 걷기' wait:3000 shot:cells-walk \
    click-text:'칸 겹쳐 보기' wait:1000 shot:cells-walk-off differ:cells-walk,cells-walk-off,0,420,480,740 \
    click-text:'칸 겹쳐 보기' wait:1000 shot:cells-walk-on-again same:cells-walk,cells-walk-on-again,0,420,480,740
  ```

  `cells-walk` 의 바닥에 초록 선이 있고, 캐릭터가 선 시작 칸이 파랑, 침대와 선반 아래가 주황입니다. 캐릭터는 서 있어도 움직이므로, 캐릭터와 Devtools 표시가 없는 왼쪽 바닥 `0,420,480,740` 만 비교합니다.

## 함정

- 체크박스를 누르러 가는 마우스가 캔버스를 지나 디오라마 시점이 잠깐 기울므로, 체크박스를 누른 뒤 8초 기다리고 찍습니다. 처음 화면(`cells-on`)은 마우스를 아직 움직이지 않았으므로 바로 찍어도 됩니다.
