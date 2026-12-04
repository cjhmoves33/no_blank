import { describe, expect, it } from "vitest";

import { parseLoginRequestShape, parseSessionResponse } from "./session.js";

describe("parseLoginRequestShape", () => {
  it("아이디와 비밀번호를 읽고, 알 수 없는 필드는 버린다", () => {
    expect(
      parseLoginRequestShape({
        loginId: "operator",
        password: "pw",
        remember: 1,
      }),
    ).toEqual({ loginId: "operator", password: "pw" });
  });

  it("규칙에 맞지 않는 값도 문자열이면 그대로 읽는다", () => {
    expect(
      parseLoginRequestShape({ loginId: "Op Erator", password: "" }),
    ).toEqual({
      loginId: "Op Erator",
      password: "",
    });
  });

  it.each([
    ["객체가 아닌 값", "operator"],
    ["null", null],
    ["비밀번호가 없는 본문", { loginId: "operator" }],
    ["문자열이 아닌 아이디", { loginId: 1, password: "pw" }],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parseLoginRequestShape(input)).toThrow("Invalid session data");
  });
});

describe("parseSessionResponse", () => {
  it("로그인한 계정의 이름을 읽는다", () => {
    expect(
      parseSessionResponse({ account: { name: "운영자", id: 1 } }),
    ).toEqual({ account: { name: "운영자" } });
  });

  it("로그인하지 않았으면 account 가 null 이다", () => {
    expect(parseSessionResponse({ account: null })).toEqual({ account: null });
  });

  it.each([
    ["account 가 없는 응답", {}],
    ["이름이 없는 account", { account: {} }],
    ["문자열인 account", { account: "운영자" }],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parseSessionResponse(input)).toThrow("Invalid session data");
  });
});
