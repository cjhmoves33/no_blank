import { clearLine, createInterface, cursorTo } from "node:readline";
import { Writable } from "node:stream";

import {
  LONGEST_LOGIN_ID,
  LONGEST_NAME,
  parseLoginId,
  parseName,
  parsePassword,
  SHORTEST_LOGIN_ID,
  SHORTEST_PASSWORD,
} from "@no-blank/shared";

import { createDb, type Db } from "../db/client.js";
import { parseEnv } from "../env.js";
import {
  changePassword,
  createSoleAccount,
  hasAnyAccount,
  listAccounts,
} from "./accounts.js";

class InputEnded extends Error {}

const USAGE = "create, password, show 가운데 하나를 붙여서 실행해 주세요.";

// readline 은 입력한 글자를 화면에 다시 써 주므로(echo), 비밀번호를 입력받는 동안에는 그 출력을 버리고
// 입력한 글자 수만큼 * 를 직접 그립니다.
let maskingInput = false;
const terminal = createInterface({
  input: process.stdin,
  output: new Writable({
    write(chunk: Buffer, _encoding, callback) {
      if (!maskingInput) {
        process.stdout.write(chunk);
      }

      callback();
    },
  }),
  terminal: process.stdin.isTTY,
});
// 한꺼번에 들어온 여러 줄도 질문마다 한 줄씩 읽도록, 줄을 차례로 쌓아 두는 반복자로 읽습니다.
const lines = terminal[Symbol.asyncIterator]();

terminal.on("SIGINT", () => {
  process.stdout.write("\n");
  process.exit(130);
});

// 터미널에서만 keypress 가 오며, readline 이 먼저 받아 terminal.line 을 고친 뒤에 이 리스너가 불립니다.
// Enter 를 누르면 readline 이 줄을 비우므로, 그때는 다시 그리지 않아서 * 를 화면에 남깁니다.
process.stdin.on("keypress", (_text: string, key: { name?: string }) => {
  if (!maskingInput || key.name === "return" || key.name === "enter") {
    return;
  }

  cursorTo(process.stdout, 0);
  clearLine(process.stdout, 1);
  process.stdout.write(
    terminal.getPrompt() + "*".repeat([...terminal.line].length),
  );
});

interface Question {
  readonly prompt: string;
  readonly parse: (input: string) => string;
  readonly rule: string;
  readonly masked?: boolean;
}

async function ask({ prompt, parse, rule, masked }: Question): Promise<string> {
  for (;;) {
    const answer = await readLine(prompt, masked ?? false);

    try {
      return parse(answer);
    } catch {
      console.log(rule);
    }
  }
}

async function readLine(prompt: string, masked: boolean): Promise<string> {
  // 표준 입력이 먼저 끝나면 readline 이 닫혀서 prompt() 를 부를 수 없으므로, 질문은 직접 쓰고
  // readline 에는 줄을 다시 그릴 때 쓸 질문만 알려 줍니다.
  terminal.setPrompt(prompt);
  process.stdout.write(prompt);
  maskingInput = masked;

  const { value, done } = await lines.next();

  if (masked) {
    maskingInput = false;
    process.stdout.write("\n");
  }

  if (done === true) {
    throw new InputEnded();
  }

  return value;
}

const LOGIN_ID_QUESTION: Question = {
  prompt: "로그인 아이디: ",
  parse: parseLoginId,
  rule: `로그인 아이디는 영문 소문자와 숫자로 ${SHORTEST_LOGIN_ID}~${LONGEST_LOGIN_ID}자입니다.`,
};

const NAME_QUESTION: Question = {
  prompt: "이름: ",
  parse: parseName,
  rule: `이름은 1~${LONGEST_NAME}자이고, 보이지 않는 글자는 쓸 수 없습니다.`,
};

function isSamePassword(typed: string, password: string): boolean {
  try {
    return parsePassword(typed) === password;
  } catch {
    return false;
  }
}

async function askNewPassword(): Promise<string> {
  for (;;) {
    const password = await ask({
      prompt: "비밀번호: ",
      parse: parsePassword,
      rule: `비밀번호는 ${SHORTEST_PASSWORD}자 이상입니다.`,
      masked: true,
    });
    const again = await readLine("비밀번호 확인: ", true);

    if (isSamePassword(again, password)) {
      return password;
    }

    console.log("두 비밀번호가 다릅니다. 처음부터 다시 입력해 주세요.");
  }
}

async function createCommand(db: Db): Promise<number> {
  if (await hasAnyAccount(db)) {
    console.log(
      "계정이 이미 있습니다. 회원가입을 열기 전에는 계정을 하나만 둡니다. 비밀번호는 password 명령으로 바꿉니다.",
    );

    return 1;
  }

  const loginId = await ask(LOGIN_ID_QUESTION);
  const name = await ask(NAME_QUESTION);
  const password = await askNewPassword();

  if (
    (await createSoleAccount(db, { loginId, name, password })) ===
    "accountExists"
  ) {
    console.log("그사이에 다른 곳에서 계정을 만들었습니다.");

    return 1;
  }

  console.log(`계정을 만들었습니다: ${loginId} (${name})`);

  return 0;
}

async function passwordCommand(db: Db): Promise<number> {
  const loginId = await ask(LOGIN_ID_QUESTION);
  const newPassword = await askNewPassword();

  if ((await changePassword(db, loginId, newPassword)) === "noAccount") {
    console.log(`로그인 아이디가 ${loginId} 인 계정이 없습니다.`);

    return 1;
  }

  console.log("비밀번호를 바꿨습니다. 로그인해 있던 곳은 모두 로그아웃됩니다.");

  return 0;
}

async function showCommand(db: Db): Promise<number> {
  const listed = await listAccounts(db);

  if (listed.length === 0) {
    console.log("계정이 없습니다. create 명령으로 만듭니다.");
  }

  for (const { loginId, name, createdAt } of listed) {
    console.log(
      `로그인 아이디: ${loginId}\n이름: ${name}\n만든 때: ${createdAt.toISOString()}`,
    );
  }

  return 0;
}

const COMMANDS = new Map([
  ["create", createCommand],
  ["password", passwordCommand],
  ["show", showCommand],
]);

const run = COMMANDS.get(process.argv[2] ?? "");

if (run === undefined) {
  console.log(USAGE);
  process.exitCode = 2;
  terminal.close();
} else {
  const { db, pool } = createDb(parseEnv(process.env).DATABASE_URL);

  try {
    process.exitCode = await run(db);
  } catch (err) {
    if (!(err instanceof InputEnded)) {
      throw err;
    }

    console.log("\n입력이 끝나서 아무것도 바꾸지 않고 멈춥니다.");
    process.exitCode = 1;
  } finally {
    terminal.close();
    await pool.end();
  }
}
