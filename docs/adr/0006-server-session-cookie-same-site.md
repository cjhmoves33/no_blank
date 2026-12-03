# 로그인은 server가 세션 쿠키로 처리하고, web과 server를 같은 사이트에 둡니다

운영자의 로그인은 server(`apps/server`)가 처리합니다. 세션은 DB에 두고 브라우저에는 HttpOnly 쿠키로 주며, 이 쿠키가 로그인 요청과 홈의 WebSocket 연결에 함께 가도록 web과 server를 같은 사이트에 둡니다. 브라우저는 web을 거치지 않고 server의 WebSocket에 바로 연결하므로, 그 연결에서 주인인지 확인하려면 쿠키가 server로 가야 합니다. 또 요청 사이에 남는 상태와 실시간 연결은 server에 둔다는 약속(CLAUDE.md)이 있기 때문입니다.

## Considered Options

- web과 server를 서로 다른 사이트에 두고 `SameSite=None` 쿠키를 씁니다: 쿠키가 서드 파티 쿠키가 되어, Safari와 Firefox처럼 서드 파티 쿠키를 기본으로 막는 브라우저에서는 로그인이 유지되지 않습니다.
- web이 로그인 요청과 WebSocket을 server로 넘겨 주어 같은 출처로 만듭니다: 실시간 연결이 web의 서버를 거치게 되어 위 약속과 어긋나고, 서버리스 호스팅에서는 WebSocket을 넘길 수 없습니다.
- 토큰을 localStorage에 두고 WebSocket 메시지로 보냅니다: 페이지의 스크립트가 토큰을 읽을 수 있으므로, XSS 한 번으로 토큰이 새어 나갑니다.
- 세션 없이 서명한 토큰(JWT)만 씁니다: 로그아웃하거나 비밀번호를 바꿔도 server가 이미 준 토큰을 끊을 수 없습니다.

## Consequences

- 배포할 때 web과 server를 같은 도메인 아래에 두어야 합니다(예: `example.com`과 `api.example.com`). 호스팅이 주는 기본 주소를 그대로 쓰면(예: `*.vercel.app`과 `*.onrender.com`) 서로 다른 사이트가 되어 로그인이 유지되지 않습니다. 로컬의 `localhost:3000`과 `localhost:4000`은 같은 사이트입니다.
- 브라우저가 쿠키를 저절로 함께 보내므로, server는 로그인 요청, 로그아웃 요청, WebSocket 연결에서 `Origin`이 web의 주소인지 검사합니다.
