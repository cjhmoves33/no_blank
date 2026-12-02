import type { FloorPoint } from "@no-blank/room-rules";

/** from 에서 to 쪽으로 seconds 동안 다가간 점입니다. 남은 거리가 time 초마다 1/e 로 줄어, 프레임 길이와 상관없이 같은 빠르기로 다가갑니다. */
export function approach(
  from: FloorPoint,
  to: FloorPoint,
  { seconds, time }: { readonly seconds: number; readonly time: number },
): FloorPoint {
  const kept = Math.exp(-seconds / time);

  return {
    x: to.x + (from.x - to.x) * kept,
    z: to.z + (from.z - to.z) * kept,
  };
}
