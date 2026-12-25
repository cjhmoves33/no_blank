# 꾸미기

디오라마 시점에서 꾸미기를 켜면, 방에 놓인 가구를 눌러 들고, 마우스를 따라 움직이는 미리 보기를 보며 옮기고, 다시 눌러 내려놓습니다. 든 동안 R 로 돌리고, Delete 나 Backspace 로 치우고, Esc 로 취소합니다. 왼쪽 위 목록에서 새 가구를 고를 수 있고, 놓을 수 없는 자리를 가리키면 미리 보기가 빨개지고 화면 위쪽 가운데에 이유 글이 뜹니다. 꾸민 배치는 저장되지 않고, 페이지를 새로 열면 기본 방으로 돌아갑니다.

## 세부 기능

- `decorating-toggle` 꾸미기를 켜고 끕니다. 디오라마 시점에서만 켤 수 있고, 꾸미는 동안에는 디오라마 시점이 커서를 따라 기울지 않습니다(`399e386` 에서 더한 동작).
- `decorating-move` 놓인 가구를 눌러 들고, 옮기고, 눌러 내려놓습니다. 든 동안 그 가구의 원래 칸은 막힌 칸으로 그리지 않습니다(`1972838`).
- `decorating-rotate` 든 가구를 R 로 90° 돌립니다.
- `decorating-refuse` 놓을 수 없는 자리에서는 이유 글이 뜨고, 눌러도 내려놓이지 않습니다. 가구 윗면을 가리키면 그 아래 칸을 가리킵니다(`e930867`). 이유 글 위로 마우스를 옮겨도 미리 보기와 글이 깜빡이지 않습니다(`1972838`). 화분의 잎도 미리 보기에서 반투명하고, 놓을 수 없으면 빨갛습니다(`a53c49e`).
- `decorating-new` 목록에서 새 바닥 가구와 창을 골라 놓습니다. 가구를 내려놓은 직후 마우스를 곧장 캔버스 밖으로 옮겨 목록에서 새 가구를 골라도, 미리 보기는 마우스가 캔버스에 돌아올 때까지 보이지 않습니다(`e930867`).
- `decorating-remove` 든 가구를 Delete 나 Backspace 로 치웁니다.
- `decorating-cancel` 든 가구를 Esc 로 놓으면 원래 자리에 그대로 있습니다.
- `decorating-reset` "기본 방으로"를 누르면 꾸민 배치가 기본 방으로 돌아갑니다.
- `decorating-leave` 다른 시점으로 바꾸면 꾸미기가 꺼지고, 꾸민 배치는 남습니다.

## 가는 길

