import type { Stance } from "@no-blank/room-rules";
import type { CharacterModelState } from "@no-blank/room-scene";
import type { ClientMessage } from "@no-blank/shared";
import { VISITOR_SEATS } from "@no-blank/shared";
import { describe, expect, it } from "vitest";

import {
  doorOf,
  type Entry,
  type EntryEvent,
  headcountOf,
  INITIAL_ENTRY,
  leftNotice,
  namingHint,
  sameEntry,
  stepEntry,
} from "./entry";

interface Played {
  readonly entry: Entry;
  readonly sent: readonly ClientMessage[];
}

function play(
  events: readonly EntryEvent[],
  from = INITIAL_ENTRY,
  modelState: CharacterModelState = "loaded",
): Played {
  return events.reduce<Played>(
    ({ entry, sent }, event) => {
      const stepped = stepEntry(entry, event, modelState);

      return { entry: stepped.entry, sent: [...sent, ...stepped.send] };
    },
    { entry: from, sent: [] },
  );
}

const START: Stance = { at: { x: 1.5, z: 2.5 }, facing: 0.8 };
const WELCOME: EntryEvent = { kind: "welcome", occupants: [], asOwner: false };
const OWNER_WELCOME: EntryEvent = {
  kind: "welcome",
  occupants: [],
  asOwner: true,
};
const OPEN: EntryEvent = { kind: "open", start: START };
const CLOSE: EntryEvent = { kind: "close" };
const DISCONNECTED: EntryEvent = { kind: "disconnected" };
const ENTERED: EntryEvent = { kind: "entered", id: 7 };
const SHOW_ENDED: EntryEvent = { kind: "showEnded" };
const HIDDEN: EntryEvent = { kind: "tabHidden" };
const SHOWN: EntryEvent = { kind: "tabShown" };
const EXIT: EntryEvent = { kind: "exit" };
const ENTER: ClientMessage = {
  kind: "enter",
  name: "모모",
  at: START.at,
  facing: START.facing,
};

function submit(typed: string): EntryEvent {
  return { kind: "submit", typed, start: START };
}

describe("입장하기 버튼", () => {
  it("처음에는 연결 중이고, welcome 을 받으면 입장할 수 있다", () => {
    expect(doorOf(INITIAL_ENTRY, 0, "loaded")).toBe("connecting");
    expect(doorOf(play([WELCOME]).entry, 0, "loaded")).toBe("open");
  });

  it("방문자가 방문자 자리 수만큼이면 꽉 참이다", () => {
    const { entry } = play([WELCOME]);

    expect(doorOf(entry, VISITOR_SEATS - 1, "loaded")).toBe("open");
    expect(doorOf(entry, VISITOR_SEATS, "loaded")).toBe("full");
  });

  it("끊기면 연결 중, 다시 연결을 멈추면 연결 끊김, 다시 시작하면 연결 중이다", () => {
    const disconnected = play([WELCOME, { kind: "disconnected" }]).entry;
    const stopped = play([{ kind: "stoppedRetrying" }], disconnected).entry;
    const resumed = play([{ kind: "resumedRetrying" }], stopped).entry;

    expect(doorOf(disconnected, 0, "loaded")).toBe("connecting");
    expect(doorOf(stopped, 0, "loaded")).toBe("stopped");
    expect(doorOf(resumed, 0, "loaded")).toBe("connecting");
  });
});

