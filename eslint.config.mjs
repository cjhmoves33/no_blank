import { base, readability } from "@no-blank/eslint-config";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  globalIgnores(["apps/**", "packages/**", "!packages/eslint-config/**"]),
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
