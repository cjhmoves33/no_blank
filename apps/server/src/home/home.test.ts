import { describe, expect, it } from "vitest";

import {
  type ConnectionId,
  emptyHome,
  type Home,
  type HomeEvent,
  step,
} from "./home.js";

const first = "first";
const second = "second";
const third = "third";
const fourth = "fourth";
const fifth = "fifth";
const sixth = "sixth";

const AT = { x: 2.25, z: 4.75 };
const FACING = -2.4;

function connect(connection: ConnectionId): HomeEvent {
  return { kind: "connected", connection, owner: null };
}

const OPERATOR = { name: "운영자" };

function connectAsOwner(connection: ConnectionId): HomeEvent {
  return { kind: "connected", connection, owner: OPERATOR };
}

function enter(connection: ConnectionId, name: string): HomeEvent {
  return { kind: "enter", connection, name, at: AT, facing: FACING };
}

function enterAsOwner(connection: ConnectionId): HomeEvent {
  return { kind: "enterAsOwner", connection, at: AT, facing: FACING };
}

function idOf(
  deliveries: ReturnType<typeof step>["deliveries"],
  connection: ConnectionId,
) {
  const entered = inbox(deliveries, connection).find(
    (message) => message.kind === "entered",
  );

  if (entered === undefined) {
    throw new Error(`${connection} 는 입장하지 못했습니다`);
  }

  return entered.id;
}

function inbox(
  deliveries: ReturnType<typeof step>["deliveries"],
  connection: ConnectionId,
) {
  return deliveries
    .filter(({ to }) => to === connection)
    .map(({ message }) => message);
}

/** home 에서 events 를 차례로 일으킨 뒤의 홈과, 마지막 사건이 보낸 메시지들입니다. */
function play(events: readonly HomeEvent[], home: Home = emptyHome()) {
  let stepped: ReturnType<typeof step> = { home, deliveries: [] };

  for (const event of events) {
    stepped = step(stepped.home, event);
  }

  return stepped;
}

describe("연결", () => {
  it("연결한 사람은 관중으로 시작해, 아무도 없는 홈의 welcome 을 받는다", () => {
    const { deliveries } = play([connect(first)]);

    expect(inbox(deliveries, first)).toEqual([
      { kind: "welcome", occupants: [], asOwner: false },
    ]);
    expect(inbox(deliveries, second)).toEqual([]);
  });
});

describe("입장", () => {
  it("입장한 사람은 번호를 받고, 다른 모두는 그 사람이 어디에서 어느 쪽을 보고 나타났는지 듣는다", () => {
    const { deliveries } = play([
      connect(first),
      connect(second),
      connect(third),
      enter(first, "민수"),
    ]);
    const id = idOf(deliveries, first);

    expect(inbox(deliveries, first)).toEqual([{ kind: "entered", id }]);

    for (const other of [second, third]) {
      expect(inbox(deliveries, other)).toEqual([
        {
          kind: "occupantArrived",
          id,
          name: "민수",
          at: AT,
          facing: FACING,
          owner: false,
        },
      ]);
    }
  });

  it("나중에 연결한 사람의 welcome 에는 입장한 사람들이 들어 있다", () => {
    const firstIn = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const bothIn = play([enter(second, "지우")], firstIn.home);
    const { deliveries } = play([connect(third)], bothIn.home);

    expect(inbox(deliveries, third)).toEqual([
      {
        kind: "welcome",
        occupants: [
          {
            id: idOf(firstIn.deliveries, first),
            name: "민수",
            at: AT,
            facing: FACING,
            away: false,
            owner: false,
          },
          {
            id: idOf(bothIn.deliveries, second),
            name: "지우",
            at: AT,
            facing: FACING,
            away: false,
            owner: false,
          },
        ],
        asOwner: false,
      },
    ]);
  });

  it("같은 이름으로 입장한 두 사람은 서로 다른 번호를 받는다", () => {
    const firstEntered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const secondEntered = play([enter(second, "민수")], firstEntered.home);

    expect(idOf(secondEntered.deliveries, second)).not.toBe(
      idOf(firstEntered.deliveries, first),
    );
  });

  it("네 자리가 모두 차 있으면 입장하려는 사람만 거절을 듣고 관중으로 남는다", () => {
    const full = play(
      [first, second, third, fourth, fifth, sixth]
        .map(connect)
        .concat([
          enter(first, "민수"),
          enter(second, "지우"),
          enter(third, "서연"),
          enter(fourth, "하준"),
        ]),
    );
    const refused = play([enter(fifth, "도윤")], full.home);

    expect(refused.deliveries).toEqual([
      { to: fifth, message: { kind: "entryRefused" } },
    ]);
    expect(refused.home).toEqual(full.home);
  });
});

