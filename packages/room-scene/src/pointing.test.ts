import { CELL_SIZE, DEFAULT_ROOM, floorSize } from "@no-blank/room-rules";
import { Ray, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { dioramaView } from "./diorama-view";
import { WALL_HEIGHT } from "./measurements";
import { pointingOf } from "./pointing";

// 기본 방은 12×12칸(6m × 6m)입니다.
const EYE = new Vector3(...dioramaView(DEFAULT_ROOM, 16 / 9).position);
const FLOOR = floorSize(DEFAULT_ROOM);

/** 디오라마 시점의 카메라에서 to 쪽으로 나간 ray 입니다. */
function rayTo(to: Vector3): Ray {
  return new Ray(EYE, to.clone().sub(EYE).normalize());
}

/** ray 가 방의 물체에 처음 닿은 곳이 to 일 때 가리키는 곳입니다. */
function pointingAtHit(to: Vector3) {
  return pointingOf(rayTo(to), FLOOR, to);
}

describe("pointingOf", () => {
  it("바닥에 닿으면 그 칸이고, 벽은 가리키지 않는다", () => {
    expect(
      pointingAtHit(new Vector3(3.2 * CELL_SIZE, 0, 7.6 * CELL_SIZE)),
    ).toEqual({ floor: { x: 3, z: 7 }, wall: null });
  });

  it("가구의 윗면에 닿으면 그 뒤의 바닥이 아니라 닿은 곳 바로 아래의 칸이다", () => {
    // 기본 방의 침대(0..1, 0..3칸) 윗면입니다.
    expect(pointingAtHit(new Vector3(0.3, 0.42, 1.2)).floor).toEqual({
      x: 0,
      z: 2,
    });
  });

  it("뒤쪽 벽의 앞면에 닿으면 바닥 칸은 벽에 맞닿은 칸이고, 벽은 그 벽의 칸이다", () => {
    // 닿은 점은 계산 오차로 벽의 앞면(z = 0)보다 아주 조금 뒤에 있을 수 있습니다.
    expect(pointingAtHit(new Vector3(5.5 * CELL_SIZE, 1.5, -1e-9))).toEqual({
      floor: { x: 5, z: 0 },
      wall: { wall: "back", along: 5 },
    });
  });

  it("방의 물체에 닿지 않으면 바닥 평면을 늘여 닿는 칸이라서 방 밖일 수 있다", () => {
    const inFront = new Vector3(3.2 * CELL_SIZE, 0, 14.5 * CELL_SIZE);

    expect(pointingOf(rayTo(inFront), FLOOR, null).floor).toEqual({
      x: 3,
      z: 14,
    });
  });

  it("왼쪽 벽을 가리키면 z 방향으로 센 칸의 번호다", () => {
    expect(pointingAtHit(new Vector3(0, 1, 8.5 * CELL_SIZE)).wall).toEqual({
      wall: "left",
      along: 8,
    });
  });

  it("벽보다 높은 곳은 벽을 가리키지 않는다", () => {
    expect(
      pointingOf(rayTo(new Vector3(2, WALL_HEIGHT + 0.3, 0)), FLOOR, null).wall,
    ).toBeNull();
  });

  it("바닥보다 위쪽 하늘을 가리키면 바닥 칸이 없다", () => {
    expect(
      pointingOf(new Ray(EYE, new Vector3(0, 1, 0)), FLOOR, null).floor,
    ).toBeNull();
  });
});
