import { describe, expect, it } from "vitest";

import {
  buildRoom,
  type Cell,
  floorSize,
  footprintOf,
  type FurnitureShape,
  isBlocked,
  type PlacedFurniture,
  type Room,
  type RoomLayout,
  type WallFurniture,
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

function layout(
  furniture: PlacedFurniture[],
  start: Cell = { x: 5, z: 5 },
): RoomLayout {
  return { width: 6, depth: 6, start, furniture, wallFurniture: [] };
}

describe("buildRoom", () => {
  it("방 밖으로 나간 가구는 받지 않는다", () => {
    expect(() =>
      buildRoom(layout([{ shape: BED, cell: { x: 5, z: 0 }, rotation: 0 }])),
    ).toThrow(/outside the room/);
  });

  // 2×3칸 침대를 오른쪽 벽에서 두 칸 떨어진 곳에 놓습니다.
  it.each([0, 180])(
    "%i도로 놓은 가구는 가로 2칸이라 방 안에 들어간다",
    (rotation) => {
      expect(() =>
        buildRoom(layout([{ shape: BED, cell: { x: 4, z: 0 }, rotation }])),
      ).not.toThrow();
    },
  );

  it.each([90, 270, -90])(
    "%i도로 돌린 가구는 가로 3칸이 되어 방 밖으로 나간다",
    (rotation) => {
      expect(() =>
        buildRoom(layout([{ shape: BED, cell: { x: 4, z: 0 }, rotation }])),
      ).toThrow(/outside the room/);
    },
  );

  it.each([45, 30, 90.5])(
    "%s도처럼 90의 배수가 아닌 회전은 받지 않는다",
    (rotation) => {
      expect(() =>
        buildRoom(layout([{ shape: BED, cell: { x: 0, z: 0 }, rotation }])),
      ).toThrow(/multiple of 90/);
    },
  );

  it("두 가구가 같은 칸을 차지하면 받지 않는다. 밟을 수 있는 러그도 마찬가지다", () => {
    // 침대는 (0..1, 0..2)를, 러그는 (1..3, 2..3)을 차지해서 (1, 2)가 겹칩니다.
    expect(() =>
      buildRoom(
        layout([
          { shape: BED, cell: { x: 0, z: 0 }, rotation: 0 },
          { shape: RUG, cell: { x: 1, z: 2 }, rotation: 0 },
        ]),
      ),
    ).toThrow(/same cell/);
  });

  it("맞닿기만 한 두 가구는 받는다", () => {
    expect(() =>
      buildRoom(
        layout([
          { shape: BED, cell: { x: 0, z: 0 }, rotation: 0 },
          { shape: RUG, cell: { x: 2, z: 0 }, rotation: 0 },
        ]),
      ),
    ).not.toThrow();
  });

  it("칸 번호가 정수가 아닌 가구는 받지 않는다", () => {
    expect(() =>
      buildRoom(layout([{ shape: BED, cell: { x: 0.5, z: 0 }, rotation: 0 }])),
    ).toThrow(/whole cells/);
  });

  it.each([0, -1, 1.5])(
    "가로 %s칸처럼 칸 수가 아닌 가구 모양은 받지 않는다",
    (width) => {
      expect(() =>
        buildRoom(
          layout([
            { shape: { ...BED, width }, cell: { x: 0, z: 0 }, rotation: 0 },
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

  it("시작 칸이 막혀 있으면 받지 않는다", () => {
    expect(() =>
      buildRoom(
        layout([{ shape: BED, cell: { x: 0, z: 0 }, rotation: 0 }], {
          x: 1,
          z: 2,
        }),
      ),
    ).toThrow(/start cell/);
  });

  it("시작 칸이 방 밖에 있으면 받지 않는다", () => {
    expect(() => buildRoom(layout([], { x: 6, z: 0 }))).toThrow(/start cell/);
  });

  it("시작 칸은 러그 위에 둘 수 있다", () => {
    expect(() =>
      buildRoom(
        layout([{ shape: RUG, cell: { x: 0, z: 0 }, rotation: 0 }], {
          x: 1,
          z: 1,
        }),
      ),
    ).not.toThrow();
  });
});

function blockedCells(room: Room): string[] {
  const cells: string[] = [];

  for (let z = 0; z < room.layout.depth; z++) {
    for (let x = 0; x < room.layout.width; x++) {
      if (isBlocked(room, { x, z })) {
        cells.push(`${x},${z}`);
      }
    }
  }

  return cells;
}

describe("isBlocked", () => {
  it("가구가 차지한 칸만 막힌다", () => {
    const room = buildRoom(
      layout([{ shape: BED, cell: { x: 1, z: 1 }, rotation: 0 }]),
    );

    expect(blockedCells(room)).toEqual([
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
      layout([{ shape: BED, cell: { x: 1, z: 1 }, rotation: 90 }]),
    );

    expect(blockedCells(room)).toEqual([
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
      layout([{ shape: RUG, cell: { x: 1, z: 1 }, rotation: 0 }]),
    );

    expect(blockedCells(room)).toEqual([]);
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

describe("buildRoom: 벽에 거는 가구", () => {
  const WINDOW = { kind: "window", width: 4 } as const;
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
      buildRoom(hang({ shape: WINDOW, wall: "back", along: 2 })),
    ).not.toThrow();
  });

  it("벽 길이를 넘는 창은 받지 않는다", () => {
    expect(() =>
      buildRoom(hang({ shape: WINDOW, wall: "back", along: 3 })),
    ).toThrow(/outside the wall/);
  });

  it("왼쪽 벽의 길이는 방의 깊이다", () => {
    expect(() =>
      buildRoom(hang({ shape: WINDOW, wall: "left", along: 1 })),
    ).toThrow(/outside the wall/);
  });

  it("벽의 시작보다 앞에서 걸린 창은 받지 않는다", () => {
    expect(() =>
      buildRoom(hang({ shape: WINDOW, wall: "back", along: -1 })),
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
          hang({ shape: { kind: "window", width }, wall: "back", along }),
        ),
      ).toThrow(/whole cells/);
    },
  );

  it("벽에 거는 가구는 바닥 칸을 막지 않는다", () => {
    const room = buildRoom(hang({ shape: WINDOW, wall: "back", along: 0 }));

    expect(blockedCells(room)).toEqual([]);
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
