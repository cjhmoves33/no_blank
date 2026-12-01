import type { FloorPoint } from "@no-blank/room-rules";
import { MathUtils, Vector3 } from "three";

import type { CameraView } from "./diorama-view";
import { CHARACTER_HEIGHT, DIORAMA, THIRD_PERSON } from "./measurements";

/**
 * 3인칭 시점의 카메라 각도입니다. 라디안입니다.
 * - yaw 는 시점이 바라보는 방위로, 위에서 볼 때 +z 에서 +x 쪽으로 돈 각도입니다. room-rules 의 walk 가 앞으로 삼는 방위와 같습니다.
 * - pitch 는 내려다보는 각도입니다.
 */
export interface Orbit {
  readonly yaw: number;
  readonly pitch: number;
}

/** 입장한 뒤의 첫 각도입니다. 디오라마 시점과 같은 방위를 봅니다. */
export const START_ORBIT: Orbit = {
  yaw: Math.atan2(
    -Math.sin(MathUtils.degToRad(DIORAMA.azimuth)),
    -Math.cos(MathUtils.degToRad(DIORAMA.azimuth)),
  ),
  pitch: MathUtils.degToRad(THIRD_PERSON.startPitch),
};

/** 마우스를 오른쪽으로 dx, 아래로 dy 픽셀 움직였을 때의 각도입니다. 오른쪽으로 끌면 시점이 오른쪽으로 돌고, 아래로 끌면 더 높이서 내려다봅니다. */
export function turnOrbit(orbit: Orbit, dx: number, dy: number): Orbit {
  const step = MathUtils.degToRad(THIRD_PERSON.turnPerPixel);

  return {
    yaw: orbit.yaw - dx * step,
    pitch: MathUtils.clamp(
      orbit.pitch + dy * step,
      MathUtils.degToRad(THIRD_PERSON.lowest),
      MathUtils.degToRad(THIRD_PERSON.highest),
    ),
  };
}

/** 보는 점이 seconds 동안 캐릭터를 따라간 곳입니다. 프레임의 길이와 상관없이 같은 빠르기로 따라갑니다. */
export function follow(
  from: FloorPoint,
  to: FloorPoint,
  seconds: number,
): FloorPoint {
  const kept = Math.exp(-seconds / THIRD_PERSON.followTime);

  return {
    x: to.x + (from.x - to.x) * kept,
    z: to.z + (from.z - to.z) * kept,
  };
}

/** 캐릭터가 focus 에 있을 때 3인칭 시점의 카메라입니다. */
export function thirdPersonView(focus: FloorPoint, orbit: Orbit): CameraView {
  const target = new Vector3(
    focus.x,
    CHARACTER_HEIGHT * THIRD_PERSON.lookHeight,
    focus.z,
  );
  const back = new Vector3(
    -Math.sin(orbit.yaw) * Math.cos(orbit.pitch),
    Math.sin(orbit.pitch),
    -Math.cos(orbit.yaw) * Math.cos(orbit.pitch),
  );

  return {
    position: target
      .clone()
      .addScaledVector(back, reach(target, back))
      .toArray(),
    target: target.toArray(),
    fov: THIRD_PERSON.fov,
  };
}

/** 카메라를 target 에서 back 쪽으로 얼마나 멀리 둘지입니다. 뒤쪽 두 벽(x = 0, z = 0)을 넘으면 벽 앞까지 당깁니다. */
function reach(target: Vector3, back: Vector3): number {
  let distance: number = THIRD_PERSON.distance;

  for (const axis of ["x", "z"] as const) {
    if (back[axis] < 0) {
      distance = Math.min(
        distance,
        (target[axis] - THIRD_PERSON.wallGap) / -back[axis],
      );
    }
  }

  return distance;
}