- `/room` 을 엽니다. 처음 시점은 디오라마 시점입니다.
- 다른 시점에서 "디오라마 시점" 버튼을 누릅니다.
- 위쪽 도구 줄의 "꾸미기" 체크박스를 켭니다. 자유 시점과 캐릭터로 걷기에서는 꺼져(disabled) 있습니다.
- 꾸미는 동안: 캔버스 안의 가구를 누르고, 왼쪽 위 목록의 가구 버튼과 "기본 방으로"를 누르고, R, Delete, Backspace, Esc 를 누릅니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 좌표는 [기본 방의 자리](README.md#기본-방의-자리)의 것입니다.
- 증거 폴더 `.claude/verify/workbench/decorating/` 를 비우고 시작합니다.
- 이유 글은 `/나갑니다|막습니다|겹칩니다/` 로 찾습니다. 안내 글 "가구를 눌러 들기 …"는 꾸미는 동안에만 보입니다.

- **켜고 끄기.** 꾸미기를 켜고, 커서를 화면의 두 끝에 두어 보고, 다시 끈 뒤 같은 자리에 커서를 둡니다. 마지막으로 자유 시점으로 바꿉니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 check:'document.body.innerText.includes("가구를 눌러 들기")' \
    move-to:200,150 wait:8000 shot:toggle-a move-to:1100,700 wait:2000 shot:toggle-b same:toggle-a,toggle-b \
    click-text:꾸미기 check:'!document.body.innerText.includes("가구를 눌러 들기")' \
    move-to:200,150 wait:2000 shot:toggle-off-a differ:toggle-a,toggle-off-a,120,60,1280,750 \
    click-text:'자유 시점' check:'[...document.querySelectorAll("label")].find((label) => label.textContent.trim() === "꾸미기").control.disabled'
  ```

  꾸미는 동안의 `same` 은 0 px 입니다(기울지 않음). 끈 뒤의 `differ` 는 수만 px 이고 바뀐 범위가 방 전체입니다(기울어짐). `toggle-a` 에는 왼쪽 위 가구 목록과 오른쪽 아래 안내 글이 보입니다.

- **들고 옮겨 내려놓기.** 선반을 눌러 들고 빈 바닥으로 옮겨 누른 뒤, 마우스를 다른 곳으로 옮깁니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 move-to:640,680 wait:8000 shot:move-before \
    click-at:793,320 move-to:783,576 shot:move-held \
    check:'!/나갑니다|막습니다|겹칩니다/.test(document.body.innerText)' \
    click-at:783,576 shot:move-dropped differ:move-before,move-dropped \
    move-to:640,680 shot:move-after same:move-dropped,move-after
  ```

  `move-held` 에서 선반은 빈 바닥 위에 반투명하게 보이고, 원래 자리(뒤쪽 벽 앞, 침대 오른쪽)의 두 칸은 주황(막힌 칸)이 아닙니다. `move-dropped` 에서 선반은 불투명하고 그 아래 두 칸이 주황입니다. 마지막 `same` 이 0 px 이면 선반이 마우스를 따라오지 않으므로 내려놓인 것입니다.

- **돌리기.** 책상을 들어 빈 바닥으로 옮기고 R 을 누른 뒤 내려놓습니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 click-at:940,415 move-to:783,576 shot:rotate-held \
    press:KeyR shot:rotate-turned differ:rotate-held,rotate-turned \
    click-at:783,576 move-to:640,680 shot:rotate-dropped
  ```

  `rotate-held` 의 책상은 뒤쪽 벽과 나란하고, `rotate-turned` 와 `rotate-dropped` 의 책상은 왼쪽 벽과 나란합니다.

- **놓을 수 없는 자리.** 목록에서 화분을 골라 침대 윗면, 선반 윗면, 시작 칸, 방 밖을 차례로 가리키고, 침대 위에서 눌러 보고, 이유 글 위로 마우스를 옮깁니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 click-text:화분 \
    move-to:600,330 check:'document.body.innerText.includes("다른 가구와 겹칩니다(침대)")' shot:refuse-bed \
    click-at:600,330 check:'document.body.innerText.includes("다른 가구와 겹칩니다(침대)")' \
    move-to:793,272 check:'document.body.innerText.includes("다른 가구와 겹칩니다(선반)")' \
    move-to:528,588 check:'document.body.innerText.includes("시작 칸을 막습니다")' \
    move-to:1200,700 check:'document.body.innerText.includes("방 밖으로 나갑니다")' \
    move-to:640,24 wait:500 check:'document.body.innerText.includes("방 밖으로 나갑니다")' \
    wait:500 check:'document.body.innerText.includes("방 밖으로 나갑니다")' shot:refuse-over-text
  ```

  모든 `check` 가 통과합니다. 침대 위에서 누른 뒤에도 이유 글이 남으면 화분을 내려놓지 않고 계속 든 것입니다. 선반 윗면에서 "다른 가구와 겹칩니다(선반)"이 아닌 이유가 나오면 `e930867` 의 결함입니다. 침대는 낮아서, 이 좌표에서는 결함이 있어도 침대 칸을 가리킵니다. 이유 글 위에서 글이 사라지면 `1972838` 의 결함입니다. `refuse-bed` 를 열어 침대 위 화분의 둥근 잎이 반투명한 빨강인지 봅니다(잎만 불투명한 초록이면 `a53c49e` 의 결함).

- **새 가구 놓기.** 목록에서 러그를 골라 빈 바닥에 놓고, 창을 골라 뒤쪽 벽에 겁니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 move-to:640,680 wait:8000 shot:new-before \
    click-text:러그 move-to:639,662 check:'!/나갑니다|막습니다|겹칩니다/.test(document.body.innerText)' click-at:639,662 \
    click-text:창 move-to:900,250 check:'!/나갑니다|막습니다|겹칩니다/.test(document.body.innerText)' shot:new-window-held click-at:900,250 \
    move-to:640,680 shot:new-after differ:new-before,new-after
  ```

  `new-after` 에는 앞쪽 바닥에 분홍 러그가 하나 더 있고, 분홍 뒤쪽 벽에 창이 걸려 있습니다. 러그 아래 칸은 주황이 아닙니다(밟을 수 있는 가구).

- **내려놓고 곧장 벗어나기.** 선반을 옮겨 내려놓은 직후, 캔버스 안에서 움직이지 않고 곧장 목록의 러그 버튼 위로 옮긴 뒤 러그를 고릅니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 move-to:640,680 wait:8000 \
    click-at:793,320 move-to:783,576 click-at:783,576 jump-to:60,154 wait:500 shot:jump-dropped \
    click-text:러그 wait:500 shot:jump-picked same:jump-dropped,jump-picked,120,60,1280,750
  ```

  `same` 이 0 px 이면 러그를 골랐어도 캔버스에 미리 보기가 없는 것입니다. 선반을 내려놓은 칸에 러그 미리 보기가 보이면 `e930867` 의 결함입니다. `move-to` 는 처음에 제자리에서 한 번 움직여 결함을 가리므로 `jump-to` 를 씁니다.

- **치우기.** 의자를 들어 Delete 로, 화분을 들어 Backspace 로 치웁니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 move-to:640,680 wait:8000 shot:remove-before \
    click-at:875,440 press:Delete click-at:1033,466 press:Backspace \
    move-to:640,680 shot:remove-after differ:remove-before,remove-after
  ```

  `remove-after` 에는 책상 앞의 의자와 오른쪽 구석의 화분이 없고, 그 칸들도 주황이 아닙니다.

- **취소.** 책상을 들어 옮긴 뒤 Esc 를 누릅니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 move-to:640,680 wait:8000 shot:cancel-before \
    click-at:940,415 move-to:783,576 shot:cancel-held differ:cancel-before,cancel-held \
    press:Escape move-to:640,680 shot:cancel-after same:cancel-before,cancel-after
  ```

  마지막 `same` 이 0 px 이면 책상이 원래 자리로 돌아간 것입니다.

- **기본 방으로.** 선반을 옮기고 의자를 치운 뒤 "기본 방으로"를 누릅니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 move-to:640,680 wait:8000 shot:reset-before \
    click-at:793,320 move-to:783,576 click-at:783,576 click-at:875,440 press:Delete \
    move-to:640,680 shot:reset-changed differ:reset-before,reset-changed \
    click-text:'기본 방으로' move-to:640,680 shot:reset-after same:reset-before,reset-after
  ```

  마지막 `same` 이 0 px 입니다.

- **시점을 바꾸면 꺼짐.** 선반을 옮긴 뒤 캐릭터로 걷기로 바꿨다가 디오라마 시점으로 돌아옵니다. 위 "들고 옮겨 내려놓기"를 먼저 돌려 `move-dropped.png` 가 있어야 합니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs workbench:/room .claude/verify/workbench/decorating \
    click-text:꾸미기 click-at:793,320 move-to:783,576 click-at:783,576 \
    click-text:'캐릭터로 걷기' check:'!document.body.innerText.includes("가구를 눌러 들기")' \
    click-text:'디오라마 시점' check:'[...document.querySelectorAll("label")].find((label) => label.textContent.trim() === "꾸미기").control.checked === false' \
    wait:8000 shot:leave-after same:move-dropped,leave-after,120,60,1280,750
  ```

  `same` 이 0 px 이면, 가구 목록과 안내 글을 뺀 방이 꾸밀 때 내려놓은 모습 그대로입니다.

## 함정

- 가구 버튼을 누르면 마우스가 캔버스 밖으로 나가므로, 미리 보기는 다음 `move-to` 로 캔버스에 돌아와야 보입니다.
- 이미 든 가구가 있을 때 다른 가구를 누르면 들지 않고 내려놓기를 시도합니다. 목록의 버튼은 든 가구를 새 가구로 바꿉니다.
- 새로 고른 가구는 가운데 칸이 마우스 아래에 오고, 방에서 든 가구는 누른 자리를 잡은 채 따라옵니다. 같은 자리를 눌러도 놓이는 칸이 다를 수 있으므로, 결과는 화면으로 봅니다.
- 창을 든 채 벽 밖을 가리키면 미리 보기가 보이지 않습니다. 알려진 동작이며 아직 고치지 않았습니다.
- 꾸미기를 켜기 전에 커서가 캔버스를 지나며 생긴 기울기는 8초쯤 지나야 픽셀 단위로 사라집니다. 꾸미는 동안의 `same` 비교는 첫 `shot` 앞에서 8초 기다립니다.
