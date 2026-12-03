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

function meshesIn(
  scene: Object3D,
): { readonly castShadow: boolean; readonly material: MeshStandardMaterial }[] {
  const meshes: {
    castShadow: boolean;
    material: MeshStandardMaterial;
  }[] = [];

  scene.traverse((object) => {
    if (object instanceof Mesh) {
      const material: unknown = object.material;

      if (!(material instanceof MeshStandardMaterial)) {
        throw new Error("상자의 재질이 아닙니다.");
      }

      meshes.push({ castShadow: object.castShadow, material });
    }
  });

  return meshes;
}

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
      const meshes = meshesIn(
        await renderScene(<FurniturePreview preview={fits} />),
      );

      expect(meshes.length).toBeGreaterThan(0);

      for (const { castShadow, material } of meshes) {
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
      const meshes = meshesIn(
        await renderScene(<FurniturePreview preview={blocked} />),
      );

      for (const { color } of meshes.map(({ material }) => material)) {
        expect(color.r).toBeGreaterThan(0.5);
        expect(Math.max(color.g, color.b)).toBeLessThan(0.3);
      }
    },
  );
});