describe("입장 인원", () => {
  it("홈에 연결되면 방 안에 있는 방문자 수와 방문자 자리 수를 보여 준다", () => {
    const { entry } = play([WELCOME]);

    expect(headcountOf(entry, 2)).toEqual({ visitors: 2, seats: 4 });
  });

  it("처음 연결하는 중, 끊겨서 다시 연결하는 중, 연결이 끊긴 동안에는 숫자를 모르므로 보여 주지 않는다", () => {
    const disconnected = play([WELCOME, DISCONNECTED]).entry;
    const stopped = play([{ kind: "stoppedRetrying" }], disconnected).entry;

    expect(headcountOf(INITIAL_ENTRY, 0)).toBeNull();
    expect(headcountOf(disconnected, 0)).toBeNull();
    expect(headcountOf(stopped, 0)).toBeNull();
  });

  it("홈에 연결된 동안에는 입장하기 버튼에 무엇이 적히든 숫자를 보여 준다", () => {
    const linked = play([WELCOME]).entry;
    const entering = play([OPEN, submit("모모")], linked).entry;
    const undrawable = play([{ kind: "roomFailed" }], linked).entry;

    expect(doorOf(linked, 2, "loading")).toBe("loading");
    expect(headcountOf(linked, 2)).toEqual({ visitors: 2, seats: 4 });
    expect(doorOf(entering, 2, "loaded")).toBe("entering");
    expect(headcountOf(entering, 2)).toEqual({ visitors: 2, seats: 4 });
    expect(doorOf(linked, 2, "failed")).toBe("unavailable");
    expect(doorOf(undrawable, 2, "loaded")).toBe("undrawable");
    expect(headcountOf(undrawable, 2)).toEqual({ visitors: 2, seats: 4 });
    expect(doorOf(linked, 4, "loaded")).toBe("full");
    expect(headcountOf(linked, 4)).toEqual({ visitors: 4, seats: 4 });
  });
});

describe("이름 창", () => {
  it("입장하기를 누르면 열리고, 이름을 제출하면 다듬은 이름과 시작 자세로 enter 를 보내고 들어가는 중이 된다", () => {
    const opened = play([WELCOME, OPEN]);
    const submitted = play([submit(" 모모 ")], opened.entry);

    expect(opened.entry.stage.kind).toBe("naming");
    expect(submitted.sent).toEqual([
      { kind: "enter", name: "모모", at: START.at, facing: START.facing },
    ]);
    expect(submitted.entry.stage.kind).toBe("entering");
    expect(doorOf(submitted.entry, 0, "loaded")).toBe("entering");
  });

  it.each([
    ["빈 이름", "", "이름을 적어 주세요"],
    ["열세 글자", "가나다라마바사아자차카타파", "12자까지 적을 수 있습니다"],
    [
      "폭 없는 공백이 든 이름",
      "모모\u200B",
      "보이지 않는 글자는 쓸 수 없습니다",
    ],
  ])("%s 는 보내지 않고 이유를 한 줄로 알린다", (_label, typed, text) => {
    const { entry, sent } = play([WELCOME, OPEN, submit(typed)]);

    expect(sent).toEqual([]);
    expect(entry.stage.kind).toBe("naming");
    expect(namingHint(doorOf(entry, 0, "loaded"), typed)).toEqual({
      text,
      bad: true,
    });
  });

  it("버튼이 잠긴 이유를 이름의 문제보다 먼저 알린다", () => {
    expect(namingHint("full", "")).toEqual({
      text: "남은 자리가 없습니다",
      bad: true,
    });
  });

  it("들어가는 중에는 막아 둔 Enter 와 Esc 를 알리지 않는다", () => {
    expect(namingHint("entering", "모모")).toEqual({
      text: "잠시만 기다려 주세요",
      bad: false,
    });
  });

  it("쓸 수 있는 이름이면 Enter 와 Esc 를 알린다", () => {
    expect(namingHint("open", "모모")).toEqual({
      text: "Enter로 입장 · Esc로 닫기",
      bad: false,
    });
  });

  it("Esc 로 닫으면 관중으로 돌아가지만, 들어가는 중에는 닫히지 않는다", () => {
    expect(play([WELCOME, OPEN, CLOSE]).entry.stage.kind).toBe("watching");
    expect(play([WELCOME, OPEN, submit("모모"), CLOSE]).entry.stage.kind).toBe(
      "entering",
    );
  });
});

