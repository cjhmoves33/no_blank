# no_blank 작업 안내

no_blank는 3D 그래픽과 음악·효과음을 쓸 데스크톱 웹 사이드 프로젝트입니다. 실행 방법과 폴더 구조는 [README](README.md)에 있습니다. 서식, lint, 타입, 사용하지 않는 코드, 테스트, 빌드는 도구가 검사하므로 여기에 다시 적지 않습니다.

## 검사

- `pnpm check`는 CI `Code checks` 작업과 같은 검사를 실행합니다. push 직전에 pre-push hook이 이 명령을 실행합니다.
- 검사가 실패하면 코드를 고칩니다. 규칙을 꺼야 한다고 판단하면, 끄기 전에 이유를 설명하고 사용자에게 묻습니다.

## 작업 계획

- 작업 계획은 GitHub Milestone으로 세웁니다. 사용자가 알아챌 수 있는 기능 하나가 마일스톤 하나이며, PR이 하나뿐이어도 됩니다. 사용자가 알아챌 변화 없이 코드의 기준을 정하고 그 기준에 맞춰 고치는 일은 코드 정비 마일스톤으로 세웁니다. 마일스톤과 이슈는 사용자가 지시할 때 만듭니다.
- 마일스톤 제목은 번호 없이, 사용자가 할 수 있게 되는 것을 짧게 적습니다. 코드 정비 마일스톤의 제목과 `## 할 수 있게 되는 것`에는 코드를 고치는 사람(사용자와 에이전트)이 할 수 있게 되는 것을 적습니다. 기한은 비웁니다. 설명은 `## 목표`, `## 할 수 있게 되는 것`, `## 하지 않는 것`, `## 정한 것`으로 나눠 씁니다. 구현하다가 정한 것이 바뀌면 설명을 고치고, 바뀐 이유는 PR에 적습니다. 설명에는 수정 기록이 남지 않기 때문입니다.
- 마일스톤을 구현할 때는 `gh api repos/{owner}/{repo}/milestones/<번호> --jq .description`으로 설명을 먼저 읽습니다. 범위와 결정은 이 설명이 원본입니다.
- 기능 마일스톤에는 기능 PR만 넣고, 코드 정비 마일스톤에는 기준을 정하고 강제하고 코드를 고치는 PR만 넣습니다. 마지막 PR이 병합되면 사용자에게 확인을 받고 마일스톤을 닫습니다.
- 이슈는 버그나 예상과 다른 동작처럼 고칠 결함에만 씁니다. 작업하다가 결함을 찾으면 이슈로 남길지 사용자에게 묻습니다.

## 따라 할 예시

새 코드를 쓰기 전에 같은 종류의 예시 파일을 먼저 읽습니다.

| 만들 것                                          | 예시                                                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| API 라우트                                       | `apps/server/src/routes/health.ts`                                                                  |
| API 테스트                                       | `apps/server/src/app.test.ts`                                                                       |
| API 응답 타입과 파서                             | `packages/shared/src/home.ts`                                                                       |
| 환경 변수 파서                                   | `apps/server/src/env.ts`                                                                            |
| web에서 API 호출                                 | `apps/web/src/lib/home-connection.ts`                                                               |
| web 테스트                                       | `apps/web/src/lib/home-connection.test.ts`                                                          |
| React 밖에서 바뀌는 값의 store와 Hook            | `apps/web/src/lib/session.ts`, 조각마다 Hook을 둔 store는 `home-store.ts`                           |
| store 테스트                                     | `apps/web/src/lib/home-store.test.ts`, 가짜 WebSocket은 `fake-web-socket.ts`                        |
| window, document, 요소의 이벤트 듣기             | `packages/room-scene/src/walk-controls.ts`                                                          |
| browser-hooks의 Hook과 테스트                    | `packages/browser-hooks/src/use-event-listener.ts`, `use-event-listener.test.tsx`                   |
| 요소를 등록하는 ref callback, Web Animations API | `apps/web/src/lib/dim-curtain.ts`의 `attachCurtain`, `playCurtain`                                  |
| 입력 창에 다시 포커스 주기(`key`와 `autoFocus`)  | `apps/web/src/scene/name-window.tsx`                                                                |
| 렌더링 오류 알리기(Error Boundary)               | `apps/web/src/scene/report-room-error.tsx`                                                          |
| 3D 장면                                          | `packages/room-scene/src/room-canvas.tsx`                                                           |
| 3D 오브젝트                                      | `packages/room-scene/src/furniture-models.tsx`                                                      |
| three.js 클래스를 JSX로 쓰기(R3F `extend`)       | `packages/room-scene/src/block.tsx`, 생성자 인자가 있으면 `apps/workbench/src/bench/free-orbit.tsx` |
| 자식 객체를 붙이는 ref callback                  | `packages/room-scene/src/character.tsx`의 `attachRig`(`useCallback`은 테스트가 지키는 예외)         |
| 가구 배치 검사                                   | `packages/room-rules/src/room.ts`, `room.test.ts`                                                   |
| 3D 오브젝트 테스트                               | `packages/room-scene/src/room.test.tsx`                                                             |

