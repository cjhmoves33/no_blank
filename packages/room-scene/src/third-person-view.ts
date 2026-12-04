import {
  CHARACTER_HEIGHT,
  type FloorPoint,
  type Room as BuiltRoom,
  type Stance,
  startPosition,
} from "@no-blank/room-rules";
import { MathUtils, Vector3 } from "three";

import { approach } from "./approach";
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

export const ENTRY_VIEW_ANGLE: ViewAngle = {
  yaw: Math.atan2(
    -Math.sin(MathUtils.degToRad(DIORAMA.azimuth)),
    -Math.cos(MathUtils.degToRad(DIORAMA.azimuth)),
  ),
  pitch: MathUtils.degToRad(THIRD_PERSON.startPitch),
};

/** 입장한 캐릭터가 나타나는 자세입니다. 시작 칸에서 디오라마 시점과 같은 방향을 바라봅니다. */
export function startStance(
  room: BuiltRoom,
  others: readonly FloorPoint[],
): Stance {
  return { at: startPosition(room, others), facing: ENTRY_VIEW_ANGLE.yaw };
}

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

export function trail(
  from: FloorPoint,
  to: FloorPoint,
  seconds: number,
): FloorPoint {
  return approach(from, to, { seconds, time: THIRD_PERSON.trailTime });
}

/** 캐릭터의 보는 점 focus 에서 distance 미터 떨어져 angle 로 보는 시점입니다. 뒤쪽 벽 밖으로 나가면 벽 앞까지 당깁니다. */
export function thirdPersonView(
  focus: FloorPoint,
  angle: ViewAngle,
  distance: number,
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
      .addScaledVector(back, reach(target, back, distance))
      .toArray(),
    target: target.toArray(),
    fov: THIRD_PERSON.fov,
  };
}

/** 카메라를 target 에서 back 쪽으로 얼마나 멀리 둘지입니다. 뒤쪽 두 벽(x = 0, z = 0)을 넘으면 벽 앞까지 당깁니다. */
function reach(target: Vector3, back: Vector3, wanted: number): number {
  let distance = wanted;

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
