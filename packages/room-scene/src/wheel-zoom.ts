import { useEventListener } from "@no-blank/browser-hooks";

import { ndcOf, type NdcPoint } from "./ndc";
import { wheelNotches } from "./zoom";

export function useWheelZoom(
  surface: HTMLElement,
  onZoom: (notches: number, cursor: NdcPoint) => void,
): void {
  useEventListener(surface, "wheel", (event) => {
    onZoom(wheelNotches(event), ndcOf(surface, event));
  });
}
