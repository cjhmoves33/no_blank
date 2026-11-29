import { CHARACTER_RADIUS } from "./measurements.ts";
import {
  cellsAround,
  type FloorPoint,
  type FloorStep,
  isBlocked,
  nearestPointInCell,
  type Room,
} from "./room.ts";

/**
 * 캐릭터가 from 에서 step 만큼 걸으려 할 때 실제로 도착하는 위치입니다.
 * 막힌 칸과 방 밖에는 들어가지 않고, 비스듬히 부딪히면 막힌 면을 따라 미끄러집니다.
 */
export function moveCharacter(
  room: Room,
  from: FloorPoint,
  step: FloorStep,
): FloorPoint {
  // 한 번에 반지름의 절반보다 멀리 가면 얇은 가구를 건너뛸 수 있어서, 작은 걸음으로 나눠 갑니다.
  const pieces = Math.max(
    1,
    Math.ceil(Math.hypot(step.x, step.z) / (CHARACTER_RADIUS / 2)),
  );
  let at = from;

  for (let i = 0; i < pieces; i++) {
    at = pushOut(room, {
      x: at.x + step.x / pieces,
      z: at.z + step.z / pieces,
    });
  }

  return at;
}

/** 캐릭터 원과 겹친 막힌 칸마다, 그 칸에서 가장 가까운 점의 반대쪽으로 반지름만큼 밀어냅니다. */
function pushOut(room: Room, at: FloorPoint): FloorPoint {
  let { x, z } = at;

  for (const cell of cellsAround(at, CHARACTER_RADIUS)) {
    if (!isBlocked(room, cell)) {
      continue;
    }

    const nearest = nearestPointInCell(cell, { x, z });
    const distance = Math.hypot(x - nearest.x, z - nearest.z);

    if (distance > 0 && distance < CHARACTER_RADIUS) {
      x = nearest.x + ((x - nearest.x) / distance) * CHARACTER_RADIUS;
      z = nearest.z + ((z - nearest.z) / distance) * CHARACTER_RADIUS;
    }
  }

  return { x, z };
}
