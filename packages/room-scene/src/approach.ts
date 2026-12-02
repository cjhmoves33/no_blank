import type { FloorPoint } from "@no-blank/room-rules";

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
