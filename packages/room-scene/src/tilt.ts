import { MathUtils, Vector3 } from "three";

import { approachNumber } from "./approach";
import { type CameraView, screenAxesOf } from "./diorama-view";
import { TILT } from "./measurements";
import type { NdcPoint } from "./ndc";

export interface Tilt {
  readonly yawDegrees: number;
  readonly pitchDegrees: number;
}

export const NO_TILT: Tilt = { yawDegrees: 0, pitchDegrees: 0 };

export function cameraTiltAwayFrom(cursor: NdcPoint | null): Tilt {
  if (!cursor) {
    return NO_TILT;
  }

  return {
    yawDegrees: -cursor.x * TILT.yawDegrees,
    pitchDegrees: -cursor.y * TILT.pitchDegrees,
  };
}

export function tiltedView(
  view: CameraView,
  { yawDegrees, pitchDegrees }: Tilt,
): CameraView {
  if (yawDegrees === 0 && pitchDegrees === 0) {
    return view;
  }

  const target = new Vector3(...view.target);
  const offset = new Vector3(...view.position).sub(target);
  const distance = offset.length();
  const { right, up } = screenAxesOf(view);
  const moved = offset
    .addScaledVector(right, Math.tan(MathUtils.degToRad(yawDegrees)) * distance)
    .addScaledVector(up, Math.tan(MathUtils.degToRad(pitchDegrees)) * distance)
    .setLength(distance);

  return { ...view, position: target.add(moved).toArray() };
}

export function followTilt(shown: Tilt, target: Tilt, seconds: number): Tilt {
  const timing = { seconds, time: TILT.followTime };

  return {
    yawDegrees: approachNumber(shown.yawDegrees, target.yawDegrees, timing),
    pitchDegrees: approachNumber(
      shown.pitchDegrees,
      target.pitchDegrees,
      timing,
    ),
  };
}
