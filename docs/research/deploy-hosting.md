# 배포 호스팅 근거 자료

이슈 #64 의 PR 7(배포)을 설계하려고, 이미 정한 결정 "web(Next.js 16)은 Vercel 의 Hobby 플랜에, server(Fastify 5 + `@fastify/websocket`)는 Render 싱가포르 리전의 무료 플랜에 둔다" 아래에서 설정과 코드에 영향을 주는 사실을 모았습니다. 질문은 Render 10개(무료 web service 의 잠들기와 WebSocket, 한도, Blueprint, 미리보기, 파일 시스템, 무료 데이터 저장소), Vercel 10개(pnpm 모노레포 빌드, pnpm 11 과 Node 24, `output: "standalone"`, 환경 변수, Git 연동, Deployment Protection, Hobby 조건, `vercel.json`, 주소, Next.js 서버 코드가 함수로 도는 점), 그리고 WebSocket 업그레이드 요청의 `Origin` 검사 1개입니다. 이 문서는 사실만 정리하고 무엇을 고를지는 적지 않습니다. 각 절 끝의 "no_blank 에 미치는 영향"은 그 사실을 지금 저장소의 코드와 설정에 비추어 본 것입니다. 조사를 마친 같은 날, 배포를 #64 에서 빼서 로컬에서 실 서비스 수준을 갖춘 뒤로 미루고, 호스팅도 그때 다시 고르기로 했습니다. 그래서 이 문서는 후보 하나(Vercel 과 Render)에 대한 2026-12-02 의 기록이며, 배포할 때 다른 후보와 함께 다시 확인합니다.

2026-12-02 에 조사했습니다. Render 와 Vercel 의 공식 문서는 각 페이지가 함께 내주는 Markdown 판(주소 끝에 `.md`)을 내려받아 원문을 읽었고, Render 의 변경 기록(changelog), 가격 페이지, 상태 페이지, Vercel 의 이용 약관도 열었습니다. 라이브러리는 저장소에 설치된 `@fastify/websocket` 11.3.7, `ws` 8.23.0, `fastify` 5.12.8 의 README, 문서, 소스와, `next` 16.4.6 패키지에 들어 있는 문서(`node_modules/next/dist/docs/`)를 읽었고, Next.js 저장소의 PR 과 태그 비교는 GitHub API 로 확인했습니다. 브라우저 쪽 동작은 WHATWG WebSockets Standard 와 RFC 6455 로 확인했습니다. 실제로 배포하거나 대시보드를 열어 보지는 않았으므로, 대시보드의 화면 문구와 실제 동작은 문서가 적은 만큼만 적었습니다. 커뮤니티 포럼처럼 공식 문서가 아닌 곳에 기댄 내용은 "2차 자료"라고 밝혔고, 어디서도 확인하지 못한 것은 "확인하지 못했습니다"라고 적었습니다.

## 한눈에 보기

| 질문                                | 핵심 답                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Render 1. 잠들기와 WebSocket        | 15분 동안 들어오는 HTTP 요청도, 열린 연결로 들어오는 WebSocket 메시지도 없으면 잠듭니다(2026-02-24 부터). 서버가 보내는 메시지와 ping 은 세지 않는다고 읽히고, 브라우저가 돌려주는 pong 이 세어지는지는 확인하지 못했습니다. 깨는 데 약 1분.                                                                                |
| Render 2. 한도                      | 작업 공간마다 월 750 Free instance hours, Hobby 대역폭 5 GB, 빌드 500 pipeline minutes. 싱가포르를 막는 문장은 없고, 상태 페이지에 싱가포르의 무료 서비스가 나옵니다.                                                                                                                                                       |
| Render 3. WebSocket 수명            | 최대 시간과 고정 timeout 이 없고, 인스턴스가 바뀔 때(배포, 재시작, 점검) 닫힙니다. 종료 전에 `SIGTERM` 과 기본 30초를 줍니다.                                                                                                                                                                                               |
| Render 4. 런타임과 모노레포         | Docker 와 Node 런타임이 있고, 무료 플랜에서 어느 쪽을 막는 문장은 없습니다. Node 런타임의 pnpm 버전과 Corepack 은 문서에 없습니다. Node 는 `NODE_VERSION` 등으로 고르고, 상한 없는 범위는 최신 릴리스로 풀립니다.                                                                                                           |
| Render 5. 포트                      | `0.0.0.0` 에 묶어야 하고 `PORT` 기본값은 10000 입니다.                                                                                                                                                                                                                                                                      |
| Render 6. Blueprint                 | 무료 플랜에서 쓸 수 있습니다. 자동 배포는 `autoDeployTrigger: commit \| checksPass \| off`, CI 통과 뒤에만 배포는 `checksPass`. 대시보드에서 바꾼 값이 Blueprint 와 충돌하면 다음 동기화가 덮어씁니다. `plan`, `region` 을 빼면 유료 플랜과 oregon 이 됩니다.                                                               |
| Render 7. 헬스 체크 등              | 헬스 체크 경로, 무중단 배포, 커스텀 도메인(Hobby 2개 포함), `onrender.com` 주소가 모두 무료 web service 에 있습니다.                                                                                                                                                                                                        |
| Render 8. 미리보기                  | 서비스 하나짜리 pull request preview 는 무료에서 됩니다. 여러 서비스를 묶는 Preview Environments 는 Pro 이상입니다.                                                                                                                                                                                                         |
| Render 9. 파일 시스템               | 재배포, 재시작, 잠들기 때마다 사라집니다. persistent disk 는 유료 서비스만 붙일 수 있습니다.                                                                                                                                                                                                                                |
| Render 10. 무료 Postgres, Key Value | Postgres 는 1 GB, 만든 지 30일 뒤 만료되고 14일 유예 뒤 지워지며 백업이 없습니다. Key Value 는 25 MB 메모리이고 디스크에 저장하지 않아 재시작하면 데이터가 사라집니다.                                                                                                                                                      |
| Vercel 1. 모노레포 빌드             | Root Directory 를 `apps/web` 로 두어도 기본으로 밖의 파일에 접근하고, 설치는 루트 lockfile 로 패키지 관리자를 고릅니다. 기본 Build Command 는 `apps/web` 의 `build` 스크립트(`next build`)라 workspace 패키지를 먼저 빌드하지 않습니다.                                                                                     |
| Vercel 2. pnpm 11, Node 24          | 표에 pnpm 11 이 있지만, 버전은 lockfile(`9.0` → pnpm 9 또는 10)이나 Corepack(`ENABLE_EXPERIMENTAL_COREPACK=1` + `packageManager`)으로 정해집니다. Node 는 26.x(기본), 24.x, 22.x 이고 `engines` 가 프로젝트 설정보다 앞섭니다.                                                                                              |
| Vercel 3. Next.js 16, standalone    | Next.js 문서가 Vercel 을 검증된 adapter 로 적습니다. standalone 과 Vercel adapter 를 함께 쓰면 16.3 에서 빌드가 깨졌고, 고친 커밋이 16.4.6 에 들어 있습니다.                                                                                                                                                                |
| Vercel 4. 환경 변수                 | Production, Preview, Development 와 브랜치별 Preview 값이 있고, 바꾼 값은 새 배포에만 적용됩니다. `NEXT_PUBLIC_` 는 빌드 때 번들에 박힙니다.                                                                                                                                                                                |
| Vercel 5. Git 연동                  | main 에 병합하면 Production, 다른 브랜치와 PR 은 Preview. 문서가 부르는 이름은 Root Directory 설정의 **Skip deployment** 스위치(skip unaffected projects)와 Ignored Build Step 입니다.                                                                                                                                      |
| Vercel 6. Deployment Protection     | 새 프로젝트는 Standard Protection + Vercel Authentication 으로 시작해, Preview 는 접근 권한 있는 Vercel 계정이나 Shareable Link 가 있어야 열립니다. Production 도메인은 공개입니다.                                                                                                                                         |
| Vercel 7. Hobby 조건                | 약관상 "personal or non-commercial use" 만 허락합니다. 빌드 45분, 하루 배포 100번, 동시 빌드 1개, 함수 최대 300초 등.                                                                                                                                                                                                       |
| Vercel 8. `vercel.json`             | 빌드·설치 명령, Ignored Build Step, rewrites 등은 파일로 됩니다. Root Directory, Node.js 버전, 환경 변수, Deployment Protection, Production Branch 는 `vercel.json` 속성 목록에 없습니다.                                                                                                                                   |
| Vercel 9. 주소                      | 브랜치 주소는 `<project-name>-git-<branch-name>-<scope-slug>.vercel.app` 입니다. Hobby 도 프로젝트마다 커스텀 도메인 50개까지 붙입니다.                                                                                                                                                                                     |
| Vercel 10. 함수로 도는 서버 코드    | 요청은 함수 호출이고, 인스턴스를 재사용할 수는 있지만 메모리 상태를 믿으면 안 됩니다. 파일 시스템은 읽기 전용(`/tmp` 500 MB 만 쓰기). WebSocket 은 `@vercel/functions` 의 `upgradeWebSocket()` 으로 되지만 함수 최대 시간(Hobby 300초)에 끊깁니다. 외부 주소의 WebSocket 을 Rewrites 로 프록시하는지는 확인하지 못했습니다. |
| Origin 검사                         | `preValidation` 훅(또는 `onRequest`)에서 `request.headers.origin` 을 보고 `reply.code(403).send()` 하면 업그레이드 전에 HTTP 403 이 갑니다. `options.verifyClient` 도 되지만 `ws` 문서가 권하지 않습니다. 브라우저 스크립트는 상태 코드를 볼 수 없고 `error` 와 코드 1006 의 `close` 만 받습니다.                           |

## Render (무료 플랜, 싱가포르)

### 1. 무료 web service 가 잠드는 조건과 WebSocket

- 조건: 문서는 "Render spins down a Free web service that goes 15 minutes without receiving any inbound traffic. This includes both HTTP requests and WebSocket messages from existing connections." 라고 적습니다.
- 바뀐 때: 변경 기록 "Free web services now remain active while receiving WebSocket messages"(2026-02-24)는 잠들기 조건을 "An incoming HTTP request" 와 "An incoming WebSocket message from an existing connection" 둘 다 15분 동안 없을 때로 바꿨다고 적고, 그 전에는 HTTP 요청만 잠들기를 늦춰서 "a service could spin down even while actively receiving WebSocket traffic" 였다고 적습니다.
- 세는 방향: 두 글 모두 "inbound", "incoming" 만 적습니다. 서버가 보내는 메시지나 서버가 보내는 ping 이 잠들기를 늦춘다는 문장은 없습니다. 메시지 없이 연결이 열려 있기만 한 것도 세는 대상으로 적혀 있지 않습니다.
- pong: 서버가 ping 을 보내면 브라우저가 pong 을 돌려주므로, pong 은 들어오는 프레임입니다. 그런데 RFC 6455 는 데이터를 나르는 "messages" 와 Close, Ping, Pong 같은 "control frames" 를 나누어 부르고, Render 문서는 "WebSocket messages" 에 control frame 이 들어가는지 적지 않습니다. 그래서 들어오는 pong 이 잠들기를 늦추는지는 확인하지 못했습니다.
- 헬스 체크: Render 는 몇 초마다 헬스 체크를 보내지만(아래 7번), 그것이 들어오는 트래픽으로 세어지는지는 문서에 없어서 확인하지 못했습니다.
- 깨어나기: "A Free web service spins back up whenever it next receives an HTTP request or new WebSocket connection. This process takes about one minute. Render displays a loading page to connecting browsers while a service is spinning up." 새 WebSocket 연결 요청도 서비스를 깨웁니다. 다만 깨어나는 동안 들어온 업그레이드 요청이 기다렸다가 이어지는지, 오류를 받는지는 문서에 없어서 확인하지 못했습니다. 잠든 동안 `/robots.txt` 요청은 Render 가 대신 "disallow all" 로 답하고 서비스를 깨우지 않습니다.
- 잠들 때 열린 연결: WebSocket 문서는 연결이 "Until the connected instance shuts down" 유지된다고 적습니다. 잠들 때 연결이 닫힌다는 문장은 직접 찾지 못했지만, 위 변경 기록의 "spin down even while actively receiving WebSocket traffic" 과 함께 읽으면 잠들기는 인스턴스를 멈추고 연결도 함께 끝나는 것으로 보입니다(추론입니다).
- 잠들 때 로컬 파일 시스템의 변경도 사라집니다(9번).