describe("주인 자리", () => {
  it("주인의 연결은 welcome 에서 주인이라고 듣고, 방문자의 연결은 주인이 아니라고 듣는다", () => {
    const owner = play([connectAsOwner(first)]);
    const visitor = play([connect(second)], owner.home);

    expect(inbox(owner.deliveries, first)).toEqual([
      { kind: "welcome", occupants: [], asOwner: true },
    ]);
    expect(inbox(visitor.deliveries, second)).toEqual([
      { kind: "welcome", occupants: [], asOwner: false },
    ]);
  });

  it("주인은 계정의 이름으로 입장하고, 다른 모두는 주인이 나타났다고 듣는다", () => {
    const { deliveries } = play([
      connectAsOwner(first),
      connect(second),
      enterAsOwner(first),
    ]);

    expect(inbox(deliveries, second)).toEqual([
      {
        kind: "occupantArrived",
        id: idOf(deliveries, first),
        name: "운영자",
        at: AT,
        facing: FACING,
        owner: true,
      },
    ]);
  });

  it("방문자 자리 넷이 모두 차 있어도 주인은 입장한다", () => {
    const { deliveries } = play([
      connect(first),
      connect(second),
      connect(third),
      connect(fourth),
      connectAsOwner(fifth),
      enter(first, "민수"),
      enter(second, "지우"),
      enter(third, "서연"),
      enter(fourth, "하준"),
      enterAsOwner(fifth),
    ]);

    expect(idOf(deliveries, fifth)).toEqual(expect.any(Number));
  });

  it("주인이 안에 있어도 방문자는 네 명까지 입장하고, 다섯째는 거절을 듣는다", () => {
    const fourIn = play([
      connectAsOwner(first),
      enterAsOwner(first),
      connect(second),
      connect(third),
      connect(fourth),
      connect(fifth),
      enter(second, "민수"),
      enter(third, "지우"),
      enter(fourth, "서연"),
      enter(fifth, "하준"),
    ]);
    const { deliveries } = play(
      [connect(sixth), enter(sixth, "도윤")],
      fourIn.home,
    );

    expect(idOf(fourIn.deliveries, fifth)).toEqual(expect.any(Number));
    expect(inbox(deliveries, sixth)).toEqual([{ kind: "entryRefused" }]);
  });

  it("같은 계정의 다른 연결이 입장하면 앞의 연결은 방에서 나와 관중이 되고, 다른 모두는 주인이 바뀌어 나타났다고 듣는다", () => {
    const firstIn = play([
      connectAsOwner(first),
      connectAsOwner(second),
      connect(third),
      enterAsOwner(first),
    ]);
    const before = idOf(firstIn.deliveries, first);
    const { deliveries, home } = play([enterAsOwner(second)], firstIn.home);
    const after = idOf(deliveries, second);

    expect(inbox(deliveries, first)).toEqual([
      { kind: "enteredElsewhere" },
      { kind: "occupantLeft", id: before },
      expect.objectContaining({ kind: "occupantArrived", id: after }),
    ]);
    expect(inbox(deliveries, third)).toEqual([
      { kind: "occupantLeft", id: before },
      expect.objectContaining({
        kind: "occupantArrived",
        id: after,
        owner: true,
      }),
    ]);
    expect(inbox(play([connect(fourth)], home).deliveries, fourth)).toEqual([
      {
        kind: "welcome",
        occupants: [expect.objectContaining({ id: after, owner: true })],
        asOwner: false,
      },
    ]);
  });

  it("방문자가 주인의 이름을 적어도 방문자 자리에 앉는다", () => {
    const { deliveries } = play([
      connectAsOwner(first),
      connect(second),
      enterAsOwner(first),
      enter(second, "운영자"),
    ]);

    expect(inbox(deliveries, first)).toEqual([
      expect.objectContaining({
        kind: "occupantArrived",
        name: "운영자",
        owner: false,
      }),
    ]);
  });

  it("방문자의 연결이 주인으로 입장하려 하면 거절을 듣고, 주인 자리는 그대로다", () => {
    const ownerIn = play([
      connectAsOwner(first),
      connect(second),
      enterAsOwner(first),
    ]);
    const refused = play([enterAsOwner(second)], ownerIn.home);

    expect(inbox(refused.deliveries, second)).toEqual([
      { kind: "entryRefused" },
    ]);
    expect(refused.home).toEqual(ownerIn.home);
  });

  it("주인의 연결이 이름을 적고 입장하려 하면 방문자 자리에 앉지 않고 거절을 듣는다", () => {
    const connected = play([connectAsOwner(first)]);
    const refused = play([enter(first, "민수")], connected.home);

    expect(inbox(refused.deliveries, first)).toEqual([
      { kind: "entryRefused" },
    ]);
    expect(refused.home).toEqual(connected.home);
  });
});

