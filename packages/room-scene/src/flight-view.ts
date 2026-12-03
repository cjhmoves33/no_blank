import { MathUtils, type Vector3Tuple } from "three";

import type { CameraView } from "./diorama-view";
import { FLIGHT } from "./measurements";

/**
 * 입장 연출과 나가기 연출에서 진행 progress(0~1)일 때의 카메라입니다. 자리와 보는 점은 곧게 옮깁니다.
 * 화각은 보는 점 둘레에서 화면에 담기는 폭(거리 × tan(화각/2))으로 정하는데, 그 폭을 "시작과 끝의 폭을
 * 로그 비율로 잇는 폭"과 "화각을 곧게 옮긴 폭"으로 구해 FLIGHT.blend 로 섞습니다. 화각을 곧게만 옮기면
 * 방이 중간에 너무 작아지고, 로그 비율로만 이으면 거의 작아지지 않습니다.
 */
export function flightView(
  from: CameraView,
  to: CameraView,
  progress: number,
): CameraView {
  const position = mix(from.position, to.position, progress);
  const target = mix(from.target, to.target, progress);
  const distance = gap(position, target);
  const steady = reachOf(from) ** (1 - progress) * reachOf(to) ** progress;
  const straight =
    distance *
    Math.tan(MathUtils.degToRad(from.fov + (to.fov - from.fov) * progress) / 2);
  const reach = steady ** (1 - FLIGHT.blend) * straight ** FLIGHT.blend;

  return {
    position,
    target,
    fov: MathUtils.radToDeg(2 * Math.atan(reach / distance)),
  };
}

function reachOf(view: CameraView): number {
  return (
    gap(view.position, view.target) * Math.tan(MathUtils.degToRad(view.fov) / 2)
  );
}

function mix(a: Vector3Tuple, b: Vector3Tuple, progress: number): Vector3Tuple {
  return [
    a[0] + (b[0] - a[0]) * progress,
    a[1] + (b[1] - a[1]) * progress,
    a[2] + (b[2] - a[2]) * progress,
  ];
}

function gap(a: Vector3Tuple, b: Vector3Tuple): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
