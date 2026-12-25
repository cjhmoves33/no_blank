# 다른 사람

같은 홈에 있는 다른 사람의 캐릭터가 방 안에 보이고, 그 위에 이름표와 말풍선이 뜹니다. 관중은 "입장하기" 버튼에서 입장 인원을 보고, 방문자 자리 네 개가 모두 차면 입장할 수 없습니다.

## 세부 기능

- `people-arrive` 다른 사람이 입장하면 캐릭터와 이름표가 나타나고, 입장 인원이 늘어납니다.
- `people-say` 다른 사람이 말하면 이름표 위에 말풍선이 뜹니다.
- `people-walk` 다른 사람이 걸으면 캐릭터와 이름표가 그 자리로 옮겨 갑니다.
- `people-away` 다른 사람이 자리를 비우면 이름표에 💤 가 붙고, 돌아오면 사라집니다.
- `people-full` 방문자가 넷이면 버튼이 "꽉 참 4/4"로 바뀌고 눌리지 않습니다. 나가면 다시 열립니다.

## 가는 길

- 홈을 열기만 하면 관중으로 봅니다. 다른 사람은 다른 브라우저에서 입장한 사람이고, 드라이버에서는 `other-` 단계가 그 역할을 합니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/home/people/` 를 비우고 시작합니다.

- **입장하고, 말하고, 걷고, 자리를 비우고, 방을 채우기.**

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/people \
    wait:2000 shot:empty other-enter:지우,3.25,3.25 wait:1000 \
    check:'document.body.innerText.includes("입장하기 1/4") && document.body.innerText.includes("지우")' shot:arrived differ:empty,arrived \
    other-say:지우,반가워요 wait:500 check:'document.body.innerText.includes("반가워요")' shot:said \
    other-walk:지우,4.25,4.25 wait:1500 shot:walked differ:arrived,walked \
    other-away:지우 wait:500 check:'document.body.innerText.includes("지우 💤")' other-back:지우 wait:500 check:'!document.body.innerText.includes("💤")' \
    other-enter:하나,1.25,4.25 other-enter:두리,1.25,5.25 other-enter:세미,2.25,5.25 wait:1000 \
    check:'[...document.querySelectorAll("button")].some((button) => button.disabled && button.innerText.trim() === "꽉 참 4/4")' shot:full \
    other-leave:세미 other-leave:두리 other-leave:하나 other-leave:지우 wait:1000 check:'document.body.innerText.includes("입장하기 0/4")'
  ```

  `full` 에는 캐릭터 넷이 서 있고, 저마다 머리 위에 이름표가 있습니다. `walked` 의 지우는 러그의 앞쪽 끝에 있습니다.

## 함정

- `other-walk` 는 server 에 새 자리를 한 번 보냅니다. 화면에서는 캐릭터가 그 자리까지 미끄러지듯 옮겨 가므로 1.5초 기다리고 찍습니다.
- `other-` 단계의 사람은 가구나 벽에 막히지 않습니다. 막히는지는 자기 캐릭터로 확인합니다.
