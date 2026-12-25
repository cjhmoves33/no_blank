import { base, readability } from "@no-blank/eslint-config";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  globalIgnores([
    "apps/**",
    "packages/**",
    "!packages/eslint-config/**",
    // 스킬 밖의 .claude 는 git 이 무시하며, agent 가 만든 저장소 사본(worktrees)이 있을 수 있습니다.
    ".claude/*",
    "!.claude/skills/",
  ]),
  base,
  readability,
  {
    languageOptions: {
      globals: Object.fromEntries(
        Object.getOwnPropertyNames(globalThis).map((name) => [
          name,
          "readonly",
        ]),
      ),
    },
  },
);