describe("위치", () => {
  const ELSEWHERE = { x: 3.1, z: 2.05 };

  it("입장한 사람이 움직이면 그 사람을 뺀 모두가 새 위치와 방향을 듣는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      connect(third),
      enter(first, "민수"),
    ]);
    const id = idOf(entered.deliveries, first);
    const { deliveries } = play(
      [{ kind: "moved", connection: first, at: ELSEWHERE, facing: 1.2 }],
      entered.home,
    );

    expect(inbox(deliveries, first)).toEqual([]);

    for (const other of [second, third]) {
      expect(inbox(deliveries, other)).toEqual([
        { kind: "moved", id, at: ELSEWHERE, facing: 1.2 },
      ]);
    }
  });

  it("나중에 연결한 사람은 welcome 에서 마지막으로 움직인 위치와 방향을 받는다", () => {
    const entered = play([connect(first), enter(first, "민수")]);
    const { deliveries } = play(
      [
        { kind: "moved", connection: first, at: ELSEWHERE, facing: 1.2 },
        connect(second),
      ],
      entered.home,
    );

    expect(inbox(deliveries, second)).toEqual([
      {
        kind: "welcome",
        occupants: [
          {
            id: idOf(entered.deliveries, first),
            name: "민수",
            at: ELSEWHERE,
            facing: 1.2,
            away: false,
            owner: false,
          },
        ],
        asOwner: false,
      },
    ]);
  });
});

describe("나가기", () => {
  it("나가기를 누른 사람의 캐릭터는 사라지고, 그 사람을 포함한 모두가 듣는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      connect(third),
      enter(first, "민수"),
    ]);
    const id = idOf(entered.deliveries, first);
    const left = play([{ kind: "leave", connection: first }], entered.home);

    for (const everyone of [first, second, third]) {
      expect(inbox(left.deliveries, everyone)).toEqual([
        { kind: "occupantLeft", id },
      ]);
    }

    expect(
      inbox(play([connect(fourth)], left.home).deliveries, fourth),
    ).toEqual([{ kind: "welcome", occupants: [], asOwner: false }]);
  });

  it("나간 사람은 관중으로 남아 다른 사람의 움직임을 듣고, 다시 입장하면 새 번호를 받는다", () => {
    const firstIn = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const bothIn = play([enter(second, "지우")], firstIn.home);
    const left = play([{ kind: "leave", connection: first }], bothIn.home);
    const moved = play(
      [{ kind: "moved", connection: second, at: AT, facing: 0 }],
      left.home,
    );
    const reentered = play([enter(first, "민수")], left.home);

    expect(inbox(moved.deliveries, first)).toEqual([
      { kind: "moved", id: idOf(bothIn.deliveries, second), at: AT, facing: 0 },
    ]);
    expect(idOf(reentered.deliveries, first)).not.toBe(
      idOf(firstIn.deliveries, first),
    );
  });

  it("꽉 찬 방에서 한 사람이 나가면 그 자리에 다른 사람이 입장할 수 있다", () => {
    const full = play(
      [first, second, third, fourth, fifth]
        .map(connect)
        .concat([
          enter(first, "민수"),
          enter(second, "지우"),
          enter(third, "서연"),
          enter(fourth, "하준"),
          { kind: "leave", connection: second },
        ]),
    );
    const { deliveries } = play([enter(fifth, "도윤")], full.home);

    expect(inbox(deliveries, fifth).map(({ kind }) => kind)).toEqual([
      "entered",
    ]);
  });
});

