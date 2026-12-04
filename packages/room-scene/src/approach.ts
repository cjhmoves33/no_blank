import type { FloorPoint } from "@no-blank/room-rules";

interface Pace {
  readonly seconds: number;
  readonly time: number;
}

export function approach(
  from: FloorPoint,
  to: FloorPoint,
  pace: Pace,
): FloorPoint {
  return {
    x: approachNumber(from.x, to.x, pace),
    z: approachNumber(from.z, to.z, pace),
  };
}

export function approachNumber(
  from: number,
  to: number,
  { seconds, time }: Pace,
): number {
  return to + (from - to) * Math.exp(-seconds / time);
}