no_blank 에 미치는 영향: 입장한 사람이 걸으면 `moved` 메시지가 들어오므로 그동안은 잠들지 않습니다. 하지만 관중만 보고 있거나, 입장한 사람이 서 있거나 자리 비움이면 클라이언트가 보내는 메시지가 없고 30초마다의 pong 만 들어오는데, pong 이 세어지는지는 확인하지 못했습니다. 홈 상태는 프로세스 메모리에만 있으므로 잠들면 홈이 빈 상태로 다시 시작합니다.

### 2. 무료 플랜의 한도, 멈추거나 지우는 조건, 싱가포르 리전

- 인스턴스 시간: "Render grants 750 Free instance hours to each workspace per calendar month". 잠든 서비스는 시간을 쓰지 않고, 다 쓰면 "Render suspends all of your Free web services until the start of the next month" 이며, 매달 750 으로 돌아가고 남은 시간은 넘어가지 않습니다.
- 대역폭: 무료 web service 도 작업 공간의 outbound bandwidth 에 들어갑니다. Hobby 작업 공간은 월 5 GB 를 포함하고 넘으면 GB 당 $0.15 입니다. 결제 수단을 등록하지 않았으면 대신 "Render instead suspends all of your Free services for the remainder of the month" 입니다.
- 빌드: Hobby 는 표준 build pipeline 월 500분(넘으면 1,000분당 $5)입니다. 결제 수단이 없거나 지출 한도에 닿으면 그달 남은 동안 새 빌드를 막고, 서비스는 기존 빌드로 계속 돕니다. 명령별 시간 제한은 Build Command 120분, Start Command 15분입니다.
- 그 밖에 멈추는 조건: 공용 인터넷으로 "an uncommonly high volume of traffic" 을 보내는 무료 web service 는 멈출 수 있고, 유료 플랜으로 옮기면 되살아납니다. "Render might restart a Free web service at any time." 오래 쓰지 않은 무료 web service 를 지운다는 문장은 찾지 못했습니다(지워지는 기한은 무료 Postgres 에만 있습니다, 10번).
- 작업 공간: Hobby 작업 공간은 구성원 한 명, 서비스 25개까지입니다.
- 싱가포르: 리전 목록은 Oregon, Ohio, Virginia, Frankfurt, Singapore 이고, Blueprint 의 `region` 값에도 `singapore` 가 있습니다. 무료 플랜의 리전을 제한한다는 문장은 어느 문서에도 없었습니다. Render 상태 페이지의 2026-04-08 사고 기록에 "We have temporarily disabled free services in Singapore." 가 있어, 싱가포르에서 무료 서비스가 돈다는 것을 알 수 있습니다. 리전은 만든 뒤 바꿀 수 없고, 바꾸려면 새 서비스를 만들어야 합니다.

no_blank 에 미치는 영향: 서버 하나를 한 달 내내 깨어 있게 해도 31일은 744시간이라 750시간 안입니다. 다만 아래 8번의 미리보기 인스턴스가 같은 750시간을 쓰는지는 문서에 적혀 있지 않습니다. 서버가 WebSocket 으로 내보내는 메시지는 5 GB 대역폭에 들어갑니다(3번).

### 3. WebSocket 연결의 수명

- 최대 시간: "Render does not enforce a maximum duration for WebSocket connections." FAQ 는 연결이 "Until the connected instance shuts down" 유지되며 "Render doesn't impose a fixed timeout for WebSocket connections, but they close automatically when the instance is replaced (for example, during a deploy)." 라고 적습니다. 유휴 연결 제한은 문서에 언급이 없습니다.
- 끊기는 원인으로 "instance shutdowns, network issues, platform maintenance" 를 듭니다.
- 인스턴스 종료: Render 는 인스턴스를 내릴 때 `SIGTERM` 을 보내고 기본 30초를 기다린 뒤 `SIGKILL` 합니다. 이 shutdown delay 는 `maxShutdownDelaySeconds` 로 300초까지 늘릴 수 있고, 그 사이에 열린 WebSocket 을 정리하라고 권합니다.
- 배포 중 순서(zero-downtime deploys): 새 인스턴스가 뜨는 동안 기존 인스턴스가 모든 트래픽을 받고, 새 인스턴스가 준비되면 새 트래픽을 새 인스턴스로 보낸 뒤 "After 60 seconds, Render sends a SIGTERM signal to your app's process on the original instance." 입니다. 재시작(Restart service)도 새 인스턴스를 만들어 바꾸는 배포의 한 형태입니다.
- 권하는 것: 서버와 클라이언트가 ping/pong 으로 서로 살아 있는지 확인하고, 클라이언트는 지수 백오프로 다시 연결하라고 합니다. 다시 연결한 클라이언트가 같은 인스턴스에 붙는다는 보장은 없습니다.
- 주소: 공용 인터넷에서는 `wss` 를 써야 하고, `ws` 로 연결하면 Render 가 HTTPS 로 보내는 301 을 받아 대부분의 클라이언트가 실패한다고 적습니다. 공용 트래픽은 모두 한 포트(기본 10000)로 들어오고, WebSocket 도 같은 포트로 업그레이드됩니다.
- 연결 수 제한은 없고, 서버가 내보내는 메시지만 outbound bandwidth 로 셉니다.

no_blank 에 미치는 영향: 배포나 재시작 때마다 홈이 새 프로세스의 빈 상태로 시작하고, 전환 뒤 약 60초(와 shutdown delay) 동안은 기존 연결이 옛 인스턴스에, 새 연결이 새 인스턴스에 붙어 홈 상태가 둘로 나뉩니다. 서버의 30초 ping 과 pong 이 없을 때 끊는 지금의 코드(`apps/server/src/routes/home.ts`)는 문서가 권하는 방식과 같습니다. `NEXT_PUBLIC_API_URL` 은 `https://` 로 시작해야 브라우저가 `wss` 로 연결합니다.

### 4. Docker 런타임과 Node 런타임, pnpm 과 Node 버전, 모노레포

- Docker: Language 를 Docker 로 고르고 Dockerfile Path 를 적으면, 배포마다 BuildKit 으로 이미지를 만듭니다. 빌드 명령은 따로 둘 수 없고, `CMD` 대신 쓸 Docker Command 만 바꿀 수 있습니다. 다단계 빌드와 `.dockerignore` 를 지원합니다. 대시보드에서 넣은 환경 변수는 빌드 인자(build argument)로도 넘어가고 실행 때 환경 변수로도 들어갑니다.
- Docker 와 Root Directory: "Docker-based services can't access files in your repo outside their root directory." Blueprint 의 `dockerfilePath` 와 `dockerContext` 는 `rootDir` 기준의 상대 경로입니다.
- 무료 플랜과 런타임: 무료 플랜 문서는 무료 web service 의 런타임을 제한하지 않고, 처음 배포하기 안내도 무료 플랜과 Docker 런타임을 함께 설명합니다. 무료 플랜에서 Docker 를 쓸 수 있다는 직접 문장은 찾지 못했지만, 막는 문장도 없었습니다.
- Node 런타임의 도구: `node`, `npm`, `pnpm`, `yarn`, `bun` 이 미리 깔려 있습니다. 미리 깔린 pnpm 의 버전, `packageManager` 필드나 Corepack 을 따르는지는 Render 문서에 없어서 확인하지 못했습니다. `SKIP_INSTALL_DEPS` 는 "Set this to `true` to skip running `yarn`/`npm install` during build." 라고만 적혀 있습니다.
- 2차 자료: Render 의 기능 요청 게시판 "Support corepack"(2023-07-06, 6표, Render 팀의 답 없음)에서 글쓴이는 `SKIP_INSTALL_DEPS=true` 와 Build Command `corepack enable; pnpm install; pnpm build;` 로 해결했다고 적었습니다.
- pnpm 자신의 동작(pnpm 공식 문서): pnpm 10 의 `managePackageManagerVersions` 는 기본 `true` 이고 "pnpm will automatically download and run the version of pnpm specified in the `packageManager` field" 입니다. 최신 문서의 `pmOnFail` 도 기본값 `download` 가 같은 동작입니다. 그러므로 Render 에 깔린 pnpm 이 이 설정을 아는 버전이면 11.28.12 로 바꿔 실행할 것으로 보이지만, Render 의 pnpm 버전을 몰라 확인하지 못했습니다.
- Node 버전: 2026-10-21 이후 만든 서비스의 기본값은 24.22.1 입니다. 고르는 방법은 앞선 순서대로 `NODE_VERSION` 환경 변수, 저장소 루트의 `.node-version`, `.nvmrc`, `package.json` 의 `engines` 입니다. 문서는 "Always include an upper bound in your version range." 라고 하고, 상한이 없는 범위(예: `>=20`)는 "always resolves to the `latest` release" 라고 적습니다.
- Root Directory: 정하면 그 아래 파일이 바뀔 때만 자동 배포하고, Build Command, Start Command, Dockerfile 경로, Docker 빌드 문맥이 그 디렉터리 기준이 됩니다. Node 같은 native runtime 은 Root Directory 밖의 파일을 읽을 수 있지만, 밖의 변경은 자동 배포를 일으키지 않습니다.
- Build Filters: `paths`(포함)와 `ignoredPaths`(무시)를 glob 으로 적고, 늘 저장소 루트 기준입니다. 포함 경로를 하나라도 적으면 나머지는 저절로 무시하고, 무시가 포함보다 앞섭니다. 수동 배포와 설정 변경 배포에는 적용되지 않고, Blueprint 파일의 변경은 필터와 상관없이 늘 처리됩니다.

no_blank 에 미치는 영향: `apps/server/Dockerfile` 은 저장소 루트를 빌드 문맥으로 `COPY . .` 하므로, Docker 로 쓰면 `rootDir` 을 `apps/server` 로 좁힐 수 없고, 서버와 상관없는 파일의 변경은 Build Filters 로만 거를 수 있습니다. 루트의 `engines` 는 `>=24.13.1` 로 상한이 없어서, Node 런타임에서 다른 방법으로 정하지 않으면 위 규칙대로 최신 릴리스로 풀립니다.

