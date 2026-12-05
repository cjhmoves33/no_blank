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

| 만들 것                 | 예시                                                    |
| ----------------------- | ------------------------------------------------------- |
| API 라우트              | `apps/server/src/routes/health.ts`                      |
| API 테스트              | `apps/server/src/app.test.ts`                           |
| API 응답 타입과 파서    | `packages/shared/src/home.ts`                           |
| 환경 변수 파서          | `apps/server/src/env.ts`                                |
| web에서 API 호출        | `apps/web/src/lib/home-connection.ts`                   |
| web 테스트              | `apps/web/src/lib/home-connection.test.ts`              |
| 3D 장면                 | `packages/gym/src/gym.tsx`                              |
| 3D 오브젝트             | `packages/gym/src/wrecking-ball/wrecking-ball.tsx`      |
| 체육관 소품             | `packages/gym/src/props/heavy-bags.tsx`                 |
| 그림 텍스처가 있는 소품 | `packages/gym/src/props/wall-clock.tsx`                 |
| 소품의 자리와 크기 검사 | `packages/gym/src/props/plan.ts`, `plan.test.ts`        |
| 3D 오브젝트 테스트      | `packages/gym/src/wrecking-ball/wrecking-ball.test.tsx` |
| 효과음                  | `apps/web/src/audio/sounds.ts`                          |
| 효과음 재생 테스트      | `apps/web/src/audio/play-sound.test.ts`                 |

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

## 그 밖의 약속

- HTTP 요청과 응답, 환경 변수, 외부 JSON처럼 밖에서 들어오는 데이터는 경계에서 타입이 정해진 값으로 바꿉니다. 숫자, JSON처럼 형식 검사가 필요한 값은 파서를 씁니다. API 데이터의 파서는 `packages/shared`에 둡니다.
- 코드 주석과 문서는 한국어로 씁니다. 주석은 코드만 봐서는 알 수 없는 이유가 있을 때만 씁니다.
- 커밋 메시지와 PR 제목, 본문은 한국어 문장으로 짭니다. 코드 이름과 기술 용어는 영어 그대로 넣습니다. 예: `refactor(gym): lathe로 만든 몸체가 joinSplitNormals를 함께 쓰도록 변경`. 스킬이나 템플릿의 예시가 영어여도 이 규칙을 따릅니다.
- 이름을 짓거나 주석과 문서를 쓰기 전에 [`docs/GLOSSARY.md`](docs/GLOSSARY.md)를 읽고, 거기 정의된 용어를 씁니다.
- 라이브러리, 프레임워크, 웹 표준의 개념은 공식 문서가 부르는 이름 그대로 씁니다. 예: React의 Error Boundary, Suspense, three.js의 PerspectiveCamera, Web Animations API. 주석, 문서, 커밋, PR, 사용자에게 하는 답변 모두 같습니다.
- Next.js 코드를 쓰기 전에 그 앱의 `AGENTS.md`(`apps/web`, `apps/workbench`)를 읽습니다. 이 저장소의 Next.js는 학습 데이터와 다를 수 있습니다.
- 요청 사이에 남아야 하는 상태와 WebSocket 같은 실시간 연결은 `apps/server`에 두고, web의 서버 코드(Server Component, Route Handler, Server Action)는 요청마다 server나 DB에서 읽어 답하고 끝나게 씁니다. 호스팅은 배포할 때 고르는데(#87), 서버리스 호스팅에서는 요청 사이의 메모리와 파일이 남지 않습니다. 로컬의 `next dev`는 계속 떠 있는 프로세스라서 이 차이가 드러나지 않습니다.
- `apps/server/src/routes/health.ts`의 `TODO(you)`는 사용자가 직접 작성합니다. 요청받기 전에는 구현하지 않습니다.