describe("이름 창이 열린 동안", () => {
  it("entryRefused 를 받으면 창이 열린 채 꽉 참이 되고, 누가 나가면 다시 입장할 수 있다", () => {
    const { entry } = play([
      WELCOME,
      OPEN,
      submit("모모"),
      { kind: "entryRefused" },
    ]);

    expect(entry.stage.kind).toBe("naming");
    expect(doorOf(entry, VISITOR_SEATS, "loaded")).toBe("full");
    expect(namingHint(doorOf(entry, VISITOR_SEATS, "loaded"), "모모")).toEqual({
      text: "남은 자리가 없습니다",
      bad: true,
    });
    expect(doorOf(entry, VISITOR_SEATS - 1, "loaded")).toBe("open");
  });

  it("연결이 끊기면 창이 열린 채 연결 중이 되고, 다시 연결을 멈추면 연결 끊김이 된다", () => {
    const disconnected = play([WELCOME, OPEN, DISCONNECTED]).entry;
    const stopped = play([{ kind: "stoppedRetrying" }], disconnected).entry;

    expect(disconnected.stage.kind).toBe("naming");
    expect(namingHint(doorOf(disconnected, 0, "loaded"), "모모")).toEqual({
      text: "연결이 끊겨 다시 연결하고 있습니다",
      bad: true,
    });
    expect(stopped.stage.kind).toBe("naming");
    expect(namingHint(doorOf(stopped, 0, "loaded"), "모모")).toEqual({
      text: "연결이 끊겼습니다",
      bad: true,
    });
  });

  it("들어가는 중에 연결이 끊기면 창이 열린 채 연결 중이 되고, 다시 연결되면 다시 제출할 수 있다", () => {
    const disconnected = play([WELCOME, OPEN, submit("모모"), DISCONNECTED]);
    const resubmitted = play([WELCOME, submit("모모")], disconnected.entry);

    expect(disconnected.entry.stage.kind).toBe("naming");
    expect(doorOf(disconnected.entry, 0, "loaded")).toBe("connecting");
    expect(resubmitted.sent).toEqual([
      { kind: "enter", name: "모모", at: START.at, facing: START.facing },
    ]);
  });

  it("연결되지 않은 동안 제출한 이름은 보내지 않는다", () => {
    const { entry, sent } = play([WELCOME, OPEN, DISCONNECTED, submit("모모")]);

    expect(sent).toEqual([]);
    expect(entry.stage.kind).toBe("naming");
  });
});

describe("입장", () => {
  it("entered 를 받으면 시작 자세에서 입장 연출을 시작하고, 연출이 끝나면 안에 있다", () => {
    const arriving = play([WELCOME, OPEN, submit("모모"), ENTERED]).entry;
    const inside = play([SHOW_ENDED], arriving).entry;

    expect(arriving.stage).toMatchObject({ kind: "arriving", start: START });
    expect(inside.stage).toMatchObject({ kind: "inside", start: START });
  });

  it("입장해 있는 동안 탭이 가려지면 wentAway, 다시 보이면 cameBack 을 보낸다", () => {
    const { sent } = play([
      WELCOME,
      OPEN,
      submit("모모"),
      ENTERED,
      HIDDEN,
      SHOWN,
      SHOW_ENDED,
      HIDDEN,
      SHOWN,
    ]);

    expect(sent).toEqual([
      ENTER,
      { kind: "wentAway" },
      { kind: "cameBack" },
      { kind: "wentAway" },
      { kind: "cameBack" },
    ]);
  });

  it("탭이 가려진 채 entered 를 받으면 곧바로 wentAway 를 보낸다", () => {
    const { sent } = play([WELCOME, OPEN, submit("모모"), HIDDEN, ENTERED]);

    expect(sent).toEqual([ENTER, { kind: "wentAway" }]);
  });

  it("입장하기 전에는 탭이 가려지거나 보여도 아무것도 보내지 않는다", () => {
    const { sent } = play([WELCOME, HIDDEN, SHOWN, OPEN, HIDDEN, SHOWN]);

    expect(sent).toEqual([]);
  });
});

