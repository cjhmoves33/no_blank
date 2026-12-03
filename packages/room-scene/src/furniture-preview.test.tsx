import {
  FURNITURE,
  type FurnitureProblem,
  type FurnitureShape,
  WALL_FURNITURE,
  type WallFurnitureProblem,
} from "@no-blank/room-rules";
import { Mesh, MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";

import type { Preview } from "./decorating";
import { FurniturePreview } from "./furniture-preview";
import { renderScene } from "./test-scene";

function previewOf(
  shape: FurnitureShape,
  problems: readonly FurnitureProblem[],
): Preview {
  return {
    on: "floor",
    furniture: { shape, cell: { x: 1, z: 1 }, rotation: 0 },
    problems,
  };
}

function windowPreviewOf(problems: readonly WallFurnitureProblem[]): Preview {
  return {
    on: "wall",
    furniture: { shape: WALL_FURNITURE.window, wall: "back", along: 0 },
    problems,
  };
}

/** 장면 안의 상자들과 그 재질입니다. */
function blocksIn(
  scene: Object3D,
): { readonly castShadow: boolean; readonly material: MeshStandardMaterial }[] {
  const blocks: {
    castShadow: boolean;
    material: MeshStandardMaterial;
  }[] = [];

  scene.traverse((object) => {
    if (object instanceof Mesh) {
      const material: unknown = object.material;

      if (!(material instanceof MeshStandardMaterial)) {
        throw new Error("상자의 재질이 아닙니다.");
      }

      blocks.push({ castShadow: object.castShadow, material });
    }
  });

  return blocks;
}

// 모든 가구를 봅니다. 가구 모델은 상자(Block)가 아닌 모양도 씁니다.
const KINDS = [
  ...Object.values(FURNITURE).map((shape) => ({
    kind: shape.kind,
    fits: previewOf(shape, []),
    blocked: previewOf(shape, [{ kind: "outsideRoom" }]),
  })),
  {
    kind: "window",
    fits: windowPreviewOf([]),
    blocked: windowPreviewOf([{ kind: "outsideWall" }]),
  },
];

describe("FurniturePreview", () => {
  it.each(KINDS)(
    "$kind: 놓을 수 있으면 모든 부분이 반투명하고 그림자를 드리우지 않으며, 빨갛지 않다",
    async ({ fits }) => {
      const blocks = blocksIn(
        await renderScene(<FurniturePreview preview={fits} />),
      );

      expect(blocks.length).toBeGreaterThan(0);

      for (const { castShadow, material } of blocks) {
        const { color, opacity, transparent } = material;

        expect(transparent).toBe(true);
        expect(opacity).toBeLessThan(1);
        expect(castShadow).toBe(false);
        expect(Math.min(color.g, color.b)).toBeGreaterThanOrEqual(0.3);
      }
    },
  );

  it.each(KINDS)(
    "$kind: 놓을 수 없으면 모든 부분이 빨갛다",
    async ({ blocked }) => {
      const blocks = blocksIn(
        await renderScene(<FurniturePreview preview={blocked} />),
      );

      for (const { color } of blocks.map(({ material }) => material)) {
        expect(color.r).toBeGreaterThan(0.5);
        expect(Math.max(color.g, color.b)).toBeLessThan(0.3);
      }
    },
  );
});
