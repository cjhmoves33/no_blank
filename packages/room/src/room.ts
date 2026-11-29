/** 방 바닥의 칸 하나를 가리키는 번호입니다. (0, 0)은 뒤쪽 두 벽이 만나는 모서리의 칸입니다. */
export interface Cell {
  readonly x: number;
  readonly z: number;
}

/** 방 바닥 위의 점입니다. 미터이며, 원점은 뒤쪽 두 벽이 만나는 모서리입니다. */
export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}

export type FurnitureKind =
  "bed" | "desk" | "chair" | "rug" | "plant" | "shelf";

/** 바닥에 놓는 가구의 모양입니다. 크기는 회전하지 않았을 때의 칸 수입니다. */
export interface FurnitureShape {
  readonly kind: FurnitureKind;
  readonly width: number;
  readonly depth: number;
  /** 러그처럼 캐릭터가 밟고 지나갈 수 있는지입니다. */
  readonly walkable: boolean;
}

export interface PlacedFurniture {
  readonly shape: FurnitureShape;
  /** 가구가 차지한 칸들 가운데 원점에 가장 가까운 칸입니다. */
  readonly cell: Cell;
  /** y 축 둘레의 회전(도)입니다. 지금은 90의 배수만 받습니다. */
  readonly rotation: number;
}

/** 방의 크기는 칸 수입니다. 너비는 x 방향, 깊이는 z 방향입니다. */
export interface RoomLayout {
  readonly width: number;
  readonly depth: number;
  readonly start: Cell;
  readonly furniture: readonly PlacedFurniture[];
}

export interface Room {
  readonly layout: RoomLayout;
  /** 막힌 칸의 번호(z × 너비 + x)입니다. 칸은 isBlocked 로 확인합니다. */
  readonly blocked: ReadonlySet<number>;
}

interface CellRect {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

export function buildRoom(layout: RoomLayout): Room {
  const taken = new Map<number, PlacedFurniture>();

  for (const furniture of layout.furniture) {
    if (!Number.isInteger(furniture.rotation / 90)) {
      throw new Error(
        `${furniture.shape.kind} rotation must be a multiple of 90, got ${furniture.rotation}`,
      );
    }

    const rect = occupiedRect(furniture);

    if (
      rect.x < 0 ||
      rect.z < 0 ||
      rect.x + rect.width > layout.width ||
      rect.z + rect.depth > layout.depth
    ) {
      throw new Error(
        `${furniture.shape.kind} at (${furniture.cell.x}, ${furniture.cell.z}) is outside the room`,
      );
    }

    for (const cell of cellsIn(rect)) {
      const index = cell.z * layout.width + cell.x;
      const other = taken.get(index);

      if (other) {
        throw new Error(
          `${furniture.shape.kind} and ${other.shape.kind} take the same cell (${cell.x}, ${cell.z})`,
        );
      }

      taken.set(index, furniture);
    }
  }

  const blocked = new Set(
    [...taken]
      .filter(([, furniture]) => !furniture.shape.walkable)
      .map(([index]) => index),
  );
  const room = { layout, blocked };

  if (isBlocked(room, layout.start)) {
    throw new Error(
      `start cell (${layout.start.x}, ${layout.start.z}) is blocked or outside the room`,
    );
  }

  return room;
}

/** 방 밖의 칸도 막힌 칸입니다. */
export function isBlocked(room: Room, cell: Cell): boolean {
  const { width, depth } = room.layout;

  if (cell.x < 0 || cell.z < 0 || cell.x >= width || cell.z >= depth) {
    return true;
  }

  return room.blocked.has(cell.z * width + cell.x);
}

function* cellsIn(rect: CellRect): Generator<Cell> {
  for (let z = rect.z; z < rect.z + rect.depth; z++) {
    for (let x = rect.x; x < rect.x + rect.width; x++) {
      yield { x, z };
    }
  }
}

function occupiedRect({ shape, cell, rotation }: PlacedFurniture): CellRect {
  const sideways = Math.abs((rotation / 90) % 2) === 1;

  return {
    x: cell.x,
    z: cell.z,
    width: sideways ? shape.depth : shape.width,
    depth: sideways ? shape.width : shape.depth,
  };
}