describe("나가기", () => {
  const inside = play([
    WELCOME,
    OPEN,
    submit("모모"),
    ENTERED,
    SHOW_ENDED,
  ]).entry;

  it("나가기를 누르면 leave 를 보내고 나가기 연출을 시작하며, 연출이 끝나면 다시 입장할 수 있다", () => {
    const leaving = play([EXIT], inside);
    const out = play(
      [{ kind: "occupantLeft", id: 7 }, SHOW_ENDED],
      leaving.entry,
    );

    expect(leaving.sent).toEqual([{ kind: "leave" }]);
    expect(leaving.entry.stage.kind).toBe("leaving");
    expect(out.entry.stage.kind).toBe("watching");
    expect(leftNotice(out.entry)).toBeNull();
    expect(doorOf(out.entry, 0, "loaded")).toBe("open");
  });

  it("안에 있을 때 연결이 끊기면 나가기 연출 뒤에 끊겨서 나왔다고 알린다", () => {
    const leaving = play([DISCONNECTED], inside);
    const out = play([SHOW_ENDED], leaving.entry);

    expect(leaving.sent).toEqual([]);
    expect(leaving.entry.stage.kind).toBe("leaving");
    expect(leftNotice(out.entry)).toBe("연결이 끊겨 방에서 나왔습니다");
  });

  it("탭이 가려진 채 연결이 끊기면 연출 없이 바로 관중이 되고, 돌아와도 cameBack 을 보내지 않는다", () => {
    const { entry, sent } = play([HIDDEN, DISCONNECTED, SHOWN], inside);

    expect(entry.stage.kind).toBe("watching");
    expect(leftNotice(entry)).toBe("연결이 끊겨 방에서 나왔습니다");
    expect(sent).toEqual([{ kind: "wentAway" }]);
  });

  it("자기 id 의 occupantLeft 를 받으면 자리를 오래 비워 나왔다고 알린다", () => {
    const { entry } = play([HIDDEN, { kind: "occupantLeft", id: 7 }], inside);

    expect(entry.stage.kind).toBe("watching");
    expect(leftNotice(entry)).toBe("자리를 10분 넘게 비워 방에서 나왔습니다");
  });

  it("다른 사람의 occupantLeft 로는 나가지 않는다", () => {
    const { entry } = play([{ kind: "occupantLeft", id: 8 }], inside);

    expect(entry.stage.kind).toBe("inside");
  });

  it("입장 연출 중에 연결이 끊기면 나가기 연출을 시작한다", () => {
    const { entry } = play([
      WELCOME,
      OPEN,
      submit("모모"),
      ENTERED,
      DISCONNECTED,
    ]);

    expect(entry.stage.kind).toBe("leaving");
  });

  it("다시 입장하기를 누르면 나간 이유 안내가 사라진다", () => {
    const { entry } = play(
      [DISCONNECTED, SHOW_ENDED, WELCOME, OPEN, CLOSE],
      inside,
    );

    expect(leftNotice(entry)).toBeNull();
  });
});

describe("주인", () => {
  it("입장하기를 누르면 이름 창 없이 주인으로 입장하겠다고 보내고 들어가는 중이 된다", () => {
    const { entry, sent } = play([OWNER_WELCOME, OPEN]);

    expect(entry.stage).toEqual({ kind: "entering", start: START });
    expect(sent).toEqual([
      { kind: "enterAsOwner", at: START.at, facing: START.facing },
    ]);
  });

  it("방문자 자리가 모두 차 있어도 주인에게는 입장하기가 잠기지 않는다", () => {
    const owner = play([OWNER_WELCOME]).entry;
    const visitor = play([WELCOME]).entry;

    expect(doorOf(owner, VISITOR_SEATS, "loaded")).toBe("open");
    expect(doorOf(visitor, VISITOR_SEATS, "loaded")).toBe("full");
  });

  it("방문자의 연결은 입장하기를 누르면 주인으로 입장하지 않고 이름 창을 연다", () => {
    const { entry, sent } = play([WELCOME, OPEN]);

    expect(entry.stage).toEqual({ kind: "naming" });
    expect(sent).toEqual([]);
  });

  it("이름 창을 연 채로 다시 연결해 주인이라는 welcome 을 받으면, 입장하기를 눌러 주인으로 입장한다", () => {
    const { entry, sent } = play([
      WELCOME,
      OPEN,
      DISCONNECTED,
      OWNER_WELCOME,
      OPEN,
    ]);

    expect(entry.stage).toEqual({ kind: "entering", start: START });
    expect(sent).toEqual([
      { kind: "enterAsOwner", at: START.at, facing: START.facing },
    ]);
  });

  it("들어가는 중에 연결이 끊기면 이름 창 대신 관중으로 돌아간다", () => {
    const { entry } = play([OWNER_WELCOME, OPEN, DISCONNECTED]);

    expect(entry.stage).toEqual({ kind: "watching", notice: null });
  });

  it("다른 곳에서 입장하면 나가기 연출 뒤에 다른 곳에서 입장해서 나왔다고 알린다", () => {
    const inside = play([OWNER_WELCOME, OPEN, ENTERED, SHOW_ENDED]).entry;
    const leaving = play([{ kind: "enteredElsewhere" }], inside);
    const out = play(
      [{ kind: "occupantLeft", id: 7 }, SHOW_ENDED],
      leaving.entry,
    );

    expect(leaving.entry.stage.kind).toBe("leaving");
    expect(leaving.sent).toEqual([]);
    expect(leftNotice(out.entry)).toBe(
      "다른 곳에서 입장해서 방에서 나왔습니다",
    );
  });

  it("다시 연결해 주인이 아니라는 welcome 을 받으면, 입장하기를 눌러 이름 창을 열고 적은 이름으로 입장한다", () => {
    const opened = play([OWNER_WELCOME, DISCONNECTED, WELCOME, OPEN]);
    const submitted = play([submit("모모")], opened.entry);

    expect(opened.entry.stage).toEqual({ kind: "naming" });
    expect(opened.sent).toEqual([]);
    expect(submitted.sent).toEqual([ENTER]);
  });
});

