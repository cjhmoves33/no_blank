import { type RefObject, useEffect, useRef } from "react";

import { ndcOf, type NdcPoint } from "./ndc";

export function useCursor(surface: HTMLElement): RefObject<NdcPoint | null> {
  const cursor = useRef<NdcPoint | null>(null);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      cursor.current = ndcOf(surface, event);
    };

    const leave = () => {
      cursor.current = null;
    };

    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerleave", leave);

    return () => {
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerleave", leave);
    };
  }, [surface]);

  return cursor;
}
