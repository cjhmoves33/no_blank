import { describe, expect, it } from "vitest";

import {
  type DecorateResult,
  moveFurniture,
  moveWallFurniture,
  placeFurniture,
  placeWallFurniture,
  removeFurniture,
  rotateFurniture,
} from "./decorate.ts";
import { FURNITURE } from "./default-room.ts";
import {
  buildRoom,
  footprintOf,
  type FurnitureShape,
  isBlocked,
  middleCellOf,
  type PlacedFurniture,
  type Room,
} from "./room.ts";

const BED: FurnitureShape = {
  kind: "bed",
  width: 2,
  depth: 3,
  walkable: false,
};
const RUG: FurnitureShape = {
  kind: "rug",
  width: 3,
  depth: 2,
  walkable: true,
};
const CHAIR: FurnitureShape = {
  kind: "chair",
  width: 1,
  depth: 1,
  walkable: false,
};
const WINDOW = { kind: "window", width: 2 } as const;

// 6×6칸 방입니다. 침대는 (1..2, 0..2)를 막고, 러그는 (3..5, 0..1)에 깔려 있고,
// 의자는 (4, 4)를 막습니다. 창은 뒤쪽 벽의 0..1칸에 걸려 있고, 시작 칸은 (0, 3)입니다.
const ROOM = buildRoom({
  width: 6,
  depth: 6,
  start: { x: 0, z: 3 },
  furniture: [
    { id: 1, shape: BED, cell: { x: 1, z: 0 }, rotation: 0 },
    { id: 2, shape: RUG, cell: { x: 3, z: 0 }, rotation: 0 },
    { id: 3, shape: CHAIR, cell: { x: 4, z: 4 }, rotation: 0 },
  ],
  wallFurniture: [{ id: 4, shape: WINDOW, wall: "back", along: 0 }],
});

/** 성공한 결과의 방입니다. 실패했으면 그 이유를 보여 주며 테스트를 멈춥니다. */
function roomAfter<Problem>(result: DecorateResult<Problem>): Room {
  if (!result.ok) {
    throw new Error(`실패했습니다: ${JSON.stringify(result.problems)}`);
  }

  return result.room;
}

function problemsOf<Problem>(
  result: DecorateResult<Problem>,
): readonly Problem[] {
  return result.ok ? [] : result.problems;
}

function furnitureIn(room: Room, id: number): PlacedFurniture {
  const found = room.layout.furniture.find((furniture) => furniture.id === id);

  if (!found) {
    throw new Error(`${id}번 바닥 가구가 없습니다.`);
  }

  return found;
}