### 5. `PORT` 와 받는 주소

- "Your web service must bind to a port on host `0.0.0.0` to receive HTTP requests from the public internet. The default expected port is 10000 (you can configure this)."
- "The default value of `PORT` is `10000` for all Render web services." 이 값은 대시보드에서 바꿀 수 있고, 다른 포트에 묶어도 "Render is usually able to detect and use it" 이며, 찾지 못하면 배포가 실패합니다. 18012, 18013, 19099 는 Render 가 쓰는 포트라 묶을 수 없습니다.
- 기본 환경 변수 문서는 `PORT` 를 "Optional environment variables"(사용자가 정해 바꿀 수 있는 값)에 두고 "The default port is `10000`." 이라고 적습니다. Docker 서비스에는 모든 런타임 공통 변수 말고 더 넣는 변수가 없다고 적습니다.
- Fastify 안내: "Fastify's `.listen` method default binding uses `localhost` (`127.0.0.1`), whereas Render requires `0.0.0.0`."
- Render 의 부하 분산기가 TLS 를 끝내고 HTTP 로 서비스에 넘기며, HTTP 요청은 먼저 HTTPS 로 돌려보냅니다.

no_blank 에 미치는 영향: `apps/server/src/env.ts` 는 `HOST` 가 없으면 `localhost` 를 쓰므로, Node 런타임에서는 `HOST=0.0.0.0` 을 넣어야 공용 요청을 받습니다. Docker 이미지는 이미 `HOST=0.0.0.0`, `PORT=4000` 을 넣지만, Render 가 Docker 컨테이너에 `PORT=10000` 을 덮어 넣는지는 문서로 확인하지 못했습니다(4000 에 묶어도 "usually" 찾아낸다고만 적혀 있습니다).

### 6. Blueprint (`render.yaml`)

web service 의 필드(Blueprint YAML Reference):

| 필드                      | 내용                                                                                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                    | `web` (필수, 만든 뒤 바꿀 수 없음)                                                                                                                                                  |
| `runtime`                 | `node`, `docker`, `image` 등 (필수, 만든 뒤 바꿀 수 있음). 옛 필드 `env` 를 대신합니다.                                                                                             |
| `plan`                    | `free`, `0.5c-512mb`, `1c-2g` 등. 빼면 새 web service 는 `0.5c-512mb`(유료), 기존 서비스는 지금 값 유지                                                                             |
| `region`                  | `oregon`(기본), `ohio`, `virginia`, `frankfurt`, `singapore`. 만든 뒤 바꿀 수 없음                                                                                                  |
| `rootDir`                 | 저장소 안의 서비스 루트. 밖의 변경은 빌드를 일으키지 않음. 빼면 저장소 루트                                                                                                         |
| `buildCommand`            | Docker 가 아닌 서비스에 필수                                                                                                                                                        |
| `startCommand`            | 대부분의 서비스에 필수                                                                                                                                                              |
| `dockerfilePath`          | `rootDir` 기준 경로. 빼면 `./Dockerfile`                                                                                                                                            |
| `dockerContext`           | `rootDir` 기준 경로. 빼면 `rootDir`                                                                                                                                                 |
| `dockerCommand`           | 빼면 Dockerfile 의 `CMD`                                                                                                                                                            |
| `healthCheckPath`         | web service 만. `/` 로 시작                                                                                                                                                         |
| `envVars`                 | `value`, `generateValue: true`, `sync: false`(대시보드에서 값 입력), `fromService`, `fromDatabase`, `fromGroup`                                                                     |
| `buildFilter`             | `paths`, `ignoredPaths`. 동기화하면 기존 설정을 통째로 바꾸고, 빼면 빈 목록으로 바꿈                                                                                                |
| `autoDeployTrigger`       | `commit`(커밋마다), `checksPass`(연결된 브랜치의 CI 검사가 통과할 때만), `off`. 빼면 새 서비스는 `commit`, 기존 서비스는 지금 값 유지. 미리 만든 이미지를 받는 서비스에는 효과 없음 |
| `autoDeploy`              | 옛 필드. `true` 는 `commit`, `false` 는 `off` 와 같고, 둘 다 있으면 `autoDeployTrigger` 가 이김                                                                                     |
| `maxShutdownDelaySeconds` | 1~300, 기본 30                                                                                                                                                                      |
| `previews.generation`     | 서비스 안에 두면 pull request preview 의 `manual` 또는 `automatic`. 빼면 꺼짐. 루트에 두는 `previews.generation` 은 Preview Environments 용                                         |
| `domains`                 | 커스텀 도메인 목록. `onrender.com` 주소는 늘 남음                                                                                                                                   |

- `checksPass` 의 뜻(배포 문서의 "After CI Checks Pass"): 새 커밋의 CI 검사가 끝나기를 기다렸다가 모두 통과하면 배포합니다. GitHub 검사는 결론이 `success`, `neutral`, `skipped` 이면 통과로 보고, 검사가 하나도 없거나 하나라도 실패하면 배포하지 않습니다. GitHub Actions 와 GitHub Checks API 를 쓰는 도구의 결과를 읽습니다. 변경 기록(2025-06-24)은 그 밖의 결론은 계속 실패로 센다고 적습니다.
- 무료 플랜에서: 가격 페이지의 작업 공간 기능 표에 "Infrastructure as code (... render.yaml blueprint)" 가 Hobby 에도 있고, Blueprint 문서 첫 예시가 `plan: free` 인 web service 입니다.
- 대시보드와의 관계: Blueprint 는 "the single source of truth" 이고, Blueprint 를 고쳐 연결된 브랜치에 push 하면 영향을 받는 서비스를 다시 배포합니다(Blueprint 설정의 Auto Sync 를 No 로 두면 Manual sync 로만). 대시보드나 CLI 로 바꾼 값이 Blueprint 와 충돌하면 "the next Blueprint sync overwrites them" 입니다. 대시보드에서 지운 자원은 다음 동기화 때 다시 만들어지고, Blueprint 에서 정의를 빼도 자원은 지워지지 않습니다.
- 환경 변수: Blueprint 에 없는 기존 환경 변수는 지우지 않고 남깁니다. `sync: false` 값은 서비스를 처음 만들 때만 받으므로, 이미 Blueprint 가 관리하는 서비스에 비밀 값을 더하려면 대시보드에서 직접 넣어야 합니다.
- 기존 서비스를 Blueprint 에 넣을 때는 대시보드의 현재 설정을 모두 적어야 하고, 빠진 필드는 기본값으로 바뀝니다.
- 파일 위치: 기본은 저장소 루트의 `render.yaml` 이고, 다른 경로도 쓸 수 있습니다(변경 기록 2026-02-09). Render CLI 2.7.0 이상과 API 로 파일을 검증할 수 있습니다.

no_blank 에 미치는 영향: `plan: free` 와 `region: singapore` 를 빼면 유료 플랜과 oregon 으로 만들어집니다. CI(`.github/workflows/ci.yml`)는 main 에 push 할 때도 `Code checks` 와 `Docker smoke test` 를 돌리므로 `checksPass` 가 읽을 검사가 있습니다. 같은 파일의 `concurrency` 가 `cancel-in-progress: true` 라서, 연달아 push 해 취소된 실행의 결론(`cancelled`)은 통과 목록에 없어 그 커밋은 배포되지 않습니다.

### 7. 헬스 체크, 무중단 배포, 커스텀 도메인, `onrender.com` 주소

- 헬스 체크: 기본은 열린 포트로의 TCP 검사이고, web service 는 HTTP 검사 경로를 정할 수 있습니다. 5초 안에 2xx 나 3xx 면 건강합니다. 새 배포는 새 인스턴스가 모두 통과해야 트래픽을 받고, 15분 안에 통과하지 못하면 배포를 취소합니다. 도는 인스턴스가 15초 동안 연달아 실패하면 트래픽을 끊고, 60초면 재시작합니다. 가격 표의 "Health checks" 는 Hobby 에도 있고, 무료 플랜 문서의 지원하지 않는 기능 목록에는 없습니다.
- 무중단 배포: "All service types redeploy with zero downtime, unless they attach a persistent disk." 가격 표의 "Zero-downtime deploys" 도 Hobby 에 있습니다. 무료 web service 는 persistent disk 를 붙일 수 없습니다(9번).
- 커스텀 도메인: 무료 web service 가 지원하는 기능으로 "Custom domains", "Managed TLS certificates" 를 적습니다. Hobby 작업 공간은 2개를 포함하고, 넘으면 도메인마다 월 $0.25 입니다.
- `onrender.com`: "Every Render web service gets a unique `onrender.com` subdomain", 그 주소에 서비스 이름이 들어갑니다(예: `svelte.onrender.com`). 커스텀 도메인이 하나 이상 있어야 이 주소를 끌 수 있습니다.
- 되돌리기(rollback)는 무료 web service 에서 직전 두 배포까지만 됩니다.

no_blank 에 미치는 영향: 서버의 `GET /api/health` 를 헬스 체크 경로로 쓸 수 있습니다. 무중단 배포여도 메모리의 홈 상태는 새 인스턴스로 옮겨지지 않습니다(3번).

### 8. 서비스 미리보기

- service previews 는 무료 web service 가 지원하는 기능으로 적혀 있고, Hobby 작업 공간에는 "Single-service previews" 가 있습니다. 여러 서비스와 데이터 저장소를 함께 복제하는 Preview Environments 는 "require a Pro workspace plan or higher" 입니다.
- pull request preview 는 켜야 생깁니다. Manual 이면 PR 에 `render-preview` 라벨을 달거나 PR 제목에 `[render preview]` 를 넣은 것만, Automatic 이면 연결된 브랜치로의 모든 PR 마다 만듭니다. Automatic 에서 `[skip preview]` 등을 제목에 넣으면 건너뜁니다.
- 미리보기는 자기 `onrender.com` 주소를 가진 따로 된 인스턴스이고, 처음 만들 때 기본 서비스의 설정과 환경 변수를 복사합니다. 그 뒤 기본 서비스를 바꿔도 미리보기에 반영되지 않습니다. `IS_PULL_REQUEST` 가 `true` 이고, PR 을 병합하거나 닫으면 지워집니다. GitHub 에는 deployment 로 나타납니다.
- 요금은 "billed at the same rate as your base service" 입니다. 무료 web service 의 미리보기가 750 Free instance hours 를 함께 쓰는지는 적혀 있지 않습니다.
- Root Directory 와 Build Filters 가 무시하는 파일만 바꾼 PR 에는 미리보기를 만들지 않습니다.

no_blank 에 미치는 영향: 미리보기 서버는 다른 주소이므로, Vercel 의 Preview Deployment 가 그 서버에 붙으려면 Preview 쪽 `NEXT_PUBLIC_API_URL` 이 그 주소여야 합니다. 홈 상태는 인스턴스마다 따로이므로 미리보기 서버의 홈은 운영 서버의 홈과 섞이지 않습니다.

### 9. 파일 시스템과 persistent disk

