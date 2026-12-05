import { describe, expect, it } from "vitest";

import {
  LONGEST_SPEECH,
  nameProblem,
  parseClientMessage,
  parseName,
  parseServerMessage,
  speechLength,
  speechProblem,
} from "./home.js";

describe("parseName", () => {
  it.each([
    ["앞뒤 공백을 지운다", "  민수 \u3000", "민수"],
    ["한 글자", "a", "a"],
    ["열두 글자", "가나다라마바사아자차카타", "가나다라마바사아자차카타"],
    [
      "자모로 풀어 쓴 한글은 합쳐서 센다",
      "가나다라마바사아자차카타".normalize("NFD"),
      "가나다라마바사아자차카타",
    ],
    [
      "UTF-16 으로 두 칸인 글자도 한 글자로 센다",
      "👍".repeat(12),
      "👍".repeat(12),
    ],
    ["가운데 공백은 남긴다", "김 민수", "김 민수"],
    [
      "ZWJ 로 이어 붙인 이모지는 남긴다",
      "민수\u{1F468}\u200D\u{1F469}\u200D\u{1F467}",
      "민수\u{1F468}\u200D\u{1F469}\u200D\u{1F467}",
    ],
    [
      "이모지 표현 선택자가 붙은 이모지는 남긴다",
      "\u2764\uFE0F",
      "\u2764\uFE0F",
    ],
    [
      "태그 문자로 만든 깃발 이모지는 남긴다",
      "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}",
      "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}",
    ],
    ["키캡 이모지는 남긴다", "1\uFE0F\u20E3", "1\uFE0F\u20E3"],
    [
      "피부색을 바꾼 이모지는 남긴다",
      "\u{1F44D}\u{1F3FD}",
      "\u{1F44D}\u{1F3FD}",
    ],
  ])("%s", (_label, input, expected) => {
    expect(parseName(input)).toBe(expected);
    expect(nameProblem(input)).toBeNull();
  });

  it.each([
    ["빈 이름", "empty", ""],
    ["공백뿐인 이름", "empty", "   "],
    ["열세 글자", "tooLong", "가나다라마바사아자차카타파"],
    ["줄바꿈이 든 이름", "invisible", "민\n수"],
    ["제어 문자가 든 이름", "invisible", "민수\u0000"],
    ["폭 없는 공백이 든 이름", "invisible", "민수\u200B"],
    ["폭 없는 공백뿐인 이름", "invisible", "\u200B"],
    ["ZWJ 뿐인 이름", "invisible", "\u200D"],
    ["글자 방향을 바꾸는 문자가 든 이름", "invisible", "\u202Eabc"],
    ["결합 부호뿐인 이름", "invisible", "\u0301"],
    ["한글 채움 문자뿐인 이름", "invisible", "\u3164"],
    ["반각 한글 채움 문자뿐인 이름", "invisible", "\uFFA0"],
    ["한글 초성 채움 문자뿐인 이름", "invisible", "\u115F"],
    ["점자 빈칸뿐인 이름", "invisible", "\u2800"],
    ["이모지가 아닌 글자 사이에 ZWJ 가 든 이름", "invisible", "민\u200D수"],
    ["이모지가 아닌 글자에 변형 선택자가 붙은 이름", "invisible", "민수\uFE0F"],
    ["한글 채움 문자가 섞인 이름", "invisible", "민수\u3164"],
    ["반각 한글 채움 문자가 섞인 이름", "invisible", "민\uFFA0수"],
    ["한글 초성 채움 문자가 섞인 이름", "invisible", "\u115F민수"],
    ["CGJ 가 섞인 이름", "invisible", "민\u034F수"],
    ["점자 빈칸이 섞인 이름", "invisible", "민\u2800수"],
    ["행간 주석 문자가 든 이름", "invisible", "민수\uFFF9"],
  ])("%s 는 %s 로 거부한다", (_label, problem, input) => {
    expect(nameProblem(input)).toBe(problem);
    expect(() => parseName(input)).toThrow("Invalid home message");
  });

  it.each([
    ["문자열이 아닌 값", 12],
    ["null", null],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parseName(input)).toThrow("Invalid home message");
  });
});

