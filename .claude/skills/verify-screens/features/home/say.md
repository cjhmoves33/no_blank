# 말하기

방 안에서 Enter 를 누르면 화면 아래 가운데에 입력 칸이 열립니다. 글을 적고 Enter 를 누르면 자기 캐릭터 위에 말풍선이 몇 초 동안 뜨고 입력 칸이 닫힙니다. Esc 를 누르면 보내지 않고 닫힙니다.

## 세부 기능

- `say-send` Enter 로 열면 입력 칸에 포커스가 있고, 글자 수가 보이며, 다시 Enter 를 누르면 말풍선이 뜨고 닫힙니다.
- `say-cancel` Esc 를 누르면 말풍선 없이 닫힙니다.
- `say-stops-walking` W 를 누른 채 입력 칸을 열면, W 를 떼기 전에도 걸음을 멈춥니다(`6bfd448`).
- `say-at-wall` 벽을 등져 머리 위가 화면 밖으로 나가도, 자기 말풍선은 화면 위 끝에 남습니다(`886b403`).

## 가는 길

- [입장](entry.md)한 뒤 Enter 를 누릅니다. 아래쪽 안내 글에 "Enter 말하기"가 보입니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/home/say/` 를 비우고 시작합니다.

- **말하고, 보내지 않고 닫기.**

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/say \
    wait:2000 click-text:'입장하기 0/4' type:민수 press:Enter wait:3000 check:'document.querySelector("input") === null' \
    press:Enter check:'document.activeElement?.ariaLabel === "할 말"' type:안녕하세요 check:'document.body.innerText.includes("5/50")' shot:typing \
    press:Enter check:'document.querySelector("input") === null' wait:500 check:'document.body.innerText.includes("안녕하세요")' shot:bubble \
    press:Enter type:'보내지 않을 말' press:Escape check:'document.querySelector("input") === null' \
    check:'!document.body.innerText.includes("보내지 않을 말")'
  ```

  `bubble` 에서 "안녕하세요" 말풍선이 자기 캐릭터의 머리 위에 있습니다.

- **걷다가 말하기.** W 를 누른 채 Enter 로 입력 칸을 엽니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/say \
    wait:2000 click-text:'입장하기 0/4' type:민수 press:Enter wait:3000 shot:standing \
    key-down:KeyW wait:300 press:Enter check:'document.activeElement?.ariaLabel === "할 말"' wait:3000 shot:w-held \
    differ:standing,w-held,0,60,1280,300 wait:1500 shot:w-held-later same:w-held,w-held-later,0,60,1280,300 key-up:KeyW
  ```

  `differ` 는 입력 칸을 열기 전에 걸은 것이고, `same` 이 0 px 이면 W 를 누르고 있어도 멈춘 것입니다. 바뀐 픽셀이 수천 개면 `6bfd448` 의 결함입니다.

- **벽 앞에서 말하기.** 뒤쪽 벽까지 걸어간 뒤 시점을 돌려 벽을 등지고 말합니다.

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/say \
    wait:2000 click-text:'입장하기 0/4' type:민수 press:Enter wait:3000 key-down:KeyW wait:5000 key-up:KeyW \
    move-to:640,400 drag-right:600,0 wait:1500 press:Enter type:'벽을 등지고 하는 말' press:Enter wait:500 shot:bubble-at-wall \
    check:'(() => { const bubble = [...document.querySelectorAll("div")].findLast((div) => div.textContent === "벽을 등지고 하는 말"); const { top, bottom } = bubble.getBoundingClientRect(); return top > -1 && bottom < 100 && getComputedStyle(bubble).visibility === "visible"; })()'
  ```

  `bubble-at-wall` 에는 캐릭터가 보이지 않고 말풍선만 화면 위 끝에 붙어 있습니다. `check` 가 실패하면 `886b403` 의 결함입니다.

## 함정

- 말풍선은 4초가 넘게 떠 있으므로, 화면을 비교하는 여정에서는 먼저 말하지 않습니다.
- 멈춘 뒤에도 카메라가 천천히 따라오므로, 멈췄는지 비교하는 첫 화면은 3초 기다리고 찍습니다.
- 한글을 조합하는 중의 Enter 는 드라이버로 만들 수 없습니다. `type` 은 완성된 글자를 넣습니다.
