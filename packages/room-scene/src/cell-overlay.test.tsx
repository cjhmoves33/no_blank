import { buildRoom, CELL_SIZE, type RoomLayout } from "@no-blank/room-rules";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import {
  BufferAttribute,
  BufferGeometry,
  LineSegments,
  Object3D,
  Vector3,
} from "three";
import { afterEach, describe, expect, it } from "vitest";

import { CellOverlay } from "./cell-overlay";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

// 침대가 (1..2, 1..4)를 막고, 러그는 (4..5, 0..1)에 깔려 있습니다.
const LAYOUT: RoomLayout = {
  width: 6,
  depth: 6,
  start: { x: 3, z: 5 },
  furniture: [
    {
      shape: { kind: "bed", width: 2, depth: 4, walkable: false },
      cell: { x: 1, z: 1 },
      rotation: 0,
    },
    {
      shape: { kind: "rug", width: 2, depth: 2, walkable: true },
      cell: { x: 4, z: 0 },
      rotation: 0,
    },
  ],
  wallFurniture: [],
};

async function renderOverlay(): Promise<Object3D> {
  mounted = await ReactThreeTestRenderer.create(
    <CellOverlay room={buildRoom(LAYOUT)} />,
  );

  const scene: unknown = mounted.scene.instance;

  if (!(scene instanceof Object3D)) {
    throw new Error("장면이 없습니다.");
  }

  scene.updateMatrixWorld(true);

  return scene;
}

/** 이름이 name 인 물체마다, 그 물체가 놓인 칸을 "x,z" 로 돌려줍니다. */
function cellsMarked(scene: Object3D, name: string): string[] {
  const cells: string[] = [];

  scene.traverse((object) => {
    if (object.name === name) {
      const at = object.getWorldPosition(new Vector3());

      cells.push(
        `${Math.floor(at.x / CELL_SIZE)},${Math.floor(at.z / CELL_SIZE)}`,
      );
    }
  });

  return cells.sort();
}

describe("CellOverlay", () => {
  it("막힌 칸마다 그 칸 위에 표시가 하나씩 놓이고, 러그 칸에는 놓이지 않는다", async () => {
    expect(cellsMarked(await renderOverlay(), "blocked-cell")).toEqual(
      ["1,1", "2,1", "1,2", "2,2", "1,3", "2,3", "1,4", "2,4"].sort(),
    );
  });

  it("시작 칸 위에 시작 칸 표시가 하나 놓인다", async () => {
    expect(cellsMarked(await renderOverlay(), "start-cell")).toEqual(["3,5"]);
  });

  it("칸 선은 바닥을 칸 크기 간격으로 가로세로 나눈다", async () => {
    const scene = await renderOverlay();
    const lines = scene.getObjectByName("cell-lines");
    const geometry: unknown =
      lines instanceof LineSegments ? lines.geometry : undefined;

    if (!(geometry instanceof BufferGeometry)) {
      throw new Error("칸 선이 없습니다.");
    }

    const positions: unknown = geometry.getAttribute("position");

    if (!(positions instanceof BufferAttribute)) {
      throw new Error("칸 선의 위치가 없습니다.");
    }

    const xs = new Set<number>();
    const zs = new Set<number>();

    for (let i = 0; i < positions.count; i += 2) {
      const [ax, az, bx, bz] = [
        positions.getX(i),
        positions.getZ(i),
        positions.getX(i + 1),
        positions.getZ(i + 1),
      ];

      if (ax === bx) {
        xs.add(ax);
      }

      if (az === bz) {
        zs.add(az);
      }
    }

    const every = (count: number) =>
      Array.from({ length: count + 1 }, (_, i) => i * CELL_SIZE);

    expect([
      [...xs].sort((a, b) => a - b),
      [...zs].sort((a, b) => a - b),
    ]).toEqual([every(LAYOUT.width), every(LAYOUT.depth)]);
  });
});
