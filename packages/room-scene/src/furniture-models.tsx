import type { FurnitureKind } from "@no-blank/room-rules";
import type { ReactNode } from "react";

import { Block } from "./block";
import { WINDOW } from "./measurements";
import { PALETTE } from "./palette";

/** 회전하지 않았을 때 가구가 차지하는 바닥의 크기(미터)입니다. */
export interface ModelSize {
  readonly width: number;
  readonly depth: number;
}

// 이웃한 가구와 맞붙어 보이지 않도록, 차지한 칸의 가장자리에서 이만큼 안쪽에 그립니다.
const GAP = 0.02;

/**
 * 가구 모델은 바닥 가운데를 원점에 두고, 앞면이 +z(방의 앞쪽)를 보게 그립니다.
 * 침대의 머리와 의자의 등받이는 -z 쪽에 있습니다.
 */
export const FURNITURE_MODELS: Record<
  FurnitureKind,
  (size: ModelSize) => ReactNode
> = {
  bed: ({ width, depth }) => {
    const w = width - GAP * 2;
    const d = depth - GAP * 2;

    return (
      <>
        <Block
          size={[w, 0.28, d]}
          position={[0, 0.14, 0]}
          color={PALETTE.bedFrame}
        />
        <Block
          size={[w - 0.08, 0.14, d - 0.12]}
          position={[0, 0.35, 0.03]}
          color={PALETTE.mattress}
        />
        <Block
          size={[w - 0.3, 0.1, 0.32]}
          position={[0, 0.47, -d / 2 + 0.26]}
          color={PALETTE.pillow}
        />
      </>
    );
  },
  desk: ({ width, depth }) => {
    const w = width - GAP * 2;
    const d = depth - GAP * 2;

    return (
      <>
        <Block
          size={[w, 0.05, d]}
          position={[0, 0.715, 0]}
          color={PALETTE.desk}
          radius={0.02}
        />
        <Block
          size={[0.06, 0.69, d - 0.04]}
          position={[-w / 2 + 0.05, 0.345, 0]}
          color={PALETTE.desk}
          radius={0.02}
        />
        <Block
          size={[0.06, 0.69, d - 0.04]}
          position={[w / 2 - 0.05, 0.345, 0]}
          color={PALETTE.desk}
          radius={0.02}
        />
      </>
    );
  },
  chair: ({ width, depth }) => {
    const w = width - GAP * 2 - 0.06;
    const d = depth - GAP * 2 - 0.06;

    return (
      <>
        <Block
          size={[w, 0.08, d]}
          position={[0, 0.41, 0]}
          color={PALETTE.chair}
          radius={0.03}
        />
        <Block
          size={[w, 0.42, 0.06]}
          position={[0, 0.66, -d / 2 + 0.03]}
          color={PALETTE.chair}
          radius={0.03}
        />
        <Block
          size={[w * 0.5, 0.37, d * 0.5]}
          position={[0, 0.185, 0]}
          color={PALETTE.chair}
          radius={0.03}
        />
      </>
    );
  },
  rug: ({ width, depth }) => (
    <Block
      size={[width - GAP * 2, 0.02, depth - GAP * 2]}
      position={[0, 0.01, 0]}
      color={PALETTE.rug}
      radius={0.01}
    />
  ),
  plant: ({ width, depth }) => {
    const reach = Math.min(width, depth) / 2 - GAP;

    return (
      <>
        <Block
          size={[reach * 1.3, 0.34, reach * 1.3]}
          position={[0, 0.17, 0]}
          color={PALETTE.pot}
          radius={0.04}
        />
        <mesh position={[0, 0.34 + reach * 0.9, 0]} castShadow receiveShadow>
          <sphereGeometry args={[reach, 24, 16]} />
          <meshStandardMaterial color={PALETTE.leaves} roughness={0.9} />
        </mesh>
      </>
    );
  },
  shelf: ({ width, depth }) => {
    const w = width - GAP * 2;
    const d = depth - GAP * 2;

    return (
      <>
        <Block
          size={[w, 1.5, d]}
          position={[0, 0.75, 0]}
          color={PALETTE.shelf}
        />
        {[0.45, 0.85, 1.25].map((y) => (
          <Block
            key={y}
            size={[w - 0.1, 0.03, 0.02]}
            position={[0, y, d / 2]}
            color={PALETTE.shelfBoard}
            radius={0.01}
          />
        ))}
      </>
    );
  },
};

/** 창은 벽 안쪽 면의 아래쪽 가운데를 원점에 두고, x 가 벽을 따라, +z 가 방 안쪽을 보게 그립니다. */
export function WindowModel({ width }: { readonly width: number }) {
  const w = width - GAP * 2;

  return (
    <>
      <Block
        size={[w, WINDOW.height, 0.06]}
        position={[0, WINDOW.sill + WINDOW.height / 2, 0.03]}
        color={PALETTE.windowFrame}
        radius={0.03}
      />
      <Block
        size={[w - 0.14, WINDOW.height - 0.14, 0.07]}
        position={[0, WINDOW.sill + WINDOW.height / 2, 0.035]}
        color={PALETTE.windowGlass}
        radius={0.02}
      />
    </>
  );
}
