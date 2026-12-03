import {
  buildRoom,
  type Cell,
  footprintOf,
  type FurnitureShape,
  type Room,
  type Wall,
} from "@no-blank/room-rules";
import { describe, expect, it } from "vitest";

import {
  decorate,
  type Decorating,
  type DecoratingAction,
  previewOf,
  roomWithoutHeld,
  startDecorating,
} from "./decorating";
import { POINTING_NOWHERE } from "./pointing";

const BED: FurnitureShape = {
  kind: "bed",
  width: 2,
  depth: 3,
  walkable: false,
};
const CHAIR: FurnitureShape = {
  kind: "chair",
  width: 1,
  depth: 1,
  walkable: false,
};
const WINDOW = { kind: "window", width: 2 } as const;

// 6×6칸 방입니다. 침대는 (1..2, 0..2)를 막고 가운데 칸은 (1, 1)입니다. 의자는 (4, 4)를 막습니다.
// 창은 뒤쪽 벽의 0..1칸에 걸려 있고, 시작 칸은 (0, 3)입니다.
const ROOM = buildRoom({
  width: 6,
  depth: 6,
  start: { x: 0, z: 3 },
  furniture: [
    { id: 1, shape: BED, cell: { x: 1, z: 0 }, rotation: 0 },
    { id: 3, shape: CHAIR, cell: { x: 4, z: 4 }, rotation: 0 },
  ],
  wallFurniture: [{ id: 4, shape: WINDOW, wall: "back", along: 0 }],
});

function run(...actions: DecoratingAction[]): Decorating {
  return actions.reduce(decorate, startDecorating(ROOM));
}

function pointAt(floor: Cell): DecoratingAction {
  return { type: "point", pointing: { floor, wall: null } };
}

function pointAtWall(wall: Wall, along: number): DecoratingAction {
  return { type: "point", pointing: { floor: null, wall: { wall, along } } };
}

function floorPreview(state: Decorating) {
  const preview = previewOf(state);

  if (preview?.on !== "floor") {
    throw new Error("바닥 가구의 미리 보기가 없습니다.");
  }

  return preview;
}

function ids(room: Room): number[] {
  return [...room.layout.furniture, ...room.layout.wallFurniture].map(
    ({ id }) => id,
  );
}

describe("목록에서 고른 가구", () => {
  it("가리키는 칸에 가운데 칸이 오게 미리 보이고, 누르면 그 모습대로 놓인다", () => {
    const aimed = run({ type: "holdNew", shape: BED }, pointAt({ x: 4, z: 1 }));

    // 2×3칸 침대의 가운데 칸은 원점 쪽 칸에서 (0, 1)만큼 떨어져 있습니다.
    expect(previewOf(aimed)).toEqual({
      on: "floor",
      furniture: { shape: BED, cell: { x: 4, z: 0 }, rotation: 0 },
      problems: [],
    });

    const dropped = decorate(aimed, { type: "drop" });

    expect(dropped.held).toBeNull();
    expect(dropped.room.layout.furniture.at(-1)).toEqual({
      id: 5,
      shape: BED,
      cell: { x: 4, z: 0 },
      rotation: 0,
    });
  });

  it("놓을 수 없는 칸이면 이유를 미리 보여 주고, 눌러도 놓이지 않고 계속 들고 있다", () => {
    const aimed = run(
      { type: "holdNew", shape: CHAIR },
      pointAt({ x: 4, z: 4 }),
    );
    const dropped = decorate(aimed, { type: "drop" });

    expect(previewOf(aimed)?.problems).toEqual([{ kind: "overlap", ids: [3] }]);
    expect(dropped.room).toBe(ROOM);
    expect(dropped.held).toEqual(aimed.held);
  });

  it("아무 데도 가리키지 않으면 미리 보기가 없고, 눌러도 놓이지 않는다", () => {
    const state = run(
      { type: "holdNew", shape: CHAIR },
      { type: "point", pointing: POINTING_NOWHERE },
    );

    expect(previewOf(state)).toBeNull();
    expect(decorate(state, { type: "drop" }).room).toBe(ROOM);
  });

  it("R 로 돌리면 가리키는 가운데 칸을 축으로 돌고, 네 번 돌리면 처음으로 돌아온다", () => {
    const aimed = run({ type: "holdNew", shape: BED }, pointAt({ x: 4, z: 3 }));
    const rotate: DecoratingAction = { type: "rotate" };
    const once = decorate(aimed, rotate);

    expect(footprintOf(floorPreview(once).furniture)).toEqual({
      x: 3,
      z: 2,
      width: 3,
      depth: 2,
    });
    expect([rotate, rotate, rotate].reduce(decorate, once).held).toEqual(
      aimed.held,
    );
  });

  it("치우거나 취소하면 손에서 놓고, 방은 그대로다", () => {
    for (const type of ["remove", "cancel"] as const) {
      const state = run(
        { type: "holdNew", shape: CHAIR },
        pointAt({ x: 2, z: 4 }),
        { type },
      );

      expect(state.held).toBeNull();
      expect(state.room).toBe(ROOM);
    }
  });
});

