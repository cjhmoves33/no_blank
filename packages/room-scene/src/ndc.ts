import { type RefObject, useEffect, useRef } from "react";

export interface NdcPoint {
  readonly x: number;
  readonly y: number;
}

export function ndcOf(
  surface: Element,
  { clientX, clientY }: { readonly clientX: number; readonly clientY: number },
): NdcPoint {
  const rect = surface.getBoundingClientRect();

  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  };
}

/** surface 위의 커서 자리입니다. 커서가 surface 밖에 있으면 null 입니다. */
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
