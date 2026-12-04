/** POST /api/login 의 본문입니다. */
export interface LoginRequest {
  readonly loginId: string;
  readonly password: string;
}

/** GET /api/session */
export interface SessionResponse {
  readonly account: { readonly name: string } | null;
}

export function parseLoginRequestShape(input: unknown): LoginRequest {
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
