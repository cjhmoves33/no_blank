import type { Stance } from "@no-blank/room-rules";

const SHORTEST_GAP_SECONDS = 1 / 20;

export interface MovedPace {
  readonly sent: Stance;
  readonly sentAt: number;
}

interface Paced {
  readonly pace: MovedPace;
  readonly send: Stance | null;
}

/** 서버는 enter 로 시작 자세를 이미 알고 있으므로, 그 자세를 보낸 것으로 칩니다. */
export function startMovedPace(start: Stance): MovedPace {
  return { sent: start, sentAt: -Infinity };
}

/**
 * 매 프레임 지금 자세를 넘기면 moved 로 보낼 자세를 돌려줍니다. 초당 20번을 넘지 않게 미루되,
 * 미룬 자세는 다음 프레임에 다시 견주므로 멈춘 마지막 자세도 결국 보냅니다.
 */
export function paceMoved(
  pace: MovedPace,
  stance: Stance,
  seconds: number,
): Paced {
  if (
    sameStance(pace.sent, stance) ||
    seconds - pace.sentAt < SHORTEST_GAP_SECONDS
  ) {
    return { pace, send: null };
  }

  return { pace: { sent: stance, sentAt: seconds }, send: stance };
}

function sameStance(a: Stance, b: Stance): boolean {
  return a.at.x === b.at.x && a.at.z === b.at.z && a.facing === b.facing;
}