describe("방에 놓인 가구", () => {
  // 침대의 가운데 칸 (1, 1)이 아니라 (2, 2)를 눌러 듭니다.
  const picked = run(pointAt({ x: 2, z: 2 }), { type: "pickUp", id: 1 });

  it("들면 원래 자리에서 사라지고, 누른 칸을 가리키는 동안은 원래 자리에 미리 보인다", () => {
    expect(ids(roomWithoutHeld(picked.room, picked.held))).toEqual([3, 4]);
    expect(floorPreview(picked)).toEqual({
      on: "floor",
      furniture: { shape: BED, cell: { x: 1, z: 0 }, rotation: 0 },
      problems: [],
    });
  });

  it("누른 칸과 가구 사이의 거리를 지키며 옮기고, 내려놓으면 번호는 그대로다", () => {
    const dropped = [pointAt({ x: 3, z: 4 }), { type: "drop" } as const].reduce(
      decorate,
      picked,
    );

    expect(dropped.room.layout.furniture).toContainEqual({
      id: 1,
      shape: BED,
      cell: { x: 2, z: 2 },
      rotation: 0,
    });
  });

  it("든 채로 돌리면 가구의 가운데 칸을 축으로 돈다", () => {
    const turned = decorate(picked, { type: "rotate" });

    // 가운데 칸 (1, 1)을 축으로 90° 돌린 침대는 (0..2, 0..1)을 차지합니다.
    expect(footprintOf(floorPreview(turned).furniture)).toEqual({
      x: 0,
      z: 0,
      width: 3,
      depth: 2,
    });
  });

  it("취소하면 방은 그대로라 원래 자리로 돌아간다", () => {
    const cancelled = [
      pointAt({ x: 4, z: 1 }),
      { type: "rotate" } as const,
      { type: "cancel" } as const,
    ].reduce(decorate, picked);

    expect(cancelled.held).toBeNull();
    expect(roomWithoutHeld(cancelled.room, cancelled.held)).toBe(ROOM);
  });

  it("치우면 방에서 사라진다", () => {
    const removed = decorate(picked, { type: "remove" });

    expect(removed.held).toBeNull();
    expect(ids(removed.room)).toEqual([3, 4]);
  });

  it("이미 든 가구가 있으면 다른 가구를 들지 않는다", () => {
    expect(decorate(picked, { type: "pickUp", id: 3 }).held).toBe(picked.held);
  });
});

describe("벽에 거는 가구", () => {
  it("목록에서 고른 창은 가리키는 벽의 칸에 가운데 칸이 오게 걸린다", () => {
    const dropped = run(
      { type: "holdNewWall", shape: WINDOW },
      pointAtWall("left", 3),
      { type: "drop" },
    );

    expect(dropped.room.layout.wallFurniture).toContainEqual({
      id: 5,
      shape: WINDOW,
      wall: "left",
      along: 3,
    });
  });

  it("너비가 4칸인 창은 가리키는 칸이 원점 쪽 두 번째 칸에 오게 걸린다", () => {
    const aimed = run(
      { type: "holdNewWall", shape: { kind: "window", width: 4 } },
      pointAtWall("left", 3),
    );

    expect(previewOf(aimed)?.furniture).toMatchObject({
      wall: "left",
      along: 2,
    });
  });

  it("같은 벽의 창과 겹치면 이유를 미리 보여 준다", () => {
    const aimed = run(
      { type: "holdNewWall", shape: WINDOW },
      pointAtWall("back", 1),
    );

    expect(previewOf(aimed)?.problems).toEqual([{ kind: "overlap", ids: [4] }]);
  });

  it("걸린 창을 들어 다른 벽으로 옮길 때도 누른 칸과 창 사이의 거리를 지킨다", () => {
    // 창은 뒤쪽 벽의 0..1칸에 있고 가운데 칸은 0입니다. 1칸을 눌러 듭니다.
    const dropped = run(
      pointAtWall("back", 1),
      { type: "pickUp", id: 4 },
      pointAtWall("left", 4),
      { type: "drop" },
    );

    expect(dropped.room.layout.wallFurniture).toEqual([
      { id: 4, shape: WINDOW, wall: "left", along: 3 },
    ]);
  });

  it("돌리지 않는다", () => {
    const held = run({ type: "holdNewWall", shape: WINDOW });

    expect(decorate(held, { type: "rotate" })).toBe(held);
  });
});

it("다시 시작하면 든 가구를 놓고 넘겨준 방으로 돌아간다", () => {
  const other = buildRoom({ ...ROOM.layout, furniture: [] });
  const reset = run(
    { type: "holdNew", shape: CHAIR },
    { type: "reset", room: other },
  );

  expect(reset.held).toBeNull();
  expect(reset.room).toBe(other);
});