- "Free web services have an ephemeral filesystem. ... any changes to your web service's filesystem ... are lost every time the service redeploys, restarts, or spins down."
- "Paid services can preserve local filesystem changes by attaching a persistent disk, but Free web services cannot." persistent disk 문서도 "paid Render web service" 에만 붙인다고 적습니다. 디스크를 붙이면 무중단 배포와 여러 인스턴스로 늘리기를 쓸 수 없습니다.

no_blank 에 미치는 영향: 지금 서버는 파일에 쓰지 않으므로 직접 걸리는 것은 없고, 메모리의 홈 상태는 재배포, 재시작, 잠들기 때마다 사라집니다.

### 10. 무료 Postgres 와 Key Value

- 무료 Postgres: 작업 공간마다 하나, 저장 용량 1 GB 고정, 메모리 256 MB, 연결 100개입니다. "Free Render Postgres databases expire 30 days after creation." 만료되면 접근할 수 없고, 14일 유예 안에 유료로 바꾸지 않으면 "Render deletes the database (along with all of its data)." 입니다. 백업은 "don't support any form of backups", 관리형 connection pooling 도 없고, 언제든 점검하거나 재시작할 수 있습니다. 변경 기록(2024-05-20)은 만료 기간을 90일에서 30일로 줄였다고 적습니다.
- 무료 Key Value: 작업 공간마다 하나, 메모리 25 MB, 연결 50개입니다. "Free Key Value instances do not continually persist their state to disk", 그래서 재시작하면 데이터가 모두 사라지고, 언제든 재시작할 수 있으며, 유료로 올리는 과정에서도 데이터가 사라집니다. Blueprint 의 `persistenceMode` 는 무료 인스턴스에서 `off` 입니다. Key Value 의 만료 기간은 문서에 없습니다.

no_blank 에 미치는 영향: 계정과 팔로우처럼 남아야 할 데이터를 무료 Postgres 에 두면 30일 뒤 만료되고 44일 뒤 지워집니다. 무료 Key Value 는 재시작에 데이터가 사라지므로 홈 상태를 옮겨 두어도 오래 남는다고 볼 수 없습니다.

## Vercel (Hobby 플랜)

### 1. 모노레포에서 Root Directory 를 `apps/web` 로 둘 때의 설치와 빌드

- 프로젝트 만들기: 모노레포에서 배포할 디렉터리마다 프로젝트를 하나씩 만들고, 각 프로젝트의 Root Directory 를 그 디렉터리로 정합니다. Hobby 는 Git 저장소 하나에 프로젝트 25개까지 연결합니다.
- Root Directory 밖의 파일: "By default, your build can access files outside of that directory, and your commands can use `..` to move up a level." 설정 이름은 Root Directory 절의 **Include files outside the root directory in the Build Step** 이고(모노레포 FAQ 는 "Include source files outside of the Root Directory in the Build Step" 이라고 적습니다), 2020-08-27 23:50 UTC 뒤에 만든 프로젝트는 기본으로 켜져 있습니다. 끄면 빌드가 그 디렉터리 밖의 파일에 접근할 수 없습니다.
- 설치: Vercel 은 저장소 루트의 lockfile 로 패키지 관리자를 찾고("We automatically detect your package manager using the lockfile at the repository root"), Install Command 의 기본값은 감지한 패키지 관리자의 `pnpm install` 입니다. 설치 위치는 Root Directory 이고, devDependencies 도 설치합니다. pnpm 쪽에서는 `recursiveInstall` 이 기본 `true` 라서, workspace 안의 하위 디렉터리에서 `pnpm install` 을 해도 `pnpm install -r` 처럼 모든 workspace 패키지를 설치합니다(pnpm 문서).
- 빌드: Next.js 프로젝트의 Build Command 는 `package.json` 의 `build` 스크립트를 쓰고, 없으면 `next build` 입니다.
- 걸러 설치하기: 문서의 예는 `apps/web/vercel.json` 에 `"installCommand": "pnpm install --filter web..."` 를 두는 것입니다.
- 먼저 빌드해야 할 workspace 패키지: Vercel 문서가 보여 주는 방법은 Turborepo 의 것입니다. Build Command 를 `turbo run build` 나 `cd ../.. && turbo run build --filter=web` 로 두고, Root Directory 는 앱의 위치(예: `apps/web`), Ignored Build Step 은 `npx turbo-ignore --fallback=HEAD^1` 입니다. Turborepo 없이 pnpm 만으로 workspace 의존성을 먼저 빌드하는 방법을 설명한 Vercel 문서는 찾지 못했습니다. KB 의 빌드 명령 안내는 "Give each monorepo app its own command" 라고만 적습니다.

no_blank 에 미치는 영향: 기본 Build Command 는 `apps/web` 의 `next build` 이므로 `@no-blank/shared` 의 `dist` 를 만들지 않습니다. 저장소가 쓰는 `pnpm --filter "@no-blank/web..." build` 로 빌드하려면 Build Command 를 바꿔야 하고, 그 명령은 Root Directory 에서 실행되므로 workspace 루트로 올라가는 경로나 pnpm 의 workspace 인식에 기대야 합니다.

### 2. pnpm 11 과 Node 24

- 지원 목록: 패키지 관리자 표의 pnpm "Supported Versions" 는 6, 7, 8, 9, 10, 11, 12 입니다.
- 버전을 고르는 규칙: "the specific version of that package manager is determined by the version information in the lock file or associated configuration files." 표는 `lockfileVersion` 이 `9.0` 이면 pnpm 9 또는 10("Newer projects will prefer 10"), `7.0` 이면 9, `6.0/6.1` 이면 8, `5.4` 이면 7 이고, pnpm 11 에 대응하는 줄은 없습니다. Install Command 를 `pnpm install` 로 바꿔도 버전은 lockfile 로 고릅니다.
- Corepack: "If you are using Corepack, Vercel will use the package manager specified in the `package.json` file's `packageManager` field instead." 켜는 방법은 환경 변수 `ENABLE_EXPERIMENTAL_COREPACK=1` 과 저장소 루트 `package.json` 의 `packageManager` 입니다. "To pin pnpm or Yarn, use Corepack." 문서는 Corepack 이 Node.js 에서 실험적이라고 경고합니다. 변경 기록(2024-10-30)은 Corepack 을 켠 모노레포에서 루트의 `packageManager` 를 모든 패키지에 적용하고, lockfile 과 Corepack 버전이 맞지 않으면 분명한 오류를 낸다고 적습니다.
- pnpm 자신의 동작: pnpm 10 은 `managePackageManagerVersions` 가 기본 `true` 라서 `packageManager` 에 적힌 버전을 받아 실행합니다(pnpm 문서). Vercel 이 lockfile 로 pnpm 10 을 고른 뒤 이 동작으로 11.28.12 로 바뀌는지는 배포해 보지 않아 확인하지 못했습니다.
- 2차 자료: Vercel 커뮤니티의 "pnpm v11 support"(2026-05-11~06-12, Vercel 직원의 답 없음)에서는 예전 프로젝트가 pnpm 9 로 설치하다 실패했고, `ENABLE_EXPERIMENTAL_COREPACK=1` 로 해결한 사람과, 하위 패키지가 pnpm 10 을 적어 둔 모노레포에서 여전히 실패한 사람이 있습니다.
- Node: 쓸 수 있는 버전은 "26.x (default)", "24.x", "22.x" 이고 major 버전만 고릅니다. Project Settings 의 Build and Deployment 에 있는 Node.js Version 으로 정하고, `package.json` 의 `engines.node` 가 있으면 그것이 프로젝트 설정보다 앞섭니다. 문서의 표는 `26.x`, `^26.0.0`, `>=22.0.0` 을 "latest 26.x", `24.x`, `^24.0.0` 을 "latest 24.x" 로 적습니다.

no_blank 에 미치는 영향: lockfile 이 `lockfileVersion: '9.0'` 이므로 Corepack 을 켜지 않으면 Vercel 은 pnpm 9 나 10 으로 시작합니다. 루트의 `engines` 는 `>=24.13.1` 로 하한만 있어서, 표의 `>=22.0.0` 과 같은 규칙이면 Node 26.x 로 빌드됩니다.

### 3. Next.js 16 과 `output: "standalone"`

- 지원: 저장소에 설치된 Next.js 16.4.6 의 배포 문서는 Vercel 을 "Verified Adapters"(Deployment Adapter API 위에서 Next.js 호환성 테스트를 모두 도는 adapter)에 넣습니다. Vercel 의 Next.js 문서는 "As of Next.js 16, PPR is no longer experimental" 이라며 `cacheComponents` 로 켜는 방법을 설명합니다.
- standalone: Vercel 문서에는 `output: "standalone"` 에 관한 문장이 없습니다. Next.js PR #97287 "Emit whole-app server NFTs when `output: 'standalone'` is used with an adapter"(2026-08-14 병합)는 16.3.0 부터 adapter 와 standalone 을 함께 쓰면 `next build` 가 `ENOENT: ... next-server.js.nft.json` 으로 멈췄고, "This breaks every Vercel deployment of a standalone-configured app on 16.3 (the builder injects its adapter via `NEXT_ADAPTER_PATH` under the `NEXT_ENABLE_ADAPTER` rollout)" 이라고 적습니다. 같은 글은 빌드가 adapter 마무리와 standalone 마무리를 차례로 실행한다고 적으므로, Vercel 빌드에서도 standalone 출력은 만들어집니다. GitHub 의 태그 비교로 이 PR 의 병합 커밋(`c7b87c2`)이 `v16.4.6` 에 들어 있음을 확인했습니다.
- Vercel 이 배포에 standalone 출력을 쓰는지, adapter 의 출력만 쓰는지는 Vercel 문서에 없어 확인하지 못했습니다.
- 2차 자료: Vercel 커뮤니티 글(2026-08-21)에 16.3.1 과 standalone 으로 Preview 빌드가 같은 `ENOENT` 로 실패했다는 보고가 있고, 답은 없습니다.

no_blank 에 미치는 영향: `apps/web` 은 Next.js 16.4.6 이라 위 오류를 고친 커밋을 포함하고, `cacheComponents: true` 를 이미 씁니다. `output: "standalone"` 과 `outputFileTracingRoot` 는 Docker 이미지(`apps/web/Dockerfile`)가 쓰는 설정입니다.

### 4. 환경 변수

- 환경: 변수마다 Production, Preview, Development 중 하나 이상을 고릅니다(Custom Environments 는 Pro 와 Enterprise). Preview 변수는 Production Branch 가 아닌 모든 브랜치에 적용되고, 특정 브랜치에만 값을 줄 수 있으며 "Any branch-specific variables will override other preview environment variables with the same name." 입니다.
- 바꾼 값: "Any change you make to environment variables are not applied to previous deployments, they only apply to new deployments." 문제 해결 표도 대시보드에서 바꿔도 효과가 없으면 Redeploy 하라고 합니다.
- `NEXT_PUBLIC_`: Vercel 문서는 "Next.js inlines `NEXT_PUBLIC_` variables into the client bundle at build time. Dynamic lookups such as `process.env[name]` aren't inlined." 라고 적습니다. Next.js 16.4.6 문서도 이 값들은 `next build` 때 번들에 박히고, 빌드 뒤에는 "will be frozen with the value evaluated at build time" 이라고 적습니다.
- 첫 배포: 새 프로젝트의 첫 배포는 늘 Production 이고 Production 변수로 빌드합니다. Preview 를 Production 으로 올리면(Promote to Production) Production 변수로 다시 빌드합니다.
- 그 밖에: 변수는 Config(읽을 수 있음)와 Secret(저장 뒤 쓰기만)으로 나뉘고, 배포 하나의 변수 합계는 64 KB 입니다. Vercel 은 `NEXT_PUBLIC_VERCEL_ENV`, `NEXT_PUBLIC_VERCEL_BRANCH_URL` 같은 시스템 변수도 넣어 줍니다.

