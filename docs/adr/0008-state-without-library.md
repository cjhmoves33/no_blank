# 상태 관리 라이브러리 없이, React 밖에서 바뀌는 상태는 직접 만든 store를 `useSyncExternalStore`로 읽습니다

컴포넌트 하나나 가까운 부모가 가진 상태는 `useState`와 `useReducer`로 둡니다. server 연결, 브라우저 API, 불러오는 에셋처럼 React 밖에서 바뀌는 상태는 모듈 수준의 store에 두고, 컴포넌트는 용도마다 만든 Hook 안에서 `useSyncExternalStore`로 읽습니다. 매 프레임 바뀌는 값(걷기 키, 줌, 카메라)은 지금처럼 ref에 두고 `useFrame`에서 읽습니다. react.dev는 가능하면 내장 state를 쓰고, React 밖의 값은 Effect 대신 `useSyncExternalStore`로 구독하라고 합니다. 저장소에도 같은 모양의 Hook(`usePrefersReducedMotion`, `usePointerLocked`)이 이미 있습니다. store의 `subscribe`가 연결과 이벤트 구독을 열고 닫으므로, 외부 시스템과 동기화하는 Effect를 컴포넌트에서 걷어 낼 수 있습니다.

store로 옮기는 상태와 읽는 방법은 다음과 같습니다.

- 홈 연결, 입장 상태, 입장한 사람 목록, 말풍선: web의 홈 store가 가집니다. `subscribe`가 WebSocket과 자리 비움 감지(활동과 탭 가림)를 열고 닫습니다. 컴포넌트는 조각마다 따로 둔 Hook으로 읽어서, 입장한 사람이 움직일 때 다시 렌더링되는 범위를 그 목록을 쓰는 컴포넌트로 줄입니다.
- 세션 조회: web의 세션 store가 브라우저에서 server에 묻습니다. 아래의 "세션을 Server Component에서 읽기"가 Next.js의 권장이지만 지금은 쓸 수 없습니다.
- 캐릭터 모델: room-scene의 모델 store가 한 번만 불러오고 그 Promise를 가집니다. 캐릭터는 Promise를 `use`로 읽고, web은 불러오기 상태(받는 중, 실패)를 `useSyncExternalStore`로 읽어서 입장하기 버튼에 씁니다.
- 걷기의 키 입력: `useFrame`에서 ref로만 읽으므로 store를 두지 않습니다.

## Considered Options

- Zustand를 씁니다: React Three Fiber 문서가 빠르게 바뀌는 값을 store에서 직접 읽는 예로 드는 같은 pmndrs의 라이브러리입니다. 하지만 위의 store들은 값 몇 개와 구독만 있으면 되고, 라이브러리가 주는 selector와 미들웨어가 필요한 곳이 없어서 새 의존성을 들일 이유가 되지 않습니다.
- 홈 상태를 `useReducer`와 Context로 내려 줍니다(react.dev의 "Scaling Up with Reducer and Context"): WebSocket과 window 이벤트를 여는 일은 여전히 컴포넌트의 Effect에 남습니다. 또 provider의 값이 바뀌면 그 Context를 읽는 모든 컴포넌트가 다시 렌더링되므로, 입장한 사람이 움직일 때마다(한 사람당 1초에 최대 20번) 목록을 쓰지 않는 컴포넌트까지 렌더링됩니다.
- 세션을 Server Component에서 읽습니다(Next.js의 Data Access Layer와 `cookies()`): 세션 쿠키는 `Path=/api`이고 `Domain`이 없어서(`apps/server/src/routes/session-cookie.ts`) web의 서버로 가는 요청에 실리지 않습니다. 쿠키의 범위를 바꾸는 일은 기능 마일스톤 "첫 화면부터 로그인 상태 보기"(milestone/10)에서 다룹니다.
- 세션을 TanStack Query나 SWR로 가져옵니다: 한 번 묻고 로그인과 로그아웃 때 바뀌는 값 하나를 위해 캐시 라이브러리를 들이게 됩니다.
- 캐릭터 모델을 지금처럼 `useLoader`로 불러옵니다: `useLoader.preload`는 값을 돌려주지 않아서 web이 불러오기 상태를 알 수 없고, 그래서 캐릭터가 Effect로 상태를 알리고 있습니다.

## Consequences

- store의 `getSnapshot`은 store가 바뀌지 않는 동안 같은 값을 돌려줘야 하고, `subscribe`는 모듈 수준에 둔 같은 함수여야 합니다. 어기면 React가 무한히 다시 렌더링하거나 렌더링마다 다시 구독합니다.
- web은 `cacheComponents`로 이전 라우트를 Activity로 숨기고, 숨긴 라우트의 구독을 풉니다. 홈 store는 구독하는 컴포넌트가 없으면 연결을 닫으므로, 지금처럼 다른 페이지로 가면 연결이 끊기고 돌아오면 다시 연결합니다.
- 첫 화면은 로그인 상태를 모르는 채 그려졌다가 세션 조회가 끝나면 바뀝니다. 지금과 같으며, milestone/10에서 고칩니다.
- 상태 관리 라이브러리는 새 객체를 만드는 selector가 여러 곳에서 필요해질 때 다시 판단합니다. 그때는 snapshot을 캐시하는 코드를 store마다 직접 짜야 하기 때문입니다.
