import { describe, expect, it } from "vitest";

import { answerSayKey, type SayInputState, type SayKeyPress } from "./say-keys";

const ENTER: SayKeyPress = {
  key: "Enter",
  isComposing: false,
  repeat: false,
  onButton: false,
};
const ESCAPE: SayKeyPress = { ...ENTER, key: "Escape" };

const CLOSED: SayInputState = { open: false, focused: false, typed: "" };

function writing(typed: string): SayInputState {
  return { open: true, focused: true, typed };
}

function unfocused(typed: string): SayInputState {
  return { open: true, focused: false, typed };
}

describe("answerSayKey", () => {
  it("닫혀 있을 때 Enter 를 누르면 입력 칸을 연다", () => {
    expect(answerSayKey(ENTER, CLOSED)).toBe("open");
  });

  it("입력 칸이 열린 채 포커스가 빠져 있으면, Enter 는 쓰던 글을 보내지 않고 포커스를 돌려준다", () => {
    expect(answerSayKey(ENTER, unfocused("안녕"))).toBe("focus");
  });

  it("말할 수 있는 글을 쓰고 Enter 를 누르면 보낸다", () => {
    expect(answerSayKey(ENTER, writing(" 안녕 "))).toBe("send");
  });

  it.each([
    ["빈 채로", ""],
    ["공백만 쓰고", "  "],
  ])("%s Enter 를 누르면 그냥 닫는다", (_label, typed) => {
    expect(answerSayKey(ENTER, writing(typed))).toBe("close");
  });

  it.each([
    ["쉰한 글자", "가".repeat(51)],
    ["폭 없는 공백이 든 글", "안녕\u200B"],
  ])("%s 는 Enter 를 눌러도 보내지도 닫지도 않는다", (_label, typed) => {
    expect(answerSayKey(ENTER, writing(typed))).toBeNull();
  });

  it("한글을 조합하는 중의 Enter 는 글자를 확정할 뿐이므로 무시한다", () => {
    expect(
      answerSayKey({ ...ENTER, isComposing: true }, writing("안녕")),
    ).toBeNull();
  });

  it("Enter 를 누른 채로 있어 반복되는 입력은 무시한다", () => {
    expect(answerSayKey({ ...ENTER, repeat: true }, CLOSED)).toBeNull();
    expect(
      answerSayKey({ ...ENTER, repeat: true }, writing("안녕")),
    ).toBeNull();
  });

  it("버튼에 포커스가 있을 때의 Enter 는 그 버튼을 누르므로 입력 칸을 열지 않는다", () => {
    expect(answerSayKey({ ...ENTER, onButton: true }, CLOSED)).toBeNull();
  });

  it.each([
    ["쓰던 글이 있어도", writing("안녕")],
    ["포커스가 빠져 있어도", unfocused("안녕")],
  ])("Esc 를 누르면 %s 닫는다", (_label, input) => {
    expect(answerSayKey(ESCAPE, input)).toBe("close");
  });

  it("닫혀 있을 때의 Esc 와 다른 키는 무시한다", () => {
    expect(answerSayKey(ESCAPE, CLOSED)).toBeNull();
    expect(answerSayKey({ ...ENTER, key: "w" }, CLOSED)).toBeNull();
    expect(answerSayKey({ ...ENTER, key: "w" }, writing("안녕"))).toBeNull();
  });
});
