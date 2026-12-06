import { type Ref, useCallback, useImperativeHandle, useRef } from "react";

const FADE_MILLISECONDS = 250;
const HOLD_MILLISECONDS = 100;
const DARKEN_MILLISECONDS = FADE_MILLISECONDS + HOLD_MILLISECONDS / 2;
const BRIGHTEN_MILLISECONDS = HOLD_MILLISECONDS / 2 + FADE_MILLISECONDS;

const DARKEN: Keyframe[] = [
  { opacity: 0, easing: "ease-in-out" },
  { opacity: 1, offset: FADE_MILLISECONDS / DARKEN_MILLISECONDS },
  { opacity: 1 },
];

const BRIGHTEN: Keyframe[] = [
  { opacity: 1 },
  {
    opacity: 1,
    offset: HOLD_MILLISECONDS / 2 / BRIGHTEN_MILLISECONDS,
    easing: "ease-in-out",
  },
  { opacity: 0 },
];

export interface DimCurtainHandle {
  readonly play: (onMiddle: () => void) => void;
}

export interface DimCurtainProps {
  readonly ref: Ref<DimCurtainHandle>;
}

export function DimCurtain({ ref }: DimCurtainProps) {
  const layer = useRef<HTMLDivElement>(null);

  // 이 함수가 바뀌면 cleanup 이 재생 중인 애니메이션까지 취소해 화면이 바뀌지 않으므로 고정합니다.
  const attachLayer = useCallback((element: HTMLDivElement) => {
    layer.current = element;

    return () => {
      cancelAnimations(element);
      layer.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      play(onMiddle) {
        const element = layer.current;

        if (!element) {
          onMiddle();

          return;
        }

        cancelAnimations(element);
        element.animate(DARKEN, DARKEN_MILLISECONDS).finished.then(
          () => {
            onMiddle();
            element.animate(BRIGHTEN, BRIGHTEN_MILLISECONDS);
          },
          // 다시 재생하거나 막이 사라져 취소되면 화면을 바꾸지 않습니다.
          () => {},
        );
      },
    }),
    [],
  );

  return (
    <div
      ref={attachLayer}
      className="pointer-events-none fixed inset-0 bg-[#15131a] opacity-0"
    />
  );
}

function cancelAnimations(element: HTMLElement): void {
  for (const animation of element.getAnimations()) {
    animation.cancel();
  }
}
