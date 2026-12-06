import { useEffect, useSyncExternalStore } from "react";

export interface PointerLock {
  readonly locked: boolean;
  /** 사용자 동작의 이벤트 핸들러에서 불러야 브라우저가 받아 줍니다. 거절되면 잠기지 않은 채로 둡니다. */
  readonly lock: () => void;
  readonly unlock: () => void;
}

/** unmount 되거나 target 이 바뀌면 target 의 잠금을 풉니다. 다른 요소의 잠금은 그대로 둡니다. */
export function usePointerLock(target: HTMLElement): PointerLock {
  const locked = useSyncExternalStore(
    subscribeToPointerLock,
    () => document.pointerLockElement === target,
    () => false,
  );

  useEffect(
    () => () => {
      unlockIfLocked(target);
    },
    [target],
  );

  return {
    locked,
    lock: () => {
      // Safari 18.4 전에는 Promise 를 돌려주지 않으므로 감쌉니다.
      void Promise.resolve(target.requestPointerLock()).catch(stayUnlocked);
    },
    unlock: () => {
      unlockIfLocked(target);
    },
  };
}

function subscribeToPointerLock(onChange: () => void): () => void {
  document.addEventListener("pointerlockchange", onChange);

  return () => {
    document.removeEventListener("pointerlockchange", onChange);
  };
}

function unlockIfLocked(target: HTMLElement): void {
  if (document.pointerLockElement === target) {
    document.exitPointerLock();
  }
}

function stayUnlocked(): void {}
