import { describe, expect, it } from "vitest";

import { DEFAULT_ROOM } from "./default-room.ts";
import { CELL_SIZE, CHARACTER_RADIUS } from "./measurements.ts";
import { buildRoom, type FloorPoint, isBlocked, type Room } from "./room.ts";
import { startPosition } from "./start.ts";
import { moveCharacter, type Stance, walk } from "./walk.ts";

// 6×6칸(3m × 3m)의 빈 방입니다.
const EMPTY_ROOM = buildRoom({
  width: 6,
  depth: 6,
  start: { x: 0, z: 0 },
  furniture: [],
  wallFurniture: [],
});

// x = 3 칸 줄(1.5m ~ 2.0m)을 앞뒤로 가로막는 한 칸 두께의 선반입니다.
const WALLED_ROOM = buildRoom({
  width: 6,
  depth: 6,
  start: { x: 0, z: 0 },
  furniture: [
    {
      shape: { kind: "shelf", width: 1, depth: 6, walkable: false },
      cell: { x: 3, z: 0 },
      rotation: 0,
    },
  ],
  wallFurniture: [],
});
const SHELF_FACE = 1.5;

/** 캐릭터 중심에서 가장 가까운 막힌 칸(방 밖 포함)까지의 거리입니다. */
function clearance(room: Room, at: FloorPoint): number {
  let nearest = Infinity;

  for (let z = -1; z <= room.layout.depth; z++) {
    for (let x = -1; x <= room.layout.width; x++) {
      if (isBlocked(room, { x, z })) {
        const dx = Math.max(
          x * CELL_SIZE - at.x,
          0,
          at.x - (x + 1) * CELL_SIZE,
        );
        const dz = Math.max(
          z * CELL_SIZE - at.z,
          0,
          at.z - (z + 1) * CELL_SIZE,
        );

        nearest = Math.min(nearest, Math.hypot(dx, dz));
      }
    }
  }

  return nearest;
}

/** 실행할 때마다 같은 수열을 내는 난수입니다. */
function seededRandom(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;

    return state / 2 ** 32;
  };
}

function expectAt(actual: FloorPoint, expected: FloorPoint): void {
  expect(actual.x).toBeCloseTo(expected.x, 9);
  expect(actual.z).toBeCloseTo(expected.z, 9);
}

describe("moveCharacter", () => {
  // 반지름이 칸의 절반 이상이면 한 칸 너비의 틈을 지나가지 못하고, 시작 칸의 중심에 나타난
  // 캐릭터가 벽과 겹치며, 양옆이 막힌 칸에서 한 번 밀어내는 계산으로는 겹침이 풀리지 않습니다.
  it("캐릭터 원은 칸 하나 안에 들어간다", () => {
    expect(CHARACTER_RADIUS).toBeLessThan(CELL_SIZE / 2);
  });

  it("막힌 것이 없으면 걸음만큼 그대로 간다", () => {
    expectAt(
      moveCharacter(EMPTY_ROOM, { x: 1.5, z: 1.5 }, { x: 0.1, z: -0.05 }),
      { x: 1.6, z: 1.45 },
    );
  });

  it("가구 앞에서는 반지름만큼 떨어져 멈춘다", () => {
    expectAt(moveCharacter(WALLED_ROOM, { x: 1.0, z: 1.5 }, { x: 0.4, z: 0 }), {
      x: SHELF_FACE - CHARACTER_RADIUS,
      z: 1.5,
    });
  });

  it("방의 벽 앞에서도 반지름만큼 떨어져 멈춘다", () => {
    expectAt(moveCharacter(EMPTY_ROOM, { x: 0.5, z: 1.5 }, { x: -0.4, z: 0 }), {
      x: CHARACTER_RADIUS,
      z: 1.5,
    });
  });

  it("비스듬히 부딪히면 막힌 면을 따라 미끄러진다", () => {
    expectAt(
      moveCharacter(WALLED_ROOM, { x: 1.0, z: 1.5 }, { x: 0.4, z: 0.3 }),
      { x: SHELF_FACE - CHARACTER_RADIUS, z: 1.8 },
    );
  });

  it("한 걸음이 커도 한 칸 두께의 가구를 뚫고 지나가지 않는다", () => {
    expectAt(moveCharacter(WALLED_ROOM, { x: 1.0, z: 1.5 }, { x: 1.2, z: 0 }), {
      x: SHELF_FACE - CHARACTER_RADIUS,
      z: 1.5,
    });
  });

  it("한 칸 너비의 틈은 지나간다", () => {
    // x = 3 칸 줄에서 z = 2 칸(1.0m ~ 1.5m)만 비어 있습니다.
    const room = buildRoom({
      width: 6,
      depth: 6,
      start: { x: 0, z: 0 },
      furniture: [
        {
          shape: { kind: "shelf", width: 1, depth: 2, walkable: false },
          cell: { x: 3, z: 0 },
          rotation: 0,
        },
        {
          shape: { kind: "shelf", width: 1, depth: 3, walkable: false },
          cell: { x: 3, z: 3 },
          rotation: 0,
        },
      ],
      wallFurniture: [],
    });

    expectAt(moveCharacter(room, { x: 1.0, z: 1.25 }, { x: 1.5, z: 0 }), {
      x: 2.5,
      z: 1.25,
    });
  });

  it("러그 위로는 막히지 않고 지나간다", () => {
    const room = buildRoom({
      width: 6,
      depth: 6,
      start: { x: 0, z: 0 },
      furniture: [
        {
          shape: { kind: "rug", width: 3, depth: 2, walkable: true },
          cell: { x: 2, z: 2 },
          rotation: 0,
        },
      ],
      wallFurniture: [],
    });

    expectAt(moveCharacter(room, { x: 0.75, z: 1.25 }, { x: 1.5, z: 0 }), {
      x: 2.25,
      z: 1.25,
    });
  });

  it("어떤 걸음으로 걸어도 막힌 칸과 방 밖에 겹치지 않는다", () => {
    const room = buildRoom(DEFAULT_ROOM);
    const random = seededRandom(64);
    let at = startPosition(room, []);

    for (let i = 0; i < 5000; i++) {
      const angle = random() * 2 * Math.PI;
      const length = random() * 0.6;

      at = moveCharacter(room, at, {
        x: Math.cos(angle) * length,
        z: Math.sin(angle) * length,
      });

      expect(clearance(room, at), `${i}번째 걸음`).toBeGreaterThanOrEqual(
        CHARACTER_RADIUS - 1e-9,
      );
    }
  });
});