no_blank 에 미치는 영향: 서버 주소(`NEXT_PUBLIC_API_URL`)를 바꾸면 다시 빌드해야 브라우저에 반영됩니다. Preview 와 Production 에 다른 서버를 쓰려면 Preview 값(또는 브랜치별 값)을 따로 넣어야 합니다.

### 5. Git 연동과 바뀌지 않은 프로젝트 건너뛰기

- 배포: Production Branch(새 프로젝트는 `main` 이 있으면 `main`)에 병합하거나 push 하면 Production 배포를 만들고, 다른 브랜치에 push 하거나 PR 을 만들면 Preview 배포를 만듭니다. Production Branch 는 Project Settings 의 Environments 에서 바꿉니다.
- skip unaffected projects: 문서는 프로젝트가 바뀐 것으로 보는 조건을 "The project source code has changed", "Any of the project's internal dependencies have changed", "A change to a package manager lockfile has occurred, that only impacts the dependencies of the project" 로 적고, 바뀌지 않은 프로젝트는 빌드를 건너뜁니다. 설정은 Build and Deployment 의 Root Directory 절에 있는 **Skip deployment** 스위치입니다. 대시보드에 실제로 보이는 전체 문구는 열어 보지 못해 확인하지 못했습니다.
- 그 조건: GitHub 저장소만, npm·yarn·pnpm·Bun workspaces 여야 하고 패키지가 `pnpm-workspace.yaml` 에 들어 있어야 하며, 패키지마다 `name` 이 달라야 하고, 패키지 사이 의존을 각 `package.json` 에 적어야 합니다. "Changes that are not a part of the workspace definition will be considered global changes and deploy all applications in the repository." 이 기능은 동시 빌드 칸을 쓰지 않습니다.
- Ignored Build Step: Build and Deployment 설정에서 Automatic, Only build production, Only build pre-production, Only build if there are changes, Only build if there are changes in a folder, Don't build anything, Bash·Node 스크립트, Custom 중에서 고르고, 명령은 Root Directory 에서 실행됩니다. 종료 코드 1 이면 빌드하고 0 이면 배포를 `CANCELED` 로 끝냅니다. 이렇게 취소한 빌드도 배포 횟수(Hobby 하루 100번)와 동시 빌드 칸을 씁니다. `vercel.json` 의 `ignoreCommand` 가 이 설정을 덮어씁니다.
- 자동 배포 끄기: `vercel.json` 의 `git.deploymentEnabled` 로 브랜치별로 끌 수 있습니다.
- 저장소 조건: Hobby 는 GitHub 조직의 비공개 저장소를 배포할 수 없습니다. 공개 저장소를 fork 한 곳에서 온 PR 은 배포 전에 승인이 필요합니다.

no_blank 에 미치는 영향: `apps/web` 은 쓰는 workspace 패키지(`@no-blank/gym`, `room-rules`, `room-scene`, `shared`)를 `package.json` 에 적고 있어 조건을 맞춥니다. 다만 `apps/*`, `packages/*` 밖의 파일(`docs/`, `.github/` 등)만 바꿔도 "global changes" 로 web 을 빌드합니다. 저장소는 개인 계정의 공개 저장소라 조직 제한에 걸리지 않습니다.

### 6. Deployment Protection

- 기본값: "New projects start with Standard Protection and Vercel Authentication, unless your team has set a different default. With this setup, visitors to a preview deployment must log in with a Vercel account that has access to the project. Your production domains stay public." 생성 URL 문서에는 "This URL is publicly accessible by default" 라는 오래된 듯한 문장이 함께 있어 두 문서가 다르게 읽힙니다.
- Standard Protection: Production 도메인을 뺀 모든 배포를 보호하고, Production 의 생성 배포 URL 도 막습니다. 모든 플랜에서 됩니다. All Deployments(Production 까지)도 Hobby 에서 추가 요금 없이 됩니다.
- Vercel Authentication: 열려는 사람을 Vercel 로그인으로 보내고, 접근 권한이 있으면 그 URL 에만 쓰이는 쿠키를 둡니다. 권한이 없는 Vercel 사용자는 접근 요청을 보낼 수 있는데, Hobby 는 "one external user per account" 입니다. Hobby 팀은 프로젝트마다 이 기능을 켜고 끌 수 있습니다.
- 다른 사람에게 보여 주는 방법: Shareable Links(주소 뒤의 query parameter, Hobby 는 계정당 링크 하나), Protection Bypass for Automation(헤더의 비밀 값), Deployment Protection Exceptions(특정 Preview 도메인을 공개)가 있습니다. Password Protection 은 Hobby 에서 쓸 수 없습니다.

no_blank 에 미치는 영향: 운영자가 아닌 사람이 Preview 주소를 열려면 Vercel 계정과 접근 권한, 또는 Shareable Link 가 있어야 합니다. Production 도메인은 그대로 공개입니다.

### 7. Hobby 이용 조건과 한도

- 약관(2026-10-19 갱신) 4조: "You shall only use the Services under a Hobby plan for your personal or non-commercial use." Vercel 은 Hobby 프로젝트나 배포를 "with or without notice" 로 끄거나 지울 수 있다고 적습니다. 3조는 Hobby 와 Pro 체험판의 콘텐츠를 AI 모델 학습에 쓸 수 있고 팀 설정에서 끌 수 있다고 적습니다.
- 월 포함량: Fast Data Transfer 100 GB, Fast Origin Transfer 10 GB, CDN Requests 1,000,000, Function Invocations 1,000,000, Active CPU 4 CPU-hrs, Provisioned Memory 360 GB-hrs, Image Transformations 5,000 등입니다. 넘으면 "In most cases ... you will have to wait until 30 days have passed before you can use the feature again." 입니다.
- 빌드와 배포: 배포 하나의 빌드는 45분까지, 하루 배포 100번, 시간당 빌드 100번, 동시 빌드 1개, 빌드 기계는 2 vCPU·8 GB 메모리·64 GB 디스크입니다.
- 함수: 최대 실행 시간 300초(기본이자 최대), 2 GB·1 vCPU, 외부로 프록시한 요청의 timeout 120초, Runtime Logs 1시간 보관입니다.
- 그 밖에: 프로젝트 200개, 프로젝트마다 도메인 50개입니다. 공정 사용 지침은 프록시와 VPN, 핫링크용 미디어 호스팅, 스크레이퍼 등을 "Never fair use" 로 적습니다.

no_blank 에 미치는 영향: 지금처럼 광고나 결제가 없는 사이드 프로젝트라면 약관의 "personal or non-commercial use" 안에 있습니다. web 은 함수를 거의 쓰지 않고 WebSocket 은 Render 로 가므로, 300초 함수 제한은 지금 구조에서 홈 연결에 걸리지 않습니다.

### 8. `vercel.json` 으로 정하는 것과 대시보드에서 정하는 것

- 파일 위치와 형식: "This file should be created in your project's root directory" 이고, 모노레포 문서의 예도 `apps/web/vercel.json` 입니다. `vercel.json`, `vercel.toml`, `vercel.ts` 가운데 하나만 쓸 수 있습니다.
- 파일로 정하는 것: `buildCommand`, `installCommand`, `framework`, `outputDirectory`, `devCommand`, `ignoreCommand`, `headers`, `redirects`, `rewrites`, `regions`, `functions`, `crons`, `images`, `trailingSlash`, `cleanUrls`, `git.deploymentEnabled` 등입니다. 파일 값은 그 배포에 대해 Project Settings 의 값을 덮어씁니다.
- 속성 목록에 없는 것: Root Directory, Node.js Version(대신 `engines` 로도 정함), 환경 변수(옛 `env`, `build.env` 속성은 "We recommend against using this property" 이고 Project Settings 에 두라고 함), Deployment Protection, Production Branch(Environments 설정), Skip deployment 스위치, Include files outside the root directory 설정입니다. 이것들은 Project Settings 에서 정하고, Deployment Protection 은 REST API 와 Terraform 으로도 정할 수 있습니다.

no_blank 에 미치는 영향: 빌드·설치 명령과 Ignored Build Step 은 저장소의 `apps/web/vercel.json` 에 남길 수 있지만, Root Directory, Node 버전(대시보드를 쓸 경우), `NEXT_PUBLIC_API_URL`, 보호 설정은 저장소 밖(대시보드)에 남습니다.

### 9. 기본 주소와 커스텀 도메인

- 생성 URL: 커밋마다 `<project-name>-<unique-hash>-<scope-slug>.vercel.app`, 브랜치마다 `<project-name>-git-<branch-name>-<scope-slug>.vercel.app` 이고, CLI 로 Production 에 배포하면 `<project-name>-<scope-slug>.vercel.app` 도 생깁니다. 점 사이의 한 덩어리가 63자를 넘으면 줄이고, 도메인처럼 보이는 프로젝트 이름도 줄일 수 있습니다.
- Production 주소: `NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL` 은 "the shortest production custom domain, or vercel.app domain if no custom domain is available" 입니다. Git 으로 배포한 프로젝트의 Production `vercel.app` 주소가 정확히 어떤 모양인지는 문서에서 확인하지 못했습니다.
- 커스텀 도메인: Hobby 도 붙일 수 있고 "Hobby teams have a limit of 50 custom domains per project." 입니다. Preview 주소의 `vercel.app` 을 내 도메인으로 바꾸는 Preview Deployment Suffix 는 Pro 와 Enterprise 만 됩니다.

no_blank 에 미치는 영향: Preview 주소는 브랜치 이름이 들어가 브랜치마다 다르고 길면 잘리므로, 서버가 Production 주소 하나만 `Origin` 으로 허용하면 Preview 에서 연 브라우저의 WebSocket 은 거부됩니다.

### 10. Next.js 의 서버 코드가 함수로 실행되는 점

