/** POST /api/login 의 본문입니다. 규칙(parseLoginId, parsePassword)은 server 가 따로 확인합니다. */
export interface LoginRequest {
  readonly loginId: string;
  readonly password: string;
}

/** GET /api/session */
export interface SessionResponse {
  readonly account: { readonly name: string } | null;
}

/** 모양만 확인합니다. 규칙에 맞지 않는 아이디나 비밀번호는 틀린 로그인과 같은 응답을 받아야 하므로 여기서 거르지 않습니다. */
export function parseLoginRequest(input: unknown): LoginRequest {
  if (
    typeof input === "object" &&
    input !== null &&
    "loginId" in input &&
    typeof input.loginId === "string" &&
    "password" in input &&
    typeof input.password === "string"
  ) {
    return { loginId: input.loginId, password: input.password };
  }

  throw invalid("{ loginId, password }");
}

export function parseSessionResponse(input: unknown): SessionResponse {
  if (typeof input === "object" && input !== null && "account" in input) {
    return { account: parseSessionAccount(input.account) };
  }

  throw invalid("{ account }");
}

function parseSessionAccount(input: unknown): SessionResponse["account"] {
  if (input === null) {
    return null;
  }

  if (
    typeof input === "object" &&
    "name" in input &&
    typeof input.name === "string"
  ) {
    return { name: input.name };
  }

  throw invalid("an account of { name } or null");
}

function invalid(expected: string): Error {
  return new Error(`Invalid session data: expected ${expected}`);
}
