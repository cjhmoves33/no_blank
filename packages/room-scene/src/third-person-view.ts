import { CHARACTER_HEIGHT, type FloorPoint } from "@no-blank/room-rules";
import { MathUtils, Vector3 } from "three";

import type { CameraView } from "./diorama-view";
import { DIORAMA, THIRD_PERSON } from "./measurements";

/**
 * 3인칭 시점의 카메라 각도입니다. 라디안입니다.
 * - yaw 는 시점이 바라보는 방위로, 위에서 볼 때 +z 에서 +x 쪽으로 돈 각도입니다. room-rules 의 walk 가 앞으로 삼는 방위와 같습니다.
 * - pitch 는 내려다보는 각도입니다.
 */
export interface ViewAngle {
  readonly yaw: number;
  readonly pitch: number;
}

/** 입장한 뒤의 첫 각도입니다. 디오라마 시점과 같은 방위를 봅니다. */
export const ENTRY_VIEW_ANGLE: ViewAngle = {
  yaw: Math.atan2(
    -Math.sin(MathUtils.degToRad(DIORAMA.azimuth)),
    -Math.cos(MathUtils.degToRad(DIORAMA.azimuth)),
  ),
  pitch: MathUtils.degToRad(THIRD_PERSON.startPitch),
};

/** 마우스를 오른쪽으로 dx, 아래로 dy 픽셀 움직였을 때의 각도입니다. 오른쪽으로 끌면 시점이 오른쪽으로 돌고, 아래로 끌면 더 높이서 내려다봅니다. */
export function turnView(angle: ViewAngle, dx: number, dy: number): ViewAngle {
  const step = MathUtils.degToRad(THIRD_PERSON.turnPerPixel);

  return {
    yaw: angle.yaw - dx * step,
    pitch: MathUtils.clamp(
      angle.pitch + dy * step,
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
export function thirdPersonView(
  focus: FloorPoint,
  angle: ViewAngle,
): CameraView {
  const target = new Vector3(
    focus.x,
    CHARACTER_HEIGHT * THIRD_PERSON.lookHeight,
    focus.z,
  );
  const back = new Vector3(
    -Math.sin(angle.yaw) * Math.cos(angle.pitch),
    Math.sin(angle.pitch),
    -Math.cos(angle.yaw) * Math.cos(angle.pitch),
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

/**
 * 캐릭터가 at 에 있을 때 view 의 카메라로 볼 캐릭터의 불투명도입니다. 0 이면 보이지 않고 1 이면 또렷합니다.
 * 벽 앞까지 당긴 카메라가 캐릭터 몸 안에 들어가 화면을 가리지 않도록, 카메라가 가까울수록 흐리게 합니다.
 */
export function characterOpacity(view: CameraView, at: FloorPoint): number {
  const [x, y, z] = view.position;
  const distance = Math.hypot(
    x - at.x,
    y - CHARACTER_HEIGHT * THIRD_PERSON.lookHeight,
    z - at.z,
  );

  return MathUtils.clamp(
    (distance - THIRD_PERSON.hideWithin) /
      (THIRD_PERSON.fadeWithin - THIRD_PERSON.hideWithin),
    0,
    1,
  );
}
