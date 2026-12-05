import { CHARACTER_HEIGHT, type FloorPoint } from "@no-blank/room-rules";
import type { Camera, Vector3 } from "three";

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

/**
 * at 에 선 캐릭터의 이름표를 둘 화면 위의 점입니다. 이름표의 아래 가운데가 이 점에 옵니다.
 * 카메라 뒤에 있으면 null 입니다. 매 프레임 부르므로 계산에 쓸 head 를 받아서 씁니다.
 */
export function nameTagPoint(
  at: FloorPoint,
  { camera, size }: Screen,
  head: Vector3,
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
