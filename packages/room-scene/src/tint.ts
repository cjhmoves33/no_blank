import { createContext, useContext, useMemo } from "react";
import { Color } from "three";

export interface Tint {
  readonly color: string;
  readonly amount: number;
  readonly opacity: number;
}

export const TintContext = createContext<Tint | null>(null);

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
