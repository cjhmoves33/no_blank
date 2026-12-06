import { useEventListener } from "@no-blank/browser-hooks";
import { type RefObject, useRef } from "react";

import { ndcOf, type NdcPoint } from "./ndc";

export function useCursor(surface: HTMLElement): RefObject<NdcPoint | null> {
  const cursor = useRef<NdcPoint | null>(null);

  useEventListener(surface, "pointermove", (event) => {
    cursor.current = ndcOf(surface, event);
  });
  useEventListener(surface, "pointerleave", () => {
    cursor.current = null;
  });

  return cursor;
}
