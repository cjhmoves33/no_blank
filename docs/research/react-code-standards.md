# React 코드 기준 근거 자료

코드 정비 마일스톤 "useEffect 없이 공식 권장대로 React 코드 쓰기"(milestone/6)에서 기준을 정할 때 근거로 쓰려고, react.dev, Next.js, React Three Fiber, ESLint의 공식 문서가 각 주제에 대해 하는 말을 모았습니다. 범위는 `apps/web`, `apps/workbench`(작업대), `packages/room-scene`의 React 코드이고, 질문은 React Compiler, 외부 store 구독, `useEffectEvent`, 데이터 가져오기, Server Component와 Client Component의 경계, React Three Fiber, 상태 구조와 Context, ESLint 설정의 여덟 가지입니다. 이 문서는 결정을 담지 않습니다. 우리 코드의 Effect를 하나하나 분류하는 일도 하지 않았습니다.

2026-12-05에 조사했습니다. react.dev는 사이트를 그리는 원본 마크다운(reactjs/react.dev 커밋 `db4c455c`, 2026-12-01)을 받아 읽었고, 출처에는 그 파일이 그리는 react.dev 주소를 적었습니다. Next.js는 웹 대신 저장소에 설치된 16.4.6의 번들 문서를 읽었고, 출처에는 `apps/web/node_modules/next/dist/docs/` 아래의 경로를 적었습니다(아래에서는 `next-docs/`로 줄입니다). React Three Fiber는 태그 v9.8.2의 `docs/` 폴더를 읽었고, 사이트(https://r3f.docs.pmnd.rs)가 이 태그에서 바뀐 곳이 `docs/development/CORE.md`의 한 줄뿐임을 확인했습니다. ESLint는 설치된 9.39.5와 같은 태그의 문서를 읽었습니다. eslint-plugin-react-hooks는 설치된 7.1.1 패키지의 README와 실제 preset을 읽었습니다. 문서에 없는 동작은 설치된 소스와 Next.js 16.4.6의 소스(태그 `v16.4.6`)로 확인했고 "소스로 확인"이라고 밝혔습니다. 저장소를 임시 폴더에 복사한 사본에서 React Compiler를 켜 빌드해 보고 ESLint 설정을 시험했으며, 이것은 "실험"이라고 밝혔습니다. 저장소 파일은 이 문서 말고는 고치지 않았습니다. GitHub 이슈처럼 공식 문서가 아닌 자료는 "2차 자료"라고 밝혔고, 어디에서도 확인하지 못한 것은 "확인하지 못했습니다"라고 적었습니다.

## 한눈에 보기

| 질문                                | 공식 문서가 말하는 것                                                                                                                                                                                                                                  | 자세히 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 1. React Compiler                   | `babel-plugin-react-compiler`를 설치하고 `reactCompiler: true`를 둡니다. web에서 켜면 room-scene도 web 안에서 컴파일되지만(소스와 실험), vitest 테스트에는 적용되지 않습니다. 기존 memoization은 "그대로 두거나 신중히 테스트한 뒤 지우라"고 합니다.   | 1절    |
| 2. 외부 store와 구독                | React 밖에서 바뀌는 값은 `useSyncExternalStore`로 읽고 custom Hook으로 감쌉니다. `getSnapshot`은 같은 값을, `subscribe`는 컴포넌트 밖에 둔 같은 함수를 넘깁니다. 가능하면 내장 state를 쓰라고 합니다.                                                  | 2절    |
| 3. `useEffectEvent`                 | `useEffect`, `useLayoutEffect`, `useInsertionEffect` 안이나 다른 Effect Event에서만 부를 수 있고, 렌더링 중 호출과 이벤트 핸들러 호출, 다른 곳으로 넘기기를 막습니다. Effect가 한 파일로 줄면 쓸 자리도 그 파일로 줄어듭니다.                          | 3절    |
| 4. 데이터 가져오기                  | framework의 기능, 그다음 클라이언트 캐시(TanStack Query, SWR)를 권합니다. Next.js는 Server Component에서 가져오고 Client Component에는 Promise를 넘겨 `use`로 읽게 합니다. 세션은 서버의 DAL에서 `cookies()`로 읽어 props나 Context로 넘기라고 합니다. | 4절    |
| 5. Server와 Client Component의 경계 | `"use client"`는 클라이언트 하위 트리의 입구에만, 트리의 아래쪽에 둡니다. props는 직렬화할 수 있어야 하고, Context provider는 Client Component로 만들어 가능한 한 깊이 둡니다. `server-only`와 `client-only`는 설치가 선택입니다.                      | 5절    |
| 6. React Three Fiber                | `useFrame` 안에서 setState하지 말고 ref로 직접 바꾸며 `delta`를 씁니다. 빠른 값은 store에서 직접 읽으라며 같은 pmndrs의 Zustand를 예로 듭니다. 양수 priority는 자동 렌더링을 끄고, 음수는 순서만 정합니다.                                             | 6절    |
| 7. 상태 구조와 Context              | state 구조의 다섯 원칙을 따르고, Context를 쓰기 전에 props와 `children`을 먼저 해 봅니다. react.dev는 상태 관리 라이브러리를 이름으로 권하지 않고 내장 state와 reducer, Context를 권합니다.                                                            | 7절    |
| 8. ESLint                           | `no-restricted-imports`의 `paths[].importNames`로 세 Hook을 막고, 뒤에 오는 설정 객체에서 그 Hook 파일만 `"off"`로 둡니다. `React.useEffect`처럼 default import로 부르는 것은 막지 못합니다.                                                           | 8절    |

공식 권장 가운데 우리 계획과 부딪히는 것은 "우리 계획과 부딪히는 공식 권장" 절에 모았습니다.

## 1. React Compiler

### Next.js 16.4.6에서 켜는 방법

- `babel-plugin-react-compiler`를 devDependency로 설치하고, `next.config.ts`의 최상위에 `reactCompiler: true`를 둡니다. (출처: `next-docs/01-app/03-api-reference/05-config/01-next-config-js/reactCompiler.md`의 "How It Works")
- 이 설정은 v16.0.0에서 `experimental.reactCompiler`에서 최상위 `reactCompiler`로 옮겨졌습니다. (출처: 같은 파일의 "Version History")
- Next.js는 모든 파일이 아니라 JSX나 Hook이 있는 파일에만 Compiler를 돌린다고 합니다. 그래도 기본 Rust 컴파일러만 쓸 때보다 빌드가 조금 느려질 수 있다고 적혀 있습니다. (출처: 같은 파일의 첫 문단과 "How It Works")
- Next.js 16 업그레이드 안내는 이 설정이 기본으로 꺼져 있고, 켜면 Compiler가 Babel에 기대므로 개발과 빌드의 컴파일 시간이 늘어난다고 합니다. 원문은 "It is not enabled by default as we continue gathering build performance data across different application types."입니다. (출처: `next-docs/01-app/02-guides/upgrading/version-16.md`의 "React Compiler Support")
- `reactCompiler: { compilationMode: 'annotation' }`으로 두면 `"use memo"`를 적은 컴포넌트와 Hook만 컴파일합니다. 반대로 `"use no memo"`는 컴포넌트나 Hook 하나를 뺍니다. (출처: `reactCompiler.md`의 "Annotations")
- `reactCompiler.environment.enablePreserveExistingMemoizationGuarantees`로 기존 `useMemo`, `useCallback`, `React.memo`의 memoization 보장을 지킬지 정합니다. 문서는 생략하면 Compiler 구현의 기본값을 쓰는데 구현과 버전마다 기본값이 다를 수 있으니 명시하라고 합니다. (출처: `reactCompiler.md`의 "Existing memoization guarantees")
- `experimental.turbopackRustReactCompiler`(v16.3.0, experimental)를 켜면 Babel 대신 Turbopack 안의 Rust판 Compiler가 돌고, 이때는 `babel-plugin-react-compiler`를 설치하지 않아도 됩니다. 이 옵션은 `reactCompiler`가 켜져 있어야 하고 Turbopack에서만 됩니다. (출처: `next-docs/01-app/03-api-reference/05-config/01-next-config-js/turbopackRustReactCompiler.md`의 "Good to know")
- react.dev의 설치 문서는 Next.js 사용자를 Next.js 문서로 보냅니다. (출처: https://react.dev/learn/react-compiler/installation 의 "Next.js")
- react.dev의 v1.0 발표 글은 테스트가 충분하지 않으면 SemVer 범위 대신 정확한 버전으로 고정하라고 합니다. 원문은 "If you don't have good test coverage, we recommend pinning the compiler to an exact version (eg `1.0.0`) rather than a SemVer range (eg `^1.0.0`)."입니다. 앞으로의 버전이 memoization을 적용하는 방식을 바꿀 수 있다는 이유입니다. (출처: https://react.dev/blog/2025/10/07/react-compiler-1 의 "Upgrading React Compiler")
- 2026-12-05에 npm의 `babel-plugin-react-compiler` `latest`는 1.0.0(2025-10-07 배포)이었습니다(`pnpm view`로 확인).
- `babel-plugin-react-compiler`는 `next`의 optional peer dependency입니다(설치된 `next/package.json`의 `peerDependenciesMeta`). Next.js는 이 플러그인을 `next` 패키지 기준으로 찾습니다(소스로 확인: `crates/next-core/src/next_shared/webpack_rules/babel.rs`의 `resolve_babel_plugin_react_compiler` 주석). 실험에서 web에만 플러그인을 더하자 pnpm이 web의 `next`를 플러그인과 함께 묶은 별도 사본으로 바꾸었습니다. 작업대에도 같은 설치가 필요한지는 확인하지 않았습니다.
- 작업대(`apps/workbench`)에는 지금 `next.config` 파일이 없습니다. 작업대에서 Compiler를 켜려면 설정 파일을 새로 만들어야 합니다.
- React 19를 쓰면 `react-compiler-runtime`이 필요 없습니다. 원문은 "`'19'`: Target React 19 (default). No additional runtime required."입니다. (출처: https://react.dev/reference/react-compiler/target 의 "Valid values")

### web이 가져오는 room-scene도 컴파일되는가

문서만으로는 확인하지 못했습니다. Next.js 문서는 "JSX나 Hook이 있는 파일"에 적용한다고만 하고 workspace 패키지를 따로 말하지 않습니다. react.dev는 "it is not possible for an application's build pipeline to compile the libraries they use"라고 하는데, 이것은 npm으로 받은 라이브러리를 두고 한 말입니다(출처: https://react.dev/blog/2024/10/21/react-compiler-beta-release 의 "Using React Compiler in libraries"). 그래서 소스와 실험으로 확인했습니다.

- `packages/room-scene/package.json`의 `exports`는 `"./src/index.ts"`이고, `apps/web/node_modules/@no-blank/room-scene`은 `packages/room-scene`을 가리키는 심볼릭 링크입니다. 따라서 web은 room-scene을 빌드된 결과물이 아니라 TypeScript 소스로 가져옵니다.
- 소스로 확인: Turbopack의 Babel 규칙은 "foreign" 코드에는 Babel을 돌리지 않습니다. 소스 주석은 "We never run babel over foreign code, under the assumption that `node_modules` code should not require any transforms that SWC does not provide."입니다. foreign은 경로가 `node_modules` 안에 있고 `transpilePackages`에 없는 모듈입니다. 같은 규칙은 Babel 설정 파일 없이 Compiler만 켰을 때 브라우저용 모듈에만 Babel을 돌립니다. 즉 Server Component와 서버 렌더링용 모듈은 컴파일하지 않습니다. (출처: Next.js `v16.4.6` 소스 `crates/next-core/src/next_shared/webpack_rules/babel.rs`의 `get_babel_loader_rules`, `crates/next-core/src/util.rs`의 `foreign_code_context_condition`) 번들 문서도 foreign을 "Matches code in `node_modules`, as well as some Next.js internals."라고 정의합니다. (출처: `next-docs/01-app/03-api-reference/05-config/01-next-config-js/turbopack.md`)
- 실험: 저장소 사본에서 `babel-plugin-react-compiler` 1.0.0을 web에 설치하고 `reactCompiler: true`를 둔 뒤 `next build`와 `next dev`를 돌렸습니다. 브라우저용 청크에서 room-scene 모듈은 `[project]/packages/room-scene/src/...`라는 실제 경로로 나왔고, web의 클라이언트 번들에 들어온 room-scene의 `.tsx` 14개 중 13개와 `use-cursor.ts`가 `react/compiler-runtime`을 가져왔습니다. 가져오지 않은 하나는 class 컴포넌트인 `load-failure.tsx`(Error Boundary)입니다. 결론적으로 web에서 Compiler를 켜면 room-scene도 web의 클라이언트 번들 안에서 컴파일됩니다. `transpilePackages`는 필요 없었습니다.
- 실험: 같은 사본에서 Compiler의 `logger`로 범위 안의 컴포넌트와 Hook 56개를 컴파일해 보니 54개가 성공했습니다. 실패한 둘은 `apps/web/src/scene/account-corner.tsx`의 `catch` 없는 `try`…`finally`("Handle TryStatement without a catch clause")와 `packages/room-scene/src/self-flight.tsx`에 있는 함수 하나의 `??=`("Handle ??= operators in AssignmentExpression")입니다. 이 둘은 빌드를 멈추지 않고 컴파일 없이 그대로 남았습니다. `panicThreshold`의 기본값이 `'none'`이기 때문이며, react.dev는 "Production builds should always use `'none'`"라고 합니다. (출처: https://react.dev/reference/react-compiler/panicThreshold 의 "Caveats") 실험은 빌드 결과물만 보았고, 화면이 그대로 동작하는지는 확인하지 않았습니다.

### vitest로 도는 room-scene 테스트

- react.dev에는 Jest나 Vitest에 Compiler를 적용하라는 문장이 없습니다(`src/content` 전체에서 `jest`, `vitest` 0건). 확인하지 못했습니다.
- 테스트에 관한 문장은 라이브러리 저자에게 "Test your library both with and without compilation to ensure compatibility."라고 권하는 것과(출처: https://react.dev/reference/react-compiler/compiling-libraries 의 "Testing Strategy"), 버그를 보고하기 전에 "Test without the compiler"로 확인하라는 것(출처: https://react.dev/learn/react-compiler/debugging), 앱은 "continuous end-to-end testing"을 하라는 것(출처: https://react.dev/blog/2025/10/07/react-compiler-1 의 "Upgrading React Compiler")뿐입니다.
- 지금 web과 room-scene에는 `vitest.config` 파일이 없어서, vitest는 Compiler 없이 Vite의 기본 변환으로 테스트합니다. Next.js에서 Compiler를 켜도 테스트는 컴파일되지 않은 코드를 돌립니다.
- 테스트에도 적용하려면 Vite 경로를 써야 합니다. react.dev는 `@vitejs/plugin-react` 6.0.0 이상에서 `reactCompilerPreset`과 `@rolldown/plugin-babel`을 쓰라고 합니다. (출처: https://react.dev/learn/react-compiler/installation 의 "Vite") 이 저장소에는 `@vitejs/plugin-react`가 없습니다. Next.js의 Vitest 안내(`next-docs/01-app/02-guides/testing/vitest.md`)에는 Compiler 이야기가 없습니다.

### 켠 뒤의 `useMemo`와 `useCallback`

- react.dev의 공식 안내는 새 코드는 Compiler에 맡기고, 기존 코드는 그대로 두거나 신중히 테스트한 뒤 지우라는 것입니다. 원문은 "For new code, we recommend relying on the compiler for memoization and using `useMemo`/`useCallback` where needed to achieve precise control. For existing code, we recommend either leaving existing memoization in place (removing it can change compilation output) or carefully testing before removing the memoization."입니다. 같은 절은 Effect의 의존성으로 쓰이는 값처럼 memoization을 직접 다루어야 할 때 `useMemo`와 `useCallback`을 "escape hatch"로 계속 쓸 수 있다고 합니다. (출처: https://react.dev/learn/react-compiler/introduction 의 "What should I do about useMemo, useCallback, and React.memo?", 같은 문장이 https://react.dev/blog/2025/10/07/react-compiler-1 에도 있습니다)
- `React.memo` 참조 페이지는 더 단정적입니다. 원문은 "you can safely remove `React.memo` from your components when using React Compiler"입니다. (출처: https://react.dev/reference/react/memo 의 "Do I still need React.memo if I use React Compiler?") `preserve-manual-memoization` lint 페이지도 `useMemo` 예시에 "You can safely remove it if using React Compiler"라고 적습니다. (출처: https://react.dev/reference/eslint-plugin-react-hooks/lints/preserve-manual-memoization)
- Compiler는 기존 수동 memoization을 지우지 않고, 자기 추론이 기존 memoization과 맞지 않으면 그 컴포넌트를 컴파일하지 않습니다. 원문은 "React Compiler will only compile components and hooks if its inference matches or exceeds the existing manual memoization."입니다. (출처: 같은 `preserve-manual-memoization` 페이지)
- memoization이 바뀌면 Effect가 너무 자주 또는 너무 적게 실행될 수 있다고 경고합니다. 원문은 "a previously memoized value might be used as a dependency for a `useEffect` somewhere in the component tree. Changing how or whether this value is memoized can cause over or under-firing of that `useEffect`."입니다. (출처: https://react.dev/blog/2025/10/07/react-compiler-1 의 "Upgrading React Compiler", https://react.dev/learn/react-compiler/debugging 의 "Common Breaking Patterns")
- Compiler를 끈 채로 ref callback을 쓸 때와 관련된 문장은 이것입니다. "React will also call your `ref` callback whenever you pass a _different_ `ref` callback." 렌더링마다 새 함수를 넘기면 이전 함수의 cleanup과 다음 함수의 호출이 렌더링마다 일어납니다. (출처: https://react.dev/reference/react-dom/components/common 의 "`ref` callback function")
- Compiler 이전부터 있던 `useMemo`, `useCallback`, `memo`의 DeepDive "Should you add useMemo everywhere?"는 그대로 남아 있고, memoization은 몇몇 경우에만 가치가 있다고 합니다. (출처: https://react.dev/reference/react/useMemo 의 같은 절)
- Compiler를 켠 뒤 기존 memoization을 한꺼번에 지우는 절차나 도구는 확인하지 못했습니다.

### eslint-plugin-react-hooks 7의 recommended가 검사하는 것

- 설치된 7.1.1의 `configs.recommended`(그리고 `configs.flat.recommended`)에 든 규칙은 16개입니다. `rules-of-hooks`(error), `exhaustive-deps`(warn), `static-components`, `use-memo`, `preserve-manual-memoization`, `incompatible-library`(warn), `immutability`, `globals`, `refs`, `set-state-in-effect`, `error-boundaries`, `purity`, `set-state-in-render`, `unsupported-syntax`(warn), `config`, `gating`이고, 표시하지 않은 것은 error입니다. `recommended-latest`는 여기에 `void-use-memo`를 더합니다. (설치된 플러그인의 `configs`를 node로 읽어 확인)
- README는 앞의 두 규칙을 "Core hooks rules", 나머지를 "React Compiler rules"라고 나눕니다. (출처: 설치된 `eslint-plugin-react-hooks/README.md`의 "Custom Configuration")
- react.dev의 플러그인 페이지는 recommended에 `component-hook-factories`까지 17개를 적지만, 7.1.1에서 이 규칙은 "Deprecated: this rule has been removed in 7.1.0."으로 바뀌어 preset에 없습니다(소스로 확인: `makeDeprecatedRule('7.1.0')`). (출처: https://react.dev/reference/eslint-plugin-react-hooks 의 "Recommended Rules")
- 플러그인에는 preset 밖의 규칙도 있습니다. `no-deriving-state-in-effects`, `exhaustive-effect-dependencies`, `memoized-effect-dependencies`, `memo-dependencies`, `capitalized-calls`, `hooks`, `invariant`, `todo`, `syntax`, `rule-suppression`, `fbt`입니다. 이 규칙들의 문서는 react.dev에서 확인하지 못했습니다.
- `eslint --print-config`로 보면 web(eslint-config-next 16.4.6을 거침)과 room-scene(`packages/eslint-config`의 `reactRecommended`) 모두 위 16개가 켜져 있습니다. 작업대는 web과 같은 설정 파일을 씁니다.
- 이 lint는 Compiler 없이도 동작합니다. 원문은 "The linter does not require the compiler to be installed, so there's no risk in upgrading eslint-plugin-react-hooks."와 "React Compiler diagnostics are automatically surfaced by this ESLint plugin, and can be used even if your app hasn't adopted the compiler yet."입니다. (출처: https://react.dev/blog/2025/10/07/react-compiler-1 의 "Enforce the Rules of React with compiler-powered linting", https://react.dev/reference/eslint-plugin-react-hooks)
- 규칙마다 검사하는 것은 다음과 같습니다. (출처: https://react.dev/reference/eslint-plugin-react-hooks/lints/ 아래 규칙별 페이지)

| 규칙                          | 검사하는 것(원문)                                                                                                                                                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `set-state-in-effect`         | "Validates against calling setState synchronously in an effect". ref에서 읽은 값으로 setState하는 것은 허용 예시입니다.                                                                                                    |
| `set-state-in-render`         | "Validates against unconditionally setting state during render". 이전 값과 비교해 조건부로 set하는 패턴은 허용합니다.                                                                                                      |
| `refs`                        | "Validates correct usage of refs, not reading/writing during render." 이름이 `ref`이거나 `Ref`로 끝나는 값의 `.current`를 ref로 봅니다.                                                                                    |
| `immutability`                | "Validates against mutating props, state, and other values that are immutable."                                                                                                                                            |
| `purity`                      | "Validates that components/hooks are pure by checking that they do not call known-impure functions." 예: `Math.random()`, `Date.now()`                                                                                     |
| `globals`                     | "Validates against assignment/mutation of globals during render"                                                                                                                                                           |
| `static-components`           | "Validates that components are static, not recreated every render."                                                                                                                                                        |
| `use-memo`                    | "Validates that the `useMemo` hook is used with a return value."                                                                                                                                                           |
| `preserve-manual-memoization` | "Validates that existing manual memoization is preserved by the compiler."                                                                                                                                                 |
| `incompatible-library`        | "Validates against usage of libraries which are incompatible with memoization (manual or automatic)." 예시는 react-hook-form `watch`, TanStack Table `useReactTable`이고, MobX `observer`는 아직 감지하지 못한다고 합니다. |
| `error-boundaries`            | "Validates usage of Error Boundaries instead of try/catch for errors in child components."                                                                                                                                 |
| `unsupported-syntax`          | "Validates against syntax that React Compiler does not support." 예: `eval`, `with`                                                                                                                                        |
| `config`, `gating`            | Compiler 설정과 gating 설정의 값을 검사합니다.                                                                                                                                                                             |

- 실험에서 Compiler가 건너뛴 두 함수(`try`…`finally`, `??=`)는 지금 lint를 통과하고 있습니다. 즉 위 규칙들은 Compiler가 아직 지원하지 않는 문법을 모두 잡지는 않습니다.

### three.js 객체를 직접 바꾸는 R3F 코드와의 호환성

- 공식 문서에서는 확인하지 못했습니다. react.dev의 `src/content` 전체에서 `three.js`, `R3F`, "React Three Fiber"는 0건이고, R3F 문서(v9.8.2와 v10 브랜치)에서 `compiler`도 0건입니다.
- 관련될 만한 react.dev의 일반 규칙은 다음과 같습니다.
  - ref는 렌더링 중에만 읽고 쓰지 않으면 됩니다. 원문은 "You can read or write refs **from event handlers or effects instead**."입니다. (출처: https://react.dev/reference/react/useRef 의 Pitfall) ref가 담은 객체가 렌더링에 쓰이지 않으면 바꿔도 됩니다. 원문은 "As long as the object you're mutating isn't used for rendering, React doesn't care what you do with the ref or its contents."입니다. (출처: https://react.dev/learn/referencing-values-with-refs 의 "Best practices for refs")
  - Hook에 넘긴 값과 Hook이 돌려준 값은 바꾸면 안 됩니다. 원문은 "it's important to not modify the return values of Hooks, as they may have been memoized."입니다. (출처: https://react.dev/reference/rules/components-and-hooks-must-be-pure 의 "Return values and arguments to Hooks are immutable")
  - Compiler는 "data-flow and mutability"를 분석해 memoization한다고 합니다. (출처: https://react.dev/blog/2025/10/07/react-compiler-1 의 "How does React Compiler work?")
  - 런타임 문제는 대개 Compiler가 감지하지 못한 Rules of React 위반에서 생기고, 그때는 `"use no memo"`로 그 컴포넌트를 잠시 빼서 확인하라고 합니다. (출처: https://react.dev/learn/react-compiler/debugging)
- R3F 문서는 반대 방향의 관례를 권합니다. 재질과 지오메트리를 `useMemo(() => new BoxGeometry(), [])`처럼 만들어 공유하고, 빠른 갱신은 `useFrame` 안에서 ref로 직접 바꾸라고 합니다. (출처: https://r3f.docs.pmnd.rs/advanced/pitfalls 의 "Tips and Tricks", "Avoid setState in loops")
- 2차 자료: R3F 메인테이너 krispya가 연 이슈 #3904 "React safe way to mutate memoized resources"(2026-09-05, 열림)는 "It was always a violation React's rules to mutate values returned by `useMemo` and `useState` but we did it anyways."와 "But now the React compiler actually errors this out. In React's model, a ref is the actual mutable concept."라고 쓰고, `useMemo`로 만든 재질을 `useFrame`에서 바꾸는 대신 ref를 거쳐 바꾸는 예를 듭니다. 이 이슈가 링크한 reactwg/react-compiler 토론 #14에서 React Compiler 팀의 josephsavona는 "Refs themselves are inert mutable state - they are _the_ way to tell React that a value is unsafe for access during render, ie only safe to access in effects/events."라고 했습니다. (https://github.com/pmndrs/react-three-fiber/issues/3904)
- 2차 자료: 같은 메인테이너는 이슈 #3814에서 `attach`는 Rules of React를 어기지 않고 Compiler와도 문제가 없다고 했습니다(https://github.com/pmndrs/react-three-fiber/issues/3814). R3F 라이브러리 자체를 Compiler로 빌드하자는 PR #3690은 병합되지 않고 닫혔고, 메인테이너 CodyJasonBennett은 R3F는 Compiler의 memoization을 누릴 컴포넌트 라이브러리가 아니며 Compiler를 쓰는 문서나 예시의 개선은 받겠다고 했습니다(https://github.com/pmndrs/react-three-fiber/pull/3690).

## 2. 외부 store와 구독

### `useSyncExternalStore`를 언제 쓰는가

- React 밖에서 시간에 따라 바뀌는 값을 읽을 때 씁니다. 문서가 드는 경우는 "Third-party state management libraries that hold state outside of React."와 "Browser APIs that expose a mutable value and events to subscribe to its changes."입니다. (출처: https://react.dev/reference/react/useSyncExternalStore 의 "Subscribing to an external store")
- 반대로, 가능하면 내장 state를 쓰라고 합니다. 원문은 "When possible, we recommend using built-in React state with `useState` and `useReducer` instead. The `useSyncExternalStore` API is mostly useful if you need to integrate with existing non-React code."입니다. (출처: 같은 절의 Note)
- 외부 store 구독을 Effect로 하는 것보다 이 Hook을 권합니다. 원문은 "Although it's common to use Effects for this, React has a purpose-built Hook for subscribing to an external store that is preferred instead."입니다. (출처: https://react.dev/learn/you-might-not-need-an-effect 의 "Subscribing to an external store")
- `location.pathname` 같은 mutable 값은 Effect 의존성이 될 수 없고 `useSyncExternalStore`로 읽고 구독하라고 합니다. (출처: https://react.dev/learn/lifecycle-of-reactive-effects 의 "Can global or mutable values be dependencies?")
- 레이아웃 측정이 아닌 이유로 `useLayoutEffect`로 외부 store와 동기화하고 있다면 서버 렌더링을 지원하는 `useSyncExternalStore`를 고려하라고 합니다. (출처: https://react.dev/reference/react/useLayoutEffect 의 Troubleshooting "`useLayoutEffect` does nothing on the server")

### `subscribe`와 `getSnapshot`의 주의점

- `subscribe`는 `callback` 하나를 받아 store에 구독하고, 구독을 푸는 함수를 돌려줘야 합니다. (출처: https://react.dev/reference/react/useSyncExternalStore 의 "Parameters")
- `getSnapshot`은 store가 바뀌지 않는 동안 같은 값을 돌려줘야 합니다. 원문은 "While the store has not changed, repeated calls to `getSnapshot` must return the same value. If the store changes and the returned value is different (as compared by `Object.is`), React re-renders the component."입니다. (출처: 같은 절)
- snapshot은 immutable해야 합니다. 원문은 "If the underlying store has mutable data, return a new immutable snapshot if the data has changed. Otherwise, return a cached last snapshot."입니다. (출처: 같은 페이지의 "Caveats")
- 렌더링마다 다른 `subscribe` 함수를 넘기면 React가 다시 구독합니다. 이를 막으려면 `subscribe`를 컴포넌트 밖에 선언하라고 하고, 인자에 따라 다시 구독해야 하면 `useCallback`으로 감싸라고 합니다. (출처: 같은 페이지의 "Caveats", Troubleshooting "My `subscribe` function gets called after every re-render")
- `getSnapshot`이 매번 새 객체를 돌려주면 무한 루프에 빠지고 "The result of `getSnapshot` should be cached" 오류가 납니다. mutable store라면 마지막으로 계산한 snapshot을 저장해 두고, 데이터가 바뀌지 않았으면 그것을 돌려주라고 합니다. (출처: 같은 페이지의 Troubleshooting)
- `getServerSnapshot`은 서버 렌더링과 hydration에서만 쓰이고, 클라이언트와 서버에서 같아야 합니다. 생략하면 서버에서 렌더링할 때 오류가 납니다. 서버 렌더링에 의미 있는 초기값이 없으면 생략해서 클라이언트에서만 렌더링하게 하라고 합니다. (출처: 같은 페이지의 "Parameters", "Adding support for server rendering")
- Transition과의 관계: store의 변경은 non-blocking Transition으로 표시할 수 없습니다. Transition 도중 store가 바뀌면 React가 그 업데이트를 blocking으로 다시 하고, store 값에 따라 렌더링을 suspend하면 가장 가까운 `Suspense` fallback이 이미 그린 내용을 가린다고 합니다. (출처: 같은 페이지의 "Caveats")

### 외부 시스템 구독을 custom Hook으로 감싸는 예시

- react.dev는 같은 `useOnlineStatus` 예시를 세 단계로 보여 줍니다. 처음에는 두 컴포넌트가 각자 `useState`와 `useEffect`로 `online`, `offline` 이벤트를 구독합니다. 다음으로 그 코드를 `useOnlineStatus()`로 옮깁니다. 마지막으로 Hook 안을 `useSyncExternalStore`로 바꾸고, 컴포넌트는 고치지 않습니다. (출처: https://react.dev/learn/reusing-logic-with-custom-hooks 의 "Extracting your own custom Hook from a component", "Custom Hooks help you migrate to better patterns")
- 마지막 모양은 모듈 최상위의 `subscribe`와 Hook 하나입니다.

```js
function subscribe(callback) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}
```

- 이렇게 감싸는 이유로 세 가지를 듭니다. "You make the data flow to and from your Effects very explicit.", "You let your components focus on the intent rather than on the exact implementation of your Effects.", "When React adds new features, you can remove those Effects without changing any of your components." (출처: 같은 페이지)
- `useSyncExternalStore` 참조도 "Usually you won't write `useSyncExternalStore` directly in your components. Instead, you'll typically call it from your own custom Hook."이라고 합니다. (출처: https://react.dev/reference/react/useSyncExternalStore 의 "Extracting the logic to a custom Hook")
- custom Hook은 구체적인 용도에 맞추라고 합니다. 외부 시스템과 동기화하는 Hook은 그 시스템의 용어로 이름을 지어도 되며, 예로 `useMediaQuery(query)`, `useSocket(url)`, `useIntersectionObserver(ref, options)`를 듭니다. 반대로 `useMount`, `useEffectOnce`, `useUpdateEffect`처럼 `useEffect` 자체를 대신하는 "lifecycle" Hook은 피하라고 하고, 그 이유로 "the linter only checks direct `useEffect` calls. It won't know about your Hook."을 듭니다. 원문은 "If your custom Hook API doesn't constrain the use cases and is very abstract, in the long run it's likely to introduce more problems than it solves."입니다. (출처: https://react.dev/learn/reusing-logic-with-custom-hooks 의 "Keep your custom Hooks focused on concrete high-level use cases")
- `useEffect` 참조의 custom Hook 예시에는 `useChatRoom`, `useWindowListener(eventType, listener)`, `useIntersectionObserver`가 있습니다. (출처: https://react.dev/reference/react/useEffect 의 "Wrapping Effects in custom Hooks")

## 3. `useEffectEvent`

- Effect Event는 Effect 안에서 쓰는, 반응하지 않는 로직입니다. 원문은 "Effect Events are a part of your Effect logic, but they behave more like an event handler. They always "see" the latest values from render (like props and state) without re-synchronizing your Effect, so they're excluded from Effect dependencies."입니다. (출처: https://react.dev/reference/react/useEffectEvent)
- 부를 수 있는 곳은 Effect 세 가지와 같은 컴포넌트의 다른 Effect Event뿐입니다. 원문은 "You can call this function inside `useEffect`, `useLayoutEffect`, `useInsertionEffect`, or from within other Effect Events in the same component."입니다. (출처: 같은 페이지의 "Returns")
- Effect 밖에서는 쓸 수 없습니다.
  - 렌더링 중에 부르면 런타임 오류 "A function wrapped in useEffectEvent can't be called during rendering"가 납니다. (출처: 같은 페이지의 Troubleshooting)
  - 이벤트 핸들러에서 부르거나 다른 컴포넌트나 Hook으로 넘기면 lint 오류가 납니다. Caveats의 원문은 "Effect Events can only be called from inside Effects or other Effect Events. Do not call them during rendering or pass them to other components or Hooks. The `eslint-plugin-react-hooks` linter enforces this restriction."입니다. (출처: 같은 페이지의 "Caveats", https://react.dev/learn/separating-events-from-effects 의 "Limitations of Effect Events")
  - Effect가 없는 코드에서 `useEffectEvent`를 쓰는 이야기는 확인하지 못했습니다.
- 의존성 배열에는 넣지 않습니다. Effect Event의 함수 identity는 일부러 렌더링마다 바뀌므로, 넣으면 Effect가 렌더링마다 다시 실행됩니다. (출처: 같은 페이지의 "Caveats", DeepDive "Why are Effect Events not stable?")
- 의존성을 빼려고 쓰지 말라고 합니다. 원문은 "Do not use `useEffectEvent` to avoid specifying dependencies in your Effect's dependency array. This hides bugs and makes your code harder to understand. Only use it for logic that is genuinely an event fired from Effects."입니다. (출처: 같은 페이지의 "Caveats")
- custom Hook 안에서 쓰는 모양은 허용합니다. Hook이 받은 `callback`을 Hook 안에서 `useEffectEvent`로 감싸 Effect에서 부르면, 렌더링마다 새 `callback`이 와도 Effect가 다시 실행되지 않습니다. 예시는 `useInterval(callback, delay)`입니다. Recap의 원문은 "Wrap event handlers received by custom Hooks into Effect Events."입니다. (출처: https://react.dev/reference/react/useEffectEvent 의 "Using Effect Events in custom Hooks", https://react.dev/learn/reusing-logic-with-custom-hooks)
- lint가 검사하는 것: 소스로 확인하면 `rules-of-hooks`가 Effect Event 함수를 Effect 콜백 밖에서 참조하거나 `useEffectEvent`의 결과를 변수 선언 밖에서 쓰는 것을 잡고, 메시지는 "... is a function created with React Hook "useEffectEvent", and can only be called from Effects and Effect Events in the same component."입니다. `exhaustive-deps`는 Effect Event를 의존성 배열에 넣는 것을 "Functions returned from `useEffectEvent` must not be included in the dependency array."로 잡습니다. 여기서 "Effect"는 `useEffect`, `useLayoutEffect`, `useInsertionEffect`, 그리고 설정 `settings["react-hooks"].additionalEffectHooks`의 정규식에 맞는 Hook입니다(설치된 플러그인의 `isEffectIdentifier`). 문서는 이 설정을 "Regex pattern matching custom hooks that should be treated as effects. This allows `useEffectEvent` and similar event functions to be called from your custom effect hooks."라고 설명합니다. (출처: https://react.dev/reference/eslint-plugin-react-hooks/lints/rules-of-hooks 의 "Options")
- 정리하면, Effect Hook을 쓸 수 있는 파일이 구독 Hook 하나로 줄면 `useEffectEvent`를 문서대로 쓸 수 있는 자리도 그 파일 안의 Effect로 줄어듭니다. 다른 곳에서 콜백을 Effect Event로 다루려면 그 Hook이 콜백을 받아 안에서 감싸는 모양(위의 `useInterval`)이 문서가 보여 주는 방법입니다.

## 4. 데이터 가져오기

### react.dev가 Effect 대신 권하는 것

- 데이터 가져오기는 Effect로 할 수 있지만, 경쟁 상태를 막는 cleanup이 필요하다고 합니다. 원문은 "You can fetch data with Effects, but you need to implement cleanup to avoid race conditions."입니다. (출처: https://react.dev/learn/you-might-not-need-an-effect 의 "Fetching data"와 Recap)
- Effect로 가져오기의 단점으로 네 가지를 듭니다. Effect는 서버에서 돌지 않아 처음 HTML에 데이터가 없고, 부모와 자식이 차례로 가져오는 "network waterfalls"가 생기기 쉽고, 미리 가져오거나 캐시하지 않으며, 경쟁 상태를 피하려면 코드가 많아집니다. (출처: https://react.dev/learn/synchronizing-with-effects 의 DeepDive "What are good alternatives to data fetching in Effects?", 같은 글이 https://react.dev/reference/react/useEffect 에도 있습니다)
- 권하는 순서는 다음과 같습니다. 원문은 "If you use a framework, use its built-in data fetching mechanism."과 "Otherwise, consider using or building a client-side cache. Popular open source solutions include TanStack Query, useSWR, and React Router."이고, 마지막에 "You can continue fetching data directly in Effects if neither of these approaches suit you."라고 덧붙입니다. 클라이언트 캐시를 직접 만들면 "you would use Effects under the hood"라고 합니다. (출처: 같은 DeepDive)
- `rules-of-hooks` lint 페이지도 "There are better ways to fetch data rather than in a useEffect. Consider using TanStack Query, useSWR, or React Router 6.4+ for data fetching."라고 합니다. (출처: https://react.dev/reference/eslint-plugin-react-hooks/lints/rules-of-hooks)
- framework 없이 Effect로 가져와야 한다면 `useData(url)` 같은 custom Hook으로 옮기라고 하고, 그 이유로 "moving the data fetching logic into a custom Hook will make it easier to adopt an efficient data fetching strategy later."를 듭니다. (출처: https://react.dev/learn/you-might-not-need-an-effect 의 "Fetching data")
- `use`는 렌더링 중에 Promise나 Context를 읽습니다. Promise가 pending이면 가장 가까운 Suspense의 fallback을, reject되면 가장 가까운 Error Boundary의 fallback을 보여 줍니다. `use`는 try-catch 안에서 부를 수 없습니다. (출처: https://react.dev/reference/react/use 의 "Reference", "Caveats")
- Server Component에서 만든 Promise를 Client Component에 prop으로 넘기고 `use`로 읽을 수 있습니다. 원문은 "Data can be streamed from the server to the client by passing a Promise as a prop from a Server Component to a Client Component."입니다. resolve된 값은 직렬화할 수 있어야 합니다. (출처: https://react.dev/reference/react/use 의 "Streaming data from server to client", "Caveats")
- Client Component의 렌더링 중에 Promise를 만들면 안 됩니다. 원문은 "Promises created during render are recreated on every render, which causes React to show the Suspense fallback repeatedly and prevents content from appearing."이고, `use(fetch('/albums'))`에 🔴를 붙입니다. 대신 "Ideally, Promises are created before rendering, such as in an event handler, a route loader, or a Server Component"라고 합니다. (출처: https://react.dev/reference/react/use 의 Pitfall "Promises passed to `use` must be cached", DeepDive "Why are Promises recreated on every render?")
- Learn 페이지의 DeepDive "Will React provide any built-in solution for data fetching?"에는 앞으로 `use(fetch(...))`처럼 쓰게 될 것이라는 예시가 남아 있지만, 지금의 `use` 참조는 같은 모양을 금지합니다. (출처: https://react.dev/learn/reusing-logic-with-custom-hooks, https://react.dev/reference/react/use)

### Next.js가 권하는 것

- Server Component에서는 `fetch`나 ORM, DB로 바로 가져옵니다. (출처: `next-docs/01-app/01-getting-started/06-fetching-data.md`)
- Client Component에서 가져오는 방법은 두 가지만 듭니다. 원문은 "There are two ways to fetch data in Client Components, using: 1. React's `use` API 2. A community library like SWR or React Query"입니다. (출처: 같은 파일의 "Client Components")
  - `use`: Server Component에서 Promise를 await하지 않고 Client Component에 넘기고, 그 컴포넌트를 `<Suspense>`로 감싼 뒤, 클라이언트에서 `use(posts)`로 읽습니다. 여러 Client Component가 같은 Promise를 쓰면 Context로 넘기라고 합니다. (출처: 같은 파일의 "Streaming data with the `use` API")
  - 라이브러리: `'use client'` 컴포넌트에서 `useSWR(url, fetcher)`를 쓰는 예를 듭니다. (출처: 같은 파일의 "Community libraries")
- 서버 데이터를 한 번만 읽으면 라이브러리 없이 `use()`로 충분하다고 합니다. 원문은 "If a Client Component only needs to read server data once, pass it a Promise and unwrap it with React's `use()`. This avoids adding a library for data that never revalidates on the client."입니다. 라이브러리는 "when Client Components need a shared browser cache"에 쓰고, 그런 라이브러리가 주는 것으로 "focus revalidation, interval polling, request deduplication, or optimistic updates across components"를 듭니다. (출처: `next-docs/01-app/02-guides/client-side-data-fetching/index.md`)
- 서버에서 시작한 Promise가 있으면 Client Component가 마운트한 뒤에 다시 가져올 필요가 없다고 합니다. 원문은 "You may still need to start a fetch in the browser when the requested data depends on client-only state or user interaction."이 이어집니다. (출처: `next-docs/01-app/02-guides/server-and-client-boundary.md`의 "How data enters the tree")
- App Router 문서에서 Client Component의 `useEffect`로 데이터를 가져오라고 권하는 문장이나 예시는 찾지 못했습니다. CRA에서 옮기는 안내는 마운트 뒤에 가져오는 방식이 waterfall을 만든다고 설명합니다. (출처: `next-docs/01-app/02-guides/migrating/from-create-react-app.md`의 "Network waterfalls")
- SWR과 TanStack Query 안내는 서버가 첫 데이터를 주고 브라우저에서 이어받는 방식을 보여 줍니다. SWR은 Server Component가 await하지 않은 Promise를 `<SWRConfig fallback>`에 넣고 클라이언트가 같은 키로 `useSWR(key, fetcher, { suspense: true })`를 부르며, TanStack Query는 `prefetchQuery` 뒤 `dehydrate`한 상태를 `<HydrationBoundary>`로 넘깁니다. TanStack Query 안내는 Cache Components에서 Client Component도 prerender되므로 첫 렌더에 필요한 쿼리를 Suspense 뒤에 두라고 하고, `dehydrate()`가 prerender 중 `Date.now()`를 읽어 오류를 낸다고 합니다. (출처: `next-docs/01-app/02-guides/client-side-data-fetching/swr.md`, `tanstack-query.md`)

### 쿠키 기반 세션 조회에 해당하는 내용

- `cookies()`는 Server Component에서 요청의 쿠키를 읽고, Server Function과 Route Handler에서 읽고 씁니다. 원문은 "`cookies` is an **async** function that allows you to read the HTTP incoming request cookies in Server Components, and read/write outgoing request cookies in Server Functions or Route Handlers."입니다. Client Component에서 부를 수 없다는 문장은 직접 확인하지 못했고, 문서는 쓸 수 있는 곳만 나열합니다. (출처: `next-docs/01-app/03-api-reference/04-functions/cookies.md`)
- 세션 검증은 서버에서만 도는 Data Access Layer(DAL)에 모으고, `React.cache`로 감싸 한 렌더링 안의 중복 호출을 없애라고 합니다. 예시 파일은 `import 'server-only'`로 시작하고 `verifySession = cache(async () => { ... (await cookies()).get('session') ... })` 모양입니다. `React.cache`는 요청 하나 안에서만 공유됩니다. (출처: `next-docs/01-app/02-guides/authentication.md`의 "Creating a Data Access Layer (DAL)", `next-docs/01-app/01-getting-started/06-fetching-data.md`의 "Reusing data with `React.cache`", `next-docs/01-app/02-guides/data-security.md`의 "Data Access Layer")
- Client Component가 로그인 여부를 알아야 하면 Server Component에서 읽어 props나 Context로 넘기라고 합니다. 원문은 "Client Components can't import the DAL. Run `verifySession()`, `getUser()`, or similar in a parent Server Component, then pass data to client children as props or through a context provider."입니다. (출처: `next-docs/01-app/02-guides/authentication.md`의 "Auth and streaming")
- Cache Components 안내는 사용자 Promise를 한 번 만들어 Context로 넘기고 `use()`로 푸는 `UserProvider`와 `useUser()` 예시를 듭니다. 원문은 "To reach Client Components without prop drilling, create the promise once, pass it through context, and unwrap it with `use()`. ... Because `getCurrentUser` reads the request, create its promise inside the Suspense boundary, not at the top of a layout."입니다. (출처: `next-docs/01-app/02-guides/authentication-with-cache-components.md`의 "Step 3: Share the user across components")
- 세션을 읽는 컴포넌트는 `<Suspense>` 안에 있어야 합니다. 원문은 "With Cache Components, reading `cookies()` outside a boundary is a build error."입니다. (출처: 같은 파일의 "Step 2") 빌드 오류 문구는 "Next.js encountered uncached or runtime data during prerendering. `fetch(...)`, `cookies()`, `headers()`, `params`, `searchParams`, or `connection()` accessed outside of `<Suspense>` prevents the route from being prerendered"입니다. (출처: `next-docs/01-app/02-guides/building.md`)
- `use cache` 안에서는 `cookies()`를 쓸 수 없고, 밖에서 값을 꺼내 인자로 넘기는 것이 "the preferred pattern"이라고 합니다. 요청마다 다른 값을 캐시 범위 안에서 읽어야 하면 `'use cache: private'`가 있습니다. (출처: `next-docs/01-app/03-api-reference/01-directives/use-cache.md`의 "Request-time APIs", `use-cache-private.md`)
- layout에서 세션을 검사하면 이동할 때 다시 렌더링되지 않으므로 데이터 가까이에서 검사하라고 하고, 로그인하지 않았을 때 layout에서 `return null`하는 SPA식 패턴은 "not recommended"라고 합니다. (출처: `next-docs/01-app/02-guides/authentication.md`)
- Proxy(Next.js 16에서 Middleware의 새 이름)는 쿠키만 보는 낙관적 검사에 쓰고, 세션 관리나 권한 검사의 전부로 쓰지 말라고 합니다. (출처: `next-docs/01-app/01-getting-started/16-proxy.md`, `next-docs/01-app/02-guides/authentication.md`)
- 별도 백엔드가 세션을 관리하는 경우도 다룹니다. Server Component에서 기존 REST API를 `fetch`로 부르며 쿠키를 헤더로 붙이는 예를 들고, "Separate backend teams use other languages or manage APIs independently." 같은 상황에 맞는다고 합니다. 백엔드로 넘길 때는 필요한 헤더와 자격 증명만 보내라고 합니다. (출처: `next-docs/01-app/02-guides/data-security.md`의 "External HTTP APIs", `next-docs/01-app/02-guides/backend-for-frontend.md`의 "Proxying to a backend")
- 이 프로젝트와 관련해 적어 둘 사실: web의 세션 조회(`apps/web/src/lib/session.ts`)는 지금 브라우저에서 server로 `credentials: "include"` 요청을 보냅니다. ADR 0006은 세션 쿠키를 server가 주고 web과 server를 같은 사이트에 둔다고 정했습니다. Next.js 문서의 DAL 방식은 web의 서버가 받는 요청에 세션 쿠키가 실려 올 때만 쓸 수 있는데, 지금의 쿠키가 web으로 가는 요청에도 실리는지는 이 조사에서 확인하지 않았습니다.

### `cacheComponents: true`가 Client Component에 주는 영향

- Client Component도 `next build`에서 prerender됩니다. 원문은 "Client components are prerendered during `next build`."입니다. `window`, `localStorage`, `navigator`는 서버에 없으므로 브라우저에서만 읽어야 합니다. (출처: `next-docs/01-app/02-guides/single-page-applications.md`, `next-docs/01-app/02-guides/static-exports.md`)
- prerender 중에 `new Date()`, `Date.now()`, `Math.random()`을 부르면 빌드 오류가 나므로, Client Component에서는 `use(io())`를 먼저 부르라고 합니다(v16.3.0). (출처: `next-docs/01-app/03-api-reference/04-functions/io.md`, `next-docs/01-app/02-guides/migrating-to-cache-components.md`)
- 이동할 때 이전 라우트를 unmount하지 않고 Activity의 `"hidden"`으로 둡니다. 원문은 "Component state is preserved when navigating between routes"와 "Effects are cleaned up when a route is hidden, and recreated when it becomes visible again"입니다. 최근 라우트를 3개까지 남겨 둡니다. (출처: `next-docs/01-app/03-api-reference/05-config/01-next-config-js/cacheComponents.md`의 "Navigation with Activity", `next-docs/01-app/02-guides/preserving-ui-state.md`)
- Activity는 로그인 상태가 바뀌어도 지역 상태를 남기므로, 로그아웃에는 `router.push` 대신 `window.location.href`로 전체를 다시 읽으라는 예가 있습니다. (출처: `next-docs/01-app/02-guides/preserving-ui-state.md`의 "State and authentication")
- React 쪽에도 관련 수정이 있습니다. React 19.3 changelog의 "Fix `useSyncExternalStore` missing store mutations that happened while an `<Activity>` tree was hidden"입니다. (출처: https://react.dev/blog/2026/09/09/react-19-3)

## 5. Server Component와 Client Component의 경계

- 언제 무엇을 쓰는지 목록으로 정합니다. Client Component는 "State and event handlers", "Lifecycle logic. E.g. `useEffect`.", "Browser-only APIs", "Custom hooks"가 필요할 때 쓰고, Server Component는 데이터를 원본 가까이에서 가져오거나, 비밀 값을 쓰거나, 브라우저로 보내는 JavaScript를 줄이거나, FCP를 개선할 때 씁니다. layout과 page는 기본이 Server Component입니다. (출처: `next-docs/01-app/01-getting-started/05-server-and-client-components.md`의 "When to use Server and Client Components?")
- 브라우저와 HTML이 주는 동작(`<details>`, Server Function을 `action`으로 받는 `<form>`, `<video controls>`)이면 Client Component가 필요 없다고 합니다. (출처: `next-docs/01-app/02-guides/server-and-client-boundary.md`의 "State and interactivity")
- `"use client"`는 파일 맨 위, import보다 위에 둡니다. 그 파일이 import하는 모듈과 직접 렌더링하는 컴포넌트가 모두 클라이언트 번들에 들어가므로, 클라이언트 하위 트리의 입구에만 두면 됩니다. children이나 props로 받은 Server Component는 들어가지 않습니다. (출처: `next-docs/01-app/03-api-reference/01-directives/use-client.md`, `next-docs/01-app/01-getting-started/05-server-and-client-components.md`의 "Using Client Components")
- 경계는 트리 아래쪽에 두라고 합니다. 원문은 "To reduce the size of your client JavaScript bundles, add `'use client'` at the top of the files that define your interactive components instead of marking large parts of your UI as Client Components."입니다. (출처: 같은 파일의 "Reducing JS bundle size") 공유 컴포넌트를 고치지 않으려면 그것을 import하는 Client Component 감싸개에 `"use client"`를 두라고도 합니다. (출처: `next-docs/01-app/02-guides/server-and-client-boundary.md`의 "Crossing the boundary")
- props는 React가 직렬화할 수 있어야 합니다. 함수는 넘길 수 없고, `'use server'` Server Function은 참조로 넘어가며, 렌더링된 React element는 넘어갑니다. 직렬화할 수 있는 타입 목록은 React 문서(https://react.dev/reference/rsc/use-client#serializable-types)로 넘깁니다. props는 브라우저로 보내지므로 필요한 것만 넘기라고 합니다. (출처: `next-docs/01-app/02-guides/server-and-client-boundary.md`의 "Crossing the boundary", "How data enters the tree")
- Server Component를 Client Component의 `children`이나 다른 prop으로 넘겨 끼워 넣을 수 있고, 이때 Server Component의 코드는 클라이언트 그래프에 들어가지 않습니다. (출처: `next-docs/01-app/01-getting-started/05-server-and-client-components.md`의 "Interleaving Server and Client Components")
- Context는 Server Component에서 쓸 수 없으므로, provider를 `children`을 받는 Client Component로 만들어 layout에서 감쌉니다. provider는 가능한 한 깊이 둡니다. 원문은 "You should render providers as deep as possible in the tree"입니다. 데이터가 앱 일부에만 필요하면 provider를 root layout 대신 그 하위 트리에 두라고 합니다. (출처: 같은 파일의 "Context providers", `next-docs/01-app/02-guides/single-page-applications.md`)
- `"use client"`가 없는 서드파티 컴포넌트가 클라이언트 기능을 쓰면, `'use client'`를 적은 파일에서 다시 export하거나 직접 쓴 Client Component 안에서 씁니다. (출처: `next-docs/01-app/01-getting-started/05-server-and-client-components.md`의 "Third-party components")
- `server-only`를 import한 모듈을 Client Component에서 가져오면 빌드 오류가 나고, `client-only`는 그 반대를 표시합니다. Next.js에서는 두 패키지의 설치가 선택이며, Next.js가 내부에서 처리하고 타입 선언도 줍니다. (출처: 같은 파일의 "Preventing environment poisoning", `next-docs/01-app/02-guides/data-security.md`)
- `NEXT_PUBLIC_`으로 시작하는 환경 변수만 클라이언트 번들에 들어가고, 그 값은 빌드할 때 고정됩니다. (출처: `next-docs/01-app/01-getting-started/05-server-and-client-components.md`, `next-docs/01-app/02-guides/environment-variables.md`)
- react.dev는 `use`로 Context를 읽는 것을 Server Component에서 지원하지 않는다고 하고, Server Component에서 Context에 Promise를 두면 다시 가져올 때 그 Server Component를 다시 가져와야 하므로 트리 높은 곳에 두지 말라고 합니다. (출처: https://react.dev/reference/react/use 의 "Caveats", "Reading a Promise from context")

## 6. React Three Fiber

### Performance pitfalls의 항목

https://r3f.docs.pmnd.rs/advanced/pitfalls 의 절은 다음과 같습니다.

| 절                                   | 하지 말라는 것(❌)                                                                                 | 하라는 것(✅)                                                                                              |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Tips and Tricks                      | 객체를 함부로 mount, unmount하기                                                                   | 재질과 지오메트리를 전역이나 `useMemo`로 만들어 공유하기, 비슷한 객체가 많으면 instancing                  |
| Avoid setState in loops              | `setInterval` 안의 setState, `useFrame` 안의 setState, `onPointerMove` 같은 빠른 이벤트의 setState | ref로 직접 바꾸고 고정값 대신 `delta`를 쓰기(`meshRef.current.position.x += delta`). 이벤트도 ref로 바꾸기 |
| Handle animations in loops           |                                                                                                    | frame loop에서 `lerp`나 `damp`로 움직이기, 또는 react-spring 같은 애니메이션 라이브러리                    |
| Do not bind to fast state reactively | 60fps로 바뀌는 store 값을 selector로 구독해 prop에 묶기                                            | `useFrame` 안에서 store를 직접 읽기(`api.getState().x`)                                                    |
| Don't mount indiscriminately         | `{stage === 1 && <Stage1 />}`처럼 조건부로 mount하기                                               | `visible={stage === 1}`로 숨기기, 비싼 작업은 `startTransition`으로 미루기                                 |
| Don't re-create objects in loops     | 루프 안에서 `new THREE.Vector3(...)` 만들기                                                        | 재사용할 객체를 전역이나 지역에 한 번 만들기                                                               |
| `useLoader` instead of plain loaders | 컴포넌트마다 `useEffect`에서 `new TextureLoader().load(...)`                                       | 에셋을 캐시하는 `useLoader` 쓰기, glTF는 GLTFJSX                                                           |

- `useFrame` 안의 setState에 대한 원문은 "You might be tempted to setState inside `useFrame` but there is no reason to. You would only complicate something as simple as an update by routing it through React's scheduler, triggering component render etc."입니다. 하라는 쪽의 원문은 "In general you should prefer useFrame. Consider mutating props safe as long as the component is the only entity that mutates."입니다. (출처: 같은 페이지의 "Avoid setState in loops")
- `useFrame` 참조도 "Be careful about what you do inside useFrame! You should never setState in there!"라고 경고합니다. (출처: https://r3f.docs.pmnd.rs/api/hooks 의 "`useFrame`")
- 튜토리얼은 같은 생각을 "transient updates"라고 부르며 "Instead, we want to **directly mutate our mesh each frame**."라고 합니다. (출처: https://r3f.docs.pmnd.rs/tutorials/basic-animations 의 "Animating with Refs")
- Scaling performance 페이지는 on-demand rendering(`frameloop="demand"`, ref로 바꿨을 때 `invalidate()`), 지오메트리와 재질의 재사용, `useLoader`의 자동 캐시, instancing, LOD, 중첩 Suspense, `performance`와 `regress()`, concurrency를 다룹니다. ref로 직접 바꾸면 React가 모르므로 demand 모드에서는 `invalidate`를 불러야 한다고 합니다. (출처: https://r3f.docs.pmnd.rs/advanced/scaling-performance)

### 문서가 권하는 상태 관리 방식

- R3F 문서에는 상태 관리만 다루는 페이지가 없습니다. 권하는 내용은 두 가지로 흩어져 있습니다. 빠르게 바뀌는 값은 React state에 묶지 말고 `useFrame`에서 ref를 바꾸거나 store에서 직접 읽으라는 것, 그리고 "Using state-managers and selective state is fine, but not for updates that happen rapidly"라는 것입니다. (출처: https://r3f.docs.pmnd.rs/advanced/pitfalls 의 "Do not bind to fast state reactively")
- Zustand를 권하는 문맥의 문장은 하나입니다. 원문은 "For instance using [Zustand](https://github.com/pmndrs/zustand) (same in Redux et al)."이고, 예시는 `useFrame(() => (ref.current.position.x = api.getState().x))`입니다. 그 밖에는 소개 페이지의 생태계 목록에 jotai, valtio와 함께 "flux based state management"로 나열될 뿐입니다. (출처: 같은 절, https://r3f.docs.pmnd.rs/getting-started/introduction 의 "Ecosystem")
- Zustand는 R3F와 같은 pmndrs(Poimandres) 조직의 라이브러리입니다. GitHub의 `pmndrs/zustand`와 `pmndrs/react-three-fiber`의 owner가 모두 `pmndrs`이고, 사이트 footer도 "Your sponsorship keeps react-three-fiber, drei, zustand and friends free and maintained."라고 적습니다. 또 R3F 9.8.2는 자기 store를 Zustand로 만듭니다(소스로 확인: `package.json`의 `"zustand": "^5.0.3"`, `createWithEqualityFn` from `zustand/traditional`). 따라서 문서가 Zustand를 예로 든 것은 같은 조직의 라이브러리를 든 것입니다.
- R3F 자체 store는 `useThree`로 읽습니다. selector로 필요한 값만 고르면 불필요한 리렌더를 피하고, 컴포넌트 렌더링 밖에서는 `get()`으로 최신 상태를 읽습니다. three.js 내부 값(`state.camera.zoom` 같은)은 반응하지 않는다고 합니다. (출처: https://r3f.docs.pmnd.rs/api/hooks 의 "`useThree`", "Selector", "Reading state from outside of the component cycle")

### `useFrame`의 priority와 렌더링 순서

- `useFrame(callback, renderPriority)`의 콜백은 매 프레임 렌더링 직전에 `state`와 초 단위 `delta`를 받고, 컴포넌트가 unmount되면 저절로 구독이 풀립니다. (출처: https://r3f.docs.pmnd.rs/api/hooks 의 "`useFrame`")
- 한 프레임의 순서는 전역 before effect, delta 저장, `useFrame` 콜백들, `renderer.render(scene, camera)`, 전역 after effect입니다. (출처: https://r3f.docs.pmnd.rs/tutorials/how-it-works 의 "Render Loop")
- 콜백은 priority가 낮은 것부터 실행합니다. 원문은 "Callbacks will be executed in order of ascending priority values (lowest first, highest last.), similar to the DOM's z-order."입니다. (출처: https://r3f.docs.pmnd.rs/api/hooks 의 "Taking over the render-loop")
- 양수 priority를 주면 자동 렌더링이 꺼지고 렌더링은 직접 해야 합니다. 원문은 "If you need more control you may pass a numerical `renderPriority` value. This will cause React Three Fiber to disable automatic rendering altogether. It will now be your responsibility to render"입니다. (출처: 같은 절)
- 음수 priority는 자동 렌더링을 끄지 않고 순서만 정합니다. 원문은 "Using negative indices will **not take over the render loop**, but it can be useful if you really must order the sequence of useFrames across the component tree."입니다. (출처: 같은 페이지의 "Negative indices")
- 소스로 확인: 기본 priority는 0입니다. 0보다 큰 priority로 구독한 콜백이 하나라도 있으면, 그 콜백이 실제로 렌더링하는지와 상관없이 자동 렌더링이 꺼집니다(`internal.priority`를 세고, 이것이 0일 때만 루프가 `gl.render`를 부름). (설치된 `@react-three/fiber/dist/events-*.esm.js`의 `subscribe`와 루프의 `update`)
- 참고로 아직 alpha인 v10 문서는 양수 priority로 자동 렌더링을 끄는 방식을 deprecated로 두고, 실행 순서도 높은 priority가 먼저로 뒤집는다고 적습니다. 9.8.2에는 해당하지 않습니다. (출처: pmndrs/react-three-fiber `v10` 브랜치의 `docs/migration/v10.mdx`)

### Events와 Canvas

- 이벤트는 `raycast` 메서드가 있는 three.js 객체(mesh, line 등)에 선언하며, 지원하는 것은 `onClick`, `onContextMenu`, `onDoubleClick`, `onWheel`, `onPointerUp`, `onPointerDown`, `onPointerOver`, `onPointerOut`, `onPointerEnter`, `onPointerLeave`, `onPointerMove`, `onPointerMissed`, `onUpdate`입니다. (출처: https://r3f.docs.pmnd.rs/api/events)
- 이벤트는 카메라에 가까운 객체부터 받고 조상으로 올라간 뒤, 그다음 가까운 객체로 갑니다. `event.stopPropagation()`은 뒤에 있는 객체로 가는 전달도 막습니다. (출처: 같은 페이지의 "Event propagation (bubbling)")
- 포인터 캡처는 `event.target.setPointerCapture`로만 하며, R3F에서는 캡처한 객체가 hit test 결과를 대신하지 않고 더해집니다. (출처: 같은 페이지의 "Pointer capture")
- Canvas의 `onPointerMissed`는 어떤 mesh도 맞히지 않은 클릭에 불립니다. Canvas의 이벤트 관련 prop은 `events`(이벤트 매니저 설정), `eventSource`(다른 DOM 요소에 이벤트를 연결), `eventPrefix`(raycaster 좌표의 접두어)입니다. 카메라만 움직이면 raycast가 다시 일어나지 않으므로 필요하면 `events.update()`를 부르라고 합니다. (출처: 같은 페이지의 "Customizing the event settings", "Using a different target element", "Allow raycast without user interaction", https://r3f.docs.pmnd.rs/api/canvas)
- Canvas에 `onWheel`이나 `onPointerDown` 같은 DOM 이벤트를 직접 주는 이야기는 문서에서 확인하지 못했습니다. 소스로 확인하면 `CanvasProps`는 `React.HTMLAttributes<HTMLDivElement>`를 확장하고, Canvas가 쓰지 않은 prop은 바깥 wrapper `<div>`에 펼쳐지므로 React DOM 이벤트로 붙습니다. R3F의 기본 이벤트 매니저는 `wheel`, `pointerdown`, `pointermove` 등을 `{ passive: true }`로 등록합니다. (설치된 `@react-three/fiber/dist/react-three-fiber.esm.js`, `events-*.esm.js`의 `DOM_EVENTS`)
- Canvas는 WebGL을 지원하지 않을 때의 `fallback`을 받고, WebGL context가 죽는 경우에 대비해 Error Boundary로 감싸라고 합니다. (출처: https://r3f.docs.pmnd.rs/api/canvas 의 "Errors and fallbacks")
- `extend`는 JSX 요소 목록을 늘리고, v9부터는 클래스 하나를 넘기면 컴포넌트를 돌려줍니다. `primitive`는 이미 있는 객체를 넣으며 unmount할 때 dispose하지 않습니다. `attach`는 부모의 속성에 붙이고 unmount하면 뗍니다. `args`는 생성자 인자이고, 바뀌면 객체를 새로 만듭니다. (출처: https://r3f.docs.pmnd.rs/api/objects, https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide 의 "Factory extend Signature")
- R3F 문서 안에도 `useEffect`를 쓰는 공식 예시가 있습니다. 카메라 컨트롤의 `change` 이벤트를 `invalidate`나 `regress`에 연결하는 구독, `instancedMesh`의 `setMatrixAt` 호출, `AdaptivePixelRatio`의 `setPixelRatio` 호출입니다. (출처: https://r3f.docs.pmnd.rs/advanced/scaling-performance)

## 7. 상태 구조와 Context

### Choosing the State Structure의 원칙

https://react.dev/learn/choosing-the-state-structure 의 "Principles for structuring state"는 다섯 가지입니다.

1. "**Group related state.** If you always update two or more state variables at the same time, consider merging them into a single state variable."
2. "**Avoid contradictions in state.** When the state is structured in a way that several pieces of state may contradict and "disagree" with each other, you leave room for mistakes."
3. "**Avoid redundant state.** If you can calculate some information from the component's props or its existing state variables during rendering, you should not put that information into that component's state."
4. "**Avoid duplication in state.** When the same data is duplicated between multiple state variables, or within nested objects, it is difficult to keep them in sync."
5. "**Avoid deeply nested state.** Deeply hierarchical state is not very convenient to update. When possible, prefer to structure state in a flat way."

- 목표는 "_make state easy to update without introducing mistakes_"이고, 요약은 "Make your state as simple as it can be--but no simpler."입니다. (출처: 같은 페이지)
- 함께 바뀌는 boolean 둘(`isSending`, `isSent`)은 세 값을 가지는 `status` 하나로 바꾸라는 예를 듭니다. 선택한 항목은 객체가 아니라 ID를 state에 두라고 합니다. (출처: 같은 페이지의 "Avoid contradictions in state", "Avoid duplication in state")
- props를 state에 복사하지 말라고 합니다. 원문은 ""Mirroring" props into state only makes sense when you _want_ to ignore all updates for a specific prop."이고, 그럴 때는 prop 이름을 `initial`이나 `default`로 시작하라고 합니다. (출처: 같은 페이지의 DeepDive "Don't mirror props in state")
- 같은 내용이 Thinking in React에도 있습니다. state는 "the absolute minimal representation"으로 두고 나머지는 계산하며, 시간이 지나도 바뀌지 않거나 부모에게 props로 받거나 계산할 수 있는 것은 state가 아니라고 합니다. (출처: https://react.dev/learn/thinking-in-react 의 "Step 3")

### Managing State 장의 나머지

- 두 컴포넌트의 state가 늘 함께 바뀌어야 하면 가장 가까운 공통 부모로 끌어올리고 props로 내려 줍니다(lifting state up). 각 state에는 그것을 "소유"하는 컴포넌트가 하나 있어야 한다는 "single source of truth" 원칙을 둡니다. (출처: https://react.dev/learn/sharing-state-between-components)
- props로 움직이는 컴포넌트를 "controlled", 자기 state로 움직이는 컴포넌트를 "uncontrolled"라 부르고, 어느 정보를 어느 쪽에 둘지 정하라고 합니다. (출처: 같은 페이지의 DeepDive "Controlled and uncontrolled components")
- React는 UI 트리의 같은 자리에 렌더링되는 동안 state를 지킵니다. 다른 `key`를 주면 하위 트리의 state를 처음부터 다시 만듭니다. 컴포넌트 함수를 다른 컴포넌트 안에 정의하지 말라고 합니다. (출처: https://react.dev/learn/preserving-and-resetting-state)
- 여러 이벤트 핸들러에 흩어진 state 갱신은 reducer로 모읍니다. `useState`와 `useReducer`의 비교는 코드 양, 읽기 쉬움, 디버깅, 테스트, 취향이고, "We recommend using a reducer if you often encounter bugs due to incorrect state updates in some component, and want to introduce more structure to its code."라고 합니다. reducer는 순수해야 하고, action 하나는 사용자의 상호작용 하나를 나타내야 합니다. (출처: https://react.dev/learn/extracting-state-logic-into-a-reducer 의 "Comparing `useState` and `useReducer`", "Writing reducers well")
- 앱이 커지면 reducer와 Context를 함께 써서 state와 dispatch를 깊이 내려 줍니다. state와 dispatch를 서로 다른 Context로 나누고, reducer와 Context를 한 파일의 `TasksProvider`와 `useTasks`, `useTasksDispatch`로 묶는 예를 듭니다. 원문은 "As your app grows, you may have many context-reducer pairs like this."입니다. (출처: https://react.dev/learn/scaling-up-with-reducer-and-context)

### Context를 쓰기 전에 해 볼 것

https://react.dev/learn/passing-data-deeply-with-context 의 "Before you use context" 원문은 다음과 같습니다.

> Context is very tempting to use! However, this also means it's too easy to overuse it. **Just because you need to pass some props several levels deep doesn't mean you should put that information into context.**
>
> 1. **Start by passing props.** If your components are not trivial, it's not unusual to pass a dozen props down through a dozen components. It may feel like a slog, but it makes it very clear which components use which data!
> 2. **Extract components and pass JSX as `children` to them.** If you pass some data through many layers of intermediate components that don't use that data (and only pass it further down), this often means that you forgot to extract some components along the way.
>
> If neither of these approaches works well for you, consider context.

- Context가 맞는 경우로 Theming, Current account, Routing, Managing state를 듭니다. 원문의 마지막 문장은 "In general, if some information is needed by distant components in different parts of the tree, it's a good indication that context will help you."입니다. (출처: 같은 페이지의 "Use cases for context")
- provider가 다른 `value`를 받으면 그 Context를 읽는 모든 자식이 다시 렌더링되고, `memo`로도 막을 수 없습니다. (출처: https://react.dev/reference/react/useContext 의 "Caveats")

### react.dev가 상태 관리 라이브러리에 대해 하는 말

- react.dev는 상태 관리 라이브러리를 이름으로 권하지도 말리지도 않습니다. `src/content` 전체에서 Zustand, Jotai, Recoil, Valtio, XState는 0건입니다. MobX는 Compiler와 맞지 않는 예로만, Redux는 class 컴포넌트의 caveat와 블로그의 링크로만 나옵니다.
- 일반적인 문장은 다음과 같습니다.
  - "When possible, we recommend using built-in React state with `useState` and `useReducer` instead. The `useSyncExternalStore` API is mostly useful if you need to integrate with existing non-React code." (출처: https://react.dev/reference/react/useSyncExternalStore)
  - 외부 store를 읽어야 하는 경우의 첫째로 "Third-party state management libraries that hold state outside of React."를 듭니다. (출처: 같은 페이지)
  - "Prefer local state and don't lift state up any further than necessary. For example, don't keep transient state like forms and whether an item is hovered at the top of your tree or in a global state library." (출처: https://react.dev/reference/react/useMemo 의 DeepDive "Should you add useMemo everywhere?")
  - React 18 발표 글은 `useSyncExternalStore`를 "recommended for any library that integrates with state external to React"라고 했습니다. (출처: https://react.dev/blog/2022/03/29/react-v18)
  - 2025-04 React Labs 글은 `useSyncExternalStore`가 transition 같은 concurrent 기능에서 빠져나온다는 비용을 말하고, `use`로 concurrent external store를 지원하는 기능을 연구 중이라고 합니다. (출처: https://react.dev/blog/2025/04/23/react-labs-view-transitions-activity-and-more 의 "Concurrent Stores")
- 데이터 가져오기 라이브러리(TanStack Query, SWR, RTK Query)는 이름으로 권합니다. (출처: https://react.dev/learn/build-a-react-app-from-scratch 의 "Data Fetching", 4절)

## 8. ESLint

### `no-restricted-imports`로 이름 몇 개만 막기

- `paths`의 객체에 `name`과 `importNames`를 주면 그 모듈에서 특정 이름만 막고, `message`로 안내 문구를 붙입니다. 이 규칙은 정적 import에만 적용되고 동적 import에는 적용되지 않습니다. (출처: https://eslint.org/docs/latest/rules/no-restricted-imports 의 "paths", "importNames", "Rule Details", 태그 v9.39.5의 `docs/src/rules/no-restricted-imports.md`)

```js
{
  files: ["**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": ["error", {
      paths: [{
        name: "react",
        importNames: ["useEffect", "useLayoutEffect", "useInsertionEffect"],
        message: "외부 시스템 구독은 구독 Hook을 씁니다.",
      }],
    }],
  },
}
```

- 문서의 예시대로, `importNames`를 주면 `import { useEffect as useE } from "react"`처럼 이름을 바꿔 가져오는 것과 `import * as React from "react"` 같은 namespace import도 막힙니다. (출처: 같은 문서의 "importNames" 예시)
- 실험: 저장소 사본의 room-scene에 위 설정을 넣어 돌리니 이름 바꾸기, namespace import, `export { useLayoutEffect } from "react"` 같은 re-export가 모두 오류가 되었습니다(re-export 처리는 설치된 규칙 소스의 `ExportNamedDeclaration` 처리로도 확인했습니다).
- 실험: `import React from "react"` 뒤에 `React.useEffect(...)`를 부르는 코드는 이 규칙으로 막히지 않았습니다. default import는 `importNames`에 `"default"`를 넣어야 막히고, 속성 접근은 이 규칙이 보지 않기 때문입니다. 객체의 속성을 막는 규칙은 `no-restricted-properties`입니다. (출처: https://eslint.org/docs/latest/rules/no-restricted-properties) 지금 범위의 코드에는 `React`를 default나 namespace로 가져오는 곳이 없습니다.
- TypeScript의 `import foo = require("foo")`에는 `importNames`가 적용되지 않습니다. (출처: 같은 문서의 "Known Limitations")
- `allowImportNames`는 반대로 지정한 이름만 허용합니다. (출처: 같은 문서의 "allowImportNames")

### Hook 파일 한 곳에서만 허용하기

- flat config에서는 뒤에 오는 설정 객체에 `files`를 주고 규칙을 `"off"`로 두면 그 파일에서만 규칙이 꺼집니다. (출처: https://eslint.org/docs/latest/use/configure/rules 의 "Disabling Rules" > "Using configuration files")

```js
export default defineConfig(
  // ...기존 설정
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { paths: [/* 위와 같음 */] }],
    },
  },
  {
    files: ["src/use-external-subscription.ts"],
    rules: { "no-restricted-imports": "off" },
  },
);
```

- 여러 설정 객체가 한 파일에 맞으면 뒤의 객체가 앞의 것을 덮습니다. 같은 규칙을 두 번 설정하면 옵션은 합쳐지지 않고 뒤의 설정이 이깁니다. 심각도만 적으면 옵션은 앞의 것을 유지합니다. 따라서 `no-restricted-imports`로 다른 모듈도 막으려면 한 설정에 모아야 합니다. (출처: https://eslint.org/docs/latest/use/configure/rules 의 "Using Configuration Files", https://eslint.org/docs/latest/use/configure/configuration-files 의 "Cascading Configuration Objects")
- `files`와 `ignores`의 패턴은 그 `eslint.config.js` 파일의 위치를 기준으로 합니다. (출처: https://eslint.org/docs/latest/use/configure/configuration-files 의 "Specifying `files` and `ignores`") 이 저장소는 패키지마다 `eslint.config.mjs`가 있고 공용 설정(`packages/eslint-config/index.js`)을 가져다 쓰므로, 공용 설정에 쓴 `files` 패턴도 가져다 쓴 패키지의 설정 파일을 기준으로 풀립니다.
- 실험: 위 모양의 설정에서 예외로 둔 `src/use-cursor.ts`는 `useEffect`를 import해도 오류가 나지 않았고, 다른 파일의 import는 모두 오류가 되었습니다.
- 주석으로 끄는 방법(`// eslint-disable-next-line`)에 대해 ESLint 문서는 "Use with Caution", "Whenever possible, prefer using ESLint configuration files over disable comments."라고 합니다. (출처: https://eslint.org/docs/latest/use/configure/rules 의 "Using configuration comments") 이 저장소는 disable 주석에 설명을 요구하고(`@eslint-community/eslint-comments/require-description`), 쓰이지 않는 disable 주석을 오류로 봅니다(`reportUnusedDisableDirectives: "error"`).

## 우리 계획과 부딪히는 공식 권장

마일스톤의 계획(Effect Hook 세 개를 lint로 막고 외부 시스템 구독만 Hook 파일 한 곳에서 허용, React Compiler를 켤지 판단, 켜면 `useMemo`와 `useCallback` 정리)과 부딪히거나 함께 따져야 할 공식 문서의 문장을 판단 없이 모았습니다.

### Effect를 구독이 아닌 일에 쓰라고 하는 곳

- react.dev는 Effect를 외부 시스템과 동기화하는 올바른 도구로 보고, 그 예로 이벤트 구독이 아닌 것도 듭니다. 비 React 위젯 제어(지도의 `setZoomLevel`, `<dialog>`의 `showModal()`과 `close()`), 브라우저 미디어 API(`play()`, `pause()`), 마운트할 때 입력란에 focus, `document.title` 동기화, 애니메이션 시작, 분석 로그 보내기("We recommend keeping this code as is."), `setInterval` 타이머입니다. (출처: https://react.dev/learn/synchronizing-with-effects 의 "Controlling non-React widgets", "Triggering animations", "Sending analytics", Challenges, https://react.dev/reference/rules/components-and-hooks-must-be-pure, https://react.dev/reference/react/useEffect 의 "Connecting to an external system")
- 레이아웃 측정은 `useLayoutEffect`로 하라고 합니다. 툴팁의 높이를 페인트 전에 재고 위치를 고치는 예이며, `set-state-in-effect` lint도 이 모양을 허용 예시로 둡니다. Effect가 깜빡임을 만들면 `useLayoutEffect`로 바꾸라는 caveat도 있습니다. (출처: https://react.dev/reference/react/useLayoutEffect 의 "Measuring layout before the browser repaints the screen", https://react.dev/reference/react/useEffect 의 "Caveats")
- 데이터 가져오기는 framework나 클라이언트 캐시를 먼저 권하지만, 둘 다 맞지 않으면 Effect로 계속 가져와도 된다고 하고, 클라이언트 캐시를 직접 만들면 안에서 Effect를 쓴다고 합니다. (출처: https://react.dev/learn/synchronizing-with-effects 의 DeepDive)
- 서버와 클라이언트에서 다른 내용을 보여 주는 `didMount` 패턴(`useEffect(() => setDidMount(true), [])`)이 `useEffect` 참조에 있습니다. 같은 목적으로 React 19.3에 `use(browser())`가 생겼습니다. (출처: https://react.dev/reference/react/useEffect 의 "Displaying different content on the server and the client", https://react.dev/reference/react/use 의 "`use(browser())`", https://react.dev/blog/2026/09/09/react-19-3)
- Next.js 문서의 예시에도 Effect가 있습니다. `error.js`가 오류를 `useEffect`로 보고하는 예, `usePathname`과 `useSearchParams`로 라우트 변화를 감지하는 `useEffect`, prefetch 때 부작용이 돌지 않도록 분석 코드를 `useEffect`로 옮기라는 권장, 마운트할 때 Server Action을 부르는 `useEffect`, rewrite로 생기는 hydration 불일치를 피하려는 `useEffect`입니다. (출처: `next-docs/01-app/01-getting-started/10-error-handling.md`, `next-docs/01-app/03-api-reference/04-functions/use-router.md`의 "Router events", `use-pathname.md`, `next-docs/01-app/02-guides/prefetching.md`, `next-docs/01-app/01-getting-started/07-mutating-data.md`) 분석과 라우트 이동 감지에는 Effect가 없는 공식 API(`instrumentation-client.ts`, `onRouterTransitionStart`)도 있습니다. (출처: `next-docs/01-app/03-api-reference/03-file-conventions/instrumentation-client.md`)
- `cacheComponents: true`인 web에 바로 해당하는 것: Activity가 라우트를 숨길 때 드롭다운을 닫거나 오래된 메시지를 지우는 기본 해법으로 `useLayoutEffect`의 cleanup을 듭니다. 같은 문서에 `key`, URL 상태, Link의 `onNavigate`, callback ref의 cleanup 같은 Effect 없는 대안도 함께 있습니다. (출처: `next-docs/01-app/02-guides/preserving-ui-state.md`, `next-docs/01-app/02-guides/migrating-to-cache-components.md`) 마일스톤은 "ref callback이나 class lifecycle로 옮겨서 lint만 피하는 방법은 쓰지 않습니다"라고 정했는데, Next.js 문서는 callback ref의 cleanup을 이런 경우의 대안으로 보여 줍니다.
- R3F 문서의 예시에도 `useEffect`가 있습니다. 컨트롤의 `change` 이벤트를 `invalidate`나 `regress`에 연결하는 구독, `instancedMesh`의 `setMatrixAt`, `setPixelRatio` 호출입니다. (출처: https://r3f.docs.pmnd.rs/advanced/scaling-performance)

### 구독 Hook 한 곳의 모양에 대한 문장

- react.dev는 custom Hook을 구체적인 용도에 맞추라고 하고, `useEffect`를 대신하는 일반 "lifecycle" Hook(`useMount`, `useEffectOnce`, `useUpdateEffect`)을 피하라고 합니다. 이유는 lint가 직접 부른 `useEffect`만 검사하므로 감싼 Hook 안의 의존성 실수를 잡지 못한다는 것입니다. 원문은 "If your custom Hook API doesn't constrain the use cases and is very abstract, in the long run it's likely to introduce more problems than it solves."입니다. 문서의 예는 `useOnlineStatus`, `useWindowListener`, `useChatRoom`, `useIntersectionObserver`처럼 용도마다 하나씩입니다. (출처: https://react.dev/learn/reusing-logic-with-custom-hooks 의 "Keep your custom Hooks focused on concrete high-level use cases", https://react.dev/reference/react/useEffect 의 "Wrapping Effects in custom Hooks")
- 감싼 Hook의 의존성을 lint가 검사하게 하려면 `exhaustive-deps`의 `additionalHooks`나 `settings["react-hooks"].additionalEffectHooks`가 있지만, 플러그인 README는 `additionalHooks`를 "very sparingly, if at all" 쓰라고 하고 custom Hook은 의존성 인자 대신 용도에 맞춘 API를 주라고 합니다. (출처: 설치된 `eslint-plugin-react-hooks/README.md`의 "Advanced Configuration", https://react.dev/reference/eslint-plugin-react-hooks/lints/exhaustive-deps 의 "Options")
- `useEffectEvent`는 Effect 안에서만 부를 수 있으므로, Effect를 쓸 수 있는 파일이 하나로 줄면 그 파일 밖에서는 쓸 자리가 없습니다(3절).
- 문서 어디에도 Effect Hook을 `no-restricted-imports`로 막으라는 권장은 없고, 그렇게 하지 말라는 말도 없습니다. Effect를 Hook 한 곳에 모으라는 권장도 없습니다. 대신 "With time, most of your app's Effects will be in custom Hooks."와 "The fewer raw `useEffect` calls you have in your components, the easier you will find to maintain your application."라는 방향의 문장이 있습니다. (출처: https://react.dev/learn/reusing-logic-with-custom-hooks 의 "When to use custom Hooks", https://react.dev/learn/you-might-not-need-an-effect 의 "Fetching data")

### React Compiler 판단과 관련된 문장

- react.dev는 "We encourage everyone to start using React Compiler."라고 하고, 앞으로 일부 기능은 Compiler가 있어야 온전히 동작할 수 있다고 합니다. (출처: https://react.dev/learn/react-compiler/introduction 의 "Should I try out the compiler?") Next.js는 빌드 성능 자료를 모으는 중이라 기본으로 켜지 않는다고 하고, 16 업그레이드 점검 목록에는 "React Compiler and Cache Components are not enabled merely to complete the upgrade."가 있습니다. (출처: `next-docs/01-app/02-guides/upgrading/version-16.md`)
- 마일스톤은 "켜면 직접 쓴 `useMemo`와 `useCallback`을 정리합니다"라고 정했는데, react.dev Compiler 소개는 기존 memoization을 "leaving existing memoization in place (removing it can change compilation output) or carefully testing before removing"하라고 합니다. 반면 `React.memo` 참조와 `preserve-manual-memoization` lint 페이지는 지워도 된다고 적습니다(1절).
- web에서 켜면 room-scene도 web 안에서 컴파일되지만, vitest로 도는 room-scene과 web의 테스트는 컴파일되지 않은 코드를 돌립니다(1절). react.dev는 라이브러리 저자에게 컴파일한 코드와 하지 않은 코드를 모두 테스트하라고 합니다.
- R3F 문서는 `useMemo`로 만든 three.js 객체를 공유하고 `useFrame`에서 직접 바꾸는 관례를 권하는데, 2차 자료인 R3F 이슈 #3904에서 메인테이너는 `useMemo`의 반환값을 바꾸는 것은 원래 규칙 위반이며 Compiler가 이를 오류로 다룬다고 했습니다(1절).

### 데이터 가져오기와 세션

- Next.js는 세션을 서버의 DAL에서 `cookies()`로 읽고 Server Component에서 Client Component로 넘기라고 합니다. 지금 web은 브라우저에서 server로 세션을 묻고, ADR 0006은 세션 쿠키를 server가 주도록 정했습니다. Next.js 방식으로 옮기려면 web의 서버가 그 쿠키를 받는지부터 확인해야 하며, ADR을 바꾸어야 할 수도 있습니다(4절).

### 상태 관리 라이브러리

- react.dev는 가능하면 내장 state(`useState`, `useReducer`)를 쓰고 규모가 커지면 reducer와 Context를 함께 쓰라고 하며, 상태 관리 라이브러리를 이름으로 권하지 않습니다. R3F 문서는 빠르게 바뀌는 값은 store에서 직접 읽으라며 Zustand를 예로 듭니다(6절, 7절).

## 확인한 자료

**react.dev, Rules of React와 하위 페이지**
https://react.dev/reference/rules, https://react.dev/reference/rules/components-and-hooks-must-be-pure, https://react.dev/reference/rules/react-calls-components-and-hooks, https://react.dev/reference/rules/rules-of-hooks

- 종류: React 공식 문서입니다. reactjs/react.dev 커밋 `db4c455c`(2026-12-01)의 원본 마크다운을 읽었습니다.
- 내용: 컴포넌트와 Hook은 순수해야 하고, 부수 효과는 렌더링 밖(이벤트 핸들러나 Effect)에서 돌아야 하며, props와 state, Hook의 인자와 반환값, JSX에 넘긴 값은 바꾸면 안 되고, Hook을 값으로 넘기지 말라는 규칙입니다. 부수 효과는 대부분 이벤트 핸들러에서 다루고 `useEffect`는 마지막 수단이라고 합니다. 렌더링 중 ref 읽기와 쓰기는 이 페이지들이 아니라 `useRef` 참조와 `refs` lint 페이지에 있습니다.
- 근거가 된 곳: 1절의 R3F 호환성, "우리 계획과 부딪히는 공식 권장".
- 믿을 만한 정도: 1차 자료입니다.

**react.dev, Escape Hatches 장의 Effect 문서**
https://react.dev/learn/you-might-not-need-an-effect, https://react.dev/learn/synchronizing-with-effects, https://react.dev/learn/separating-events-from-effects, https://react.dev/learn/reusing-logic-with-custom-hooks, https://react.dev/learn/lifecycle-of-reactive-effects, https://react.dev/learn/referencing-values-with-refs, https://react.dev/learn/manipulating-the-dom-with-refs

- 종류: React 공식 문서입니다.
- 내용: Effect가 필요 없는 경우(렌더링 중 계산, `useMemo`, `key`, 렌더링 중 상태 조정, 이벤트 핸들러, 앱 초기화, 부모에게 알리기, 외부 store 구독, 데이터 가져오기)와 대안, Effect가 맞는 경우(비 React 위젯, 이벤트 구독, 애니메이션, 데이터 가져오기, 분석), Strict Mode의 두 번 실행, Effect Event, `useOnlineStatus`를 custom Hook과 `useSyncExternalStore`로 옮기는 예, custom Hook을 용도에 맞추라는 권장입니다.
- 근거가 된 곳: 2절, 3절, 4절, "우리 계획과 부딪히는 공식 권장".
- 믿을 만한 정도: 1차 자료입니다.

**react.dev, Managing State 장과 Thinking in React**
https://react.dev/learn/managing-state, https://react.dev/learn/choosing-the-state-structure, https://react.dev/learn/sharing-state-between-components, https://react.dev/learn/preserving-and-resetting-state, https://react.dev/learn/extracting-state-logic-into-a-reducer, https://react.dev/learn/passing-data-deeply-with-context, https://react.dev/learn/scaling-up-with-reducer-and-context, https://react.dev/learn/thinking-in-react

- 종류: React 공식 문서입니다.
- 내용: state 구조의 다섯 원칙, props를 state에 복사하지 않기, lifting state up과 single source of truth, `key`로 state 초기화, reducer를 쓸 때와 잘 쓰는 법, Context를 쓰기 전에 props와 `children`을 먼저 해 보라는 권장, reducer와 Context를 함께 쓰는 확장 방식입니다.
- 근거가 된 곳: 7절.
- 믿을 만한 정도: 1차 자료입니다.

**react.dev, API 참조**
https://react.dev/reference/react/useSyncExternalStore, https://react.dev/reference/react/useEffectEvent, https://react.dev/reference/react/use, https://react.dev/reference/react/useEffect, https://react.dev/reference/react/useLayoutEffect, https://react.dev/reference/react/useInsertionEffect, https://react.dev/reference/react/useMemo, https://react.dev/reference/react/useCallback, https://react.dev/reference/react/memo, https://react.dev/reference/react/useRef, https://react.dev/reference/react/useContext, https://react.dev/reference/react-dom/components/common, https://react.dev/reference/react/hooks

- 종류: React 공식 API 참조입니다.
- 내용: `useSyncExternalStore`의 쓰임, 매개변수, caveat, Troubleshooting, 서버 렌더링 지원. `useEffectEvent`를 부를 수 있는 곳과 caveat. `use`로 Promise와 Context 읽기, Promise를 캐시해야 하는 이유, `use(browser())`. `useEffect`와 `useLayoutEffect`의 caveat와 Usage. Compiler와 수동 memoization에 대한 Note. ref callback의 identity가 바뀔 때의 동작입니다.
- 근거가 된 곳: 1절, 2절, 3절, 4절, 7절.
- 믿을 만한 정도: 1차 자료입니다.

**react.dev, React Compiler 문서와 참조**
https://react.dev/learn/react-compiler/introduction, https://react.dev/learn/react-compiler/installation, https://react.dev/learn/react-compiler/incremental-adoption, https://react.dev/learn/react-compiler/debugging, https://react.dev/reference/react-compiler/configuration, https://react.dev/reference/react-compiler/compilationMode, https://react.dev/reference/react-compiler/compiling-libraries, https://react.dev/reference/react-compiler/gating, https://react.dev/reference/react-compiler/logger, https://react.dev/reference/react-compiler/panicThreshold, https://react.dev/reference/react-compiler/target, https://react.dev/reference/react-compiler/directives

- 종류: React 공식 문서입니다.
- 내용: Compiler가 하는 일, 설치(Next.js는 Next.js 문서로 보냄, Vite는 `reactCompilerPreset`), 점진적 도입(`compilationMode: 'annotation'`, `"use memo"`, `"use no memo"`, gating), 기존 memoization을 다루는 법, 디버깅, 라이브러리 컴파일, `panicThreshold`의 기본값입니다. three.js와 R3F, Jest와 Vitest에 대한 언급은 없습니다.
- 근거가 된 곳: 1절.
- 믿을 만한 정도: 1차 자료입니다.

**react.dev, eslint-plugin-react-hooks 문서**
https://react.dev/reference/eslint-plugin-react-hooks 와 그 아래 `lints/` 17개 페이지

- 종류: React 공식 문서입니다.
- 내용: 플러그인이 Rules of React를 검사하고 Compiler 없이도 쓸 수 있다는 것, recommended 규칙 목록, 규칙마다 검사하는 것과 예시, `additionalEffectHooks` 설정입니다. recommended 목록에는 7.1.0에서 지워진 `component-hook-factories`가 아직 있습니다.
- 근거가 된 곳: 1절, 3절.
- 믿을 만한 정도: 1차 자료입니다. 설치된 판과 다른 곳은 아래 패키지로 확인했습니다.

**react.dev 블로그**
https://react.dev/blog/2025/10/07/react-compiler-1, https://react.dev/blog/2024/10/21/react-compiler-beta-release, https://react.dev/blog/2025/10/01/react-19-2, https://react.dev/blog/2026/09/09/react-19-3, https://react.dev/blog/2022/03/29/react-v18, https://react.dev/blog/2025/04/23/react-labs-view-transitions-activity-and-more

- 종류: React 팀의 공식 블로그입니다.
- 내용: Compiler 1.0 발표(정확한 버전 고정 권장, lint는 Compiler 없이도 씀), 앱의 빌드는 쓰는 라이브러리를 컴파일할 수 없다는 설명, `useEffectEvent` 소개, React 19.3의 `browser` API와 Activity 관련 `useSyncExternalStore` 수정, `useSyncExternalStore`를 외부 상태 라이브러리에 권한 React 18 발표, concurrent external store 연구입니다.
- 근거가 된 곳: 1절, 4절, 7절.
- 믿을 만한 정도: 1차 자료입니다. 블로그는 발표 시점의 글이므로 참조 문서와 다르면 참조 문서를 따랐습니다.

**eslint-plugin-react-hooks 7.1.1 패키지**
https://www.npmjs.com/package/eslint-plugin-react-hooks (저장소에 설치된 `node_modules/.pnpm/eslint-plugin-react-hooks@7.1.1*/` 의 `README.md`와 `cjs/eslint-plugin-react-hooks.development.js`를 읽었습니다)

- 종류: 플러그인의 README와 배포된 소스입니다.
- 내용: `configs.recommended`와 `recommended-latest`에 실제로 든 규칙과 심각도, preset 밖의 규칙, `component-hook-factories`가 7.1.0에서 deprecated가 된 것, `rules-of-hooks`가 Effect Event의 잘못된 사용을 잡고 `exhaustive-deps`가 의존성 배열에 넣은 Effect Event를 잡는 것, Effect로 보는 Hook의 이름(`useEffect`, `useLayoutEffect`, `useInsertionEffect`와 `additionalEffectHooks`)입니다.
- 근거가 된 곳: 1절, 3절.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 패키지입니다.

**Next.js 16.4.6 번들 문서**
`apps/web/node_modules/next/dist/docs/` 아래 `01-app/01-getting-started/05-server-and-client-components.md`, `06-fetching-data.md`, `07-mutating-data.md`, `08-caching.md`, `10-error-handling.md`, `16-proxy.md`, `01-app/02-guides/server-and-client-boundary.md`, `client-side-data-fetching/index.md`, `swr.md`, `tanstack-query.md`, `authentication.md`, `authentication-with-cache-components.md`, `data-security.md`, `backend-for-frontend.md`, `single-page-applications.md`, `preventing-flash-before-hydration.md`, `preserving-ui-state.md`, `migrating-to-cache-components.md`, `prefetching.md`, `static-exports.md`, `building.md`, `environment-variables.md`, `upgrading/version-16.md`, `testing/vitest.md`, `01-app/03-api-reference/01-directives/use-client.md`, `use-cache.md`, `use-cache-private.md`, `04-functions/cookies.md`, `io.md`, `use-router.md`, `use-pathname.md`, `05-config/01-next-config-js/reactCompiler.md`, `turbopackRustReactCompiler.md`, `cacheComponents.md`, `turbopack.md`

- 종류: 설치된 Next.js에 들어 있는 공식 문서입니다. `apps/web/AGENTS.md`가 이 문서를 원본으로 보라고 합니다.
- 내용: `reactCompiler` 설정, Server Component와 Client Component를 고르는 기준과 경계, props 직렬화, Context provider의 위치, `server-only`와 `client-only`, Client Component에서 데이터를 가져오는 두 방법, DAL과 `cookies()`로 세션 읽기, Cache Components의 Suspense 규칙과 Activity, 문서 안의 `useEffect` 예시입니다.
- 근거가 된 곳: 1절, 4절, 5절, "우리 계획과 부딪히는 공식 권장".
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 1차 자료입니다. 오류 설명 페이지(`/docs/messages/*`)는 번들에 없어서 오류 문구는 다른 문서에 인용된 형태로만 보았습니다.

**Next.js v16.4.6 소스: `babel.rs`, `util.rs`, 설치된 `next/dist`**
https://github.com/vercel/next.js/blob/v16.4.6/crates/next-core/src/next_shared/webpack_rules/babel.rs, https://github.com/vercel/next.js/blob/v16.4.6/crates/next-core/src/util.rs

- 종류: Next.js의 소스(태그 `v16.4.6`)와 설치된 `next/dist/build/babel/loader/get-config.js`, `next/package.json`입니다.
- 내용: Turbopack은 foreign 코드(`node_modules` 안이면서 `transpilePackages`가 아닌 모듈)에 Babel을 돌리지 않고, Compiler만 켰을 때는 브라우저용 모듈에만 돌리며, 기본 모드에서는 `"use memo"`, `useX`, `</`, `/>`가 들어 있는 파일에만 돌립니다. `babel-plugin-react-compiler`는 `next` 기준으로 찾고, `next`의 optional peer dependency입니다.
- 근거가 된 곳: 1절의 "web이 가져오는 room-scene도 컴파일되는가".
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 소스입니다. 문서에 없는 동작이므로 다음 버전에서 바뀔 수 있습니다.

**React Three Fiber v9.8.2 문서**
https://r3f.docs.pmnd.rs/advanced/pitfalls, https://r3f.docs.pmnd.rs/advanced/scaling-performance, https://r3f.docs.pmnd.rs/api/hooks, https://r3f.docs.pmnd.rs/api/events, https://r3f.docs.pmnd.rs/api/canvas, https://r3f.docs.pmnd.rs/api/objects, https://r3f.docs.pmnd.rs/tutorials/how-it-works, https://r3f.docs.pmnd.rs/tutorials/basic-animations, https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide, https://r3f.docs.pmnd.rs/getting-started/introduction

- 종류: 라이브러리의 공식 문서입니다. 태그 v9.8.2의 `docs/` 폴더를 읽고, 사이트가 v9.8.2보다 커밋 18개 앞선 master로 빌드되었으며 `docs/` 아래에서 바뀐 파일은 `docs/development/CORE.md` 하나임을 확인했습니다. pitfalls와 hooks는 실제 사이트의 글과도 대조했습니다.
- 내용: Performance pitfalls의 일곱 절, scaling performance, `useFrame`의 priority와 자동 렌더링, 이벤트와 Canvas의 prop, `extend`, `primitive`, `attach`, `args`, Zustand를 예로 든 문장입니다.
- 근거가 된 곳: 6절, 1절의 R3F 호환성.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 1차 자료입니다. 문서와 소스가 다른 곳(이벤트 객체의 `sourceEvent`는 실제로 `nativeEvent`, 일반 루프는 `setAnimationLoop`이 아니라 `requestAnimationFrame`, `eventSource`의 기본값)이 있어 동작은 소스로 다시 확인했습니다.

**`@react-three/fiber` 9.8.2 설치된 소스**
`packages/room-scene/node_modules/@react-three/fiber/dist/` (https://github.com/pmndrs/react-three-fiber/tree/v9.8.2)

- 종류: 배포된 라이브러리 소스입니다.
- 내용: `useFrame`의 기본 priority 0, 양수 priority 구독이 하나라도 있으면 자동 렌더링이 꺼지는 방식, store를 Zustand의 `createWithEqualityFn`으로 만드는 것, Canvas가 남은 prop을 wrapper `<div>`에 펼치는 것, 기본 이벤트 매니저가 passive 리스너를 쓰는 것입니다.
- 근거가 된 곳: 6절.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 소스입니다.

**React Three Fiber `v10` 브랜치 문서**
https://github.com/pmndrs/react-three-fiber/tree/v10/docs

- 종류: 아직 alpha(npm `alpha` 태그 10.0.0-alpha.6)인 다음 판의 공식 문서입니다.
- 내용: 양수 priority로 자동 렌더링을 끄는 방식이 deprecated가 되고 실행 순서가 뒤집힌다는 것입니다. `compiler`는 이 문서에서도 0건입니다.
- 근거가 된 곳: 6절의 참고 한 줄.
- 믿을 만한 정도: 1차 자료지만 이 프로젝트가 쓰는 9.8.2에는 해당하지 않습니다.

**ESLint 9.39.5 문서**
https://eslint.org/docs/latest/rules/no-restricted-imports, https://eslint.org/docs/latest/rules/no-restricted-properties, https://eslint.org/docs/latest/use/configure/rules, https://eslint.org/docs/latest/use/configure/configuration-files (태그 v9.39.5의 `docs/src/` 아래 같은 파일을 읽었습니다)

- 종류: ESLint 공식 문서입니다.
- 내용: `paths`, `importNames`, `allowImportNames`, `message`의 쓰임과 예시, 정적 import에만 적용된다는 것, TypeScript `import = require()`의 한계, 설정 파일로 일부 파일에서만 규칙을 끄는 법, 설정 객체가 겹칠 때 뒤의 것이 이기는 규칙, `files` 패턴의 기준 위치, disable 주석을 조심해서 쓰라는 권장입니다.
- 근거가 된 곳: 8절.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 1차 자료입니다. re-export를 막는 것은 설치된 규칙 소스(`eslint/lib/rules/no-restricted-imports.js`)로 확인했습니다.

**GitHub, `pmndrs/zustand`와 `pmndrs/react-three-fiber` 저장소 정보**
https://github.com/pmndrs/zustand, https://github.com/pmndrs/react-three-fiber

- 종류: GitHub API로 본 저장소 정보입니다.
- 내용: 두 저장소의 owner가 모두 `pmndrs`입니다. Zustand의 설명은 "🐻 Bear necessities for state management in React"이고, 최신 릴리스는 v5.1.0(2026-11-06)입니다.
- 근거가 된 곳: 6절의 "Zustand는 R3F와 같은 pmndrs 조직의 라이브러리".
- 믿을 만한 정도: 1차 자료입니다.

**2차 자료: React Three Fiber의 GitHub 이슈와 PR**
https://github.com/pmndrs/react-three-fiber/issues/3904, https://github.com/pmndrs/react-three-fiber/issues/3814, https://github.com/pmndrs/react-three-fiber/pull/3690, https://github.com/pmndrs/react-three-fiber/issues/3274, https://github.com/reactwg/react-compiler/discussions/14

- 종류: 2차 자료입니다. 메인테이너의 발언이지만 공식 문서가 아닙니다.
- 내용: `useMemo`로 만든 three.js 객체를 `useFrame`에서 바꾸는 것은 규칙 위반이며 Compiler가 이를 오류로 다룬다는 메인테이너의 이슈(#3904, 열림), `attach`는 Compiler와 충돌하지 않는다는 발언(#3814), R3F 자체를 Compiler로 빌드하자는 PR이 닫힌 것과 그 이유(#3690), React 19 지원 전의 호환성 질문(#3274), ref는 렌더링 밖에서만 안전하다는 React Compiler 팀의 발언(reactwg 토론 #14)입니다.
- 근거가 된 곳: 1절의 R3F 호환성, "우리 계획과 부딪히는 공식 권장".
- 믿을 만한 정도: 2차 자료입니다. #3904는 제안 단계이고 결론이 나지 않았습니다.

**저장소 사본에서 한 실험**
저장소를 `git archive`로 임시 폴더에 복사해 했습니다. 이 문서 말고 저장소의 파일은 고치지 않았습니다.

- 종류: 실험입니다.
- 내용: (1) web에 `babel-plugin-react-compiler` 1.0.0을 설치하고 `reactCompiler: true`로 `next build`와 `next dev`를 돌려, 브라우저용 청크에서 어느 모듈이 `react/compiler-runtime`을 가져오는지 보았습니다. (2) Compiler의 `logger`로 범위 안의 `.tsx`와 `use-*.ts` 36개 파일을 컴파일해 성공과 실패를 셌습니다. (3) room-scene에 `no-restricted-imports` 설정과 한 파일의 예외를 넣고 ESLint를 돌렸습니다. (4) `eslint --print-config`로 web과 room-scene에 켜진 react-hooks 규칙을 보았습니다.
- 근거가 된 곳: 1절, 8절.
- 믿을 만한 정도: 2026-12-05의 main(`22f7abe`)과 설치된 버전에서의 결과입니다. 컴파일된 앱이 화면에서 그대로 동작하는지는 확인하지 않았습니다.

## 확인하지 못해 근거로 쓰지 않은 자료

- React Compiler가 서드파티 Hook에 넘긴 콜백(R3F의 `useFrame` 같은) 안에서 ref로 잡은 외부 객체를 바꾸는 코드를 어떻게 컴파일하는지: react.dev와 R3F 문서 모두에 없어서 공식 근거로 쓰지 못했습니다. 2차 자료만 적었습니다.
- `incompatible-library` lint가 감지하는 라이브러리 전체 목록: react.dev는 Compiler 소스의 `DefaultModuleTypeProvider.ts`로만 안내하며, 그 파일은 읽지 않았습니다. 예시로 나온 react-hook-form, TanStack Table, MobX만 적었습니다.
- Next.js의 오류 설명 페이지(`/docs/messages/*`): 번들 문서에 들어 있지 않아서 "Uncached data was accessed outside of <Suspense>" 같은 문구 그대로는 확인하지 못했습니다. 4절에는 번들 문서에 인용된 오류 문구만 적었습니다.
- Next.js 문서에서 Client Component가 `cookies()`를 부를 수 없다고 직접 적은 문장: 찾지 못했습니다. `cookies.md`는 쓸 수 있는 곳만 나열합니다.
- 직렬화할 수 있는 props 타입 목록: Next.js 문서는 React 문서(https://react.dev/reference/rsc/use-client#serializable-types)로 넘기며, 이 페이지의 목록은 이번에 읽지 않았습니다.
- web의 서버가 지금의 세션 쿠키를 받는지(쿠키의 Domain 속성과 배포 구성): 이 조사 범위 밖이라 확인하지 않았습니다.
- eslint-plugin-react-hooks의 preset 밖 규칙(`no-deriving-state-in-effects` 등)의 문서: react.dev에 페이지가 없어서 이름만 적었습니다.
- R3F의 `useStore`와 `useThree`의 `equalityFn` 인자: 소스에는 있지만 v9.8.2 문서에 없어서 근거로 쓰지 않았습니다.
- Zustand README의 "Transient updates" 절: R3F 소스의 JSDoc이 링크하는 글이지만 R3F 문서가 아니고 이번 질문의 범위 밖이라 근거로 쓰지 않았습니다.
