import path from "node:path";

import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import prettier from "eslint-config-prettier/flat";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { importX } from "eslint-plugin-import-x";
import reactPlugin from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

import { jsdocOnExports } from "./jsdoc-on-exports.js";

const TS_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts"];
const TS_FILES = [`**/*{${TS_EXTENSIONS.join(",")}}`];

// 뒤의 설정이 no-restricted-syntax 를 다시 적으면 앞의 선택자는 합쳐지지 않고 사라집니다.
// 그래서 더 적은 곳에 거는 선택자도 이 배열을 펼친 뒤에 더합니다.
const RESTRICTED_SYNTAX = [
  {
    selector:
      ":matches(Literal, JSXText)[raw=/\\p{Cf}/u], TemplateElement[value.raw=/\\p{Cf}/u]",
    message:
      "보이지 않는 글자는 \\u200B 처럼 escape 로 씁니다. 그대로 넣으면 편집기와 diff 에서 보이지 않습니다.",
  },
];

/**
 * 프레임워크 설정이 없는 워크스페이스의 기본 규칙입니다. Next.js 앱에서는 eslint-config-next 가 이 역할을 합니다.
 */
export const base = defineConfig(
  { ignores: ["dist/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: TS_FILES,
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
);

/**
 * 패키지 디렉터리(import.meta.dirname)를 받아, 그 디렉터리의 tsconfig.json 으로 타입 정보와 import 경로를 해석합니다.
 */
export function typeChecked(tsconfigRootDir) {
  return defineConfig({
    files: TS_FILES,
    extends: [tseslint.configs.recommendedTypeChecked],
    plugins: { "import-x": importX },
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir },
    },
    settings: {
      "import-x/extensions": [...TS_EXTENSIONS, ".js", ".jsx", ".mjs", ".cjs"],
      "import-x/parsers": { "@typescript-eslint/parser": TS_EXTENSIONS },
      "import-x/resolver-next": [
        createTypeScriptImportResolver({
          project: path.join(tsconfigRootDir, "tsconfig.json"),
        }),
      ],
    },
    rules: {
      "import-x/no-cycle": "error",
      "import-x/no-relative-packages": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-unnecessary-condition": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      // Fastify 플러그인처럼 Promise 를 돌려줘야 하는 함수는 await 가 없어도 async 로 씁니다.
      "@typescript-eslint/require-await": "off",
    },
  });
}

/**
 * 읽기 좋은 코드를 위한 규칙입니다. 모든 패키지에서 다른 설정보다 뒤에 둡니다.
 * prettier 설정이 형식 규칙을 끈 뒤에 선언해야 curly 처럼 다시 켜는 규칙이 적용됩니다.
 */
export const readability = defineConfig(
  prettier,
  comments.recommended,
  {
    linterOptions: {
      reportUnusedDisableDirectives: "error",
    },
    plugins: {
      "@stylistic": stylistic,
      "simple-import-sort": simpleImportSort,
    },
    rules: {
      "no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX],

      "@stylistic/padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: ["const", "let", "var"], next: "*" },
        {
          blankLine: "any",
          prev: ["const", "let", "var"],
          next: ["const", "let", "var"],
        },
        { blankLine: "always", prev: "block-like", next: "*" },
      ],
      curly: ["error", "all"],

      "no-else-return": "error",
      "no-lonely-if": "error",
      "no-nested-ternary": "error",

      "object-shorthand": ["error", "always"],
      "prefer-template": "error",

      "simple-import-sort/imports": "error",

      "max-params": ["error", 3],
      "max-depth": ["error", 3],
      complexity: ["error", 10],

      "@eslint-community/eslint-comments/require-description": "error",
    },
  },
  {
    files: TS_FILES,
    plugins: { "no-blank": { rules: { "jsdoc-on-exports": jsdocOnExports } } },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-shadow": "error",
      "no-blank/jsdoc-on-exports": "error",
    },
  },
);

export const reactRecommended = defineConfig({
  files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
  extends: [
    reactPlugin.configs.flat.recommended,
    reactPlugin.configs.flat["jsx-runtime"],
  ],
  plugins: { "react-hooks": reactHooks },
  settings: { react: { version: "detect" } },
  rules: {
    ...reactHooks.configs.recommended.rules,
    // R3F 는 args, attach 처럼 DOM 에 없는 속성을 JSX 에 씁니다.
    "react/no-unknown-property": "off",
    "react/prop-types": "off",
  },
});

export const react = defineConfig(
  {
    files: ["**/*.{jsx,tsx}"],
    rules: {
      "react/self-closing-comp": ["error", { component: true, html: true }],
      "react/jsx-curly-brace-presence": [
        "error",
        { props: "never", children: "never", propElementValues: "always" },
      ],
    },
  },
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              // default 를 막지 않으면 import React 뒤에 React.useEffect 로 부를 수 있습니다.
              importNames: [
                "default",
                "useEffect",
                "useLayoutEffect",
                "useInsertionEffect",
                "useEffectEvent",
              ],
              message:
                "Effect 대신 이벤트 핸들러, key, ref callback, store 와 useSyncExternalStore 를 씁니다. window, document, 요소의 이벤트는 @no-blank/browser-hooks 의 useEventListener 로 듣습니다.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...RESTRICTED_SYNTAX,
        {
          selector: "TryStatement[handler=null]",
          message:
            "React Compiler 는 catch 없는 try…finally 가 있는 함수를 오류 없이 컴파일에서 뺍니다(ADR 0007). catch 를 붙이거나 Promise 의 finally() 를 씁니다.",
        },
        {
          selector: "AssignmentExpression[operator='??=']",
          message:
            "React Compiler 는 ??= 가 있는 함수를 오류 없이 컴파일에서 뺍니다(ADR 0007). if 로 대입합니다.",
        },
      ],
    },
  },
);