// 12×12칸(6m × 6m)의 빈 방입니다.
const OPEN_ROOM = buildRoom({
  width: 12,
  depth: 12,
  start: { x: 0, z: 0 },
  furniture: [],
  wallFurniture: [],
});
const MIDDLE: Stance = { at: { x: 3, z: 3 }, facing: 0 };
// 시점이 바라보는 방위입니다. 0 이면 +z, π/2 이면 +x 를 봅니다.
const TOWARD_X = Math.PI / 2;

describe("walk", () => {
  it("W 를 누르면 시점이 바라보는 쪽으로 1초에 1.3m 걷는다", () => {
    const { stance } = walk(OPEN_ROOM, MIDDLE, {
      keys: { forward: 1, right: 0 },
      ahead: TOWARD_X,
      seconds: 0.5,
    });

    expectAt(stance.at, { x: 3.65, z: 3 });
  });

  it("D 를 누르면 시점의 오른쪽으로 걷는다", () => {
    // +x 를 바라볼 때 오른쪽은 +z 입니다.
    const { stance } = walk(OPEN_ROOM, MIDDLE, {
      keys: { forward: 0, right: 1 },
      ahead: TOWARD_X,
      seconds: 0.5,
    });

    expectAt(stance.at, { x: 3, z: 3.65 });
  });

  it("W 와 D 를 함께 눌러 대각선으로 걸어도 빨라지지 않는다", () => {
    const { stance } = walk(OPEN_ROOM, MIDDLE, {
      keys: { forward: 1, right: 1 },
      ahead: TOWARD_X,
      seconds: 0.5,
    });

    // 0.65m 를 +x 와 +z 사이의 45° 방향으로 갑니다.
    expectAt(stance.at, {
      x: 3 + 0.65 * Math.SQRT1_2,
      z: 3 + 0.65 * Math.SQRT1_2,
    });
  });

  it("키를 누르지 않으면 그 자리에서 방향을 그대로 두고 서 있는다", () => {
    const facingX: Stance = { at: { x: 3, z: 3 }, facing: TOWARD_X };

    expect(
      walk(OPEN_ROOM, facingX, {
        keys: { forward: 0, right: 0 },
        ahead: 0,
        seconds: 0.5,
      }),
    ).toEqual({ stance: facingX, walking: false });
  });

  it("걷는 방향으로 몸을 돌리되 1초에 720°까지만 돈다", () => {
    // +z 를 보던 캐릭터가 +x 로 걷기 시작하면, 0.1초 동안 90° 가운데 72° 를 돕니다.
    const { stance } = walk(OPEN_ROOM, MIDDLE, {
      keys: { forward: 1, right: 0 },
      ahead: TOWARD_X,
      seconds: 0.1,
    });

    expect(stance.facing).toBeCloseTo((72 * Math.PI) / 180, 9);
  });

  it("다 돌면 걷는 방향에서 멈춘다", () => {
    const { stance } = walk(OPEN_ROOM, MIDDLE, {
      keys: { forward: 1, right: 0 },
      ahead: TOWARD_X,
      seconds: 0.5,
    });

    expect(stance.facing).toBeCloseTo(TOWARD_X, 9);
  });

  it("가까운 쪽으로 돈다", () => {
    // 170° 를 보던 캐릭터가 -170° 쪽으로 걸으면, 반대로 340° 를 돌지 않고 20° 만 돕니다.
    const degrees = (value: number) => (value * Math.PI) / 180;
    const { stance } = walk(
      OPEN_ROOM,
      { at: { x: 3, z: 3 }, facing: degrees(170) },
      { keys: { forward: 1, right: 0 }, ahead: degrees(-170), seconds: 0.01 },
    );

    expect(stance.facing).toBeCloseTo(degrees(177.2), 9);
  });

  it("벽에 막혀 움직이지 못해도 키를 누르는 동안은 걷는 중이다", () => {
    // 뒤쪽 벽(z = 0)에 붙어 서서 벽 쪽(-z)으로 걷습니다.
    const atWall: Stance = {
      at: { x: 3, z: CHARACTER_RADIUS },
      facing: Math.PI,
    };
    const result = walk(OPEN_ROOM, atWall, {
      keys: { forward: 1, right: 0 },
      ahead: Math.PI,
      seconds: 0.5,
    });

    expectAt(result.stance.at, atWall.at);
    expect(result.walking).toBe(true);
  });
});
