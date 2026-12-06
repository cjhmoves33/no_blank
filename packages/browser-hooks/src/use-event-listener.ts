import { useEffect, useEffectEvent } from "react";

type Target = "window" | "document" | HTMLElement | null;

/**
 * window, document, 요소의 이벤트를 듣습니다. 핸들러가 렌더링마다 바뀌어도 다시 구독하지 않고, 이벤트가 올 때의 최신 핸들러를 부릅니다.
 * window 와 document 는 서버에서 렌더링할 때 없으므로 이름으로 받고, 아직 없는 요소는 null 로 받습니다.
 */
export function useEventListener<K extends keyof WindowEventMap>(
  target: "window",
  type: K,
  handler: (event: WindowEventMap[K]) => void,
): void;
export function useEventListener<K extends keyof DocumentEventMap>(
  target: "document",
  type: K,
  handler: (event: DocumentEventMap[K]) => void,
): void;
export function useEventListener<K extends keyof HTMLElementEventMap>(
  target: HTMLElement | null,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
): void;
export function useEventListener(
  target: Target,
  type: string,
  handler: (event: Event) => void,
): void {
  const onEvent = useEffectEvent(handler);

  useEffect(() => {
    const listened = eventTargetOf(target);

    if (listened === null) {
      return;
    }

    const listener = (event: Event) => {
      onEvent(event);
    };

    listened.addEventListener(type, listener);

    return () => {
      listened.removeEventListener(type, listener);
    };
  }, [target, type]);
}

function eventTargetOf(target: Target): EventTarget | null {
  if (target === "window") {
    return window;
  }

  if (target === "document") {
    return document;
  }

  return target;
}