- 함수로 실행: "On Vercel, you can server-render Next.js applications through Vercel Functions." Vercel 은 Route Handlers, Vercel Functions, React Server Components 의 스트리밍을 지원한다고 적고, "Framework-aware infrastructure enables automatic creation of Functions for SSR" 라고 적습니다. Server Actions 가 함수로 실행된다는 문장은 읽은 문서에 따로 없어서 확인하지 못했습니다.
- 메모리 상태: "Vercel creates a new function invocation for each incoming request. If another request arrives soon after the previous one, Vercel reuses the same function instance", 요청이 없으면 0 으로 줄입니다. Fluid compute 에서는 여러 호출이 한 인스턴스(프로세스)를 함께 쓸 수 있지만, WebSocket 문서는 새 연결이 같은 인스턴스에 간다는 보장이 없으니 "Store durable state ... in an external data store instead of relying on in-memory variables." 라고 적습니다. Next.js 16.4.6 문서도 Route Handlers 를 함수로 배포하는 곳에서는 "Route Handlers cannot share data between requests." 라고 적습니다.
- 파일 시스템: "Vercel functions have a read-only filesystem with writable `/tmp` scratch space up to 500 MB." `/tmp` 의 파일은 그 인스턴스에만 있고 인스턴스가 멈추면 사라집니다.
- WebSocket: Vercel Functions 는 WebSocket 연결을 받을 수 있고(모든 플랜, KB 는 public beta 라고 적음), Fluid compute 가 켜져 있어야 합니다(2025-04-23 뒤에 만든 프로젝트는 기본으로 켜짐). 연결 하나는 받은 인스턴스에 고정되고, "WebSocket connections close when a Vercel Function reaches its maximum duration." 입니다. 새 배포 뒤 기존 연결은 옛 배포에 남습니다. Next.js 는 "does not expose an API for handling WebSocket upgrades" 라서 대안으로 `@vercel/functions` 3.10.0 이상의 `upgradeWebSocket()` 을 Route Handler 의 `GET` 에서 돌려주는 방법을 적습니다. 연결이 열린 동안의 함수 사용량과 주고받은 데이터가 요금에 들어갑니다. Next.js 16.4.6 문서는 일반적인 함수 배포에서 "WebSockets won't work because the connection closes on timeout, or after the response is generated." 라고 적습니다.
- Rewrites: Rewrites 는 외부 주소로 요청을 넘겨 Vercel 을 "reverse proxy" 처럼 쓸 수 있고, 외부로 넘긴 요청의 timeout 은 최대 120초입니다. WebSocket 문서는 업그레이드 요청이 함수에 닿기 전에 rewrites 를 거친다고 적지만, 외부 주소의 WebSocket 을 Rewrites 로 프록시할 수 있는지는 Rewrites 문서에도 WebSocket 문서에도 없어서 확인하지 못했습니다.

no_blank 에 미치는 영향: 홈은 한 프로세스 메모리에 모인 상태를 모든 연결이 함께 보는 구조인데, Vercel 함수에 홈을 두면 연결이 인스턴스마다 나뉘고 Hobby 에서는 300초마다 끊깁니다. 브라우저가 Render 서버로 직접 연결하는 지금 구조에서는 web 과 서버의 출처가 달라서, 서버가 보는 `Origin` 은 Vercel 주소입니다.

## WebSocket `Origin` 검사 (`@fastify/websocket` 11.3.7)

- 업그레이드가 Fastify 를 거치는 방식(소스 `index.js`): 플러그인은 `ws` 서버를 `noServer` 로 만들고, HTTP 서버의 `upgrade` 이벤트에서 소켓에 `ServerResponse` 를 붙여 `fastify.routing(rawRequest, rawResponse)` 로 보냅니다. 그래서 업그레이드 요청도 보통 요청처럼 훅을 거치고, WebSocket 라우트의 핸들러 자리에서야 `reply.hijack()` 뒤 `wss.handleUpgrade` 로 업그레이드합니다. 훅이 먼저 응답을 보내면 핸들러에 닿지 않고, 그 응답이 HTTP 응답으로 소켓에 쓰인 뒤 `onResponse` 훅에서 소켓을 닫습니다.
- 공식 방법 1, 훅(README "Using hooks"): "Hooks that run before the websocket connection is established will be called - this includes `onRequest`, `preParsing`, `preValidation`, and `preHandler`. These hooks can be used for authentication or other request-level processing." README 의 예는 `preValidation` 훅에서 `await reply.code(401).send("not authenticated")` 로 거절합니다. 훅은 플러그인 캡슐화를 따르므로 `fastify.register(async function (fastify) { ... })` 안에서 더하면 그 안의 라우트에만 걸립니다. Fastify 5.12.8 의 라우트 옵션에도 그 라우트에만 거는 `preValidation` 이 있습니다. `Origin` 값은 `request.headers.origin` 으로 읽습니다.
- 그 동작을 검사하는 테스트: 저장소의 `test/hooks.test.js` 에 `preValidation` 훅이 `reply.code(404).send('not found')` 하면 핸들러가 불리지 않고 클라이언트가 `error` 를 받는 테스트, 훅에서 던진 오류가 `onError` 나 `setErrorHandler` 를 거쳐 500, 501 응답이 되는 테스트가 있습니다.
- 공식 방법 2, `verifyClient`: 플러그인 옵션의 `options` 는 `ws` 의 `WebSocketServer` 에 그대로 넘어가고, README 는 `options.verifyClient(info, next)` 에서 `next(false)` 로 거절하는 예를 보여 줍니다. `ws` 8.23.0 소스에서 `info.origin` 은 `req.headers.origin` 이고, 인자 두 개짜리 함수에서 `next(false, code, message, headers)` 로 거절하면 `HTTP/1.1 <code>` 응답(코드를 안 주면 401)을 `Connection: close` 로 쓰고 소켓을 닫습니다. 인자 하나짜리가 `false` 를 돌려주면 401 입니다. 다만 `ws` 문서는 "Use of `verifyClient` is discouraged. Rather handle client authentication in the `'upgrade'` event of the HTTP server." 라고 적고, `@fastify/websocket` 에서는 이 함수가 Fastify 훅과 `reply.hijack()` 뒤에 불립니다.
- 라우트 핸들러에서: 핸들러 `(socket, request)` 에서도 `request.headers.origin` 을 읽을 수 있지만, 그때는 이미 업그레이드(101)가 끝난 뒤라 소켓을 닫는 것(예: `socket.close(1008)`)만 할 수 있습니다. 브라우저는 연결이 열렸다가 닫히는 것을 봅니다.
- README 에는 `Origin` 을 위한 전용 옵션이 없습니다.
- 표준이 말하는 것: RFC 6455 는 브라우저 클라이언트의 요청에 `Origin` 을 반드시 넣으라고 하고(브라우저가 아닌 클라이언트는 "MAY"), 10.2절에서 특정 사이트만 받는 서버는 `Origin` 을 확인하고 받지 않을 출처면 "HTTP 403 Forbidden status code" 로 답해야 한다(SHOULD)고 적습니다. 같은 절은 `Origin` 이 막는 것이 신뢰하는 브라우저 안에서 도는 다른 사이트의 JavaScript 라고 설명하므로, 브라우저가 아닌 클라이언트는 이 헤더를 마음대로 넣을 수 있습니다.
- 브라우저가 받는 결과: WHATWG WebSockets Standard 는 응답이 "a network error or its status is not 101" 이면 "fail the WebSocket connection" 하고, 그러면 `error` 이벤트를 먼저, 이어서 `wasClean` 이 `false` 인 `close` 이벤트를 보내며, 이런 경우의 닫힘 코드는 1006 입니다. 또 사용자 에이전트는 서버가 핸드셰이크를 끝내지 않은 경우와 연결을 못 한 경우 등을 스크립트가 구별할 수 없게 해야 한다고 적습니다. 그래서 페이지의 코드는 403 과 401, 서버가 꺼진 경우를 구별하지 못합니다.

no_blank 에 미치는 영향: 지금 `apps/server/src/app.ts` 는 `homeRoutes` 를 `/api` 아래 따로 등록하므로, `homeRoutes` 플러그인 안에 `preValidation` 훅을 두면 `/api/health` 에는 걸리지 않습니다. 거부된 브라우저는 연결 실패와 같은 `close`(1006)만 받으므로, 화면에서 "출처가 달라 거부됨"과 "서버가 깨어나는 중"을 코드로 구별할 수 없습니다.

## 확인한 자료

**Render, "Deploy for Free"**
https://render.com/docs/free

- 종류: Render 공식 문서(Markdown 판 `https://render.com/docs/free.md`)입니다.
- 내용: 15분 동안 HTTP 요청과 열린 연결의 WebSocket 메시지가 없으면 잠듦, 다음 HTTP 요청이나 새 WebSocket 연결로 약 1분 만에 깨어남, 깨는 동안 브라우저에 로딩 페이지, 잠든 동안 `/robots.txt` 자동 응답, 파일 시스템이 재배포·재시작·잠들기 때 사라짐, persistent disk 불가, 월 750 Free instance hours, 대역폭과 pipeline minutes 초과 시 동작, 많은 외부 트래픽으로 멈출 수 있음, 언제든 재시작, 지원 기능(커스텀 도메인, 관리형 TLS, service previews, log streams, 직전 두 배포로 rollback), 지원하지 않는 기능, 무료 Postgres(1 GB, 30일 만료, 14일 유예 뒤 삭제, 백업 없음)와 Key Value(메모리에만, 재시작 시 삭제).
- 근거가 된 곳: Render 1, 2, 7, 9, 10.
- 믿을 만한 정도: 1차 자료입니다. 날짜는 적혀 있지 않습니다.

**Render 변경 기록**
https://render.com/changelog/free-web-services-now-remain-active-while-receiving-websocket-messages, https://render.com/changelog/skip-auto-deploying-if-ci-checks-fail, https://render.com/changelog/neutral-and-skipped-github-checks-no-longer-block-auto-deploys, https://render.com/changelog.md

- 종류: Render 공식 변경 기록입니다.
- 내용: 2026-02-24 무료 web service 가 들어오는 WebSocket 메시지로도 깨어 있게 바뀜(전에는 HTTP 요청만). 2025-05-12 "After CI Checks Pass" 추가. 2025-06-24 `success`, `neutral`, `skipped` 를 통과로 보고 나머지 결론은 실패로 셈. 목록에서 2024-05-20 무료 Postgres 만료를 90일에서 30일로, 2026-02-09 Blueprint 파일 이름과 경로를 바꿀 수 있게 됨, 2026-11 stacked PR 미리보기.
- 근거가 된 곳: Render 1, 6, 10.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "WebSockets on Render"**
https://render.com/docs/websocket

- 종류: Render 공식 문서입니다.
- 내용: 최대 연결 시간과 고정 timeout 이 없음, 인스턴스 교체 때 닫힘, `SIGTERM` 과 30초(최대 300초), ping/pong 과 지수 백오프 재연결 권장, 같은 인스턴스 보장 없음, 공용 인터넷에서는 `wss`(`ws` 는 301 로 실패), 공용 트래픽은 한 포트(기본 10000), 연결 수 제한 없음, 서버가 내보내는 메시지만 outbound bandwidth.
- 근거가 된 곳: Render 1, 3.
- 믿을 만한 정도: 1차 자료입니다. 무료 플랜이나 잠들기는 이 문서에 나오지 않습니다.

**Render, "Deploys"**
https://render.com/docs/deploys

- 종류: Render 공식 문서입니다.
- 내용: Auto-Deploy 의 On Commit, After CI Checks Pass, Off 와 CI 연동 규칙, 건너뛰기 문구(`[skip render]` 등), 명령별 시간 제한, 무중단 배포 순서(새 인스턴스로 트래픽을 옮기고 60초 뒤 옛 인스턴스에 `SIGTERM`), 재시작도 새 인스턴스로 바꾸는 배포, 파일 시스템이 배포마다 사라짐, persistent disk 를 붙이면 무중단 배포가 꺼짐.
- 근거가 된 곳: Render 2, 3, 6, 7.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "Blueprint YAML Reference" 와 "Render Blueprints (IaC)"**
https://render.com/docs/blueprint-spec, https://render.com/docs/infrastructure-as-code

