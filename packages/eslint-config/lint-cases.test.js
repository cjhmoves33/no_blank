import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WORKSPACES = globSync("{apps,packages}/*/eslint.config.mjs", {
  cwd: ROOT,
}).map((config) => path.dirname(config));
const REACT_WORKSPACES = WORKSPACES.filter((workspace) =>
  readFileSync(path.join(ROOT, workspace, "package.json"), "utf8").includes(
    '"react":',
  ),
);

async function lint(workspace, rule, { file = "src/case.ts", code }) {
  const eslint = new ESLint({
    cwd: path.join(ROOT, workspace),
    ruleFilter: ({ ruleId }) => ruleId === rule,
    // 타입 정보를 읽으면 실제로 있는 파일만 검사할 수 있습니다.
    overrideConfig: {
      languageOptions: { parserOptions: { projectService: false } },
      linterOptions: { reportUnusedDisableDirectives: "off" },
    },
  });
  const [result] = await eslint.lintText(code, { filePath: file });

  return result.messages.map(({ ruleId, message }) => ruleId ?? message);
}

describe("가려진 이름", () => {
  const rule = "@typescript-eslint/no-shadow";

  it("휠 핸들러의 인자가 바깥의 cursor 를 가리면 실패한다 (aa5856c 의 앞)", async () => {
    const scene = (argument) => ({
      file: "src/case.tsx",
      code: `
        export function DioramaCamera({ surface }: Props) {
          const cursor = useCursor(surface);

          useWheelZoom(surface, (notches, ${argument}) => {
            zoomRef.current = zoomDiorama(zoomRef.current, notches, ${argument});
          });

          useFrame(() => tiltToward(cursor.current));

          return null;
        }
      `,
    });

    expect(await lint("packages/room-scene", rule, scene("cursor"))).toEqual([
      rule,
    ]);
    expect(await lint("packages/room-scene", rule, scene("at"))).toEqual([]);
  });

  it("함수의 인자가 모듈의 masked 를 가리면 실패한다 (5a5b9a0 의 앞)", async () => {
    const command = (field) => ({
      code: `
        let masked = false;

        async function ask({ prompt, ${field} }: Question): Promise<string> {
          return readLine(prompt, ${field} ?? false);
        }

        async function readLine(prompt: string, masking: boolean) {
          masked = masking;
        }
      `,
    });

    expect(await lint("apps/server", rule, command("masked"))).toEqual([rule]);
    expect(await lint("apps/server", rule, command("secret"))).toEqual([]);
  });
});

describe("보이지 않는 글자", () => {
  const rule = "no-restricted-syntax";

  it.each(WORKSPACES)(
    "%s: 그대로 넣으면 실패하고 escape 로 쓰면 통과한다 (1dc38cf, ba95482 의 앞)",
    async (workspace) => {
      expect(
        await lint(workspace, rule, {
          code: `
            export const zeroWidth = "안녕\u200B";
            export const reversed = \`\u202E안녕\`;
            export const joiner = /민\u200D수/;
          `,
        }),
      ).toEqual([rule, rule, rule]);
      expect(
        await lint(workspace, rule, {
          code: String.raw`
            export const zeroWidth = "안녕\u200B";
            export const reversed = ${"`"}\u202E안녕${"`"};
            export const joiner = /민\u200D수/u;
          `,
        }),
      ).toEqual([]);
    },
  );

  it.each(REACT_WORKSPACES)("%s: JSX 의 글에 넣어도 실패한다", async (name) => {
    expect(
      await lint(name, rule, {
        file: "src/case.tsx",
        code: "export const greeting = <p>안녕\u200B</p>;",
      }),
    ).toEqual([rule]);
  });
});

describe("React Compiler 가 건너뛰는 문법", () => {
  const rule = "no-restricted-syntax";

  it.each(REACT_WORKSPACES)(
    "%s: catch 없는 try 와 ??= 는 실패한다",
    async (workspace) => {
      expect(
        await lint(workspace, rule, {
          code: `
            export function read(cache: Cache) {
              try {
                cache.value ??= load();
              } finally {
                cache.close();
              }
            }
          `,
        }),
      ).toEqual([rule, rule]);
    },
  );
});

describe("JSDoc 의 자리", () => {
  const rule = "no-blank/jsdoc-on-exports";

  it("export 하지 않는 선언에 쓰면 실패한다", async () => {
    expect(
      await lint("packages/room-rules", rule, {
        code: `
          /** 0 이상 4 미만으로 바꾼, 90°씩 돈 횟수입니다. */
          function quarterTurns(rotation: number): number {
            return (((rotation / 90) % 4) + 4) % 4;
          }

          interface Held {
            /** 라디안입니다. */
            readonly facing: number;
          }
        `,
      }),
    ).toEqual([rule, rule]);
  });

  it("export 한 함수의 본문 안에 쓰면 실패한다", async () => {
    expect(
      await lint("packages/room-rules", rule, {
        code: `
          export function walk(): number {
            /** 반지름입니다. */
            const radius = 0.25;

            return radius;
          }
        `,
      }),
    ).toEqual([rule]);
  });

  it("테스트 파일에 쓰면 export 와 상관없이 실패한다", async () => {
    expect(
      await lint("packages/room-rules", rule, {
        file: "src/case.test.ts",
        code: `
          /** 실행할 때마다 같은 수열을 내는 난수입니다. */
          export function seededRandom(seed: number) {
            return () => seed;
          }
        `,
      }),
    ).toEqual([rule]);
  });

  it("export 한 선언과 그 멤버, // 주석은 통과한다", async () => {
    expect(
      await lint("packages/room-rules", rule, {
        code: `
          // 0 이상 4 미만입니다.
          const TURNS = 4;

          /** 캐릭터가 서 있는 곳과 바라보는 방향입니다. */
          export interface Stance {
            /** 라디안입니다. */
            readonly facing: number;
          }

          /** 네 번 돌면 제자리입니다. */
          export const FULL_TURN = TURNS * 90;
        `,
      }),
    ).toEqual([]);
  });
});
