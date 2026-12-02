import { type Ref, useEffect, useImperativeHandle, useRef } from "react";

const FADE_MILLISECONDS = 250;
const HOLD_MILLISECONDS = 100;
const WHOLE_MILLISECONDS = FADE_MILLISECONDS * 2 + HOLD_MILLISECONDS;

export interface DimCurtainHandle {
  readonly play: (onMiddle: () => void) => void;
}

export interface DimCurtainProps {
  readonly ref: Ref<DimCurtainHandle>;
}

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