describe("speechProblem", () => {
  it.each([
    ["다듬으면 50자인 글", ` ${"👍".repeat(50)} `],
    ["ZWJ 로 이어 붙인 이모지", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467} 안녕"],
  ])("%s 는 말할 수 있다", (_label, input) => {
    expect(speechProblem(input)).toBeNull();
  });

  it.each([
    ["빈 글", "empty", ""],
    ["공백뿐인 글", "empty", " \u3000 "],
    ["쉰한 글자", "tooLong", "가".repeat(51)],
    ["두 줄", "invisible", "안녕\n반가워"],
    ["폭 없는 공백이 든 글", "invisible", "안녕\u200B"],
  ])("%s 는 %s 로 말할 수 없다", (_label, problem, input) => {
    expect(speechProblem(input)).toBe(problem);
  });
});

describe("speechLength", () => {
  it.each([
    ["앞뒤 공백은 세지 않는다", " 안녕 \u3000", 2],
    ["자모로 풀어 쓴 한글은 합쳐서 센다", "안녕".normalize("NFD"), 2],
    ["UTF-16 으로 두 칸인 글자도 한 글자로 센다", "\u{1F44D}", 1],
  ])("%s", (_label, input, expected) => {
    expect(speechLength(input)).toBe(expected);
  });

  it.each([
    ["쉰 글자", "가".repeat(50), null],
    ["쉰한 글자", "가".repeat(51), "tooLong"],
  ])(
    "%s 의 글자 수가 LONGEST_SPEECH 를 넘는지는 speechProblem 과 같다",
    (_label, input, problem) => {
      expect(speechLength(input) > LONGEST_SPEECH).toBe(problem === "tooLong");
      expect(speechProblem(input)).toBe(problem);
    },
  );
});

const AT = { x: 2.25, z: 4.75 };
const FACING = -2.4;

