export interface Env {
  HOST: string;
  PORT: number;
  DATABASE_URL: string;
  /** 로그인 요청과 홈 WebSocket 을 보낼 수 있는 web 의 출처입니다. 예: `https://example.com` */
  WEB_ORIGIN: string;
}

const DEFAULT_PORT = 4000;

const DEFAULT_DATABASE_URL =
  "postgres://no_blank:no_blank@localhost:5432/no_blank";

const DEFAULT_WEB_ORIGIN = "http://localhost:3000";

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

function parseDatabaseUrl(secretUrl: string | undefined): string {
  if (secretUrl === undefined || secretUrl === "") {
    return DEFAULT_DATABASE_URL;
  }

  let protocol: string;

  try {
    protocol = new URL(secretUrl).protocol;
  } catch {
    throw new Error("DATABASE_URL must be a valid URL");
  }

  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error(
      `DATABASE_URL must start with postgres:// or postgresql://, got "${protocol}//"`,
    );
  }

  return secretUrl;
}

function parseWebOrigin(raw: string | undefined): string {
  if (raw === undefined || raw === "") {
    return DEFAULT_WEB_ORIGIN;
  }

  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new Error(`WEB_ORIGIN must be a valid URL, got "${raw}"`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `WEB_ORIGIN must start with http:// or https://, got "${raw}"`,
    );
  }

  return url.origin;
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  return {
    HOST: source.HOST || "localhost",
    PORT: parsePort(source.PORT),
    DATABASE_URL: parseDatabaseUrl(source.DATABASE_URL),
    WEB_ORIGIN: parseWebOrigin(source.WEB_ORIGIN),
  };
}