- 종류: Render 공식 문서입니다.
- 내용: web service 필드와 기본값(`plan` 을 빼면 `0.5c-512mb`, `region` 을 빼면 `oregon`, `autoDeployTrigger` 의 값과 `autoDeploy` 와의 관계, `buildFilter` 를 빼면 빈 목록), `envVars` 의 형식과 기존 변수 보존, `sync: false` 는 처음 만들 때만, Blueprint 가 "single source of truth" 이고 충돌하는 대시보드 변경은 다음 동기화가 덮어씀, 지운 자원은 다시 만들어짐, Auto Sync 끄기, `plan: free` 예시.
- 근거가 된 곳: Render 6, 그리고 2, 4, 8.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "Monorepo Support"**
https://render.com/docs/monorepo-support

- 종류: Render 공식 문서입니다.
- 내용: Root Directory 와 Build Filters 의 동작, Docker 서비스는 Root Directory 밖의 파일에 접근할 수 없음, native runtime 은 접근하지만 밖의 변경은 자동 배포를 일으키지 않음, 필터 문법과 규칙, Blueprint 파일 변경은 늘 처리, 미리보기와의 관계.
- 근거가 된 곳: Render 4, 8.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "Setting Your Node.js Version", "Native Runtimes", "Default Environment Variables", "Docker on Render", "Your First Render Deploy"**
https://render.com/docs/node-version, https://render.com/docs/native-runtimes, https://render.com/docs/environment-variables, https://render.com/docs/docker, https://render.com/docs/your-first-deploy

- 종류: Render 공식 문서입니다.
- 내용: Node 기본값 24.22.1(2026-10-21 이후 만든 서비스)과 고르는 순서, 상한 없는 범위는 최신 릴리스, native runtime 에 깔린 도구(pnpm 포함, 버전 없음), `PORT` 기본 10000, `SKIP_INSTALL_DEPS`, Docker 빌드 방식과 환경 변수의 빌드 인자 변환, 무료 플랜과 Docker 런타임 안내.
- 근거가 된 곳: Render 4, 5.
- 믿을 만한 정도: 1차 자료입니다. pnpm 버전과 Corepack 은 적혀 있지 않습니다.

**Render, "Web Services" 와 "Deploy a Node Fastify App"**
https://render.com/docs/web-services, https://render.com/docs/deploy-node-fastify-app

- 종류: Render 공식 문서입니다.
- 내용: `0.0.0.0` 과 `PORT`(기본 10000), 다른 포트 감지, 예약 포트, `onrender.com` 주소에 서비스 이름이 들어감, TLS 종료와 HTTPS 리디렉션, Fastify 의 기본 `localhost` 바인딩 경고.
- 근거가 된 곳: Render 5, 7.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "Health Checks", "Custom Domains", "Regions", "Persistent Disks"**
https://render.com/docs/health-checks, https://render.com/docs/custom-domains, https://render.com/docs/regions, https://render.com/docs/disks

- 종류: Render 공식 문서입니다.
- 내용: TCP 와 HTTP 헬스 체크, 성공 기준과 실패 처리, Hobby 커스텀 도메인 2개 포함, `onrender.com` 주소 끄기, 리전 다섯 곳과 리전 변경 불가, persistent disk 는 유료 서비스에만.
- 근거가 된 곳: Render 2, 7, 9.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "Service Previews", "Preview Environments", "Platform Features by Plan"**
https://render.com/docs/service-previews, https://render.com/docs/preview-environments, https://render.com/docs/platform-features-by-plan

- 종류: Render 공식 문서입니다.
- 내용: pull request preview 의 Manual 과 Automatic, 설정 복사, `IS_PULL_REQUEST`, 병합·닫힘 때 삭제, 기본 서비스와 같은 요금, Preview Environments 는 Pro 이상, Hobby 는 구성원 한 명과 서비스 25개.
- 근거가 된 곳: Render 2, 8.
- 믿을 만한 정도: 1차 자료입니다.

**Render, "Pricing"**
https://render.com/pricing

- 종류: Render 공식 가격 페이지(Markdown 판 `https://render.com/pricing.md`)입니다.
- 내용: Hobby 의 대역폭 5 GB(이후 GB 당 $0.15), build pipeline 500분(이후 1,000분당 $5), 커스텀 도메인 2개, Single-service previews, Infrastructure as code, Health checks, Zero-downtime deploys, WebSockets 가 Hobby 에 있음. 무료 compute 512 MB, 무료 Postgres 256 MB·연결 100개, 무료 Key Value 25 MB·연결 50개.
- 근거가 된 곳: Render 2, 6, 7, 8, 10.
- 믿을 만한 정도: 1차 자료입니다. Hobby 는 작업 공간 플랜이고 Free 는 서비스의 compute 플랜이라 서로 다른 축입니다.

**Render 상태 페이지, "Disruption affecting the provisioning of new instances in Singapore and partially in Oregon"**
https://status.render.com/incidents/1sjd0k0fstjs

- 종류: Render 공식 상태 페이지의 사고 기록(2026-04-08)입니다.
- 내용: "We have temporarily disabled free services in Singapore." 등.
- 근거가 된 곳: Render 2 의 싱가포르.
- 믿을 만한 정도: 1차 자료입니다. 무료 플랜의 리전 지원을 설명하는 글이 아니라, 싱가포르에 무료 서비스가 있다는 것을 보여 주는 기록입니다.

**Render 기능 요청 게시판, "Support corepack"**
https://feedback.render.com/features/p/support-corepack

- 종류: Render 가 운영하는 게시판에 사용자가 올린 요청이고, 2차 자료입니다.
- 내용: 2023-07-06 글, 6표, 상태 표시와 Render 팀의 답 없음. 글쓴이가 `SKIP_INSTALL_DEPS=true` 와 `corepack enable; pnpm install; pnpm build;` 로 해결했다고 고침.
- 근거가 된 곳: Render 4 의 2차 자료 줄.
- 믿을 만한 정도: 2차 자료이고 오래되었습니다.

**Vercel, "Using Monorepos", "Monorepos FAQ", "Configuring a Build", "Deploying Turborepo to Vercel"**
https://vercel.com/docs/monorepos, https://vercel.com/docs/monorepos/monorepo-faq, https://vercel.com/docs/builds/configure-a-build, https://vercel.com/docs/monorepos/turborepo

- 종류: Vercel 공식 문서(Markdown 판)입니다. 마지막 갱신은 각각 2026-08-11, 2026-08-28 등입니다.
- 내용: 디렉터리마다 프로젝트, 루트 lockfile 로 패키지 관리자 감지, skip unaffected projects 의 조건과 요구 사항과 **Skip deployment** 스위치, Ignored Build Step 과의 차이, filtered installs 예, Root Directory 밖 파일 접근과 그 설정 이름, 2020-08-27 이후 기본 켜짐, Build Command 와 Install Command 의 기본값, Corepack 켜기, Turborepo 의 빌드 명령 예.
- 근거가 된 곳: Vercel 1, 2, 5.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Package Managers" 와 변경 기록 "Improved support for pnpm, Corepack, and monorepos"**
https://vercel.com/docs/package-managers, https://vercel.com/changelog/improved-support-for-pnpm-corepack-and-monorepos

- 종류: Vercel 공식 문서(2026-08-11 갱신)와 변경 기록(2024-10-30)입니다.
- 내용: 지원하는 pnpm 6~12, `lockfileVersion` 에 따른 버전 표(pnpm 11 줄 없음), Corepack 을 쓰면 `packageManager` 를 따름, Install Command 를 바꿔도 버전은 lockfile 로, 모노레포 루트의 `packageManager` 를 모든 패키지에 적용.
- 근거가 된 곳: Vercel 2.
- 믿을 만한 정도: 1차 자료입니다. 변경 기록은 WebFetch 요약으로 읽어 원문 인용은 짧게만 했습니다.

**Vercel, "Supported Node.js versions"**
https://vercel.com/docs/functions/runtimes/node-js/node-js-versions

- 종류: Vercel 공식 문서(2026-02-27 갱신)입니다.
- 내용: 26.x(기본), 24.x, 22.x, Project Settings 의 Node.js Version, `engines` 가 앞섬, 범위별 대응 표.
- 근거가 된 곳: Vercel 2.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Next.js on Vercel"**
https://vercel.com/docs/frameworks/full-stack/nextjs

- 종류: Vercel 공식 문서(2026-11-14 갱신)입니다.
- 내용: SSR 을 Vercel Functions 로, Route Handlers 와 React Server Components 의 스트리밍, Next.js 16 의 PPR 과 `cacheComponents`. `output: "standalone"` 언급 없음.
- 근거가 된 곳: Vercel 3, 10.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Environment variables", "Environments", "Framework environment variables"**
https://vercel.com/docs/environment-variables, https://vercel.com/docs/deployments/environments, https://vercel.com/docs/environment-variables/framework-environment-variables

- 종류: Vercel 공식 문서입니다.
- 내용: 환경별 값, 브랜치별 Preview 값, 바꾼 값은 새 배포에만, `NEXT_PUBLIC_` 는 빌드 때 박힘, 첫 배포는 Production, Promote to Production 은 다시 빌드, 새 프로젝트의 기본 보호(Standard Protection 과 Vercel Authentication), Next.js 용 시스템 변수.
- 근거가 된 곳: Vercel 4, 6, 9.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Deploying Git Repositories with Vercel", "Project settings", "Git configuration", "Static Configuration with vercel.json", "Project Configuration"**
https://vercel.com/docs/git, https://vercel.com/docs/project-configuration/project-settings, https://vercel.com/docs/project-configuration/git-configuration, https://vercel.com/docs/project-configuration/vercel-json, https://vercel.com/docs/project-configuration

- 종류: Vercel 공식 문서입니다.
- 내용: Production Branch 와 Preview, Hobby 의 저장소 조건, fork PR 승인, Ignored Build Step 의 선택지와 종료 코드와 횟수 계산, `git.deploymentEnabled`, `vercel.json` 의 위치와 속성 목록, 설정 파일은 하나만, `env`·`build.env` 는 권하지 않음.
- 근거가 된 곳: Vercel 5, 8.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Deployment Protection on Vercel", "Vercel Authentication", "Usage & Pricing for Deployment Protection", "Methods to bypass Deployment Protection"**
https://vercel.com/docs/deployment-protection, https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication, https://vercel.com/docs/deployment-protection/usage-and-pricing, https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection

- 종류: Vercel 공식 문서입니다.
- 내용: 보호 방법과 범위, Standard Protection 과 All Deployments 는 모든 플랜, Password Protection 은 Hobby 불가, Hobby 의 외부 사용자 한 명과 Shareable Link 하나, 우회 방법.
- 근거가 된 곳: Vercel 6.
- 믿을 만한 정도: 1차 자료입니다. 생성 URL 문서의 "publicly accessible by default" 와 Environments 문서의 기본 보호 문장이 서로 다르게 읽힙니다.

**Vercel, "Vercel Hobby Plan", "Limits", "Fair Use Guidelines"**
https://vercel.com/docs/plans/hobby, https://vercel.com/docs/limits, https://vercel.com/docs/limits/fair-use-guidelines

