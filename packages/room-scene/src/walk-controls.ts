import type { WalkKeys } from "@no-blank/room-rules";
import { type RefObject, useEffect, useRef } from "react";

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

  useEffect(() => {
    const pressed = new Set<string>();
    const update = () => {
      keys.current = {
        forward: axis(pressed, CONTROL_KEYS.forward, CONTROL_KEYS.back),
        right: axis(pressed, CONTROL_KEYS.right, CONTROL_KEYS.left),
      };
    };

    const down = (event: KeyboardEvent) => {
      if (!isTyping(event) && !isShortcut(event)) {
        pressed.add(event.code);
        update();
      }
    };

    const up = (event: KeyboardEvent) => {
      pressed.delete(event.code);
      update();
    };

    const leave = () => {
      pressed.clear();
      update();
    };

    const focus = (event: FocusEvent) => {
      if (isTextInput(event.target)) {
        leave();
      }
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", leave);
    window.addEventListener("focusin", focus);

    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focusin", focus);
    };
  }, []);

  return keys;
}

export function useViewTurning(surface: HTMLElement): RefObject<ViewAngle> {
  const angle = useRef(ENTRY_VIEW_ANGLE);

  useEffect(() => {
    const locked = () => document.pointerLockElement === surface;
    const turn = (event: MouseEvent) => {
      angle.current = turnView(angle.current, event.movementX, event.movementY);
    };

    // 다른 버튼이 이미 눌려 있으면 브라우저는 오른쪽 버튼을 누르고 뗀 것을 pointerdown, pointerup 이 아니라
    // pointermove 로 알리므로, 움직일 때마다 지금 눌린 버튼을 봅니다.
    const drag = (event: PointerEvent) => {
      if ((event.buttons & SECONDARY_HELD) === 0 || locked()) {
        return;
      }

      if (!surface.hasPointerCapture(event.pointerId)) {
        surface.setPointerCapture(event.pointerId);
      }

      turn(event);
    };

    const turnWithLockedMouse = (event: MouseEvent) => {
      if (locked()) {
        turn(event);
      }
    };

    const toggleLock = (event: KeyboardEvent) => {
      if (
        event.code !== CONTROL_KEYS.mouseLock ||
        event.repeat ||
        isTyping(event) ||
        isShortcut(event)
      ) {
        return;
      }

      if (locked()) {
        document.exitPointerLock();

        return;
      }

      // Shift 같은 보조 키는 사용자 활성화를 만들지 않아 잠금이 거절될 수 있어서 글자 키를 씁니다.
      // Safari 18.4 전에는 Promise 를 돌려주지 않으므로 감쌉니다.
      void Promise.resolve(surface.requestPointerLock()).catch(stayUnlocked);
    };

    const noMenu = (event: Event) => {
      event.preventDefault();
    };

    surface.addEventListener("pointermove", drag);
    surface.addEventListener("contextmenu", noMenu);
    document.addEventListener("mousemove", turnWithLockedMouse);
    window.addEventListener("keydown", toggleLock);

    return () => {
      surface.removeEventListener("pointermove", drag);
      surface.removeEventListener("contextmenu", noMenu);
      document.removeEventListener("mousemove", turnWithLockedMouse);
      window.removeEventListener("keydown", toggleLock);

      if (locked()) {
        document.exitPointerLock();
      }
    };
  }, [surface]);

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

function stayUnlocked(): void {}