describe("연결 끊김", () => {
  it("입장한 사람의 연결이 끊기면 남은 모두가 그 사람이 나갔다고 듣고, 자리가 빈다", () => {
    const entered = play([
      connect(first),
      connect(second),
      connect(third),
      enter(first, "민수"),
    ]);
    const id = idOf(entered.deliveries, first);
    const gone = play(
      [{ kind: "disconnected", connection: first }],
      entered.home,
    );

    expect(gone.deliveries).toEqual([
      { to: second, message: { kind: "occupantLeft", id } },
      { to: third, message: { kind: "occupantLeft", id } },
    ]);
    expect(
      inbox(play([connect(fourth)], gone.home).deliveries, fourth),
    ).toEqual([{ kind: "welcome", occupants: [], asOwner: false }]);
  });

  it("관중의 연결이 끊기면 아무에게도 알리지 않고, 그 뒤의 소식도 보내지 않는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const gone = play(
      [{ kind: "disconnected", connection: second }],
      entered.home,
    );
    const moved = play(
      [{ kind: "moved", connection: first, at: AT, facing: 0 }],
      gone.home,
    );

    expect(gone.deliveries).toEqual([]);
    expect(moved.deliveries).toEqual([]);
  });
});

describe("자리 비움", () => {
  it("자리를 비우거나 돌아오면 그 사람을 뺀 모두가 듣는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      connect(third),
      enter(first, "민수"),
    ]);
    const id = idOf(entered.deliveries, first);
    const away = play(
      [{ kind: "wentAway", connection: first, now: 0 }],
      entered.home,
    );
    const back = play([{ kind: "cameBack", connection: first }], away.home);

    expect(away.deliveries).toEqual([
      { to: second, message: { kind: "wentAway", id } },
      { to: third, message: { kind: "wentAway", id } },
    ]);
    expect(back.deliveries).toEqual([
      { to: second, message: { kind: "cameBack", id } },
      { to: third, message: { kind: "cameBack", id } },
    ]);
  });

  it("나중에 연결한 사람은 welcome 에서 누가 자리를 비웠는지 안다", () => {
    const { deliveries } = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
      enter(second, "지우"),
      { kind: "wentAway", connection: second, now: 0 },
      connect(third),
    ]);

    expect(inbox(deliveries, third)).toEqual([
      {
        kind: "welcome",
        occupants: [
          expect.objectContaining({ name: "민수", away: false }),
          expect.objectContaining({ name: "지우", away: true }),
        ],
        asOwner: false,
      },
    ]);
  });
});

describe("자리 비움 10분", () => {
  const MINUTE = 60_000;

  function awayFrom(now: number) {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);

    return {
      id: idOf(entered.deliveries, first),
      home: play([{ kind: "wentAway", connection: first, now }], entered.home)
        .home,
    };
  }

  it("자리를 비운 지 10분이 지나면 저절로 나가고, 그 사람을 포함한 모두가 듣는다", () => {
    const { id, home } = awayFrom(5_000);
    const { deliveries } = play(
      [{ kind: "ticked", now: 5_000 + 10 * MINUTE }],
      home,
    );

    expect(deliveries).toEqual([
      { to: first, message: { kind: "occupantLeft", id } },
      { to: second, message: { kind: "occupantLeft", id } },
    ]);
  });

  it("자리를 비우지 않은 사람은 오래 있어도 나가지 않는다", () => {
    const entered = play([connect(first), enter(first, "민수")]);
    const ticked = play([{ kind: "ticked", now: 60 * MINUTE }], entered.home);

    expect(ticked.deliveries).toEqual([]);
    expect(ticked.home).toEqual(entered.home);
  });

  it("10분이 되기 전에는 그대로 있다", () => {
    const { home } = awayFrom(5_000);
    const ticked = play(
      [{ kind: "ticked", now: 5_000 + 10 * MINUTE - 1 }],
      home,
    );

    expect(ticked.deliveries).toEqual([]);
    expect(ticked.home).toEqual(home);
  });

  it("자리를 비운 채로 wentAway 가 다시 와도 처음 자리를 비운 때부터 잰다", () => {
    const { id, home } = awayFrom(0);
    const again = play(
      [{ kind: "wentAway", connection: first, now: 4 * MINUTE }],
      home,
    );

    expect(again.deliveries).toEqual([]);
    expect(
      play([{ kind: "ticked", now: 10 * MINUTE }], again.home).deliveries,
    ).toContainEqual({ to: second, message: { kind: "occupantLeft", id } });
  });

  it("돌아왔다가 다시 자리를 비우면 10분을 처음부터 다시 잰다", () => {
    const { id, home } = awayFrom(0);
    const awayAgain = play(
      [
        { kind: "cameBack", connection: first },
        { kind: "wentAway", connection: first, now: 4 * MINUTE },
      ],
      home,
    ).home;

    expect(
      play([{ kind: "ticked", now: 10 * MINUTE }], awayAgain).deliveries,
    ).toEqual([]);
    expect(
      play([{ kind: "ticked", now: 14 * MINUTE }], awayAgain).deliveries,
    ).toContainEqual({ to: second, message: { kind: "occupantLeft", id } });
  });
});

