import type { FurnitureKind, WallFurnitureKind } from "@no-blank/room-rules";
import type { ReactNode } from "react";

import { Block } from "./block";
import { WINDOW } from "./measurements";
import { PALETTE } from "./palette";
import { useTinted } from "./tint";

/** 회전하지 않았을 때 가구 모델이 바닥에서 차지할 크기(미터)입니다. */
export interface ModelSize {
  readonly width: number;
  readonly depth: number;
}

/**
 * 가구 모델은 바닥 가운데를 원점에 두고, 앞면이 +z(방의 앞쪽)를 보게 그립니다.
 * 침대의 머리와 의자의 등받이는 -z 쪽에 있습니다.
 */
export const FURNITURE_MODELS: Record<
  FurnitureKind,
  (size: ModelSize) => ReactNode
> = {
  bed: ({ width: w, depth: d }) => {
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
  desk: ({ width: w, depth: d }) => {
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
    const w = width - 0.06;
    const d = depth - 0.06;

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
      size={[width, 0.02, depth]}
      position={[0, 0.01, 0]}
      color={PALETTE.rug}
      radius={0.01}
    />
  ),
  plant: ({ width, depth }) => {
    const leafRadius = Math.min(width, depth) / 2;

    return (
      <>
        <Block
          size={[leafRadius * 1.3, 0.34, leafRadius * 1.3]}
          position={[0, 0.17, 0]}
          color={PALETTE.pot}
          radius={0.04}
        />
        <Leaves radius={leafRadius} height={0.34 + leafRadius * 0.9} />
      </>
    );
  },
  shelf: ({ width: w, depth: d }) => {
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

/**
 * 벽에 거는 가구 모델은 벽 안쪽 면의 아래쪽 가운데를 원점에 두고, x 가 벽을 따라, +z 가 방 안쪽을 보게 그립니다.
 * width 는 벽을 따라 차지할 너비(미터)입니다.
 */
export const WALL_FURNITURE_MODELS: Record<
  WallFurnitureKind,
  (size: { readonly width: number }) => ReactNode
> = {
  window: ({ width: w }) => {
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
  },
};

function Leaves({
  radius,
  height,
}: {
  readonly radius: number;
  readonly height: number;
}) {
  const { material, castShadow } = useTinted(PALETTE.leaves);

  return (
    <mesh position={[0, height, 0]} castShadow={castShadow} receiveShadow>
      <sphereGeometry args={[radius, 24, 16]} />
      <meshStandardMaterial {...material} roughness={0.9} />
    </mesh>
  );
}
