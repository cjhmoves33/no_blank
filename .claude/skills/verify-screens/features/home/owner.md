# 주인

운영자는 `/login` 에서 로그인해 자기 홈의 주인으로 돌아옵니다. 주인은 이름을 적지 않고 바로 입장하며, 방문자 자리가 모두 차 있어도 입장할 수 있습니다. 로그아웃하면 관중으로 돌아갑니다.

## 세부 기능

- `owner-login` 맞는 아이디와 비밀번호로 로그인하면 홈으로 옮겨 가고, 오른쪽 위에 "운영자로 로그인함"이 보입니다.
- `owner-enter-full` 방문자가 넷이어도 "입장하기 4/4"를 누르면 이름 창 없이 입장합니다.
- `owner-logout` 로그아웃하면 로그인 표시가 사라지고, 꽉 찬 방에 입장할 수 없습니다.

## 가는 길

- http://localhost:3000/login 에서 로그인합니다. 홈에는 로그인으로 가는 링크가 없습니다.

## driver.mjs 로 움직이기

준비:

- 메모리 안의 DB 와 운영자 계정이 있는 서버로 시작합니다. 홈의 서버가 이미 떠 있으면 먼저 `down` 합니다.

  ```bash
  node .claude/skills/verify-screens/server.mjs down home
  WITH_OWNER=1 node .claude/skills/verify-screens/server.mjs up home
  ```

- 증거 폴더 `.claude/verify/home/owner/` 를 비우고 시작합니다.

- **로그인하고, 꽉 찬 방에 입장하고, 로그아웃하기.**

  ```bash
  READY=form node .claude/skills/verify-screens/driver.mjs home:/login .claude/verify/home/owner \
    click:'[aria-label="아이디"]' type:operator click:'[aria-label="비밀번호"]' type:verify-home-owner shot:login click-text:로그인 \
    wait-for:canvas wait:3000 check:'document.body.innerText.includes("운영자로 로그인함")' \
    other-enter:지우,1.25,4.25 other-enter:하나,1.25,5.25 other-enter:두리,2.25,5.25 other-enter:세미,2.25,4.25 wait:1000 \
    click-text:'입장하기 4/4' wait:3000 check:'document.body.innerText.includes("← 나가기")' shot:inside \
    click-text:'← 나가기' wait:3000 click-text:로그아웃 wait:4000 \
    check:'!document.body.innerText.includes("운영자로 로그인함") && document.body.innerText.includes("꽉 참 4/4")' shot:logged-out
  ```

  `wait-for:canvas` 가 60초 뒤에 실패하면 로그인하지 못한 것입니다. `WITH_OWNER=1` 로 띄웠는지 봅니다.

## 함정

- 계정은 `home-api-with-owner.mjs` 가 만듭니다. 서버를 끄면 계정과 세션이 사라집니다.
- 틀린 비밀번호로 로그인하면 브라우저가 401 을 콘솔 오류로 남겨 드라이버가 실패로 끝납니다. 틀렸을 때의 글은 `check` 로 볼 수 있지만, 종료 코드 1 은 예상한 결과입니다.