describe("parseClientMessage", () => {
  it.each([
    [
      "이름을 다듬은 enter",
      {
        kind: "enter",
        name: " 민수 ",
        at: { ...AT, y: 1 },
        facing: FACING,
        extra: 1,
      },
      { kind: "enter", name: "민수", at: AT, facing: FACING },
    ],
    [
      "이름을 실어도 버리는 enterAsOwner",
      { kind: "enterAsOwner", name: "민수", at: AT, facing: FACING },
      { kind: "enterAsOwner", at: AT, facing: FACING },
    ],
    ["leave", { kind: "leave", extra: 1 }, { kind: "leave" }],
    [
      "moved",
      { kind: "moved", at: { ...AT, y: 0 }, facing: 0, extra: 1 },
      { kind: "moved", at: AT, facing: 0 },
    ],
    ["wentAway", { kind: "wentAway", at: AT }, { kind: "wentAway" }],
    ["cameBack", { kind: "cameBack", extra: 1 }, { kind: "cameBack" }],
    [
      "글을 다듬은 say",
      { kind: "say", text: "  안녕 \u3000", extra: 1 },
      { kind: "say", text: "안녕" },
    ],
    [
      "UTF-16 으로 두 칸인 글자 50개를 쓴 say",
      { kind: "say", text: "👍".repeat(50) },
      { kind: "say", text: "👍".repeat(50) },
    ],
    [
      "자모로 풀어 쓴 한글 50자를 합쳐 쓴 say",
      { kind: "say", text: "가".repeat(50).normalize("NFD") },
      { kind: "say", text: "가".repeat(50) },
    ],
    [
      "태그 문자로 만든 깃발 이모지가 든 say",
      {
        kind: "say",
        text: "골! \u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}",
      },
      {
        kind: "say",
        text: "골! \u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}",
      },
    ],
  ])("%s 메시지를 읽고 알 수 없는 필드는 버린다", (_label, input, expected) => {
    expect(parseClientMessage(input)).toEqual(expected);
  });

  it.each([
    ["null", null],
    ["문자열", "moved"],
    ["kind 가 없음", { at: AT, facing: FACING }],
    ["알 수 없는 kind", { kind: "teleported", at: AT, facing: FACING }],
    ["서버가 보내는 kind", { kind: "entered", id: 1 }],
    ["이름이 없는 enter", { kind: "enter", at: AT, facing: FACING }],
    [
      "이름이 열세 글자인 enter",
      {
        kind: "enter",
        name: "가나다라마바사아자차카타파",
        at: AT,
        facing: FACING,
      },
    ],
    ["글이 없는 say", { kind: "say" }],
    ["글이 문자열이 아닌 say", { kind: "say", text: 12 }],
    ["글이 빈 say", { kind: "say", text: "" }],
    ["글이 공백뿐인 say", { kind: "say", text: " \u3000 " }],
    ["글이 쉰한 글자인 say", { kind: "say", text: "가".repeat(51) }],
    ["글이 두 줄인 say", { kind: "say", text: "안녕\n반가워" }],
    ["글에 폭 없는 공백이 든 say", { kind: "say", text: "안녕\u200B" }],
    [
      "글에 글자 방향을 바꾸는 문자가 든 say",
      { kind: "say", text: "\u202E안녕" },
    ],
    ["글이 한글 채움 문자뿐인 say", { kind: "say", text: "\u3164\u3164" }],
    ["글에 한글 채움 문자가 섞인 say", { kind: "say", text: "안녕\u3164" }],
    ["위치가 없는 enter", { kind: "enter", name: "민수", facing: FACING }],
    ["방향이 없는 enter", { kind: "enter", name: "민수", at: AT }],
    ["위치가 없는 enterAsOwner", { kind: "enterAsOwner", facing: FACING }],
    ["위치가 없는 moved", { kind: "moved", facing: FACING }],
    ["위치가 null", { kind: "moved", at: null, facing: FACING }],
    ["z 가 없는 위치", { kind: "moved", at: { x: 1 }, facing: FACING }],
    ["좌표가 문자열", { kind: "moved", at: { ...AT, x: "2" }, facing: FACING }],
    ["좌표가 NaN", { kind: "moved", at: { ...AT, z: Number.NaN }, facing: 0 }],
    ["방향이 없는 moved", { kind: "moved", at: AT }],
    ["방향이 문자열", { kind: "moved", at: AT, facing: "0" }],
    [
      "JSON 에서 Infinity 가 된 방향",
      JSON.parse(
        '{ "kind": "moved", "at": { "x": 1, "z": 2 }, "facing": 1e400 }',
      ),
    ],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parseClientMessage(input)).toThrow("Invalid home message");
  });
});

