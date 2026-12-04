import { MathUtils, Vector3 } from "three";

import type { CameraView } from "./diorama-view";
import { THIRD_PERSON, ZOOM } from "./measurements";
import type { ScreenPoint } from "./screen-point";

/** 디오라마 시점의 줌입니다. scale 은 배율이고, center 는 1배일 때의 화면에서 지금 화면의 가운데가 있는 자리입니다. */
export interface DioramaZoom {
  readonly scale: number;
  readonly center: ScreenPoint;
}

export const NO_ZOOM: DioramaZoom = { scale: 1, center: { x: 0, y: 0 } };

export type WheelInput = Pick<WheelEvent, "deltaY" | "deltaMode" | "ctrlKey">;

// WheelEvent.DOM_DELTA_LINE, DOM_DELTA_PAGE 와 같은 값입니다. 테스트가 도는 node 에는 WheelEvent 가 없습니다.
const DELTA_LINE = 1;
const DELTA_PAGE = 2;

/** 휠을 굴린 양을 마우스 휠의 칸 수로 바꿉니다. 아래로 굴리면 양수입니다. */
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

  return ctrlKey ? MathUtils.clamp(notches * ZOOM.pinchBoost, -1, 1) : notches;
}

/** 커서가 cursor 에 있을 때 휠을 notches 칸 굴린 뒤의 줌입니다. */
export function zoomDiorama(
  zoom: DioramaZoom,
  notches: number,
  cursor: ScreenPoint,
): DioramaZoom {
  const scale = MathUtils.clamp(
    zoom.scale * (1 + ZOOM.perNotch) ** -notches,
    ZOOM.dioramaLowest,
    ZOOM.dioramaHighest,
  );

  // 1배 화면에서 지금 화면의 반폭은 1/scale 이므로, 커서 아래의 곳은 1배 화면에서 center + cursor/scale 에 있습니다.
  // 확대한 뒤에도 그 자리가 같도록 center 를 옮기되, 지금 화면이 1배 화면 밖으로 나가지 않게 막습니다.
  const shift = 1 / zoom.scale - 1 / scale;
  const leeway = Math.max(0, 1 - 1 / scale);

  return {
    scale,
    center: {
      x: MathUtils.clamp(zoom.center.x + cursor.x * shift, -leeway, leeway),
      y: MathUtils.clamp(zoom.center.y + cursor.y * shift, -leeway, leeway),
    },
  };
}

const UP = new Vector3(0, 1, 0);

/**
 * base 를 zoom 만큼 확대한 화면입니다. 카메라는 방향을 그대로 두고 화면과 나란히 옮기며, 화각만 좁힙니다.
 * aspect 는 화면의 가로 ÷ 세로입니다.
 */
export function zoomedView(
  base: CameraView,
  { scale, center }: DioramaZoom,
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
    .multiplyScalar(center.x * halfHeight * aspect)
    .addScaledVector(up, center.y * halfHeight);

  return {
    position: position.add(shift).toArray(),
    target: target.add(shift).toArray(),
    fov: MathUtils.radToDeg(2 * Math.atan(halfTan / scale)),
  };
}

/** 3인칭 시점에서 캐릭터와의 거리가 distance 일 때 휠을 notches 칸 굴린 뒤의 거리입니다. 아래로 굴리면 멀어집니다. */
export function zoomDistance(distance: number, notches: number): number {
  return MathUtils.clamp(
    distance * (1 + ZOOM.perNotch) ** notches,
    THIRD_PERSON.distance * (1 - ZOOM.thirdPersonRange),
    THIRD_PERSON.distance * (1 + ZOOM.thirdPersonRange),
  );
}

/** 화면에 보이는 값 shown 이 휠로 정한 값 target 을 seconds 초 동안 따라간 뒤의 값입니다. */
export function follow(shown: number, target: number, seconds: number): number {
  return target + (shown - target) * Math.exp(-seconds / ZOOM.followTime);
}

export function followZoom(
  shown: DioramaZoom,
  target: DioramaZoom,
  seconds: number,
): DioramaZoom {
  return {
    scale: follow(shown.scale, target.scale, seconds),
    center: {
      x: follow(shown.center.x, target.center.x, seconds),
      y: follow(shown.center.y, target.center.y, seconds),
    },
  };
}
