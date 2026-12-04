import { MathUtils, Vector3 } from "three";

import { approachNumber } from "./approach";
import type { CameraView } from "./diorama-view";
import { TILT } from "./measurements";
import type { NdcPoint } from "./ndc";

/** 라디안입니다. */
export interface Tilt {
  readonly yaw: number;
  readonly pitch: number;
}

export const NO_TILT: Tilt = { yaw: 0, pitch: 0 };

const UP = new Vector3(0, 1, 0);

// 카메라가 커서의 반대쪽으로 가야 방의 가까운 모서리가 커서 쪽으로 와서, 방이 커서를 바라보듯 기웁니다.
export function tiltToward(cursor: NdcPoint | null): Tilt {
  if (!cursor) {
    return NO_TILT;
  }

  return {
    yaw: -cursor.x * MathUtils.degToRad(TILT.yaw),
    pitch: -cursor.y * MathUtils.degToRad(TILT.pitch),
  };
}

export function tiltedView(view: CameraView, { yaw, pitch }: Tilt): CameraView {
  if (yaw === 0 && pitch === 0) {
    return view;
  }

  const target = new Vector3(...view.target);
  const offset = new Vector3(...view.position).sub(target);
  const distance = offset.length();
  const forward = offset.clone().negate().normalize();
  const right = forward.clone().cross(UP).normalize();
  const up = right.clone().cross(forward);
  const moved = offset
    .addScaledVector(right, Math.tan(yaw) * distance)
    .addScaledVector(up, Math.tan(pitch) * distance)
    .setLength(distance);

  return { ...view, position: target.add(moved).toArray() };
}

export function followTilt(shown: Tilt, target: Tilt, seconds: number): Tilt {
  const pace = { seconds, time: TILT.followTime };

  return {
    yaw: approachNumber(shown.yaw, target.yaw, pace),
    pitch: approachNumber(shown.pitch, target.pitch, pace),
  };
}
