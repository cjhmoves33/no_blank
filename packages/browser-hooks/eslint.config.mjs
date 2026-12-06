import {
  base,
  react,
  reactRecommended,
  readability,
  typeChecked,
} from "@no-blank/eslint-config";
import { defineConfig } from "eslint/config";

export default defineConfig(
  base,
  reactRecommended,
  typeChecked(import.meta.dirname),
  readability,
  react,
  {
    // Effect 를 쓸 수 있는 곳은 이 패키지의 Hook 파일들뿐입니다. 테스트는 예외가 아닙니다.
    files: ["src/use-*.ts"],
    ignores: ["src/**/*.test.*"],
    rules: { "no-restricted-imports": "off" },
  },
);