describe("placeFurniture", () => {
  it("빈 칸에 놓은 가구는 새 번호를 받고 그 칸을 막는다", () => {
    const result = placeFurniture(ROOM, {
      shape: CHAIR,
      cell: { x: 2, z: 4 },
      rotation: 0,
    });
    const room = roomAfter(result);

    // 벽에 거는 창의 번호 4까지 세어 5가 됩니다.
    expect(result).toMatchObject({ ok: true, id: 5 });
    expect(furnitureIn(room, 5)).toEqual({
      id: 5,
      shape: CHAIR,
      cell: { x: 2, z: 4 },
      rotation: 0,
    });
    expect(isBlocked(room, { x: 2, z: 4 })).toBe(true);
  });

  it("같은 가구를 여러 개 놓을 수 있다", () => {
    const once = roomAfter(
      placeFurniture(ROOM, { shape: CHAIR, cell: { x: 2, z: 4 }, rotation: 0 }),
    );
    const twice = placeFurniture(once, {
      shape: CHAIR,
      cell: { x: 3, z: 4 },
      rotation: 0,
    });

    expect(twice).toMatchObject({ ok: true, id: 6 });
    expect(
      roomAfter(twice).layout.furniture.filter(({ shape }) => shape === CHAIR),
    ).toHaveLength(3);
  });

  it("넘겨준 방은 바꾸지 않는다", () => {
    placeFurniture(ROOM, { shape: CHAIR, cell: { x: 2, z: 4 }, rotation: 0 });

    expect(ROOM.layout.furniture).toHaveLength(3);
    expect(isBlocked(ROOM, { x: 2, z: 4 })).toBe(false);
  });

  it("막는 가구끼리 같은 칸을 차지하면 겹친 가구의 번호를 돌려준다", () => {
    expect(
      problemsOf(
        placeFurniture(ROOM, {
          shape: CHAIR,
          cell: { x: 2, z: 2 },
          rotation: 0,
        }),
      ),
    ).toEqual([{ kind: "overlap", ids: [1] }]);
  });

  it("러그 위에 막는 가구를 놓을 수 있고, 그 칸은 막힌다", () => {
    const room = roomAfter(
      placeFurniture(ROOM, { shape: CHAIR, cell: { x: 4, z: 1 }, rotation: 0 }),
    );

    expect(isBlocked(room, { x: 4, z: 1 })).toBe(true);
  });

  it("막는 가구 밑에 러그를 깔 수 있다", () => {
    // 러그는 (0..2, 1..2)를 차지해서, 침대가 막는 (1..2, 1..2) 밑에 깔립니다.
    expect(
      placeFurniture(ROOM, { shape: RUG, cell: { x: 0, z: 1 }, rotation: 0 }),
    ).toMatchObject({ ok: true });
  });

  it("러그끼리 같은 칸을 차지하면 겹친 러그의 번호를 돌려준다", () => {
    // (2..4, 1..2)는 러그와 (3..4, 1)에서, 침대와 (2, 1..2)에서 겹칩니다. 침대는 막는 가구라 겹친 것으로 보지 않습니다.
    expect(
      problemsOf(
        placeFurniture(ROOM, {
          shape: RUG,
          cell: { x: 2, z: 1 },
          rotation: 0,
        }),
      ),
    ).toEqual([{ kind: "overlap", ids: [2] }]);
  });

  it("시작 칸에 막는 가구를 놓으면 시작 칸을 막는다고 돌려준다", () => {
    expect(
      problemsOf(
        placeFurniture(ROOM, {
          shape: CHAIR,
          cell: { x: 0, z: 3 },
          rotation: 0,
        }),
      ),
    ).toEqual([{ kind: "blocksStart" }]);
  });

  it("시작 칸에 러그는 놓을 수 있다", () => {
    expect(
      placeFurniture(ROOM, { shape: RUG, cell: { x: 0, z: 3 }, rotation: 0 }),
    ).toMatchObject({ ok: true });
  });

  it("놓을 수 없는 이유가 여럿이면 모두 돌려준다", () => {
    // 90°로 돌린 침대는 (-1..1, 2..3)을 차지해서, 방 밖으로 나가고 침대와 (1, 2)에서 겹치고 시작 칸 (0, 3)을 막습니다.
    expect(
      problemsOf(
        placeFurniture(ROOM, {
          shape: BED,
          cell: { x: -1, z: 2 },
          rotation: 90,
        }),
      ),
    ).toEqual([
      { kind: "outsideRoom" },
      { kind: "overlap", ids: [1] },
      { kind: "blocksStart" },
    ]);
  });

  it.each([
    { rotation: -90, saved: 270 },
    { rotation: 360, saved: 0 },
    { rotation: 450, saved: 90 },
  ])("회전 $rotation°는 $saved°로 저장한다", ({ rotation, saved }) => {
    const room = roomAfter(
      placeFurniture(ROOM, { shape: CHAIR, cell: { x: 2, z: 4 }, rotation }),
    );

    expect(furnitureIn(room, 5).rotation).toBe(saved);
  });

  it("정수가 아닌 칸이나 90의 배수가 아닌 회전은 코드의 결함이라 오류를 던진다", () => {
    expect(() =>
      placeFurniture(ROOM, {
        shape: CHAIR,
        cell: { x: 2.5, z: 4 },
        rotation: 0,
      }),
    ).toThrow(/whole cells/);
    expect(() =>
      placeFurniture(ROOM, {
        shape: CHAIR,
        cell: { x: 2, z: 4 },
        rotation: 45,
      }),
    ).toThrow(/multiple of 90/);
  });
});

