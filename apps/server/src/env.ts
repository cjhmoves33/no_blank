export interface Env {
  HOST: string;
  PORT: number;
  DATABASE_URL: string;
}

const DEFAULT_PORT = 4000;

/** docker-compose.yml 의 db 서비스에 로컬에서 붙는 주소입니다. */
const DEFAULT_DATABASE_URL =
  "postgres://no_blank:no_blank@localhost:5432/no_blank";

function parsePort(raw: string | undefined): number {
  if (raw === undefined || raw === "") {
    return DEFAULT_PORT;
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 1 and 65535, got "${raw}"`,
    );
  }

  return port;
}

// 주소에 비밀번호가 들어 있으므로 오류 메시지에 값을 그대로 넣지 않습니다.
function parseDatabaseUrl(raw: string | undefined): string {
  if (raw === undefined || raw === "") {
    return DEFAULT_DATABASE_URL;
  }

  let protocol: string;

  try {
    protocol = new URL(raw).protocol;
  } catch {
    throw new Error("DATABASE_URL must be a valid URL");
  }

  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error(
      `DATABASE_URL must start with postgres:// or postgresql://, got "${protocol}//"`,
    );
  }

  return raw;
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  return {
    HOST: source.HOST || "localhost",
    PORT: parsePort(source.PORT),
    DATABASE_URL: parseDatabaseUrl(source.DATABASE_URL),
  };
}