## 범위를 지킵니다

- 요청받은 일만 합니다. 관련 없는 파일의 이름 바꾸기, 정리, 리팩터링은 하지 않고, 필요해 보이면 따로 제안합니다.
- 범용 도구, 래퍼, 설정 옵션, 확장 기능은 두 번째로 필요해질 때 만듭니다. 그 대신 방의 크기나 가구의 회전 각도처럼 나중에 커지거나 늘어날 수 있는 값은 한 곳의 데이터로 두어, 확장할 때 그곳만 고치면 되게 합니다. 긴 함수를 이름 있는 단계로 나누는 것은 괜찮습니다(예: `apps/server/src/env.ts`의 `parsePort`).
- 새 의존성은 표준 기능이나 이미 있는 의존성으로 안 될 때만 추가하고, 그 이유를 PR에 적습니다.

```ts
// 하지 않습니다: 파서 하나를 위해 범용 검증 도구를 새로 만듭니다.
export function createParser(schema: ParserSchema) { ... }

// 합니다: 새 파서가 home.ts에 이미 있는 parseFloorPoint를 그대로 씁니다.
function parseAtAndFacing(input: unknown): { at: FloorPoint; facing: Facing } {
  ...
  return {
    at: parseFloorPoint(input.at),
    facing: parseFinite(input.facing),
  };
}
```

## 테스트는 동작을 검증합니다

- 사용하는 쪽이 관찰할 수 있는 결과(반환값, 오류, 보낸 요청)를 검증합니다. 내부 함수 호출이나 호출 모양은 검증하지 않습니다.
- 테스트를 쓴 뒤 대상 코드를 일부러 망가뜨려서 테스트가 실패하는지 확인합니다. 동작은 그대로 두고 내부만 바꿨을 때는 통과해야 합니다.

```ts
// 하지 않습니다: 내부 구현이 바뀌면 깨지는 검증입니다.
expect(parseServerMessageSpy).toHaveBeenCalledTimes(1);

// 합니다: 사용하는 쪽이 받는 결과를 검증합니다.
expect(received).toEqual([{ kind: "occupantLeft", id: 3 }]);
```

## React 코드

web, 작업대, room-scene, browser-hooks의 React 코드에 적용합니다. 규칙의 이유가 필요하면 [ADR 0007](docs/adr/0007-react-compiler.md)(React Compiler), [ADR 0008](docs/adr/0008-state-without-library.md)(상태 관리), [`docs/research/react-code-standards.md`](docs/research/react-code-standards.md)를 읽습니다.

