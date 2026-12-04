import { MathUtils, Vector3 } from "three";

import { approachNumber } from "./approach";
import type { CameraView } from "./diorama-view";
import { THIRD_PERSON, ZOOM } from "./measurements";
import type { NdcPoint } from "./ndc";

export interface DioramaZoom {
  readonly scale: number;
  readonly centerOnUnzoomed: NdcPoint;
}

export const NO_ZOOM: DioramaZoom = {
  scale: 1,
  centerOnUnzoomed: { x: 0, y: 0 },
};

export type WheelInput = Pick<WheelEvent, "deltaY" | "deltaMode" | "ctrlKey">;

// WheelEvent.DOM_DELTA_LINE, DOM_DELTA_PAGE 와 같은 값입니다. 테스트가 도는 node 에는 WheelEvent 가 없습니다.
const DELTA_LINE = 1;
const DELTA_PAGE = 2;

export function wheelNotches({
  deltaY,
  deltaMode,
  ctrlKey,
}: WheelInput): number {
  let notches = deltaY / ZOOM.notchPixels;

  if (deltaMode === DELTA_LINE) {
    notches = deltaY / ZOOM.notchLines;
  } else if (deltaMode === DELTA_PAGE) {
    notches = deltaY;
  }

  // 브라우저가 보내는 Ctrl+휠은 핀치와 Ctrl 을 누른 마우스 휠을 구별할 수 없으므로, 한 번에 한 칸까지만 셉니다.
  return ctrlKey ? MathUtils.clamp(notches * ZOOM.pinchBoost, -1, 1) : notches;
}

export function zoomDiorama(
  zoom: DioramaZoom,
  notches: number,
  cursor: NdcPoint,
): DioramaZoom {
  const scale = MathUtils.clamp(
    zoom.scale * (1 + ZOOM.perNotch) ** -notches,
    ZOOM.dioramaLowest,
    ZOOM.dioramaHighest,
  );

  const leeway = Math.max(0, 1 - 1 / scale);
  const stayUnderCursor = (center: number, at: number) =>
    MathUtils.clamp(
      center + at * (1 / zoom.scale - 1 / scale),
      -leeway,
      leeway,
    );

  return {
    scale,
    centerOnUnzoomed: {
      x: stayUnderCursor(zoom.centerOnUnzoomed.x, cursor.x),
      y: stayUnderCursor(zoom.centerOnUnzoomed.y, cursor.y),
    },
  };
}

const UP = new Vector3(0, 1, 0);

export function zoomedView(
  base: CameraView,
  { scale, centerOnUnzoomed }: DioramaZoom,
  aspect: number,
): CameraView {
  const position = new Vector3(...base.position);
  const target = new Vector3(...base.target);
  const forward = target.clone().sub(position);
  const halfTan = Math.tan(MathUtils.degToRad(base.fov) / 2);
  const halfHeight = forward.length() * halfTan;
  const right = forward.clone().cross(UP).normalize();
  const up = right.clone().cross(forward).normalize();
  const shift = right
    .multiplyScalar(centerOnUnzoomed.x * halfHeight * aspect)
    .addScaledVector(up, centerOnUnzoomed.y * halfHeight);

  return {
    position: position.add(shift).toArray(),
    target: target.add(shift).toArray(),
    fov: MathUtils.radToDeg(2 * Math.atan(halfTan / scale)),
  };
}

export function zoomDistance(distance: number, notches: number): number {
  return MathUtils.clamp(
    distance * (1 + ZOOM.perNotch) ** notches,
    THIRD_PERSON.distance * (1 - ZOOM.thirdPersonRange),
    THIRD_PERSON.distance * (1 + ZOOM.thirdPersonRange),
  );
}

export function follow(shown: number, target: number, seconds: number): number {
  return approachNumber(shown, target, { seconds, time: ZOOM.followTime });
}

export function followZoom(
  shown: DioramaZoom,
  target: DioramaZoom,
  seconds: number,
): DioramaZoom {
  return {
    scale: follow(shown.scale, target.scale, seconds),
    centerOnUnzoomed: {
      x: follow(shown.centerOnUnzoomed.x, target.centerOnUnzoomed.x, seconds),
      y: follow(shown.centerOnUnzoomed.y, target.centerOnUnzoomed.y, seconds),
    },
  };
}
