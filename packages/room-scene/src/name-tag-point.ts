import { CHARACTER_HEIGHT, type FloorPoint } from "@no-blank/room-rules";
import { type Camera, Vector3 } from "three";

import { NAME_TAG_LIFT } from "./measurements";

/** 캔버스의 왼쪽 위에서 잰 픽셀입니다. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

interface Screen {
  readonly camera: Camera;
  readonly size: { readonly width: number; readonly height: number };
}

const head = new Vector3();

/** 카메라 뒤에 있으면 null 입니다. */
export function nameTagPoint(
  at: FloorPoint,
  { camera, size }: Screen,
): ScreenPoint | null {
  head.set(at.x, CHARACTER_HEIGHT + NAME_TAG_LIFT, at.z).project(camera);

  if (head.z >= 1) {
    return null;
  }

  return {
    x: ((head.x + 1) / 2) * size.width,
    y: ((1 - head.y) / 2) * size.height,
  };
}
