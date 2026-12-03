import { describe, expect, it } from "vitest";

import { parseLoginId, parsePassword } from "./account.js";

describe("parseLoginId", () => {
  it.each(["abc", "operator1", "a".repeat(20), "2026"])(
    "%s 를 받는다",
    (id) => {
      expect(parseLoginId(id)).toBe(id);
    },
  );

  it.each([
    ["두 글자", "ab"],
    ["스물한 글자", "a".repeat(21)],
    ["대문자", "Operator"],
    ["한글", "운영자"],
    ["공백", "op erator"],
    ["앞뒤 공백", " operator"],
    ["밑줄", "op_erator"],
    ["문자열이 아닌 값", 12345],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parseLoginId(input)).toThrow("Invalid account input");
  });
});

describe("parsePassword", () => {
  it("열두 글자부터 받고, 공백도 비밀번호로 남긴다", () => {
    expect(parsePassword(" correct horse ")).toBe(" correct horse ");
  });

  it("자모로 풀어 쓴 한글은 합친 글자로 받아서, 합친 글자로 입력한 비밀번호와 같아진다", () => {
    const composed = "가나다라마바사아자차카타";

    expect(parsePassword(composed.normalize("NFD"))).toBe(composed);
  });

  it.each([
    ["열한 글자", "a".repeat(11)],
    ["UTF-16 으로 열두 칸이지만 여섯 글자인 이모지", "👍".repeat(6)],
    ["문자열이 아닌 값", 123456789012],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parsePassword(input)).toThrow("Invalid account input");
  });
});
