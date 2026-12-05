import { LONGEST_SPEECH, speechProblem } from "@no-blank/shared";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { answerSayKey } from "@/lib/say-keys";

import { TEXT_INPUT } from "./control-styles";

export interface SayInputProps {
  readonly onSay: (text: string) => void;
}

/** 방 안에서 Enter 를 누르면 화면 아래 가운데에 열리는, 말할 글을 쓰는 칸입니다. */
export function SayInput({ onSay }: SayInputProps) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const problem = speechProblem(typed);
  const length = [...typed.normalize("NFC").trim()].length;

  function close(): void {
    setOpen(false);
    setTyped("");
  }

  const answerKey = useEffectEvent((event: KeyboardEvent) => {
    const answer = answerSayKey(
      {
        key: event.key,
        isComposing: event.isComposing,
        repeat: event.repeat,
        onButton: event.target instanceof HTMLButtonElement,
      },
      { open, focused: event.target === input.current, typed },
    );

    switch (answer) {
      case "open":
      case "focus":
        event.preventDefault();
        unlockMouse();
        setOpen(true);
        input.current?.focus();
        break;
      case "send":
        onSay(typed);
        close();
        break;
      case "close":
        close();
        break;
      case null:
        break;
    }
  });

  // 입력 칸 밖에 포커스가 있어도 Enter 로 열고 Esc 로 닫도록 window 에서 받습니다.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      answerKey(event);
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed bottom-16 left-1/2 flex w-[360px] -translate-x-1/2 flex-col items-center gap-1.5">
      <div className="relative w-full">
        <input
          ref={input}
          autoFocus
          value={typed}
          placeholder="할 말"
          aria-label="할 말"
          className={`w-full pr-16 shadow-[0_6px_18px_rgba(120,90,140,0.18)] ${TEXT_INPUT}`}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        <span
          className={`pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs ${problem === "tooLong" ? "font-bold text-[#c2506a]" : "text-[#8a8096]"}`}
        >
          {length}/{LONGEST_SPEECH}
        </span>
      </div>
      {problem === "invisible" ? (
        <p className="rounded-full bg-white/80 px-3 py-1 text-xs text-[#c2506a]">
          보이지 않는 글자나 줄바꿈은 쓸 수 없습니다
        </p>
      ) : null}
    </div>
  );
}

function unlockMouse(): void {
  if (document.pointerLockElement !== null) {
    document.exitPointerLock();
  }
}
