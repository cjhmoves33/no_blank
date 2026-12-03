import { useEffect, useRef } from "react";

import { type Door, namingHint } from "@/lib/entry";

import { DOOR_LABEL, LIVE_BUTTON, LOCKED_BUTTON } from "./door-label";

export interface NameWindowProps {
  readonly door: Door;
  readonly typed: string;
  readonly onType: (typed: string) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
}

/** 입장하기를 누르면 화면 위 가운데에 뜨는 창입니다. Enter 로 입장하고 Esc 로 닫습니다. */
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

  // 들어가는 중에는 칸을 잠그므로, 거절되거나 끊겨 다시 풀리면 칸으로 돌아옵니다.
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
          onKeyDown={(event) => {
            // 한글을 조합하는 중의 Enter 는 글자를 확정할 뿐이라 입장으로 치지 않습니다.
            if (
              event.key === "Enter" &&
              !event.nativeEvent.isComposing &&
              live
            ) {
              onSubmit();
            } else if (event.key === "Escape") {
              onClose();
            }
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
