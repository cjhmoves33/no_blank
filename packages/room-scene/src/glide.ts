import type { Stance, WalkResult } from "@no-blank/room-rules";

import { approach } from "./approach";
import { GLIDE } from "./measurements";

export function glide(
  shown: Stance,
  received: Stance,
  seconds: number,
): WalkResult {
  const at = approach(shown.at, received.at, { seconds, time: GLIDE.time });
  const remainingTurn = Math.atan2(
    Math.sin(received.facing - shown.facing),
    Math.cos(received.facing - shown.facing),
  );
  const facing =
    shown.facing + remainingTurn * (1 - Math.exp(-seconds / GLIDE.time));

  if (Math.hypot(received.at.x - at.x, received.at.z - at.z) < GLIDE.settle) {
    return { stance: { at: received.at, facing }, walking: false };
  }

  return { stance: { at, facing }, walking: true };
}
