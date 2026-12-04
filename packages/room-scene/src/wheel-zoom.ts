import { useEffect, useEffectEvent } from "react";

import { ndcOf, type NdcPoint } from "./ndc";
import { wheelNotches } from "./zoom";

export function useWheelZoom(
  surface: HTMLElement,
  onZoom: (notches: number, cursor: NdcPoint) => void,
): void {
  const zoom = useEffectEvent(onZoom);

  useEffect(() => {
    const wheel = (event: WheelEvent) => {
      zoom(wheelNotches(event), ndcOf(surface, event));
    };

    surface.addEventListener("wheel", wheel);

    return () => {
      surface.removeEventListener("wheel", wheel);
    };
  }, [surface]);
}