- ref callback은 그 요소나 객체에 딸린 일, 곧 자신을 등록하고 지우는 일, 자식 객체를 붙이고 떼는 일, 그 요소가 가진 자원을 정리하는 일, 크기를 재는 일에 씁니다. 그 요소와 상관없는 일(데이터 가져오기, 타이머, window 이벤트 구독, 부모에게 다른 상태 알리기)은 이벤트 핸들러, store, browser-hooks의 Hook으로 하고, ref callback이나 class lifecycle로 옮기지 않습니다. Error Boundary의 `componentDidCatch`는 함수 컴포넌트로 대신할 수 없는 Error Boundary 자체의 API이므로 여기에 해당하지 않습니다.
- Effect 없이 할 수 없는 일은 `packages/browser-hooks`에 용도가 이름에 드러나는 Hook(예: `useEventListener`, `usePointerLock`)을 파일 하나로 더해서 합니다. 더하기 전에 Effect 없는 공식 대안(이벤트 핸들러, `key`와 `autoFocus`, ref callback, store, R3F `extend`, Web Animations API 등)을 먼저 찾고, PR에서 사용자의 승인을 받습니다.
- 상태는 바뀌는 곳에 따라 둡니다. 컴포넌트 하나나 가까운 부모의 상태는 `useState`와 `useReducer`에, server 연결이나 브라우저 API, 불러오는 에셋처럼 React 밖에서 바뀌는 상태는 모듈 수준 store에, 매 프레임 바뀌는 값(걷기 키, 줌, 카메라)은 ref에 두고 `useFrame`에서 읽습니다.
- store는 그것을 읽는 Hook과 한 파일에 둡니다. `subscribe`는 모듈 수준의 같은 함수로 두고, 연결이나 이벤트 구독은 `subscribe`가 열고 닫습니다. snapshot은 바뀌지 않는 동안 같은 객체를 돌려주고, 컴포넌트가 쓰는 조각마다 Hook을 따로 둡니다. 새 객체를 만드는 selector가 여러 곳에서 필요해지면, snapshot 캐시를 직접 짜기 전에 상태 관리 라이브러리를 들일지 사용자에게 묻습니다.
- state에는 최소한만 둡니다(react.dev의 Choosing the State Structure). 계산할 수 있는 값은 렌더링 중에 계산하고, props는 state에 복사하지 않고 그대로 읽으며(prop의 변경을 일부러 무시할 때만 `initial`이나 `default`로 시작하는 이름의 prop을 처음 값으로 씁니다), 서로 어긋날 수 있는 boolean 여러 개는 `status` 하나로 바꾸고, 선택한 항목은 ID로 둡니다.
- 깊이 내려가는 값은 먼저 props로 넘깁니다. 중간 컴포넌트가 쓰지 않고 넘기기만 하면 JSX를 `children`으로 넘기도록 컴포넌트를 나누고, 그래도 트리의 멀리 떨어진 여러 곳이 읽어야 할 때 Context를 씁니다(react.dev의 Passing Data Deeply with Context). 자주 바뀌는 값은 Context 대신 store에 둡니다. provider의 값이 바뀌면 그 Context를 읽는 컴포넌트가 모두 다시 렌더링되기 때문입니다.
- layout과 page는 Server Component로 두고, `"use client"`는 상호작용하는 하위 트리의 입구 파일에만 둡니다(Next.js의 Server and Client Components). Server Component가 Client Component에 넘기는 props는 직렬화할 수 있는 값 중 필요한 것만 넘깁니다. 이 props는 브라우저로 보내지기 때문입니다.
- memoization은 React Compiler에 맡깁니다. `useMemo`와 `useCallback`은 정밀한 제어가 필요할 때만 쓰고, 그 이유가 정확성이면 테스트로 지킵니다. 예를 들어 ref callback이 바뀔 때 일어나는 cleanup과 재호출이 결과를 바꾸면 `useCallback`으로 고정하고, 다시 렌더링해도 결과가 같은지 테스트합니다(`character.tsx`의 `attachRig`와 `character.test.tsx`). Vitest는 Compiler를 거치지 않은 코드를 돌리기 때문입니다.
- `useFrame`에서 바꾸는 three.js 객체는, 계산 중간에만 쓰면 모듈 수준에 한 번 만들고(예: `decorating-room.tsx`의 `raycaster`), 컴포넌트마다 남아야 하면 ref에 둡니다. Compiler는 `useMemo`나 `useState`가 돌려준 값을 바뀌지 않는 값으로 다루기 때문입니다. R3F 문서가 권하는 `useMemo`와 다릅니다.

## 그 밖의 약속

- HTTP 요청과 응답, 환경 변수, 외부 JSON처럼 밖에서 들어오는 데이터는 경계에서 타입이 정해진 값으로 바꿉니다. 숫자, JSON처럼 형식 검사가 필요한 값은 파서를 씁니다. API 데이터의 파서는 `packages/shared`에 둡니다.
- 코드 주석과 문서는 한국어로 씁니다. 주석은 코드만 봐서는 알 수 없는 이유가 있을 때만 씁니다.
- 커밋 메시지와 PR 제목, 본문은 한국어 문장으로 짭니다. 코드 이름과 기술 용어는 영어 그대로 넣습니다. 예: `refactor(web): 방 안의 사람 목록을 occupants로 부르고 lib/visitors를 lib/occupants로 옮김`. 스킬이나 템플릿의 예시가 영어여도 이 규칙을 따릅니다.
- 이름을 짓거나 주석과 문서를 쓰기 전에 [`docs/GLOSSARY.md`](docs/GLOSSARY.md)를 읽고, 거기 정의된 용어를 씁니다.
- 라이브러리, 프레임워크, 웹 표준의 개념은 공식 문서가 부르는 이름 그대로 씁니다. 예: React의 Error Boundary, Suspense, three.js의 PerspectiveCamera, Web Animations API. 주석, 문서, 커밋, PR, 사용자에게 하는 답변 모두 같습니다.
- 공식 문서의 권장이 CLAUDE.md나 ADR과 부딪히면, 규칙을 바꾸기 전에 원인을 분석해 해결책을 제안하고 사용자가 정하게 합니다. 바꾸기로 하면 CLAUDE.md나 ADR을 고치는 PR을 따로 냅니다.
- Next.js 코드를 쓰기 전에 그 앱의 `AGENTS.md`(`apps/web`, `apps/workbench`)를 읽습니다. 이 저장소의 Next.js는 학습 데이터와 다를 수 있습니다.
- 요청 사이에 남아야 하는 상태와 WebSocket 같은 실시간 연결은 `apps/server`에 두고, web의 서버 코드(Server Component, Route Handler, Server Action)는 요청마다 server나 DB에서 읽어 답하고 끝나게 씁니다. 호스팅은 배포할 때 고르는데(#87), 서버리스 호스팅에서는 요청 사이의 메모리와 파일이 남지 않습니다. 로컬의 `next dev`는 계속 떠 있는 프로세스라서 이 차이가 드러나지 않습니다.
- `apps/server/src/routes/health.ts`의 `TODO(you)`는 사용자가 직접 작성합니다. 요청받기 전에는 구현하지 않습니다.
