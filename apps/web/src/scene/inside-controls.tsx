import { type ReactNode, useSyncExternalStore } from "react";

import { SayInput } from "./say-input";

export interface InsideControlsProps {
  readonly onExit: () => void;
  readonly onSay: ((text: string) => void) | null;
}

export function InsideControls({ onExit, onSay }: InsideControlsProps) {
  const locked = usePointerLocked();

  return (
    <>
      <button
        type="button"
        className="fixed top-5 left-5 h-10 cursor-pointer rounded-full bg-white/90 px-[18px] text-sm font-bold text-[#3a3046] shadow-[0_6px_18px_rgba(120,90,140,0.18)] active:scale-[0.97]"
        onClick={onExit}
      >
        ← 나가기
      </button>
      <p className="fixed bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/70 px-3.5 py-2 text-[13px] whitespace-nowrap text-[#4b4257]">
        {locked ? (
          <>
            <Key>Esc</Key>로 잠금 풀기 · <Key>Enter</Key> 말하기
          </>
        ) : (
          <>
            <Key>W</Key>
            <Key>A</Key>
            <Key>S</Key>
            <Key>D</Key> 걷기 · 오른쪽 버튼 끌기로 시점 · <Key>C</Key> 마우스
            잠금 · <Key>Enter</Key> 말하기
          </>
        )}
      </p>
      {onSay ? <SayInput onSay={onSay} /> : null}
    </>
  );
}

function Key({ children }: { readonly children: ReactNode }) {
  return (
    <kbd className="inline-block min-w-[18px] rounded-md border border-[#d8d0e2] bg-white px-1.5 py-px text-center text-xs font-semibold">
      {children}
    </kbd>
  );
}

function usePointerLocked(): boolean {
  return useSyncExternalStore(
    subscribeToPointerLock,
    () => document.pointerLockElement !== null,
    () => false,
  );
}

function subscribeToPointerLock(onChange: () => void): () => void {
  document.addEventListener("pointerlockchange", onChange);

  return () => {
    document.removeEventListener("pointerlockchange", onChange);
  };
}
