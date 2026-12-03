import { createContext, useContext, useMemo } from "react";
import { Color } from "three";

/**
 * 안에 있는 모델을 미리 보기로 그리는 방법입니다. 모델의 색을 color 쪽으로 amount 만큼 섞고,
 * opacity 만큼만 보이게 하며, 그림자를 드리우지 않습니다.
 */
export interface Tint {
  readonly color: string;
  readonly amount: number;
  readonly opacity: number;
}

export const TintContext = createContext<Tint | null>(null);

/** 모델의 한 부분을 감싼 TintContext 에 맞춰 그릴 재질 값과 그림자입니다. */
export function useTinted(color: string): {
  readonly material: {
    readonly color: string;
    readonly transparent: boolean;
    readonly opacity: number;
  };
  readonly castShadow: boolean;
} {
  const tint = useContext(TintContext);
  const shown = useMemo(
    () =>
      tint
        ? `#${new Color(color).lerp(new Color(tint.color), tint.amount).getHexString()}`
        : color,
    [color, tint],
  );

  return {
    material: {
      color: shown,
      transparent: tint !== null,
      opacity: tint?.opacity ?? 1,
    },
    castShadow: tint === null,
  };
}
