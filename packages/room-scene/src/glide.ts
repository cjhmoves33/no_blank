import type { FloorPoint, Stance, WalkResult } from "@no-blank/room-rules";

import { GLIDE } from "./measurements";

/**
 * 다른 사람의 캐릭터를 지금 보이는 자세 shown 에서 받은 자세 received 쪽으로 seconds 동안 옮긴 결과입니다.
 * 자리가 움직이는 동안만 걷습니다.
 */
export function glide(
  shown: Stance,
  received: Stance,
  seconds: number,
): WalkResult {
  const kept = Math.exp(-seconds / GLIDE.time);
  const at: FloorPoint = {
    x: received.at.x + (shown.at.x - received.at.x) * kept,
    z: received.at.z + (shown.at.z - received.at.z) * kept,
  };

  // 남은 각도를 -π~π 로 접어서, 반대쪽으로 한 바퀴 가까이 돌지 않게 합니다.
  const left = Math.atan2(
    Math.sin(received.facing - shown.facing),
    Math.cos(received.facing - shown.facing),
  );
  const facing = shown.facing + left * (1 - kept);

  if (Math.hypot(received.at.x - at.x, received.at.z - at.z) < GLIDE.settle) {
    return { stance: { at: received.at, facing }, walking: false };
  }

  return { stance: { at, facing }, walking: true };
}
