import { CELL_SIZE, DEFAULT_ROOM } from "@no-blank/room-rules";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { dioramaView } from "./diorama-view";
import { WALL_HEIGHT } from "./measurements";

const WIDTH = DEFAULT_ROOM.width * CELL_SIZE;
const DEPTH = DEFAULT_ROOM.depth * CELL_SIZE;

// 바닥의 네 모서리와 벽 꼭대기 높이의 네 모서리입니다.
const CORNERS = [0, WALL_HEIGHT].flatMap((y) =>
  [0, WIDTH].flatMap((x) => [0, DEPTH].map((z) => new Vector3(x, y, z))),
);

function onScreen(aspect: number): Vector3[] {
  const view = dioramaView(DEFAULT_ROOM, aspect);
  const camera = new PerspectiveCamera(view.fov, aspect, 0.1, 1000);

  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();

  return CORNERS.map((corner) => corner.clone().project(camera));
}

const farthestFromCenter = (points: Vector3[]) =>
  Math.max(...points.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));

describe.each([16 / 9, 4 / 3])("dioramaView: 화면비 %f", (aspect) => {
  it("방의 바닥과 벽 꼭대기의 모서리가 모두 화면 안에 들어온다", () => {
    expect(farthestFromCenter(onScreen(aspect))).toBeLessThanOrEqual(1);
  });

  it("방이 화면을 넉넉히 채운다", () => {
    expect(farthestFromCenter(onScreen(aspect))).toBeGreaterThan(0.8);
  });
});

describe("dioramaView", () => {
  it("30°로 내려다본다", () => {
    const view = dioramaView(DEFAULT_ROOM, 16 / 9);
    const toCamera = new Vector3(...view.position).sub(
      new Vector3(...view.target),
    );
    const elevation = Math.asin(toCamera.y / toCamera.length());

    expect((elevation * 180) / Math.PI).toBeCloseTo(30, 6);
  });

  it("카메라는 벽이 없는 쪽, 방의 앞 모서리 바깥에 있다", () => {
    const [x, , z] = dioramaView(DEFAULT_ROOM, 16 / 9).position;

    expect([x > WIDTH, z > DEPTH]).toEqual([true, true]);
  });
});
