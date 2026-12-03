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
