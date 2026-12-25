/**
 * lint 와 타입 검사가 보지 못하는 저장소의 어긋남을 찾습니다. 저장소 루트에서 실행합니다.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// 조사 기록은 조사한 날의 저장소를 적은 것이라 지금의 파일과 맞추지 않습니다.
const RECORDS = "docs/research/";
const TOOL_WORKSPACES = ["packages/eslint-config"];

const ROOTED_PATH =
  /^(?:apps|packages|docs|scripts|\.github|\.claude\/skills)\//;
const FILE_NAME = /^[\w.-]+\.(?:[cm]?[jt]sx?|css|md)$/;
const NAMES_IN_FILE = /`([^`\n]+)`의 ((?:`[A-Za-z_$][\w$]*`(?:, |와 |과 )?)+)/g;

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
)
  .split("\n")
  .filter((file) => file !== "" && existsSync(file));
const texts = new Map(
  files
    .map((file) => [file, readFileSync(file)])
    .filter(([, bytes]) => !bytes.includes(0))
    .map(([file, bytes]) => [file, bytes.toString("utf8")]),
);

const problems = [
  ...docs().flatMap((doc) => [
    ...missingPaths(doc),
    ...missingLinks(doc),
    ...missingNames(doc),
    ...missingNamesInCode(doc),
  ]),
  ...unlistedWorkspaces(),
  ...invisibleCharacters(),
];

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}

function docs() {
  return [...texts.keys()].filter(
    (file) => file.endsWith(".md") && !file.startsWith(RECORDS),
  );
}

function missingPaths(doc) {
  return inlineCodes(doc)
    .filter((code) => ROOTED_PATH.test(code) || FILE_NAME.test(code))
    .filter((code) => filesAt(code).length === 0 && !isIgnored(code))
    .map(
      (code) =>
        `${doc}: 가리키는 파일이 없습니다: ${code}. 옮긴 파일의 경로로 고치거나 지웁니다.`,
    );
}

function missingLinks(doc) {
  return [...prose(doc).matchAll(/\]\(([^)\s]+)\)/g)]
    .map(([, link]) => link.split("#")[0])
    .filter((link) => link !== "" && !/^[a-z]+:/.test(link))
    .filter(
      (link) => filesUnder(path.join(path.dirname(doc), link)).length === 0,
    )
    .map(
      (link) =>
        `${doc}: 링크가 가리키는 파일이 없습니다: ${link}. 옮긴 파일의 경로로 고칩니다.`,
    );
}

function missingNames(doc) {
  return [...prose(doc).matchAll(NAMES_IN_FILE)].flatMap(([, code, names]) => {
    const sources = filesAt(code).map((file) => texts.get(file) ?? "");

    return sources.length === 0
      ? []
      : [...names.matchAll(/`([^`]+)`/g)]
          .map(([, name]) => name)
          .filter((name) => !sources.some((source) => hasWord(source, name)))
          .map(
            (name) =>
              `${doc}: ${code}에 없는 이름입니다: ${name}. 바뀐 이름이나 옮긴 파일로 고칩니다.`,
          );
  });
}

function missingNamesInCode(doc) {
  const names = [...texts.get(doc).matchAll(/```tsx?\n([\s\S]*?)```/g)].flatMap(
    ([, code]) => code.match(/\b[a-z]+[A-Z]\w*/g) ?? [],
  );
  const sources = [...texts].filter(([file]) => /\.[cm]?[jt]sx?$/.test(file));

  return [...new Set(names)]
    .filter((name) => !sources.some(([, source]) => hasWord(source, name)))
    .map(
      (name) =>
        `${doc}: 코드 블록에 저장소의 코드에 없는 이름이 있습니다: ${name}. 지금 있는 이름으로 고칩니다.`,
    );
}

function unlistedWorkspaces() {
  const workspaces = files
    .filter((file) => /^(?:apps|packages)\/[^/]+\/package\.json$/.test(file))
    .map((file) => path.dirname(file))
    .filter((workspace) => !TOOL_WORKSPACES.includes(workspace));

  return workspaces.flatMap((workspace) =>
    [
      [
        files.includes(`${workspace}/eslint.config.mjs`),
        `${workspace}: eslint.config.mjs 가 없어서 lint 를 받지 않습니다.`,
      ],
      [
        texts.get("README.md").includes(`| \`${workspace}\``),
        `README.md: 폴더 표에 ${workspace} 가 없습니다. 하는 일을 적은 행을 더합니다.`,
      ],
      [
        texts.get(".github/labeler.yml").includes(`${workspace}/**`),
        `.github/labeler.yml: ${workspace}/** 에 붙일 라벨이 없습니다.`,
      ],
    ].flatMap(([listed, problem]) => (listed ? [] : [problem])),
  );
}

function invisibleCharacters() {
  return [...texts].flatMap(([file, text]) =>
    text.split("\n").flatMap((line, index) =>
      [...line.matchAll(/\p{Cf}/gu)].map(([character]) => {
        const code = character.codePointAt(0).toString(16).toUpperCase();

        return `${file}:${index + 1}: 보이지 않는 글자 U+${code} 가 있습니다. 지우거나, 코드에서는 \\u{${code}} 로 씁니다.`;
      }),
    ),
  );
}

function prose(doc) {
  return texts.get(doc).replace(/```[\s\S]*?```/g, "");
}

function inlineCodes(doc) {
  return [...prose(doc).matchAll(/`([^`\n]+)`/g)].map(([, code]) => code);
}

function filesAt(code) {
  return ROOTED_PATH.test(code)
    ? filesUnder(code)
    : files.filter((file) => path.basename(file) === code);
}

function filesUnder(target) {
  const normalized = path.normalize(target).replace(/\/$/, "");

  return files.filter(
    (file) => file === normalized || file.startsWith(`${normalized}/`),
  );
}

function isIgnored(target) {
  try {
    execFileSync("git", ["check-ignore", "--quiet", "--no-index", target]);

    return true;
  } catch {
    return false;
  }
}

function hasWord(source, name) {
  return new RegExp(String.raw`(?<![\w$])${RegExp.escape(name)}(?![\w$])`).test(
    source,
  );
}
