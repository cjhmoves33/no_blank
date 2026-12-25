import { describe, expect, it } from "vitest";

import { FURNITURE } from "./default-room.ts";
import {
  alongAround,
  blockedCells,
  buildRoom,
  type Cell,
  cellAround,
  floorSize,
  footprintOf,
  type FurnitureShape,
  isBlocked,
  middleCellOf,
  type PlacedFurniture,
  type Room,
  type RoomLayout,
  type WallFurniture,
  wallMiddleOf,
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

const DESK: FurnitureShape = {
  kind: "desk",
  width: 2,
  depth: 1,
  walkable: false,
};

function layout(
  furniture: PlacedFurniture[],
  start: Cell = { x: 5, z: 5 },
): RoomLayout {
  return { width: 6, depth: 6, start, furniture, wallFurniture: [] };
}

describe("buildRoom", () => {
  it("방 밖으로 나간 가구는 받지 않는다", () => {
    expect(() =>
      buildRoom(
        layout([{ id: 1, shape: BED, cell: { x: 5, z: 0 }, rotation: 0 }]),
      ),
    ).toThrow(/outside the room/);
  });

  // 2×3칸 침대를 오른쪽 벽에서 두 칸 떨어진 곳에 놓습니다.
  it.each([0, 180])(
    "%i도로 놓은 가구는 가로 2칸이라 방 안에 들어간다",
    (rotation) => {
      expect(() =>
        buildRoom(
          layout([{ id: 1, shape: BED, cell: { x: 4, z: 0 }, rotation }]),
        ),
      ).not.toThrow();
    },
  );

  it.each([90, 270, -90])(
    "%i도로 돌린 가구는 가로 3칸이 되어 방 밖으로 나간다",
    (rotation) => {
      expect(() =>
        buildRoom(
          layout([{ id: 1, shape: BED, cell: { x: 4, z: 0 }, rotation }]),
        ),
      ).toThrow(/outside the room/);
    },
  );

  it.each([45, 30, 90.5])(
    "%s도처럼 90의 배수가 아닌 회전은 받지 않는다",
    (rotation) => {
      expect(() =>
        buildRoom(
          layout([{ id: 1, shape: BED, cell: { x: 0, z: 0 }, rotation }]),
        ),
      ).toThrow(/multiple of 90/);
    },
  );

  it("막는 가구 둘이 같은 칸을 차지하면 받지 않는다", () => {
    // 첫 침대는 (0..1, 0..2)를, 둘째 침대는 (1..2, 2..4)를 차지해서 (1, 2)가 겹칩니다.
    expect(() =>
      buildRoom(
        layout([
          { id: 1, shape: BED, cell: { x: 0, z: 0 }, rotation: 0 },
          { id: 2, shape: BED, cell: { x: 1, z: 2 }, rotation: 0 },
        ]),
      ),
    ).toThrow(/overlaps furniture 1/);
  });

  it("러그 둘이 같은 칸을 차지하면 받지 않는다", () => {
    expect(() =>
      buildRoom(
        layout([
          { id: 1, shape: RUG, cell: { x: 0, z: 0 }, rotation: 0 },
          { id: 2, shape: RUG, cell: { x: 2, z: 1 }, rotation: 0 },
        ]),
      ),
    ).toThrow(/overlaps furniture 1/);
  });

  it("러그와 막는 가구는 같은 칸을 차지할 수 있고, 그 칸은 막힌다", () => {
    // 침대는 (0..1, 0..2)를, 러그는 (1..3, 2..3)을 차지해서 (1, 2)가 겹칩니다.
    const room = buildRoom(
      layout([
        { id: 1, shape: BED, cell: { x: 0, z: 0 }, rotation: 0 },
        { id: 2, shape: RUG, cell: { x: 1, z: 2 }, rotation: 0 },
      ]),
    );

    expect(isBlocked(room, { x: 1, z: 2 })).toBe(true);
  });

  it("맞닿기만 한 두 가구는 받는다", () => {
    expect(() =>
      buildRoom(
        layout([
          { id: 1, shape: BED, cell: { x: 0, z: 0 }, rotation: 0 },
          { id: 2, shape: BED, cell: { x: 2, z: 0 }, rotation: 0 },
        ]),
      ),
    ).not.toThrow();
  });

  it("번호가 같은 가구가 둘 있으면 받지 않는다. 벽에 거는 가구와도 마찬가지다", () => {
    expect(() =>
      buildRoom({
        ...layout([{ id: 1, shape: BED, cell: { x: 0, z: 0 }, rotation: 0 }]),
        wallFurniture: [
          {
            id: 1,
            shape: { kind: "window", width: 2 },
            wall: "back",
            along: 0,
          },
        ],
      }),
    ).toThrow(/unique/);
  });

  it("번호가 정수가 아닌 가구는 받지 않는다", () => {
    expect(() =>
      buildRoom(
        layout([{ id: 1.5, shape: BED, cell: { x: 0, z: 0 }, rotation: 0 }]),
      ),
    ).toThrow(/integers/);
  });

  it("칸 번호가 정수가 아닌 가구는 받지 않는다", () => {
    expect(() =>
      buildRoom(
        layout([{ id: 1, shape: BED, cell: { x: 0.5, z: 0 }, rotation: 0 }]),
      ),
    ).toThrow(/whole cells/);
  });

  it.each([0, -1, 1.5])(
    "가로 %s칸처럼 칸 수가 아닌 가구 모양은 받지 않는다",
    (width) => {
      expect(() =>
        buildRoom(
          layout([
            {
              id: 1,
              shape: { ...BED, width },
              cell: { x: 0, z: 0 },
              rotation: 0,
            },
          ]),
        ),
      ).toThrow(/whole cells/);
    },
  );

  it.each([0, 6.5])("너비 %s칸처럼 칸 수가 아닌 방은 받지 않는다", (width) => {
    expect(() =>
      buildRoom({
        width,
        depth: 6,
        start: { x: 0, z: 0 },
        furniture: [],
        wallFurniture: [],
      }),
    ).toThrow(/whole cells/);
  });

  it("칸 번호가 정수가 아닌 시작 칸은 받지 않는다", () => {
    expect(() => buildRoom(layout([], { x: 0.5, z: 0.5 }))).toThrow(
      /whole cells/,
    );
  });

  it("시작 칸을 막는 가구는 받지 않는다", () => {
    expect(() =>
      buildRoom(
        layout([{ id: 1, shape: BED, cell: { x: 0, z: 0 }, rotation: 0 }], {
          x: 1,
          z: 2,
        }),
      ),
    ).toThrow(/blocks the start cell/);
  });

  it("시작 칸이 방 밖에 있으면 받지 않는다", () => {
    expect(() => buildRoom(layout([], { x: 6, z: 0 }))).toThrow(
      /start cell .* outside the room/,
    );
  });

  it("시작 칸은 러그 위에 둘 수 있다", () => {
    expect(() =>
      buildRoom(
        layout([{ id: 1, shape: RUG, cell: { x: 0, z: 0 }, rotation: 0 }], {
          x: 1,
          z: 1,
        }),
      ),
    ).not.toThrow();
  });
});

/** 막힌 칸들을 "x,z" 로 적어, 기대값을 한눈에 읽을 수 있게 합니다. */
function blockedNames(room: Room): string[] {
  return blockedCells(room).map(({ x, z }) => `${x},${z}`);
}

describe("isBlocked", () => {
  it("가구가 차지한 칸만 막힌다", () => {
    const room = buildRoom(
      layout([{ id: 1, shape: BED, cell: { x: 1, z: 1 }, rotation: 0 }]),
    );

    expect(blockedNames(room)).toEqual([
      "1,1",
      "2,1",
      "1,2",
      "2,2",
      "1,3",
      "2,3",
    ]);
  });

  it("90도 돌린 가구는 가로와 세로가 바뀐 칸을 막는다", () => {
    const room = buildRoom(
      layout([{ id: 1, shape: BED, cell: { x: 1, z: 1 }, rotation: 90 }]),
    );

    expect(blockedNames(room)).toEqual([
      "1,1",
      "2,1",
      "3,1",
      "1,2",
      "2,2",
      "3,2",
    ]);
  });

  it("러그는 막지 않는다", () => {
    const room = buildRoom(
      layout([{ id: 1, shape: RUG, cell: { x: 1, z: 1 }, rotation: 0 }]),
    );

    expect(blockedNames(room)).toEqual([]);
  });

  it.each([
    { x: -1, z: 0 },
    { x: 0, z: -1 },
    { x: 6, z: 0 },
    { x: 0, z: 6 },
  ])("방 밖의 칸($x, $z)은 막혀 있다", (cell) => {
    expect(isBlocked(buildRoom(layout([])), cell)).toBe(true);
  });
});

describe("footprintOf", () => {
  it("돌리지 않은 가구는 놓인 칸에서 가로와 세로만큼 차지한다", () => {
    expect(
      footprintOf({ shape: BED, cell: { x: 1, z: 2 }, rotation: 0 }),
    ).toEqual({ x: 1, z: 2, width: 2, depth: 3 });
  });

  it("90도 돌린 가구는 가로와 세로가 바뀐 칸 묶음을 차지한다", () => {
    expect(
      footprintOf({ shape: BED, cell: { x: 1, z: 2 }, rotation: 90 }),
    ).toEqual({ x: 1, z: 2, width: 3, depth: 2 });
  });
});

describe("middleCellOf", () => {
  it("돌리지 않은 가구에서는 모양의 가운데 칸이다", () => {
    // 2×3칸 침대의 가운데 칸은 가로 두 칸 가운데 원점 쪽, 세로 세 칸 가운데 둘째 칸입니다.
    expect(
      middleCellOf({ shape: BED, cell: { x: 1, z: 2 }, rotation: 0 }),
    ).toEqual({ x: 1, z: 3 });
  });

  it("가로와 세로가 모두 짝수인 가구에서는 원점 쪽 칸이다", () => {
    expect(
      middleCellOf({ shape: DESK, cell: { x: 3, z: 3 }, rotation: 0 }),
    ).toEqual({ x: 3, z: 3 });
  });

  // 침대를 (1, 2)에 0°로 놓았을 때의 가운데 칸 (1, 3)이 돌린 뒤에도 같은 칸에 있도록 놓은 위치입니다.
  it.each([
    { rotation: 90, cell: { x: 0, z: 2 } },
    { rotation: 180, cell: { x: 0, z: 2 } },
    { rotation: 270, cell: { x: 0, z: 3 } },
  ])(
    "가구와 함께 돈다: $rotation°로 돌린 침대의 가운데 칸",
    ({ rotation, cell }) => {
      expect(middleCellOf({ shape: BED, cell, rotation })).toEqual({
        x: 1,
        z: 3,
      });
    },
  );
});

describe("cellAround", () => {
  // 크기가 홀수인 가구, 짝수인 가구, 가로세로가 다른 가구를 모두 돌려 봅니다.
  it.each(
    Object.values(FURNITURE).flatMap((shape) =>
      [0, 90, 180, 270, -90].map((rotation) => ({
        kind: shape.kind,
        shape,
        rotation,
      })),
    ),
  )(
    "$kind $rotation°: 가운데 칸에서 원점 쪽 칸을 되찾는다",
    ({ shape, rotation }) => {
      const cell = { x: 4, z: 1 };

      expect(
        cellAround(shape, middleCellOf({ shape, cell, rotation }), rotation),
      ).toEqual(cell);
    },
  );
});

describe("wallMiddleOf, alongAround", () => {
  it.each([
    { width: 1, along: 3, middle: 3 },
    { width: 3, along: 3, middle: 4 },
    { width: 4, along: 3, middle: 4 },
  ])(
    "너비 $width칸 창을 $along칸에 걸면 가운데 칸은 $middle칸이다(짝수면 원점 쪽)",
    ({ width, along, middle }) => {
      const shape = { kind: "window", width } as const;

      expect(wallMiddleOf({ shape, wall: "back", along })).toBe(middle);
      expect(alongAround(shape, middle)).toBe(along);
    },
  );
});

describe("buildRoom: 벽에 거는 가구", () => {
  const WINDOW = { kind: "window", width: 4 } as const;
  const SMALL_WINDOW = { kind: "window", width: 2 } as const;
  // 너비 6칸, 깊이 4칸이라 뒤쪽 벽은 6칸, 왼쪽 벽은 4칸 길이입니다.
  const NARROW: RoomLayout = {
    width: 6,
    depth: 4,
    start: { x: 5, z: 3 },
    furniture: [],
    wallFurniture: [],
  };
  const hang = (...wallFurniture: WallFurniture[]): RoomLayout => ({
    ...NARROW,
    wallFurniture,
  });

  it("뒤쪽 벽에서는 방의 너비 안에 걸린 창을 받는다", () => {
    expect(() =>
      buildRoom(hang({ id: 1, shape: WINDOW, wall: "back", along: 2 })),
    ).not.toThrow();
  });

  it("벽 길이를 넘는 창은 받지 않는다", () => {
    expect(() =>
      buildRoom(hang({ id: 1, shape: WINDOW, wall: "back", along: 3 })),
    ).toThrow(/outside the wall/);
  });

  it("왼쪽 벽의 길이는 방의 깊이다", () => {
    expect(() =>
      buildRoom(hang({ id: 1, shape: WINDOW, wall: "left", along: 1 })),
    ).toThrow(/outside the wall/);
  });

  it("벽의 시작보다 앞에서 걸린 창은 받지 않는다", () => {
    expect(() =>
      buildRoom(hang({ id: 1, shape: WINDOW, wall: "back", along: -1 })),
    ).toThrow(/outside the wall/);
  });

  it.each([
    { along: 0.5, width: 4 },
    { along: 0, width: 0 },
    { along: 0, width: 1.5 },
  ])(
    "위치 $along, 너비 $width: 칸 수가 아닌 창은 받지 않는다",
    ({ along, width }) => {
      expect(() =>
        buildRoom(
          hang({
            id: 1,
            shape: { kind: "window", width },
            wall: "back",
            along,
          }),
        ),
      ).toThrow(/whole cells/);
    },
  );

  it("같은 벽에서 겹친 창은 받지 않는다", () => {
    expect(() =>
      buildRoom(
        hang(
          { id: 1, shape: SMALL_WINDOW, wall: "back", along: 0 },
          { id: 2, shape: SMALL_WINDOW, wall: "back", along: 1 },
        ),
      ),
    ).toThrow(/overlaps furniture 1/);
  });

  it("맞닿기만 한 창과, 다른 벽에서 같은 칸에 걸린 창은 받는다", () => {
    expect(() =>
      buildRoom(
        hang(
          { id: 1, shape: SMALL_WINDOW, wall: "back", along: 0 },
          { id: 2, shape: SMALL_WINDOW, wall: "back", along: 2 },
          { id: 3, shape: SMALL_WINDOW, wall: "left", along: 0 },
        ),
      ),
    ).not.toThrow();
  });

  it("벽에 거는 가구는 바닥 칸을 막지 않는다", () => {
    const room = buildRoom(
      hang({ id: 1, shape: WINDOW, wall: "back", along: 0 }),
    );

    expect(blockedNames(room)).toEqual([]);
  });
});

describe("floorSize", () => {
  it("바닥의 크기는 칸 수에 칸 한 변(0.5m)을 곱한 미터다", () => {
    expect(
      floorSize({
        width: 12,
        depth: 8,
        start: { x: 0, z: 0 },
        furniture: [],
        wallFurniture: [],
      }),
    ).toEqual({ width: 6, depth: 4 });
  });
});
