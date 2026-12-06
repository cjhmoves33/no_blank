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

interface CurtainAnimation {
  readonly finished: Promise<unknown>;
  cancel(): void;
}

export interface CurtainLayer {
  animate(keyframes: Keyframe[], duration: number): CurtainAnimation;
  getAnimations(): readonly CurtainAnimation[];
}

let layer: CurtainLayer | null = null;

export function attachCurtain(
  element: CurtainLayer | null,
): (() => void) | undefined {
  if (element === null) {
    return undefined;
  }

  layer = element;

  return () => {
    cancelAnimations(element);

    if (layer === element) {
      layer = null;
    }
  };
}

/** 막을 어둡게 했다가 밝히고, 가장 어두울 때 onMiddle 을 부릅니다. 막이 없으면 바로 부릅니다. */
export function playCurtain(onMiddle: () => void): void {
  const element = layer;

  if (element === null) {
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
}

function cancelAnimations(element: CurtainLayer): void {
  for (const animation of element.getAnimations()) {
    animation.cancel();
  }
}
