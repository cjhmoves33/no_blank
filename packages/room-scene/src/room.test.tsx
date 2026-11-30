import {
  buildRoom,
  CELL_SIZE,
  type CellRect,
  DEFAULT_ROOM,
  type FurnitureShape,
  type RoomLayout,
} from "@no-blank/room-rules";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { Box3, Object3D, Raycaster, Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";

import { dioramaView } from "./diorama-view";
import { WALL_HEIGHT } from "./measurements";
import { Room } from "./room";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

// 모델을 칸 경계에서 살짝 띄워 그리므로, 그만큼은 칸을 덜 채워도 됩니다.
const EDGE = 0.05;

const BED: FurnitureShape = {
  kind: "bed",
  width: 2,
  depth: 4,
  walkable: false,
};

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

async function renderRoom(layout: RoomLayout): Promise<Object3D> {
  mounted = await ReactThreeTestRenderer.create(
    <Room room={buildRoom(layout)} />,
  );

  const scene: unknown = mounted.scene.instance;

  if (!(scene instanceof Object3D)) {
    throw new Error("장면이 없습니다.");
  }

  scene.updateMatrixWorld(true);

  return scene;
}

function named(scene: Object3D, name: string): Object3D[] {
  const found: Object3D[] = [];

  scene.traverse((object) => {
    if (object.name === name) {
      found.push(object);
    }
  });

  return found;
}

function boxNamed(scene: Object3D, name: string): Box3 {
  const [object, ...others] = named(scene, name);

  if (!object || others.length > 0) {
    throw new Error(`${name} 이(가) 하나여야 합니다.`);
  }

  return new Box3().setFromObject(object);
}

function layoutWith(
  furniture: RoomLayout["furniture"],
  wallFurniture: RoomLayout["wallFurniture"] = [],
): RoomLayout {
  return {
    width: 6,
    depth: 6,
    start: { x: 5, z: 5 },
    furniture,
    wallFurniture,
  };
}

/** 칸 묶음을 바닥 위의 미터 범위로 바꿉니다. */
function metersOf({ x, z, width, depth }: CellRect) {
  return {
    minX: x * CELL_SIZE,
    maxX: (x + width) * CELL_SIZE,
    minZ: z * CELL_SIZE,
    maxZ: (z + depth) * CELL_SIZE,
  };
}

function expectToFill(box: Box3, area: ReturnType<typeof metersOf>): void {
  expect(box.min.x).toBeGreaterThanOrEqual(area.minX - 1e-9);
  expect(box.max.x).toBeLessThanOrEqual(area.maxX + 1e-9);
  expect(box.min.z).toBeGreaterThanOrEqual(area.minZ - 1e-9);
  expect(box.max.z).toBeLessThanOrEqual(area.maxZ + 1e-9);
  expect(box.min.x).toBeLessThanOrEqual(area.minX + EDGE);
  expect(box.max.x).toBeGreaterThanOrEqual(area.maxX - EDGE);
  expect(box.min.z).toBeLessThanOrEqual(area.minZ + EDGE);
  expect(box.max.z).toBeGreaterThanOrEqual(area.maxZ - EDGE);
}

describe("Room", () => {
  it("가구는 차지한 칸 묶음을 채우고 그 밖으로 나가지 않는다", async () => {
    const scene = await renderRoom(
      layoutWith([{ shape: BED, cell: { x: 1, z: 1 }, rotation: 0 }]),
    );

    expectToFill(
      boxNamed(scene, "bed"),
      metersOf({ x: 1, z: 1, width: 2, depth: 4 }),
    );
  });

  it("90도 돌린 가구는 가로와 세로가 바뀐 칸 묶음을 채운다", async () => {
    const scene = await renderRoom(
      layoutWith([{ shape: BED, cell: { x: 1, z: 1 }, rotation: 90 }]),
    );

    expectToFill(
      boxNamed(scene, "bed"),
      metersOf({ x: 1, z: 1, width: 4, depth: 2 }),
    );
  });

  it("기본 방의 가구는 종류마다 하나씩 그려진다", async () => {
    const scene = await renderRoom(DEFAULT_ROOM);
    const kinds = [
      ...DEFAULT_ROOM.furniture.map(({ shape }) => shape.kind),
      ...DEFAULT_ROOM.wallFurniture.map(({ shape }) => shape.kind),
    ];

    const drawn = (kind: string) =>
      named(scene, kind).filter(
        (object) => !new Box3().setFromObject(object).isEmpty(),
      ).length;

    expect(kinds.map(drawn)).toEqual(kinds.map(() => 1));
  });

  it("왼쪽 벽의 창은 그 벽에 맞닿은 칸들의 범위에서 벽 높이 안에 걸린다", async () => {
    const window = { kind: "window", width: 4 } as const;
    const box = boxNamed(
      await renderRoom(
        layoutWith([], [{ shape: window, wall: "left", along: 1 }]),
      ),
      "window",
    );

    expect(box.min.z / CELL_SIZE).toBeCloseTo(1, 1);
    expect(box.max.z / CELL_SIZE).toBeCloseTo(5, 1);
    expect(box.min.x).toBeGreaterThanOrEqual(-1e-9);
    expect(box.max.x).toBeLessThan(0.2);
    expect(box.min.y).toBeGreaterThan(0);
    expect(box.max.y).toBeLessThan(WALL_HEIGHT);
  });

  it("뒤쪽 벽의 창은 x 방향으로 걸린다", async () => {
    const window = { kind: "window", width: 4 } as const;
    const box = boxNamed(
      await renderRoom(
        layoutWith([], [{ shape: window, wall: "back", along: 1 }]),
      ),
      "window",
    );

    expect(box.min.x / CELL_SIZE).toBeCloseTo(1, 1);
    expect(box.max.x / CELL_SIZE).toBeCloseTo(5, 1);
    expect(box.min.z).toBeGreaterThanOrEqual(-1e-9);
    expect(box.max.z).toBeLessThan(0.2);
  });

  // 뒤 모서리 가까운 칸으로 가는 시선은 벽 높이보다 높은 곳에서 방에 들어오므로, 천장이 있으면 가려집니다.
  it.each([
    { where: "시작 칸", cell: DEFAULT_ROOM.start },
    { where: "뒤 모서리 가까운 빈 칸", cell: { x: 2, z: 1 } },
  ])(
    "디오라마 시점에서 바닥이 가려지지 않고 보인다: $where",
    async ({ cell }) => {
      const scene = await renderRoom(DEFAULT_ROOM);
      const view = dioramaView(DEFAULT_ROOM, 16 / 9);
      const eye = new Vector3(...view.position);
      const onFloor = new Vector3(
        (cell.x + 0.5) * CELL_SIZE,
        0,
        (cell.z + 0.5) * CELL_SIZE,
      );
      const [first] = new Raycaster(
        eye,
        onFloor.clone().sub(eye).normalize(),
      ).intersectObject(scene, true);

      expect(first?.object.name).toBe("floor");
    },
  );
});