describe("캐릭터 모델을 불러오지 못하면", () => {
  it("입장하기를 잠그고, 연결이나 자리보다 그 이유를 먼저 알린다", () => {
    const { entry } = play([WELCOME, DISCONNECTED], INITIAL_ENTRY, "failed");

    expect(doorOf(entry, VISITOR_SEATS, "failed")).toBe("unavailable");
    expect(namingHint(doorOf(entry, VISITOR_SEATS, "failed"), "모모")).toEqual({
      text: "캐릭터를 불러오지 못했습니다",
      bad: true,
    });
  });

  it("이름 창이 열려 있어도 제출한 이름을 보내지 않는다", () => {
    const { entry, sent } = play(
      [WELCOME, OPEN, submit("모모")],
      INITIAL_ENTRY,
      "failed",
    );

    expect(sent).toEqual([]);
    expect(entry.stage.kind).toBe("naming");
  });
});

describe("캐릭터 모델을 받는 중에는", () => {
  it("입장하기를 잠그고, 다 받으면 연다", () => {
    const linked = play([WELCOME]).entry;

    expect(doorOf(linked, 0, "loading")).toBe("loading");
    expect(doorOf(linked, 0, "loaded")).toBe("open");
  });

  it("이름 창이 열려 있어도 제출한 이름을 보내지 않는다", () => {
    const { entry, sent } = play(
      [WELCOME, OPEN, submit("모모")],
      INITIAL_ENTRY,
      "loading",
    );

    expect(sent).toEqual([]);
    expect(entry.stage.kind).toBe("naming");
  });
});

describe("방을 그릴 수 없으면", () => {
  const ROOM_FAILED: EntryEvent = { kind: "roomFailed" };

  it("입장하기를 잠그고, 연결이나 자리보다 그 이유를 먼저 알린다", () => {
    const { entry } = play(
      [WELCOME, ROOM_FAILED, DISCONNECTED],
      INITIAL_ENTRY,
      "loading",
    );

    expect(doorOf(entry, VISITOR_SEATS, "loading")).toBe("undrawable");
    expect(namingHint(doorOf(entry, VISITOR_SEATS, "loading"), "모모")).toEqual(
      {
        text: "이 브라우저에서는 방을 그릴 수 없습니다",
        bad: true,
      },
    );
  });

  it("이름 창이 열려 있어도 제출한 이름을 보내지 않는다", () => {
    const { entry, sent } = play([WELCOME, OPEN, ROOM_FAILED, submit("모모")]);

    expect(sent).toEqual([]);
    expect(entry.stage.kind).toBe("naming");
  });
});

describe("입장 상태 비교", () => {
  it("필드가 모두 같으면 같은 입장 상태로 보고, 하나라도 다르면 다르게 본다", () => {
    expect(sameEntry(INITIAL_ENTRY, { ...INITIAL_ENTRY })).toBe(true);
    expect(sameEntry(INITIAL_ENTRY, { ...INITIAL_ENTRY, hidden: true })).toBe(
      false,
    );
    expect(
      sameEntry(INITIAL_ENTRY, {
        ...INITIAL_ENTRY,
        stage: { kind: "watching", notice: null },
      }),
    ).toBe(false);
  });
});
