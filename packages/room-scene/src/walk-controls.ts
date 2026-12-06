import { useEventListener, usePointerLock } from "@no-blank/browser-hooks";
import type { WalkKeys } from "@no-blank/room-rules";
import { type RefObject, useRef } from "react";

import {
  ENTRY_VIEW_ANGLE,
  turnView,
  type ViewAngle,
} from "./third-person-view";

/** 한/영 상태와 상관없도록 자판의 위치(KeyboardEvent.code)로 읽습니다. */
const CONTROL_KEYS = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  mouseLock: "KeyC",
} as const;

const SECONDARY_HELD = 2;
const TEXT_INPUTS = new Set([
  "text",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "number",
]);
const STILL: WalkKeys = { forward: 0, right: 0 };

export function useWalkKeys(): RefObject<WalkKeys> {
  const keys = useRef(STILL);
  const pressed = useRef(new Set<string>());

  const update = () => {
    keys.current = {
      forward: axis(pressed.current, CONTROL_KEYS.forward, CONTROL_KEYS.back),
      right: axis(pressed.current, CONTROL_KEYS.right, CONTROL_KEYS.left),
    };
  };

  const releaseAllKeys = () => {
    pressed.current.clear();
    update();
  };

  useEventListener("window", "keydown", (event) => {
    if (!isTyping(event) && !isShortcut(event)) {
      pressed.current.add(event.code);
      update();
    }
  });
  useEventListener("window", "keyup", (event) => {
    pressed.current.delete(event.code);
    update();
  });
  useEventListener("window", "blur", releaseAllKeys);
  useEventListener("window", "focusin", (event) => {
    if (isTextInput(event.target)) {
      releaseAllKeys();
    }
  });

  return keys;
}

export function useViewTurning(surface: HTMLElement): RefObject<ViewAngle> {
  const angle = useRef(ENTRY_VIEW_ANGLE);
  const pointerLock = usePointerLock(surface);

  const turn = (event: MouseEvent) => {
    angle.current = turnView(angle.current, event.movementX, event.movementY);
  };

  // 다른 버튼이 이미 눌려 있으면 브라우저는 오른쪽 버튼을 누르고 뗀 것을 pointerdown, pointerup 이 아니라
  // pointermove 로 알리므로, 움직일 때마다 지금 눌린 버튼을 봅니다.
  useEventListener(surface, "pointermove", (event) => {
    if ((event.buttons & SECONDARY_HELD) === 0 || pointerLock.locked) {
      return;
    }

    if (!surface.hasPointerCapture(event.pointerId)) {
      surface.setPointerCapture(event.pointerId);
    }

    turn(event);
  });
  useEventListener(surface, "contextmenu", (event) => {
    event.preventDefault();
  });
  useEventListener("document", "mousemove", (event) => {
    if (pointerLock.locked) {
      turn(event);
    }
  });
  useEventListener("window", "keydown", (event) => {
    if (
      event.code !== CONTROL_KEYS.mouseLock ||
      event.repeat ||
      isTyping(event) ||
      isShortcut(event)
    ) {
      return;
    }

    if (pointerLock.locked) {
      pointerLock.unlock();

      return;
    }

    // Shift 같은 보조 키는 사용자 활성화를 만들지 않아 잠금이 거절될 수 있어서 글자 키를 씁니다.
    pointerLock.lock();
  });

  return angle;
}

function axis(
  pressed: ReadonlySet<string>,
  plus: string,
  minus: string,
): -1 | 0 | 1 {
  if (pressed.has(plus) === pressed.has(minus)) {
    return 0;
  }

  return pressed.has(plus) ? 1 : -1;
}

export function isTyping(event: KeyboardEvent): boolean {
  return isTextInput(event.target);
}

function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && TEXT_INPUTS.has(target.type)) ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

// macOS 는 Cmd 를 누른 채 뗀 키의 keyup 을 보내지 않으므로, 걷기에 넣으면 키가 눌린 채로 남습니다.
export function isShortcut(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey || event.altKey;
}
