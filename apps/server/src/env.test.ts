import { describe, expect, it } from "vitest";

import { parseEnv } from "./env.js";

const LOCAL_DATABASE_URL =
  "postgres://no_blank:no_blank@localhost:5432/no_blank";

describe("parseEnv", () => {
  it("값이 없으면 기본값을 사용한다", () => {
    expect(parseEnv({})).toEqual({
      HOST: "localhost",
      PORT: 4000,
      DATABASE_URL: LOCAL_DATABASE_URL,
      WEB_ORIGIN: "http://localhost:3000",
    });
  });

  it("빈 문자열은 값이 없는 것으로 본다", () => {
    expect(
      parseEnv({ HOST: "", PORT: "", DATABASE_URL: "", WEB_ORIGIN: "" }),
    ).toEqual({
      HOST: "localhost",
      PORT: 4000,
      DATABASE_URL: LOCAL_DATABASE_URL,
      WEB_ORIGIN: "http://localhost:3000",
    });
  });

  it("HOST, PORT, DATABASE_URL, WEB_ORIGIN 을 읽는다", () => {
    expect(
      parseEnv({
        HOST: "0.0.0.0",
        PORT: "8080",
        DATABASE_URL: "postgresql://app:secret@db:5432/app",
        WEB_ORIGIN: "https://example.com",
      }),
    ).toEqual({
      HOST: "0.0.0.0",
      PORT: 8080,
      DATABASE_URL: "postgresql://app:secret@db:5432/app",
      WEB_ORIGIN: "https://example.com",
    });
  });

  it("WEB_ORIGIN 은 브라우저가 보내는 Origin 과 같은 모양으로 맞춘다", () => {
    expect(
      parseEnv({ WEB_ORIGIN: "https://Example.com:443/" }).WEB_ORIGIN,
    ).toBe("https://example.com");
  });

  it.each(["example.com", "ftp://example.com", "web 주소"])(
    "WEB_ORIGIN=%s 는 거부한다",
    (WEB_ORIGIN) => {
      expect(() => parseEnv({ WEB_ORIGIN })).toThrow(/^WEB_ORIGIN must/);
    },
  );

  it.each(["abc", "0", "70000", "3.5"])("PORT=%s 는 거부한다", (PORT) => {
    expect(() => parseEnv({ PORT })).toThrow(
      /^PORT must be an integer between 1 and 65535/,
    );
  });

  it.each([
    ["주소가 아닌 값", "secret@db/app", /^DATABASE_URL must be a valid URL$/],
    [
      "postgres 가 아닌 주소",
      "mysql://app:secret@db/app",
      /^DATABASE_URL must start with postgres:\/\/ or postgresql:\/\//,
    ],
  ])(
    "%s 는 비밀번호를 드러내지 않고 거부한다",
    (_label, DATABASE_URL, error) => {
      expect(() => parseEnv({ DATABASE_URL })).toThrow(error);
      expect(() => parseEnv({ DATABASE_URL })).not.toThrow(/secret/);
    },
  );
});
