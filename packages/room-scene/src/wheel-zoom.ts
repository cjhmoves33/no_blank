import { useEffect, useEffectEvent } from "react";

import { type ScreenPoint, screenPointOf } from "./screen-point";
import { wheelNotches } from "./zoom";

/** surface 위에서 휠을 굴리면 굴린 칸 수와 커서의 자리를 onZoom 에 알립니다. 아래로 굴리면 칸 수가 양수입니다. */
export function useWheelZoom(
  surface: HTMLElement,
  onZoom: (notches: number, cursor: ScreenPoint) => void,
): void {
  const zoom = useEffectEvent(onZoom);

  useEffect(() => {
    const wheel = (event: WheelEvent) => {
      // 핀치는 브라우저가 Ctrl+휠로 보내므로, 막지 않으면 페이지가 확대됩니다.
      event.preventDefault();
      zoom(wheelNotches(event), screenPointOf(surface, event));
    };

    surface.addEventListener("wheel", wheel, { passive: false });

    return () => {
      surface.removeEventListener("wheel", wheel);
    };
  }, [surface]);
}
