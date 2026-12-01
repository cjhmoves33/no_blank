import { CHARACTER_RADIUS, TURN_SPEED, WALK_SPEED } from "./measurements.ts";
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

/** 캐릭터가 서 있는 곳과 바라보는 방향입니다. facing 은 위에서 볼 때 +z 에서 +x 쪽으로 돈 각도(라디안)입니다. */
export interface Stance {
  readonly at: FloorPoint;
  readonly facing: number;
}

/** 걷는 키입니다. forward 는 W 가 1, S 가 -1 이고, right 는 D 가 1, A 가 -1 입니다. */
export interface WalkKeys {
  readonly forward: -1 | 0 | 1;
  readonly right: -1 | 0 | 1;
}

/** 한 프레임 동안의 걷기입니다. ahead 는 3인칭 시점이 바라보는 방위로, facing 과 같은 방식으로 잽니다. */
export interface Stride {
  readonly keys: WalkKeys;
  readonly ahead: number;
  readonly seconds: number;
}

export interface WalkResult {
  readonly stance: Stance;
  readonly walking: boolean;
}

/** 누른 키로 seconds 동안 걸은 뒤의 자세입니다. 시점이 바라보는 쪽을 앞으로 삼습니다. */
export function walk(room: Room, from: Stance, stride: Stride): WalkResult {
  const { forward, right } = stride.keys;
  // 오른쪽은 바라보는 방향과 위쪽의 외적입니다.
  const x = forward * Math.sin(stride.ahead) - right * Math.cos(stride.ahead);
  const z = forward * Math.cos(stride.ahead) + right * Math.sin(stride.ahead);
  const length = Math.hypot(x, z);

  if (length === 0) {
    return { stance: from, walking: false };
  }

  const distance = (WALK_SPEED * stride.seconds) / length;
  const at = moveCharacter(room, from.at, { x: x * distance, z: z * distance });

  const facing = turnToward(
    from.facing,
    Math.atan2(x, z),
    ((TURN_SPEED * Math.PI) / 180) * stride.seconds,
  );

  return { stance: { at, facing }, walking: true };
}

/** from 에서 to 쪽으로, 가까운 쪽을 따라 많아야 limit 만큼 돈 각도입니다. */
function turnToward(from: number, to: number, limit: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));

  return from + Math.max(-limit, Math.min(limit, difference));
}
