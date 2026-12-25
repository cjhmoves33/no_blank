# 입장과 나가기

관중이 "입장하기"를 누르면 화면 위 가운데에 이름 창이 열립니다. 이름을 적고 Enter 나 "입장"을 누르면 시작 칸에 자기 캐릭터가 나타나고, 카메라가 약 1초 동안 그 등 뒤로 날아 들어가 3인칭 시점이 됩니다. "← 나가기"를 누르면 거꾸로 날아 나와 관중으로 돌아갑니다. 다음에 이름 창을 열면 마지막에 쓴 이름이 적혀 있습니다.

## 세부 기능

- `entry-name-window` 이름 창이 열리면 입력 칸에 포커스가 있고, 이름이 비면 "이름을 적어 주세요", 쓸 수 있으면 "Enter로 입장 · Esc로 닫기"가 보입니다.
- `entry-window-keys` 방을 눌러 포커스가 입력 칸을 떠나도 Esc 로 닫히고 Enter 로 입장합니다(`d4aed02`).
- `entry-flight` 입장 연출을 거쳐 3인칭 시점이 되고, 나가기 연출을 거쳐 관중으로 돌아갑니다.
- `entry-last-name` 다음에 연 이름 창에 마지막에 쓴 이름이 적혀 있습니다.
- `entry-pinch` 두 연출 동안에도 캔버스 위의 핀치가 페이지를 확대하지 않습니다(`5a7e9d4`).

## 가는 길

- 홈의 왼쪽 위 프로필 카드 아래에 있는 "입장하기" 버튼을 누릅니다. 버튼에는 입장 인원이 함께 보입니다.
- 방 안에서 왼쪽 위의 "← 나가기"를 누릅니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/home/entry/` 를 비우고 시작합니다.

- **이름 창에서 입장하고 나가기.** 이름 창을 열어 방을 누른 뒤 Esc 로 닫고, 다시 열어 방을 누른 뒤 Enter 로 입장하고, 나갔다가 이름 창을 다시 엽니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/entry \
    wait:2000 shot:outside click-text:'입장하기 0/4' check:'document.activeElement?.ariaLabel === "들어갈 때 쓸 이름"' \
    check:'document.body.innerText.includes("이름을 적어 주세요")' type:민수 \
    check:'document.body.innerText.includes("Enter로 입장 · Esc로 닫기")' shot:naming \
    click-at:640,680 check:'document.activeElement === document.body' press:Escape check:'document.querySelector("input") === null' \
    click-text:'입장하기 0/4' type:민수 click-at:640,680 check:'document.activeElement === document.body' press:Enter wait:300 shot:flying \
    wait:2500 check:'document.body.innerText.includes("← 나가기")' shot:inside \
    click-text:'← 나가기' wait:300 shot:leaving wait:2500 check:'document.body.innerText.includes("입장하기 0/4")' \
    click-text:'입장하기 0/4' check:'document.querySelector("input").value === "민수"'
  ```

  모든 `check` 가 통과합니다. Esc 뒤의 `check` 가 실패하면 `d4aed02` 의 결함입니다. `flying` 과 `leaving` 에는 디오라마 시점과 3인칭 시점의 사이에서 본 방과 자기 캐릭터가 있고, `inside` 에는 캐릭터의 등이 보입니다.

- **연출 중의 핀치.** 두 연출이 도는 동안 캔버스 위에서 Ctrl+휠을 굴립니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/entry \
    wait:2000 eval:'(window.wheelsPrevented = [], addEventListener("wheel", (event) => setTimeout(() => wheelsPrevented.push(event.defaultPrevented))), "listening")' \
    click-text:'입장하기 0/4' type:민수 press:Enter move-to:640,400 ctrl-wheel:-100 wait:100 \
    check:'wheelsPrevented.length === 1 && wheelsPrevented[0]' wait:2500 \
    click-text:'← 나가기' move-to:640,400 ctrl-wheel:-100 wait:100 check:'wheelsPrevented.length === 2 && wheelsPrevented[1]'
  ```

  `eval` 은 휠 이벤트가 끝난 뒤 `defaultPrevented` 를 적어 두는 리스너를 답니다. 두 `check` 가 통과하면 앱이 페이지 확대를 막은 것이고, 실패하면 `5a7e9d4` 의 결함입니다.

## 함정

- 입장 연출은 약 1초이므로, 연출 중의 화면은 Enter 뒤 300 ms 에 찍습니다.
- 이름은 이 Chrome profile 의 `localStorage` 에만 남으므로, 다음 드라이버 실행에서는 이름 창이 비어 있습니다.