describe("moveFurniture", () => {
  it("옮긴 가구는 번호가 그대로이고, 원래 칸은 풀리고 새 칸이 막힌다", () => {
    const result = moveFurniture(ROOM, 3, {
      cell: { x: 2, z: 4 },
      rotation: 0,
    });
    const room = roomAfter(result);

    expect(result).toMatchObject({ ok: true, id: 3 });
    expect(furnitureIn(room, 3).cell).toEqual({ x: 2, z: 4 });
    expect(isBlocked(room, { x: 4, z: 4 })).toBe(false);
    expect(isBlocked(room, { x: 2, z: 4 })).toBe(true);
  });

  it("옮기기 전의 자기 자신과는 겹치지 않는 것으로 본다", () => {
    // 침대를 한 칸 앞으로 옮기면 원래 차지하던 (1..2, 1..2)를 다시 차지합니다.
    expect(
      moveFurniture(ROOM, 1, { cell: { x: 1, z: 1 }, rotation: 0 }),
    ).toMatchObject({ ok: true });
  });

  it("옮기면서 회전도 바꾼다", () => {
    const room = roomAfter(
      moveFurniture(ROOM, 1, { cell: { x: 1, z: 3 }, rotation: 90 }),
    );

    expect(footprintOf(furnitureIn(room, 1))).toEqual({
      x: 1,
      z: 3,
      width: 3,
      depth: 2,
    });
  });

  it.each([
    { to: { x: 1, z: 2 }, problems: [{ kind: "overlap", ids: [1] }] },
    { to: { x: 6, z: 0 }, problems: [{ kind: "outsideRoom" }] },
    { to: { x: 0, z: 3 }, problems: [{ kind: "blocksStart" }] },
  ])(
    "의자를 ($to.x, $to.z)로 옮길 수 없는 이유를 돌려준다",
    ({ to, problems }) => {
      expect(
        problemsOf(moveFurniture(ROOM, 3, { cell: to, rotation: 0 })),
      ).toEqual(problems);
    },
  );

  it("없는 번호나 벽에 거는 가구의 번호는 코드의 결함이라 오류를 던진다", () => {
    const to = { cell: { x: 2, z: 4 }, rotation: 0 };

    expect(() => moveFurniture(ROOM, 99, to)).toThrow(/no floor furniture 99/);
    expect(() => moveFurniture(ROOM, 4, to)).toThrow(/no floor furniture 4/);
  });

  it("정수가 아닌 칸이나 90의 배수가 아닌 회전은 코드의 결함이라 오류를 던진다", () => {
    expect(() =>
      moveFurniture(ROOM, 3, { cell: { x: 2, z: 4.5 }, rotation: 0 }),
    ).toThrow(/whole cells/);
    expect(() =>
      moveFurniture(ROOM, 3, { cell: { x: 2, z: 4 }, rotation: 100 }),
    ).toThrow(/multiple of 90/);
  });
});

describe("rotateFurniture", () => {
  it("가운데 칸을 축으로 돈다", () => {
    // 침대의 가운데 칸은 (1, 1)입니다. 90° 돌리면 (0..2, 0..1)을 차지합니다.
    const room = roomAfter(rotateFurniture(ROOM, 1, 90));
    const bed = furnitureIn(room, 1);

    expect(bed.rotation).toBe(90);
    expect(footprintOf(bed)).toEqual({ x: 0, z: 0, width: 3, depth: 2 });
    expect(middleCellOf(bed)).toEqual({ x: 1, z: 1 });
  });

  it("-90°로 돌리면 270°로 돌린 것과 같다", () => {
    expect(rotateFurniture(ROOM, 1, -90)).toEqual(
      rotateFurniture(ROOM, 1, 270),
    );
  });

  // 크기가 홀수인 가구, 짝수인 가구, 가로세로가 다른 가구를 모두 돌려 봅니다.
  it.each(Object.values(FURNITURE))(
    "$kind 를 네 번 돌리면 가운데 칸이 한 번도 움직이지 않고 정확히 제자리로 돌아온다",
    (shape) => {
      const start = buildRoom({
        width: 12,
        depth: 12,
        start: { x: 11, z: 11 },
        furniture: [{ id: 1, shape, cell: { x: 5, z: 5 }, rotation: 0 }],
        wallFurniture: [],
      });
      const middle = middleCellOf(furnitureIn(start, 1));
      let room = start;

      for (let turn = 0; turn < 4; turn++) {
        room = roomAfter(rotateFurniture(room, 1, 90));

        expect(middleCellOf(furnitureIn(room, 1))).toEqual(middle);
      }

      expect(room.layout).toEqual(start.layout);
    },
  );

  it("돌려서 방 밖으로 나가면 그 이유를 돌려준다", () => {
    // 러그의 가운데 칸은 (4, 0)이라, 90° 돌리면 (4..5, -1..1)을 차지합니다.
    expect(problemsOf(rotateFurniture(ROOM, 2, 90))).toEqual([
      { kind: "outsideRoom" },
    ]);
  });

  it("90의 배수가 아닌 회전이나 없는 번호는 코드의 결함이라 오류를 던진다", () => {
    expect(() => rotateFurniture(ROOM, 1, 45)).toThrow(/multiple of 90/);
    expect(() => rotateFurniture(ROOM, 99, 90)).toThrow(
      /no floor furniture 99/,
    );
  });
});

