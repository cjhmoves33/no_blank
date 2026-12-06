# web과 작업대에서 React Compiler를 켜고, memoization은 Compiler에 맡깁니다

web과 작업대의 `next.config.ts`에서 React Compiler를 켭니다. web과 작업대는 room-scene을 소스로 가져오므로 room-scene도 두 앱 안에서 함께 컴파일됩니다. react.dev는 모든 앱에 Compiler를 권하고, 이 저장소는 이미 eslint-plugin-react-hooks 7의 recommended로 Compiler가 기대는 Rules of React를 검사하고 있어서 바로 켤 수 있습니다. 켜면 props가 바뀌지 않은 자식의 렌더링을 건너뛰므로, 입장한 사람이 움직일 때 그 목록을 쓰지 않는 자식까지 다시 렌더링되지는 않습니다. 또 milestone/6에서 Effect를 걷어 내면 ref callback이 늘어나는데, Compiler는 ref callback이 읽는 값이 바뀌지 않는 동안 같은 함수를 넘기므로 `useCallback`으로 고정하지 않아도 렌더링마다 cleanup과 재호출이 일어나지 않습니다.

## Considered Options

- 켜지 않고 필요한 곳에 `useMemo`, `useCallback`, `memo`를 직접 씁니다: ref callback마다 `useCallback`을 붙여야 하고, 빠뜨리면 렌더링마다 그 요소의 등록과 지우기가 반복됩니다. 어디에 붙일지 사람이 매번 판단해야 합니다.
- `compilationMode: 'annotation'`으로 `"use memo"`를 적은 컴포넌트만 컴파일합니다: 마찬가지로 어디에 적을지 사람이 판단해야 하고, 적지 않은 곳에서는 켜지 않은 것과 같습니다.
- Turbopack 안의 Rust판 Compiler(`experimental.turbopackRustReactCompiler`)를 씁니다: Next.js 16.4.6에서 experimental입니다.
- Vitest 테스트도 컴파일해서 돌립니다: `@vitejs/plugin-react`와 `@rolldown/plugin-babel`을 새로 들여야 하고, Next.js가 컴파일하는 설정과 따로 두 번째 Compiler 설정을 유지해야 합니다.

## Consequences

- Vitest는 컴파일하지 않은 코드를 테스트합니다. 컴파일된 동작은 홈과 작업대를 실행해서 확인합니다. 그래서 `babel-plugin-react-compiler`는 범위가 아닌 정확한 버전(1.0.0)으로 catalog에 고정합니다. 다음 버전이 memoization 방식을 바꿀 수 있다고 react.dev가 경고하기 때문이며, 올릴 때도 두 앱을 실행해서 확인합니다.
- `enablePreserveExistingMemoizationGuarantees`는 `true`로 적습니다. 아직 남은 `useMemo`와 `useCallback`은 Effect의 의존성이므로, Compiler가 그 memoization을 그대로 지켜야 Effect가 지금처럼 실행됩니다. 생략하면 설치된 Compiler의 기본값을 쓰는데, Next.js 문서가 기본값이 구현과 버전마다 다를 수 있다고 하므로 값을 적어 둡니다.
- 새 코드는 memoization을 Compiler에 맡기고, 정밀한 제어가 필요할 때만 `useMemo`와 `useCallback`을 씁니다. 이미 있던 것은 파일마다 테스트하고 화면을 확인하며 지웁니다. Effect의 의존성으로 쓰이는 값은 memoization이 바뀌면 Effect가 더 자주 또는 덜 실행될 수 있으므로, 그 Effect를 걷어 낼 때 함께 지웁니다.
- Compiler는 `useMemo`와 `useState`가 돌려준 값을 바뀌지 않는 값으로 봅니다. 그래서 `useFrame`에서 바꾸는 three.js 객체는 `useMemo`나 `useState`로 만들지 않습니다. 계산 중간에만 쓰는 객체(예: Raycaster, Vector3)는 모듈 수준에 하나만 두고, 컴포넌트마다 따로 남아야 하는 상태는 ref에 둡니다. 재질과 지오메트리를 `useMemo`로 만들어 바꾸라는 React Three Fiber 문서의 관례와 다르며, R3F 메인테이너도 이 관례가 Rules of React를 어긴다고 인정했습니다(pmndrs/react-three-fiber#3904).
- Compiler가 아직 처리하지 못하는 문법(예: `catch` 없는 `try`…`finally`, `??=`)이 있는 컴포넌트는 빌드를 멈추지 않고 컴파일 없이 그대로 남습니다(`panicThreshold`의 기본값 `'none'`). lint가 이 문법을 모두 잡지는 않습니다.
- Compiler는 브라우저로 가는 모듈에만 적용됩니다. Server Component와 서버 렌더링용 모듈은 컴파일하지 않습니다.
