const LOGIN_ID = /^[a-z0-9]{3,20}$/;

export const SHORTEST_PASSWORD = 12;

/** 영문 소문자와 숫자로 된 3~20자의 로그인 아이디입니다. */
export function parseLoginId(input: unknown): string {
  if (typeof input === "string" && LOGIN_ID.test(input)) {
    return input;
  }

  throw invalid("a login id of 3 to 20 lowercase letters and digits");
}

/** 같은 글자를 다른 방식으로 입력해도 같은 비밀번호가 되도록 NFC 로 맞춥니다. 공백도 비밀번호의 일부로 남깁니다. */
export function parsePassword(input: unknown): string {
  if (typeof input === "string") {
    const password = input.normalize("NFC");

    if ([...password].length >= SHORTEST_PASSWORD) {
      return password;
    }
  }

  throw invalid(`a password of at least ${SHORTEST_PASSWORD} characters`);
}

function invalid(expected: string): Error {
  return new Error(`Invalid account input: expected ${expected}`);
}