describe("parseServerMessage", () => {
  const MINSU = {
    id: 1,
    name: "민수",
    at: AT,
    facing: FACING,
    away: false,
    owner: false,
  };
  const JIWOO = {
    id: 3,
    name: "지우",
    at: { x: 0.5, z: 1 },
    facing: 0,
    away: true,
    owner: true,
  };

  it.each([
    [
      "입장한 사람들을 담은 welcome",
      {
        kind: "welcome",
        occupants: [
          { ...MINSU, at: { ...AT, y: 1 }, extra: 1 },
          { ...JIWOO, name: " 지우 " },
        ],
        asOwner: false,
        extra: 1,
      },
      { kind: "welcome", occupants: [MINSU, JIWOO], asOwner: false },
    ],
    [
      "주인의 연결이 받는 welcome",
      { kind: "welcome", occupants: [], asOwner: true },
      { kind: "welcome", occupants: [], asOwner: true },
    ],
    [
      "entered",
      { kind: "entered", id: 7, extra: 1 },
      { kind: "entered", id: 7 },
    ],
    [
      "entryRefused",
      { kind: "entryRefused", extra: 1 },
      { kind: "entryRefused" },
    ],
    [
      "enteredElsewhere",
      { kind: "enteredElsewhere", extra: 1 },
      { kind: "enteredElsewhere" },
    ],
    [
      "occupantArrived",
      {
        kind: "occupantArrived",
        id: 1,
        name: "민수",
        at: AT,
        facing: FACING,
        owner: true,
        away: true,
      },
      {
        kind: "occupantArrived",
        id: 1,
        name: "민수",
        at: AT,
        facing: FACING,
        owner: true,
      },
    ],
    [
      "occupantLeft",
      { kind: "occupantLeft", id: 1, extra: 1 },
      { kind: "occupantLeft", id: 1 },
    ],
    [
      "moved",
      { kind: "moved", id: 1, at: { ...AT, y: 0 }, facing: FACING },
      { kind: "moved", id: 1, at: AT, facing: FACING },
    ],
    [
      "wentAway",
      { kind: "wentAway", id: 1, extra: 1 },
      { kind: "wentAway", id: 1 },
    ],
    [
      "cameBack",
      { kind: "cameBack", id: 1, extra: 1 },
      { kind: "cameBack", id: 1 },
    ],
    [
      "said",
      { kind: "said", id: 1, text: " 안녕 ", extra: 1 },
      { kind: "said", id: 1, text: "안녕" },
    ],
  ])("%s 메시지를 읽고 알 수 없는 필드는 버린다", (_label, input, expected) => {
    expect(parseServerMessage(input)).toEqual(expected);
  });

  it.each([
    ["null", null],
    ["문자열", "welcome"],
    ["kind 가 없음", { id: 1 }],
    ["알 수 없는 kind", { kind: "trophyAwarded", id: 1 }],
    ["웹만 보내는 kind", { kind: "leave" }],
    ["지운 kind", { kind: "ball", ball: {} }],
    ["입장한 사람 목록이 없는 welcome", { kind: "welcome", asOwner: false }],
    [
      "입장한 사람 목록이 배열이 아닌 welcome",
      { kind: "welcome", occupants: {}, asOwner: false },
    ],
    ["주인인지가 없는 welcome", { kind: "welcome", occupants: [] }],
    [
      "주인인지가 boolean 이 아닌 welcome",
      { kind: "welcome", occupants: [], asOwner: "운영자" },
    ],
    [
      "자리 비움이 빠진 입장한 사람",
      {
        kind: "welcome",
        occupants: [{ id: 1, name: "민수", at: AT, facing: 0, owner: false }],
        asOwner: false,
      },
    ],
    [
      "자리 비움이 boolean 이 아닌 입장한 사람",
      {
        kind: "welcome",
        occupants: [{ ...MINSU, away: "no" }],
        asOwner: false,
      },
    ],
    [
      "주인인지가 빠진 입장한 사람",
      {
        kind: "welcome",
        occupants: [{ id: 1, name: "민수", at: AT, facing: 0, away: false }],
        asOwner: false,
      },
    ],
    [
      "이름이 열세 글자인 입장한 사람",
      {
        kind: "welcome",
        occupants: [{ ...MINSU, name: "가나다라마바사아자차카타파" }],
        asOwner: false,
      },
    ],
    ["id 가 없는 entered", { kind: "entered" }],
    ["id 가 문자열", { kind: "occupantLeft", id: "1" }],
    ["id 가 없는 moved", { kind: "moved", at: AT, facing: FACING }],
    ["위치가 없는 moved", { kind: "moved", id: 1, facing: FACING }],
    [
      "방향이 NaN 인 occupantArrived",
      {
        kind: "occupantArrived",
        id: 1,
        name: "민수",
        at: AT,
        facing: Number.NaN,
        owner: false,
      },
    ],
    [
      "이름이 없는 occupantArrived",
      { kind: "occupantArrived", id: 1, at: AT, facing: 0, owner: false },
    ],
    [
      "주인인지가 없는 occupantArrived",
      { kind: "occupantArrived", id: 1, name: "민수", at: AT, facing: 0 },
    ],
    ["id 가 없는 wentAway", { kind: "wentAway" }],
    ["id 가 없는 cameBack", { kind: "cameBack" }],
    ["id 가 없는 said", { kind: "said", text: "안녕" }],
    ["글이 없는 said", { kind: "said", id: 1 }],
    ["글이 쉰한 글자인 said", { kind: "said", id: 1, text: "가".repeat(51) }],
  ])("%s 는 거부한다", (_label, input) => {
    expect(() => parseServerMessage(input)).toThrow("Invalid home message");
  });
});
