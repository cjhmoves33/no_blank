import { globSync } from "node:fs";
import path from "node:path";

/**
 * ESLint 9 는 명령을 실행한 위치에서 설정 파일을 찾습니다.
 * 그래서 각 워크스페이스 디렉터리에서 실행해 그 워크스페이스의 eslint.config.mjs 를 사용합니다.
 */
const eslintIn = (workspace) => (files) => {
  const paths = files.map((file) => `"${file.replaceAll("\\", "/")}"`);

  return `pnpm --dir ${workspace} exec eslint --fix --max-warnings 0 --no-warn-ignored ${paths.join(" ")}`;
};

const workspaces = globSync("{apps,packages}/*/eslint.config.mjs").map(
  (config) => path.dirname(config).replaceAll("\\", "/"),
);

export default {
  ...Object.fromEntries(
    workspaces.map((workspace) => [
      `${workspace}/**/*.{js,mjs,cjs,ts,tsx}`,
      eslintIn(workspace),
    ]),
  ),
  "{*.mjs,scripts/**/*.mjs,.claude/skills/**/*.mjs,packages/eslint-config/*.js}":
    eslintIn("."),
  "*": "prettier --write --ignore-unknown",
};
