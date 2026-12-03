import {
  buildRoom,
  CELL_SIZE,
  cellCenter,
  type CellRect,
  DEFAULT_ROOM,
  type FurnitureShape,
  type RoomLayout,
} from "@no-blank/room-rules";
import { Box3, Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { dioramaView } from "./diorama-view";
import { WALL_HEIGHT } from "./measurements";
import { Room } from "./room";
import { renderInteractive, renderScene } from "./test-scene";

// 모델을 칸 경계에서 살짝 띄워 그리므로, 그만큼은 칸을 덜 채워도 됩니다.
const EDGE = 0.05;

const BED: FurnitureShape = {
  kind: "bed",
  width: 2,
  depth: 4,
  walkable: false,
};

const CHAIR: FurnitureShape = {
  kind: "chair",
  width: 1,
  depth: 1,
  walkable: false,
};

function renderRoom(layout: RoomLayout): Promise<Object3D> {
  return renderScene(<Room room={buildRoom(layout)} />);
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

/** 이름이 name 인 물체를 이루는 부분 가운데 가장 높이 솟은 부분의 상자입니다. */
function highestPartOf(scene: Object3D, name: string): Box3 {
  const parts: Box3[] = [];

  for (const object of named(scene, name)) {
    object.traverse((part) => {
      if (part instanceof Mesh) {
        parts.push(new Box3().setFromObject(part));
      }
    });
  }

  const [highest] = parts.toSorted((a, b) => b.max.y - a.max.y);

  if (!highest) {
    throw new Error(`${name} 이(가) 없습니다.`);
  }

  return highest;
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
      layoutWith([{ id: 1, shape: BED, cell: { x: 1, z: 1 }, rotation: 0 }]),
    );

    expectToFill(
      boxNamed(scene, "bed"),
      metersOf({ x: 1, z: 1, width: 2, depth: 4 }),
    );
  });

  it("90도 돌린 가구는 가로와 세로가 바뀐 칸 묶음을 채운다", async () => {
    const scene = await renderRoom(
      layoutWith([{ id: 1, shape: BED, cell: { x: 1, z: 1 }, rotation: 90 }]),
    );

    expectToFill(
      boxNamed(scene, "bed"),
      metersOf({ x: 1, z: 1, width: 4, depth: 2 }),
    );
  });

  // 의자의 등받이는 회전 0°에서 -z 쪽에 있고, 의자에서 가장 높이 솟은 부분입니다.
  it.each([
    { rotation: 0, back: { x: 0, z: -1 } },
    { rotation: 90, back: { x: -1, z: 0 } },
    { rotation: 180, back: { x: 0, z: 1 } },
    { rotation: 270, back: { x: 1, z: 0 } },
  ])(
    "가구는 위에서 내려다볼 때 시계 반대 방향으로 돈다: $rotation°",
    async ({ rotation, back }) => {
      const cell = { x: 2, z: 2 };
      const scene = await renderRoom(
        layoutWith([{ id: 1, shape: CHAIR, cell, rotation }]),
      );
      const center = cellCenter(cell);
      const backrest = highestPartOf(scene, "chair").getCenter(new Vector3());
      const toBack = new Vector3(
        backrest.x - center.x,
        0,
        backrest.z - center.z,
      ).normalize();

      expect(toBack.x).toBeCloseTo(back.x, 5);
      expect(toBack.z).toBeCloseTo(back.z, 5);
    },
  );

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
        layoutWith([], [{ id: 1, shape: window, wall: "left", along: 1 }]),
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
        layoutWith([], [{ id: 1, shape: window, wall: "back", along: 1 }]),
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

describe("Room 의 onFurnitureClick", () => {
  it("가구를 누르면 그 가구의 번호를 알린다. 벽에 거는 가구도 마찬가지다", async () => {
    const clicked: number[] = [];
    const renderer = await renderInteractive(
      <Room
        room={buildRoom(
          layoutWith(
            [{ id: 1, shape: CHAIR, cell: { x: 2, z: 2 }, rotation: 0 }],
            [
              {
                id: 2,
                shape: { kind: "window", width: 2 },
                wall: "back",
                along: 0,
              },
            ],
          ),
        )}
        onFurnitureClick={(id) => clicked.push(id)}
      />,
    );

    for (const name of ["window", "chair"]) {
      const [furniture] = renderer.scene.findAll(
        (node) => node.props.name === name,
      );

      if (furniture) {
        await renderer.fireEvent(furniture, "click");
      }
    }

    expect(clicked).toEqual([2, 1]);
  });
});
