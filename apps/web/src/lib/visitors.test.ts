import type { Visitor } from "@no-blank/shared";
import { describe, expect, it } from "vitest";

import { updateVisitors, visitorSeatsTaken } from "./visitors";

const MOMO: Visitor = {
  id: 1,
  name: "모모",
  at: { x: 2.5, z: 3 },
  facing: 0,
  away: false,
  owner: false,
};

const BEAR: Visitor = {
  id: 2,
  name: "🐻 곰",
  at: { x: 4, z: 1.5 },
  facing: 1.5,
  away: true,
  owner: true,
};

describe("updateVisitors", () => {
  it("welcome 을 받으면 목록을 지금 방 안에 있는 사람들로 바꾼다", () => {
    const stale: Visitor[] = [{ ...MOMO, id: 9, name: "지난 연결" }];

    expect(
      updateVisitors(stale, {
        kind: "welcome",
        visitors: [MOMO, BEAR],
        ownerName: null,
      }),
    ).toEqual([MOMO, BEAR]);
  });

  it("visitorArrived 를 받으면 그 사람을 주인인지와 함께, 자리에 있는 상태로 목록 끝에 더한다", () => {
    expect(
      updateVisitors([MOMO], {
        kind: "visitorArrived",
        id: 2,
        name: "🐻 곰",
        at: { x: 4, z: 1.5 },
        facing: 1.5,
        owner: true,
      }),
    ).toEqual([MOMO, { ...BEAR, away: false }]);
  });

  it("visitorLeft 를 받으면 그 사람을 목록에서 뺀다", () => {
    expect(
      updateVisitors([MOMO, BEAR], { kind: "visitorLeft", id: 1 }),
    ).toEqual([BEAR]);
  });

  it("moved 를 받으면 그 사람의 자리와 방향만 바꾼다", () => {
    expect(
      updateVisitors([MOMO, BEAR], {
        kind: "moved",
        id: 2,
        at: { x: 4.2, z: 1.7 },
        facing: -0.5,
      }),
    ).toEqual([MOMO, { ...BEAR, at: { x: 4.2, z: 1.7 }, facing: -0.5 }]);
  });

  it("wentAway 를 받으면 그 사람을 자리 비움으로, cameBack 을 받으면 자리에 있음으로 바꾼다", () => {
    const wentAway = updateVisitors([MOMO, BEAR], { kind: "wentAway", id: 1 });

    expect(wentAway).toEqual([{ ...MOMO, away: true }, BEAR]);
    expect(updateVisitors(wentAway, { kind: "cameBack", id: 2 })).toEqual([
      { ...MOMO, away: true },
      { ...BEAR, away: false },
    ]);
  });

  it("연결이 끊기면 아무도 모르는 상태가 되어 목록을 비운다", () => {
    expect(updateVisitors([MOMO, BEAR], { kind: "disconnected" })).toEqual([]);
  });
});

describe("visitorSeatsTaken", () => {
  it("방문자 자리를 차지한 사람만 세고, 주인은 세지 않는다", () => {
    expect(visitorSeatsTaken([MOMO, BEAR, { ...MOMO, id: 3 }])).toBe(2);
    expect(visitorSeatsTaken([BEAR])).toBe(0);
  });
});
