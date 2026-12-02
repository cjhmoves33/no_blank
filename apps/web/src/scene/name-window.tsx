import { useEffect, useEffectEvent, useRef } from "react";

import { type Door, namingHint } from "@/lib/entry";

import { DOOR_LABEL, LIVE_BUTTON, LOCKED_BUTTON } from "./door-label";

export interface NameWindowProps {
  readonly door: Door;
  readonly typed: string;
  readonly onType: (typed: string) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
}

export function NameWindow({
  door,
  typed,
  onType,
  onSubmit,
  onClose,
}: NameWindowProps) {
  const input = useRef<HTMLInputElement>(null);
  const entering = door === "entering";
  const hint = namingHint(door, typed);
  const live = door === "open" && !hint.bad;

  const answerKey = useEffectEvent((event: KeyboardEvent) => {
    // 한글을 조합하는 중의 Enter 는 글자를 확정할 뿐이고, 버튼에 포커스가 있으면 Enter 가 그 버튼을 누르므로
    // 두 경우 모두 입장으로 치지 않습니다.
    if (
      event.key === "Enter" &&
      !event.isComposing &&
      !(event.target instanceof HTMLButtonElement) &&
      live
    ) {
      onSubmit();
    } else if (event.key === "Escape") {
      onClose();
    }
  });

  // 방을 누르는 등으로 포커스가 입력을 떠나도 Enter 와 Esc 가 듣도록 window 에서 받습니다.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      answerKey(event);
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // 들어가는 중에는 입력을 막아 포커스가 빠지므로, 거절되거나 끊겨 다시 풀리면 포커스를 돌려줍니다.
  useEffect(() => {
    if (!entering) {
      input.current?.focus();
    }
  }, [entering]);

  return (
    <section className="fixed top-5 left-1/2 flex w-[360px] -translate-x-1/2 flex-col gap-2.5 rounded-[22px] bg-white/90 p-4 shadow-[0_10px_30px_rgba(120,90,140,0.22)] backdrop-blur-md">
      <h2 className="pl-1 text-sm font-bold text-[#3a3046]">
        들어갈 때 쓸 이름
      </h2>
      <div className="flex gap-2">
        <input
          ref={input}
          value={typed}
          placeholder="이름"
          aria-label="들어갈 때 쓸 이름"
          disabled={entering}
          className="h-11 min-w-0 flex-1 rounded-full border-2 border-[#d9c8f3] bg-white px-4 text-[15px] text-[#3a3046] outline-none"
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onChange={(event) => {
            onType(event.target.value);
          }}
        />
        <button
          type="button"
          disabled={!live}
          className={`px-[18px] whitespace-nowrap ${live ? LIVE_BUTTON : LOCKED_BUTTON}`}
          onClick={onSubmit}
        >
          {door === "open" ? "입장" : DOOR_LABEL[door]}
        </button>
      </div>
      <p
        className={`pl-4 text-xs ${hint.bad ? "text-[#c2506a]" : "text-[#8a8096]"}`}
      >
        {hint.text}
      </p>
    </section>
  );
}