describe("말하기", () => {
  function say(connection: ConnectionId, text: string, now: number): HomeEvent {
    return { kind: "say", connection, text, now };
  }

  it("입장한 사람이 말하면 말한 사람과 관중을 포함한 모두가 그 말을 듣는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const id = idOf(entered.deliveries, first);

    expect(play([say(first, "안녕", 0)], entered.home).deliveries).toEqual([
      { to: first, message: { kind: "said", id, text: "안녕" } },
      { to: second, message: { kind: "said", id, text: "안녕" } },
    ]);
  });

  it("주인으로 입장한 사람이 말해도 모두가 그 말을 듣는다", () => {
    const entered = play([
      connectAsOwner(first),
      connect(second),
      enterAsOwner(first),
    ]);
    const id = idOf(entered.deliveries, first);

    expect(play([say(first, "어서 와", 0)], entered.home).deliveries).toEqual([
      { to: first, message: { kind: "said", id, text: "어서 와" } },
      { to: second, message: { kind: "said", id, text: "어서 와" } },
    ]);
  });

  it("말한 뒤 1초 안에 다시 말하면 무시하고, 무시한 말은 1초를 다시 재지 않는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const id = idOf(entered.deliveries, first);
    const spoke = play([say(first, "하나", 5_000)], entered.home);
    const tooSoon = play([say(first, "둘", 5_999)], spoke.home);

    expect(tooSoon.deliveries).toEqual([]);
    expect(
      inbox(play([say(first, "셋", 6_000)], tooSoon.home).deliveries, second),
    ).toEqual([{ kind: "said", id, text: "셋" }]);
  });

  it("1초 제한은 사람마다 따로 잰다", () => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
      enter(second, "지우"),
    ]);
    const id = idOf(entered.deliveries, second);
    const firstSpoke = play([say(first, "안녕", 0)], entered.home);

    expect(
      inbox(
        play([say(second, "반가워", 0)], firstSpoke.home).deliveries,
        first,
      ),
    ).toEqual([{ kind: "said", id, text: "반가워" }]);
  });
});

describe("무시하는 메시지", () => {
  it.each<[string, HomeEvent]>([
    ["움직임", { kind: "moved", connection: second, at: AT, facing: 0 }],
    ["나가기", { kind: "leave", connection: second }],
    ["자리 비움", { kind: "wentAway", connection: second, now: 0 }],
    ["돌아옴", { kind: "cameBack", connection: second }],
    ["말하기", { kind: "say", connection: second, text: "안녕", now: 0 }],
  ])("관중이 보낸 %s 은 아무것도 바꾸지 않는다", (_label, event) => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const ignored = play([event], entered.home);

    expect(ignored.deliveries).toEqual([]);
    expect(ignored.home).toEqual(entered.home);
  });

  it("이미 입장한 사람이 다시 보낸 enter 는 아무것도 바꾸지 않는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);
    const ignored = play([enter(first, "지우")], entered.home);

    expect(ignored.deliveries).toEqual([]);
    expect(ignored.home).toEqual(entered.home);
  });

  it("자리에 있는 사람의 cameBack 은 아무에게도 보내지 않는다", () => {
    const entered = play([
      connect(first),
      connect(second),
      enter(first, "민수"),
    ]);

    expect(
      play([{ kind: "cameBack", connection: first }], entered.home).deliveries,
    ).toEqual([]);
  });
});
