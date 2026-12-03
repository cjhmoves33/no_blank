import { CELL_SIZE, DEFAULT_ROOM } from "@no-blank/room-rules";
import { Ray, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { dioramaView } from "./diorama-view";
import { WALL_HEIGHT } from "./measurements";
import { pointingOf } from "./pointing";

// 기본 방은 12×12칸(6m × 6m)입니다.
const EYE = new Vector3(...dioramaView(DEFAULT_ROOM, 16 / 9).position);

/** 디오라마 시점의 카메라에서 to 쪽으로 나간 ray 입니다. */
function rayTo(to: Vector3): Ray {
  return new Ray(EYE, to.clone().sub(EYE).normalize());
}

describe("pointingOf", () => {
  it("바닥 위의 점을 가리키면 그 칸이고, 벽은 가리키지 않는다", () => {
    const pointing = pointingOf(
      rayTo(new Vector3(3.2 * CELL_SIZE, 0, 7.6 * CELL_SIZE)),
      DEFAULT_ROOM,
    );

    expect(pointing).toEqual({ floor: { x: 3, z: 7 }, wall: null });
  });

  it("뒤쪽 벽을 가리키면 그 벽에 맞닿은 칸의 번호이고, 바닥 칸은 벽 너머의 방 밖이다", () => {
    const pointing = pointingOf(
      rayTo(new Vector3(5.5 * CELL_SIZE, 1.5, 0)),
      DEFAULT_ROOM,
    );

    expect(pointing.wall).toEqual({ wall: "back", along: 5 });
    expect(pointing.floor?.z).toBeLessThan(0);
  });

  it("왼쪽 벽을 가리키면 z 방향으로 센 칸의 번호다", () => {
    expect(
      pointingOf(rayTo(new Vector3(0, 1, 8.5 * CELL_SIZE)), DEFAULT_ROOM).wall,
    ).toEqual({ wall: "left", along: 8 });
  });

  it("벽보다 높은 곳은 벽을 가리키지 않는다", () => {
    expect(
      pointingOf(rayTo(new Vector3(2, WALL_HEIGHT + 0.3, 0)), DEFAULT_ROOM)
        .wall,
    ).toBeNull();
  });

  it("바닥보다 위쪽 하늘을 가리키면 바닥 칸이 없다", () => {
    expect(
      pointingOf(new Ray(EYE, new Vector3(0, 1, 0)), DEFAULT_ROOM).floor,
    ).toBeNull();
  });
});
