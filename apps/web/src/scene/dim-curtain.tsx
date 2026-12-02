import { type Ref, useEffect, useImperativeHandle, useRef } from "react";

const FADE_MILLISECONDS = 250;
const HOLD_MILLISECONDS = 100;
const WHOLE_MILLISECONDS = FADE_MILLISECONDS * 2 + HOLD_MILLISECONDS;

export interface DimCurtainHandle {
  /** 화면을 어둡게 덮었다가 걷고, 가장 어두운 동안의 가운데에서 onMiddle 을 부릅니다. */
  readonly play: (onMiddle: () => void) => void;
}

export interface DimCurtainProps {
  readonly ref: Ref<DimCurtainHandle>;
}

/** 동작 줄이기를 켠 사람에게 입장 연출과 나가기 연출 대신 보여 주는 어두워짐 전환입니다. */
export function DimCurtain({ ref }: DimCurtainProps) {
  const layer = useRef<HTMLDivElement>(null);
  const middle = useRef<ReturnType<typeof setTimeout> | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      play(onMiddle) {
        const element = layer.current;

        if (middle.current !== null) {
          clearTimeout(middle.current);
        }

        if (!element) {
          onMiddle();

          return;
        }

        for (const animation of element.getAnimations()) {
          animation.cancel();
        }

        element.animate(
          [
            { opacity: 0, easing: "ease-in-out" },
            { opacity: 1, offset: FADE_MILLISECONDS / WHOLE_MILLISECONDS },
            {
              opacity: 1,
              offset:
                (FADE_MILLISECONDS + HOLD_MILLISECONDS) / WHOLE_MILLISECONDS,
              easing: "ease-in-out",
            },
            { opacity: 0 },
          ],
          WHOLE_MILLISECONDS,
        );
        middle.current = setTimeout(
          () => {
            middle.current = null;
            onMiddle();
          },
          FADE_MILLISECONDS + HOLD_MILLISECONDS / 2,
        );
      },
    }),
    [],
  );

  useEffect(
    () => () => {
      if (middle.current !== null) {
        clearTimeout(middle.current);
      }
    },
    [],
  );

  return (
    <div
      ref={layer}
      className="pointer-events-none fixed inset-0 bg-[#15131a] opacity-0"
    />
  );
}
