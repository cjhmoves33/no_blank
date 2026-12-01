import type { WalkKeys } from "@no-blank/room-rules";
import { type RefObject, useEffect, useRef } from "react";

import { type Orbit, START_ORBIT, turnOrbit } from "./third-person-view";

/** 걷기와 시점 돌리기에 쓰는 키입니다. 한/영 상태와 상관없도록 자판의 위치(KeyboardEvent.code)로 읽습니다. */
const CONTROL_KEYS = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  mouseLock: "KeyC",
} as const;

const RIGHT_BUTTON = 2;
const STILL: WalkKeys = { forward: 0, right: 0 };

/** 지금 누르고 있는 걷는 키입니다. 글을 쓰는 칸에서 누른 키와 창을 떠난 뒤의 키는 걷기에 쓰지 않습니다. */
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
      if (!isTyping(event)) {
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

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", leave);

    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", leave);
    };
  }, []);

  return keys;
}

/**
 * 3인칭 시점의 각도입니다. 평소에는 오른쪽 버튼으로 끌어서 돌리고, C 로 마우스 잠금을 켜면 버튼 없이 마우스를 따라 돕니다.
 * 마우스 잠금은 C 를 다시 누르거나 Esc 로 풉니다.
 */
export function useMouseLook(surface: HTMLElement): RefObject<Orbit> {
  const orbit = useRef(START_ORBIT);

  useEffect(() => {
    let dragging = false;
    const locked = () => document.pointerLockElement === surface;
    const turn = (event: MouseEvent) => {
      orbit.current = turnOrbit(
        orbit.current,
        event.movementX,
        event.movementY,
      );
    };

    const press = (event: PointerEvent) => {
      if (event.button === RIGHT_BUTTON && !locked()) {
        dragging = true;
        surface.setPointerCapture(event.pointerId);
      }
    };

    const drag = (event: PointerEvent) => {
      if (dragging) {
        turn(event);
      }
    };

    const release = (event: PointerEvent) => {
      if (event.button === RIGHT_BUTTON) {
        dragging = false;
      }
    };

    const follow = (event: MouseEvent) => {
      if (locked()) {
        turn(event);
      }
    };

    const toggleLock = (event: KeyboardEvent) => {
      if (
        event.code !== CONTROL_KEYS.mouseLock ||
        event.repeat ||
        isTyping(event)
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

    surface.addEventListener("pointerdown", press);
    surface.addEventListener("pointermove", drag);
    surface.addEventListener("pointerup", release);
    surface.addEventListener("contextmenu", noMenu);
    document.addEventListener("mousemove", follow);
    window.addEventListener("keydown", toggleLock);

    return () => {
      surface.removeEventListener("pointerdown", press);
      surface.removeEventListener("pointermove", drag);
      surface.removeEventListener("pointerup", release);
      surface.removeEventListener("contextmenu", noMenu);
      document.removeEventListener("mousemove", follow);
      window.removeEventListener("keydown", toggleLock);

      if (locked()) {
        document.exitPointerLock();
      }
    };
  }, [surface]);

  return orbit;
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

function isTyping(event: KeyboardEvent): boolean {
  const { target } = event;

  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

function stayUnlocked(): void {
  // Esc 로 푼 직후처럼 브라우저가 잠금을 거절하면 잠그지 않은 채로 둡니다.
}
