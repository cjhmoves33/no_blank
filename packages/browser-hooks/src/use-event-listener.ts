import { useEffect, useEffectEvent } from "react";

type ListenTarget = "window" | "document" | HTMLElement | null;

/**
 * 핸들러가 렌더링마다 바뀌어도 다시 구독하지 않고, 이벤트가 올 때의 최신 핸들러를 부릅니다.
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
  target: ListenTarget,
  type: string,
  handler: (event: Event) => void,
): void {
  const onEvent = useEffectEvent(handler);

  useEffect(() => {
    const eventTarget = eventTargetOf(target);

    if (eventTarget === null) {
      return;
    }

    const listener = (event: Event) => {
      onEvent(event);
    };

    eventTarget.addEventListener(type, listener);

    return () => {
      eventTarget.removeEventListener(type, listener);
    };
  }, [target, type]);
}

function eventTargetOf(target: ListenTarget): EventTarget | null {
  if (target === "window") {
    return window;
  }

  if (target === "document") {
    return document;
  }

  return target;
}
