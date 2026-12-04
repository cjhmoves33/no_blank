import { floorSize, type RoomLayout } from "@no-blank/room-rules";
import {
  MathUtils,
  PerspectiveCamera,
  Vector3,
  type Vector3Tuple,
} from "three";

import { DIORAMA, WALL_HEIGHT } from "./measurements";

export interface CameraView {
  readonly position: Vector3Tuple;
  readonly target: Vector3Tuple;
  /** 세로 화각(도)입니다. */
  readonly fov: number;
}

const UP = new Vector3(0, 1, 0);

export function screenAxesOf(view: CameraView): {
  readonly right: Vector3;
  readonly up: Vector3;
} {
  const forward = new Vector3(...view.target)
    .sub(new Vector3(...view.position))
    .normalize();
  const right = forward.clone().cross(UP).normalize();

  return { right, up: right.clone().cross(forward) };
}

/** 방 전체가 화면에 담기는 디오라마 시점입니다. aspect 는 화면의 가로 ÷ 세로입니다. */
export function dioramaView(layout: RoomLayout, aspect: number): CameraView {
  const { width, depth } = floorSize(layout);
  const target = new Vector3(width / 2, WALL_HEIGHT / 2, depth / 2);
  const corners = [0, WALL_HEIGHT].flatMap((y) =>
    [0, width].flatMap((x) => [0, depth].map((z) => new Vector3(x, y, z))),
  );
  const toCamera = direction();
  const camera = new PerspectiveCamera(DIORAMA.fov, aspect);
  const fillAt = (distance: number) => {
    camera.position.copy(target).addScaledVector(toCamera, distance);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    return Math.max(
      ...corners.flatMap((corner) => {
        const p = corner.clone().project(camera);

        return [Math.abs(p.x), Math.abs(p.y)];
      }),
    );
  };

  // 멀어질수록 방이 작아지므로, 가장 바깥 모서리가 fill 에 오는 거리를 이분 탐색합니다.
  let near = 1;
  let far = 1000;

  for (let i = 0; i < 50; i++) {
    const middle = (near + far) / 2;

    if (fillAt(middle) > DIORAMA.fill) {
      near = middle;
    } else {
      far = middle;
    }
  }

  return {
    position: target.clone().addScaledVector(toCamera, far).toArray(),
    target: target.toArray(),
    fov: DIORAMA.fov,
  };
}

function direction(): Vector3 {
  const elevation = MathUtils.degToRad(DIORAMA.elevation);
  const azimuth = MathUtils.degToRad(DIORAMA.azimuth);

  return new Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(azimuth),
  );
}