describe("removeFurniture", () => {
  it("치운 바닥 가구는 방에서 사라지고, 막던 칸이 풀린다", () => {
    const room = removeFurniture(ROOM, 1);

    expect(room.layout.furniture.map(({ id }) => id)).toEqual([2, 3]);
    expect(isBlocked(room, { x: 1, z: 0 })).toBe(false);
  });

  it("벽에 거는 가구도 치울 수 있다", () => {
    expect(removeFurniture(ROOM, 4).layout.wallFurniture).toEqual([]);
  });

  it("없는 번호는 코드의 결함이라 오류를 던진다", () => {
    expect(() => removeFurniture(ROOM, 99)).toThrow(/no furniture 99/);
  });
});

describe("placeWallFurniture", () => {
  it("벽에 건 가구는 새 번호를 받는다", () => {
    const result = placeWallFurniture(ROOM, {
      shape: WINDOW,
      wall: "left",
      along: 0,
    });

    expect(result).toMatchObject({ ok: true, id: 5 });
    expect(roomAfter(result).layout.wallFurniture).toContainEqual({
      id: 5,
      shape: WINDOW,
      wall: "left",
      along: 0,
    });
  });

  it("바닥 가구와는 서로 막지 않는다", () => {
    // 뒤쪽 벽의 2..3칸 앞에는 침대와 러그가 놓여 있습니다.
    expect(
      placeWallFurniture(ROOM, { shape: WINDOW, wall: "back", along: 2 }),
    ).toMatchObject({ ok: true });
  });

  it("같은 벽에서 겹치면 겹친 가구의 번호를, 벽을 넘으면 벽 밖이라고 돌려준다", () => {
    expect(
      problemsOf(
        placeWallFurniture(ROOM, { shape: WINDOW, wall: "back", along: -1 }),
      ),
    ).toEqual([{ kind: "outsideWall" }, { kind: "overlap", ids: [4] }]);
  });

  it("정수가 아닌 위치는 코드의 결함이라 오류를 던진다", () => {
    expect(() =>
      placeWallFurniture(ROOM, { shape: WINDOW, wall: "back", along: 2.5 }),
    ).toThrow(/whole cells/);
  });
});

describe("moveWallFurniture", () => {
  it("같은 벽 안에서 옮길 때는 옮기기 전의 자기 자신과 겹치지 않는 것으로 본다", () => {
    const room = roomAfter(
      moveWallFurniture(ROOM, 4, { wall: "back", along: 1 }),
    );

    expect(room.layout.wallFurniture).toEqual([
      { id: 4, shape: WINDOW, wall: "back", along: 1 },
    ]);
  });

  it("다른 벽으로 옮긴다", () => {
    const room = roomAfter(
      moveWallFurniture(ROOM, 4, { wall: "left", along: 3 }),
    );

    expect(room.layout.wallFurniture).toEqual([
      { id: 4, shape: WINDOW, wall: "left", along: 3 },
    ]);
  });

  it("옮길 수 없는 이유를 돌려준다", () => {
    const room = roomAfter(
      placeWallFurniture(ROOM, { shape: WINDOW, wall: "left", along: 0 }),
    );

    expect(
      problemsOf(moveWallFurniture(room, 4, { wall: "left", along: 1 })),
    ).toEqual([{ kind: "overlap", ids: [5] }]);
    expect(
      problemsOf(moveWallFurniture(room, 4, { wall: "left", along: 5 })),
    ).toEqual([{ kind: "outsideWall" }]);
  });

  it("없는 번호나 바닥 가구의 번호는 코드의 결함이라 오류를 던진다", () => {
    const to = { wall: "back", along: 2 } as const;

    expect(() => moveWallFurniture(ROOM, 99, to)).toThrow(
      /no wall furniture 99/,
    );
    expect(() => moveWallFurniture(ROOM, 1, to)).toThrow(/no wall furniture 1/);
  });
});
