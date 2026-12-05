import type { FloorPoint } from "@no-blank/room-rules";

interface Timing {
  readonly seconds: number;
  readonly time: number;
}

export function approach(
  from: FloorPoint,
  to: FloorPoint,
  timing: Timing,
): FloorPoint {
  return {
    x: approachNumber(from.x, to.x, timing),
    z: approachNumber(from.z, to.z, timing),
  };
}

export function approachNumber(
  from: number,
  to: number,
  { seconds, time }: Timing,
): number {
  return to + (from - to) * Math.exp(-seconds / time);
}
