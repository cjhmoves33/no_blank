import { describe, expect, it } from "vitest";

import { buildRoom } from "./room.ts";
import { startPosition } from "./start.ts";

describe("startPosition", () => {
  it("아무도 없으면 시작 칸의 중심에 나타난다", () => {
    const room = buildRoom({
      width: 6,
      depth: 6,
      start: { x: 2, z: 3 },
      furniture: [],
      wallFurniture: [],
    });

    expect(startPosition(room, [])).toEqual({ x: 1.25, z: 1.75 });
  });

  it("시작 칸에 누가 서 있으면 가장 가까운 빈 칸의 중심에 나타난다", () => {
    const room = buildRoom({
      width: 6,
      depth: 6,
      start: { x: 0, z: 0 },
      furniture: [],
      wallFurniture: [],
    });
    // 시작 칸 (0, 0)과 옆 칸 (1, 0)에 서 있어서, 거리가 같은 이웃 가운데 (0, 1)만 비어 있습니다.
    const others = [
      { x: 0.3, z: 0.2 },
      { x: 0.6, z: 0.4 },
    ];

    expect(startPosition(room, others)).toEqual({ x: 0.25, z: 0.75 });
  });

  it("막힌 칸은 더 가까워도 건너뛴다", () => {
    // 침대가 (0..1, 0..2)를 막습니다. 시작 칸 (2, 0) 둘레에서 거리 1인 칸은
    // 막혔거나(1, 0) 누가 서 있어서(3, 0), (2, 1) 거리가 √2인 칸 가운데 (3, 1)만 비어 있습니다.
    const room = buildRoom({
      width: 6,
      depth: 6,
      start: { x: 2, z: 0 },
      furniture: [
        {
          id: 1,
          shape: { kind: "bed", width: 2, depth: 3, walkable: false },
          cell: { x: 0, z: 0 },
          rotation: 0,
        },
      ],
      wallFurniture: [],
    });
    const others = [
      { x: 1.25, z: 0.25 },
      { x: 1.75, z: 0.25 },
      { x: 1.25, z: 0.75 },
    ];

    expect(startPosition(room, others)).toEqual({ x: 1.75, z: 0.75 });
  });
});