- 종류: Vercel 공식 문서입니다.
- 내용: Hobby 월 포함량, 초과하면 30일 기다림, 빌드 45분, 하루 배포 100번, 시간당 빌드 100번, 동시 빌드 1개, 함수 300초와 2 GB, 외부 프록시 120초, 저장소당 프로젝트 25개, 프로젝트당 도메인 50개, 공정 사용 지침.
- 근거가 된 곳: Vercel 1, 7, 9.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Terms of Service"**
https://vercel.com/legal/terms

- 종류: Vercel 이용 약관(2026-10-19 갱신)입니다.
- 내용: 4조 Hobby 는 "personal or non-commercial use" 만, 사전 통지 없이 Hobby 배포를 끄거나 지울 수 있음. 3조 Hobby 콘텐츠의 모델 학습 사용과 끄는 방법.
- 근거가 된 곳: Vercel 7.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Accessing Deployments through Generated URLs" 와 "Add a domain"**
https://vercel.com/docs/deployments/generated-urls, https://vercel.com/docs/domains/working-with-domains/add-a-domain

- 종류: Vercel 공식 문서입니다.
- 내용: 커밋·브랜치·CLI Production 주소의 모양, 63자 줄임, 도메인처럼 보이는 이름 줄임, Preview Deployment Suffix 는 Pro 이상, Hobby 프로젝트당 커스텀 도메인 50개.
- 근거가 된 곳: Vercel 9.
- 믿을 만한 정도: 1차 자료입니다.

**Vercel, "Vercel Functions", "Fluid compute", "Runtimes", "Vercel Functions limitations", "WebSockets", "Rewrites" 와 KB "Do Vercel Functions support WebSocket connections?"**
https://vercel.com/docs/functions, https://vercel.com/docs/fluid-compute, https://vercel.com/docs/functions/runtimes, https://vercel.com/docs/functions/limitations, https://vercel.com/docs/functions/websockets, https://vercel.com/docs/rewrites, https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections

- 종류: Vercel 공식 문서와 KB(KB 는 2026-10-01 갱신)입니다.
- 내용: 요청마다 함수 호출과 인스턴스 재사용, Fluid compute 의 공유 프로세스, 읽기 전용 파일 시스템과 `/tmp` 500 MB, 함수 최대 시간, WebSocket 연결의 고정·최대 시간에 닫힘·외부 저장소 권장·Next.js 의 `upgradeWebSocket()`, KB 의 public beta 표기, 외부 주소로의 Rewrites.
- 근거가 된 곳: Vercel 10.
- 믿을 만한 정도: 1차 자료입니다. 외부 WebSocket 프록시는 어느 문서에도 없었습니다.

**Vercel 커뮤니티, "pnpm v11 support" 와 "Next.js 16.3.1 preview packaging fails ... missing next-server.js.nft.json"**
https://community.vercel.com/t/pnpm-v11-support/41674, https://community.vercel.com/t/next-js-16-3-1-preview-packaging-fails-in-onbuildcomplete-with-missing-next-server-js-nft-json/48121

- 종류: 사용자 포럼이고, 2차 자료입니다.
- 내용: pnpm 11 프로젝트가 pnpm 9 로 설치하다 실패한 보고와 `ENABLE_EXPERIMENTAL_COREPACK=1` 로 해결한 사례와 실패한 사례. 16.3.1 과 standalone 으로 Preview 빌드가 실패한 보고. 두 글 모두 Vercel 직원의 답이 없습니다.
- 근거가 된 곳: Vercel 2, 3 의 2차 자료 줄.
- 믿을 만한 정도: 2차 자료입니다. WebFetch 요약으로 읽었습니다.

**Next.js 16.4.6 패키지의 문서: `output.md`, `17-deploying.md`, `environment-variables.md`, `backend-for-frontend.md`**
https://github.com/vercel/next.js/tree/v16.4.6/docs (저장소에 설치된 `next@16.4.6` 의 `node_modules/next/dist/docs/` 를 읽었습니다)

- 종류: 이 프로젝트가 쓰는 버전의 공식 문서입니다.
- 내용: standalone 과 `outputFileTracingRoot`, Vercel 은 Verified Adapter, `NEXT_PUBLIC_` 는 빌드 때 박히고 빌드 뒤 고정, 함수로 배포하는 곳에서 Route Handlers 는 요청 사이에 데이터를 나누지 못하고 WebSocket 이 안 됨.
- 근거가 된 곳: Vercel 3, 4, 10.
- 믿을 만한 정도: 1차 자료입니다.

**Next.js PR #97287 과 태그 비교**
https://github.com/vercel/next.js/pull/97287, https://github.com/vercel/next.js/compare/c7b87c2329fdad94747ed3b4a3163b981f622ceb...v16.4.6

- 종류: Next.js 저장소의 PR(2026-08-14 병합, `canary` 대상)과 GitHub API 의 비교 결과입니다.
- 내용: 16.3.0 부터 adapter 와 standalone 을 함께 쓰면 빌드가 `ENOENT` 로 멈췄고 Vercel 빌더가 adapter 를 넣으므로 Vercel 배포가 모두 깨졌다는 설명과 고친 내용. 비교 결과는 `v16.4.6` 이 병합 커밋보다 928 커밋 앞서고 0 커밋 뒤라서, 고친 내용이 16.4.6 에 들어 있습니다.
- 근거가 된 곳: Vercel 3.
- 믿을 만한 정도: 1차 자료입니다.

**pnpm 공식 문서: CLI 설정(`pmOnFail`, `recursiveInstall`), 10.x 설정(`managePackageManagerVersions`), Filtering**
https://pnpm.io/settings/cli, https://pnpm.io/10.x/settings, https://pnpm.io/filtering

- 종류: pnpm 공식 문서입니다. 최신 문서는 pnpm 12 기준입니다.
- 내용: `pmOnFail` 기본 `download`(옛 `managePackageManagerVersions: true` 와 같음), pnpm 10 의 `managePackageManagerVersions` 기본 `true`, `recursiveInstall` 기본 `true`, `<package_name>...` 은 그 패키지와 의존 패키지 선택.
- 근거가 된 곳: Render 4, Vercel 1, 2.
- 믿을 만한 정도: 1차 자료입니다. pnpm 11 만의 문서 판은 따로 찾지 못했습니다.

**`@fastify/websocket` 11.3.7 의 README, `index.js`, `test/hooks.test.js`**
https://github.com/fastify/fastify-websocket/tree/v11.3.7 (저장소에 설치된 같은 버전의 파일을 읽었습니다)

- 종류: 라이브러리의 공식 README, 소스, 테스트입니다.
- 내용: 업그레이드 요청을 `fastify.routing` 으로 보내 훅을 거치게 함, WebSocket 라우트 핸들러에서 `reply.hijack()` 뒤 `handleUpgrade`, 훅에서 응답하면 핸들러에 닿지 않음, README 의 `preValidation` 예와 `options.verifyClient` 예, 훅에서 응답할 때 클라이언트가 오류를 받는 테스트, `Origin` 전용 옵션 없음.
- 근거가 된 곳: Origin 검사.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 1차 자료입니다.

**`ws` 8.23.0 의 `lib/websocket-server.js` 와 `doc/ws.md`**
https://github.com/websockets/ws/blob/8.23.0/lib/websocket-server.js, https://github.com/websockets/ws/blob/8.23.0/doc/ws.md

- 종류: 라이브러리의 소스와 공식 문서입니다.
- 내용: `verifyClient` 의 `info.origin`, 거절 시 `abortHandshake` 가 `HTTP/1.1 <code>`(기본 401)를 쓰고 소켓을 닫음, 문서의 "Use of `verifyClient` is discouraged".
- 근거가 된 곳: Origin 검사.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 1차 자료입니다.

**Fastify 5.12.8, `docs/Reference/Routes.md`**
https://github.com/fastify/fastify/blob/v5.12.8/docs/Reference/Routes.md (저장소에 설치된 같은 버전의 파일을 읽었습니다)

- 종류: 라이브러리의 공식 문서입니다.
- 내용: 라우트 옵션의 `preValidation(request, reply, done)` 은 공용 `preValidation` 훅 뒤에 그 라우트에서만 불림.
- 근거가 된 곳: Origin 검사.
- 믿을 만한 정도: 1차 자료입니다.

**WHATWG, "WebSockets Standard" 와 IETF, RFC 6455 "The WebSocket Protocol"**
https://websockets.spec.whatwg.org/, https://www.rfc-editor.org/rfc/rfc6455

- 종류: 브라우저 API 의 표준(2026-11-12 갱신)과 프로토콜 규격입니다.
- 내용: 응답이 101 이 아니면 연결 실패, `error` 다음 `close`, 코드 1006, 실패 원인을 스크립트가 구별하지 못하게 함. 브라우저는 `Origin` 을 반드시 넣고, 서버는 받지 않을 출처에 403 으로 답해야 함(SHOULD). "messages" 와 control frame(Close, Ping, Pong)의 구분.
- 근거가 된 곳: Render 1 의 pong, Origin 검사.
- 믿을 만한 정도: 1차 자료입니다.

## 확인하지 못해 근거로 쓰지 않은 자료

- Render 커뮤니티 포럼(`community.render.com` 의 WebSocket, pnpm 버전 글): 주소가 `render.discourse.group` 으로 옮겨졌다는 301 을 받았고, 옮긴 주소는 이름을 찾지 못했습니다(DNS 오류). 그래서 잠들기와 WebSocket, Render 의 pnpm 버전에 관한 Render 직원의 포럼 답은 확인하지 못했습니다.
- IsDown 의 Render 사고 미러(https://isdown.app/status/render/incidents/553776-degraded-builds-and-deployments-in-the-singapore-region): HTTP 403 으로 열리지 않았습니다. 대신 Render 상태 페이지의 다른 사고 기록을 썼습니다.
- Render 문서에 없어서 확인하지 못한 것: 들어오는 pong(control frame)이 잠들기를 늦추는지, 헬스 체크가 들어오는 트래픽으로 세어지는지, 깨어나는 동안 들어온 WebSocket 업그레이드 요청이 어떻게 되는지, 잠들 때 열린 연결이 어떻게 닫히는지(직접 문장), native runtime 의 pnpm 버전과 Corepack 지원, Docker 컨테이너에 `PORT` 를 덮어 넣는지, 미리보기 인스턴스가 750 Free instance hours 를 쓰는지, 무료 플랜에서 Docker 를 쓸 수 있다는 직접 문장.
- Vercel 문서에 없어서 확인하지 못한 것: Skip deployment 스위치의 대시보드 전체 문구, lockfile 로 고른 pnpm 10 이 `packageManager` 를 따라 11.28.12 로 바뀌는지, 배포에 standalone 출력을 쓰는지, Git 으로 배포한 프로젝트의 Production `vercel.app` 주소 모양, Server Actions 가 함수로 실행된다는 직접 문장, Rewrites 로 외부 WebSocket 을 프록시할 수 있는지.
- 실제 배포: Render 와 Vercel 어느 쪽에도 배포하거나 대시보드를 열어 보지 않았습니다. 위 내용은 모두 문서와 소스로 확인한 것입니다.
