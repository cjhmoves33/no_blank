import { CELL_SIZE } from "./measurements.ts";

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

/** 바닥 위에서 움직이는 거리와 방향입니다. 미터입니다. */
export interface FloorStep {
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
  /** 막힌 칸의 번호입니다. 칸은 isBlocked 로 확인합니다. */
  readonly blocked: ReadonlySet<number>;
}

interface CellRect {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

export function buildRoom(layout: RoomLayout): Room {
  checkWholeCells(layout);

  const taken = new Map<number, PlacedFurniture>();

  for (const furniture of layout.furniture) {
    if (!Number.isInteger(furniture.rotation / 90)) {
      throw new Error(
        `${furniture.shape.kind} rotation must be a multiple of 90, got ${furniture.rotation}`,
      );
    }

    const rect = occupiedRect(furniture);
    const farCorner = {
      x: rect.x + rect.width - 1,
      z: rect.z + rect.depth - 1,
    };

    if (!isInRoom(layout, rect) || !isInRoom(layout, farCorner)) {
      throw new Error(
        `${furniture.shape.kind} at (${furniture.cell.x}, ${furniture.cell.z}) is outside the room`,
      );
    }

    for (const cell of cellsIn(rect)) {
      const number = cellNumber(layout, cell);
      const other = taken.get(number);

      if (other) {
        throw new Error(
          `${furniture.shape.kind} and ${other.shape.kind} take the same cell (${cell.x}, ${cell.z})`,
        );
      }

      taken.set(number, furniture);
    }
  }

  const blocked = new Set(
    [...taken]
      .filter(([, furniture]) => !furniture.shape.walkable)
      .map(([number]) => number),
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
  return (
    !isInRoom(room.layout, cell) ||
    room.blocked.has(cellNumber(room.layout, cell))
  );
}

export function cellsOf(layout: RoomLayout): Generator<Cell> {
  return cellsIn({ x: 0, z: 0, width: layout.width, depth: layout.depth });
}

/** 원과 겹칠 수 있는 칸들입니다. 방 밖의 칸도 포함합니다. */
export function cellsAround(
  center: FloorPoint,
  radius: number,
): Generator<Cell> {
  const from = cellAt({ x: center.x - radius, z: center.z - radius });
  const to = cellAt({ x: center.x + radius, z: center.z + radius });

  return cellsIn({
    x: from.x,
    z: from.z,
    width: to.x - from.x + 1,
    depth: to.z - from.z + 1,
  });
}

export function cellAt(point: FloorPoint): Cell {
  return {
    x: Math.floor(point.x / CELL_SIZE),
    z: Math.floor(point.z / CELL_SIZE),
  };
}

export function cellCenter(cell: Cell): FloorPoint {
  return { x: (cell.x + 0.5) * CELL_SIZE, z: (cell.z + 0.5) * CELL_SIZE };
}

/** 칸 안의 점 가운데 point 에 가장 가까운 점입니다. */
export function nearestPointInCell(cell: Cell, point: FloorPoint): FloorPoint {
  return {
    x: clamp(point.x, cell.x * CELL_SIZE, (cell.x + 1) * CELL_SIZE),
    z: clamp(point.z, cell.z * CELL_SIZE, (cell.z + 1) * CELL_SIZE),
  };
}

function checkWholeCells({ width, depth, start, furniture }: RoomLayout): void {
  if (!isCellCount(width) || !isCellCount(depth)) {
    throw new Error(`room size must be whole cells, got ${width}×${depth}`);
  }

  if (!isWholeCell(start)) {
    throw new Error(
      `start cell must be on whole cells, got (${start.x}, ${start.z})`,
    );
  }

  for (const { shape, cell } of furniture) {
    if (!isCellCount(shape.width) || !isCellCount(shape.depth)) {
      throw new Error(
        `${shape.kind} size must be whole cells, got ${shape.width}×${shape.depth}`,
      );
    }

    if (!isWholeCell(cell)) {
      throw new Error(
        `${shape.kind} cell must be on whole cells, got (${cell.x}, ${cell.z})`,
      );
    }
  }
}

function isCellCount(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function isWholeCell(cell: Cell): boolean {
  return Number.isInteger(cell.x) && Number.isInteger(cell.z);
}

function isInRoom(layout: RoomLayout, cell: Cell): boolean {
  return (
    cell.x >= 0 && cell.z >= 0 && cell.x < layout.width && cell.z < layout.depth
  );
}

function cellNumber(layout: RoomLayout, cell: Cell): number {
  return cell.z * layout.width + cell.x;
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
