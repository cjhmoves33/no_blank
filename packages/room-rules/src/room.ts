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
  /**
   * 방 안의 가구마다 다른 정수 번호입니다. 벽에 거는 가구와도 겹치지 않습니다.
   * 옮기기, 돌리기, 치우기는 이 번호로 가구를 가리킵니다.
   */
  readonly id: number;
  readonly shape: FurnitureShape;
  /** 가구가 차지한 칸들 가운데 원점에 가장 가까운 칸입니다. */
  readonly cell: Cell;
  /**
   * 가구의 회전(도)입니다. 위에서 내려다볼 때 각도가 커질수록 시계 반대 방향으로 돌아서,
   * 0°에서 +z 쪽을 향하던 방향이 90°에서는 +x 쪽을 향합니다. 지금은 90의 배수만 받습니다.
   * 꾸미기에서 배치를 저장할 때 이 각도를 그대로 저장하므로(ADR 0005) 방향을 바꾸지 않습니다.
   */
  readonly rotation: number;
}

export type WallFurnitureKind = "window";

/** 벽에 거는 가구의 모양입니다. 너비는 벽을 따라 잰 칸 수입니다. */
export interface WallFurnitureShape {
  readonly kind: WallFurnitureKind;
  readonly width: number;
}

/** 방의 벽 두 면입니다. 뒤쪽 벽은 x 방향으로, 왼쪽 벽은 z 방향으로 원점에서 뻗어 나갑니다. */
export type Wall = "back" | "left";

export interface WallFurniture {
  /** 방 안의 가구마다 다른 정수 번호입니다. 바닥 가구와도 겹치지 않습니다. */
  readonly id: number;
  readonly shape: WallFurnitureShape;
  readonly wall: Wall;
  /** 그 벽에 맞닿은 바닥 칸들을 원점부터 셌을 때, 가구가 시작하는 칸의 번호입니다. */
  readonly along: number;
}

/** 방의 크기는 칸 수입니다. 너비는 x 방향, 깊이는 z 방향입니다. */
export interface RoomLayout {
  readonly width: number;
  readonly depth: number;
  readonly start: Cell;
  readonly furniture: readonly PlacedFurniture[];
  readonly wallFurniture: readonly WallFurniture[];
}

export interface Room {
  readonly layout: RoomLayout;
  /** 막힌 칸의 번호입니다. 칸은 isBlocked 로 확인합니다. */
  readonly blocked: ReadonlySet<number>;
}

/**
 * 바닥 가구를 놓을 수 없는 이유입니다. overlap 의 ids 는 같은 칸을 차지하게 될 가구들의 번호입니다.
 * 밟을 수 있는 가구끼리나 막는 가구끼리만 겹친 것으로 봅니다.
 */
export type FurnitureProblem =
  | { readonly kind: "outsideRoom" }
  | { readonly kind: "overlap"; readonly ids: readonly number[] }
  | { readonly kind: "blocksStart" };

/** 벽에 거는 가구를 걸 수 없는 이유입니다. overlap 의 ids 는 같은 벽에서 겹치게 될 가구들의 번호입니다. */
export type WallFurnitureProblem =
  | { readonly kind: "outsideWall" }
  | { readonly kind: "overlap"; readonly ids: readonly number[] };

/** 직사각형 모양의 칸 묶음입니다. (x, z)는 원점에 가장 가까운 칸이고, 너비와 깊이는 칸 수입니다. */
export interface CellRect {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

/** 배치 전체를 검사해서 방을 만듭니다. 꾸미기와 같은 규칙을 지키지 않는 배치는 받지 않습니다. */
export function buildRoom(layout: RoomLayout): Room {
  checkWholeCells(layout);
  checkIds(layout);

  layout.furniture.forEach((furniture, index) => {
    const problems = furnitureProblems(
      layout,
      furniture,
      layout.furniture.slice(0, index),
    );

    if (problems.length > 0) {
      throw new Error(
        `${furniture.shape.kind} ${furniture.id} at (${furniture.cell.x}, ${furniture.cell.z}) cannot be placed: ${problems.map(explain).join(", ")}`,
      );
    }
  });

  layout.wallFurniture.forEach((furniture, index) => {
    const problems = wallFurnitureProblems(
      layout,
      furniture,
      layout.wallFurniture.slice(0, index),
    );

    if (problems.length > 0) {
      throw new Error(
        `${furniture.shape.kind} ${furniture.id} at ${furniture.along} on the ${furniture.wall} wall cannot be hung: ${problems.map(explain).join(", ")}`,
      );
    }
  });

  if (!isInRoom(layout, layout.start)) {
    throw new Error(
      `start cell (${layout.start.x}, ${layout.start.z}) is outside the room`,
    );
  }

  const blocked = new Set(
    layout.furniture
      .filter((furniture) => !furniture.shape.walkable)
      .flatMap((furniture) => [...cellsIn(footprintOf(furniture))])
      .map((cell) => cellNumber(layout, cell)),
  );

  return { layout, blocked };
}

/** 바닥 가구를 others 와 함께 놓을 때 지키지 못하는 규칙들입니다. 모두 지키면 빈 배열입니다. */
export function furnitureProblems(
  layout: RoomLayout,
  furniture: Omit<PlacedFurniture, "id">,
  others: readonly PlacedFurniture[],
): FurnitureProblem[] {
  const area = footprintOf(furniture);
  const problems: FurnitureProblem[] = [];

  if (!isAreaInRoom(layout, area)) {
    problems.push({ kind: "outsideRoom" });
  }

  const overlapping = others
    .filter(
      (other) =>
        other.shape.walkable === furniture.shape.walkable &&
        areasOverlap(area, footprintOf(other)),
    )
    .map((other) => other.id);

  if (overlapping.length > 0) {
    problems.push({ kind: "overlap", ids: overlapping });
  }

  if (!furniture.shape.walkable && isInArea(area, layout.start)) {
    problems.push({ kind: "blocksStart" });
  }

  return problems;
}

const WALL_LENGTH: Record<Wall, (layout: RoomLayout) => number> = {
  back: (layout) => layout.width,
  left: (layout) => layout.depth,
};

/** 벽에 거는 가구를 others 와 함께 걸 때 지키지 못하는 규칙들입니다. 바닥 가구와는 서로 막지 않습니다. */
export function wallFurnitureProblems(
  layout: RoomLayout,
  furniture: Omit<WallFurniture, "id">,
  others: readonly WallFurniture[],
): WallFurnitureProblem[] {
  const { shape, wall, along } = furniture;
  const problems: WallFurnitureProblem[] = [];

  if (along < 0 || along + shape.width > WALL_LENGTH[wall](layout)) {
    problems.push({ kind: "outsideWall" });
  }

  const overlapping = others
    .filter(
      (other) =>
        other.wall === wall &&
        other.along < along + shape.width &&
        along < other.along + other.shape.width,
    )
    .map((other) => other.id);

  if (overlapping.length > 0) {
    problems.push({ kind: "overlap", ids: overlapping });
  }

  return problems;
}

function explain(problem: FurnitureProblem | WallFurnitureProblem): string {
  switch (problem.kind) {
    case "outsideRoom":
      return "outside the room";
    case "outsideWall":
      return "outside the wall";
    case "blocksStart":
      return "blocks the start cell";
    case "overlap":
      return `overlaps furniture ${problem.ids.join(", ")}`;
  }
}

/** 방 밖의 칸도 막힌 칸입니다. */
export function isBlocked(room: Room, cell: Cell): boolean {
  return (
    !isInRoom(room.layout, cell) ||
    room.blocked.has(cellNumber(room.layout, cell))
  );
}

/** 방 안의 막힌 칸들입니다. 뒤쪽 벽에 붙은 줄(z = 0)부터, 각 줄은 x 가 작은 칸부터 돌려줍니다. */
export function blockedCells(room: Room): Cell[] {
  return [...cellsOf(room.layout)].filter((cell) => isBlocked(room, cell));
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

/** 바닥의 크기(미터)입니다. 너비는 x 방향, 깊이는 z 방향입니다. */
export interface FloorSize {
  readonly width: number;
  readonly depth: number;
}

export function floorSize(layout: RoomLayout): FloorSize {
  return { width: layout.width * CELL_SIZE, depth: layout.depth * CELL_SIZE };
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

function checkWholeCells(layout: RoomLayout): void {
  const { width, depth, start } = layout;

  if (!isCellCount(width) || !isCellCount(depth)) {
    throw new Error(`room size must be whole cells, got ${width}×${depth}`);
  }

  if (!isWholeCell(start)) {
    throw new Error(
      `start cell must be on whole cells, got (${start.x}, ${start.z})`,
    );
  }

  layout.furniture.forEach(checkFurniture);
  layout.wallFurniture.forEach(checkWallFurniture);
}

/** 가구의 칸과 회전이 규칙을 따질 수 있는 값인지 확인합니다. 아니면 그 값을 만든 코드의 결함입니다. */
export function checkFurniture({
  shape,
  cell,
  rotation,
}: Omit<PlacedFurniture, "id">): void {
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

  checkRotation(shape.kind, rotation);
}

export function checkWallFurniture({
  shape,
  along,
}: Omit<WallFurniture, "id">): void {
  if (!isCellCount(shape.width) || !Number.isInteger(along)) {
    throw new Error(
      `${shape.kind} must be on whole cells, got ${shape.width} cells from ${along}`,
    );
  }
}

export function checkRotation(kind: FurnitureKind, rotation: number): void {
  if (!Number.isInteger(rotation / 90)) {
    throw new Error(
      `${kind} rotation must be a multiple of 90, got ${rotation}`,
    );
  }
}

function checkIds(layout: RoomLayout): void {
  const ids = [...layout.furniture, ...layout.wallFurniture].map(
    ({ id }) => id,
  );

  if (!ids.every(Number.isInteger)) {
    throw new Error(`furniture ids must be integers, got ${ids.join(", ")}`);
  }

  if (new Set(ids).size !== ids.length) {
    throw new Error(`furniture ids must be unique, got ${ids.join(", ")}`);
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

function isAreaInRoom(layout: RoomLayout, area: CellRect): boolean {
  return (
    isInRoom(layout, area) &&
    isInRoom(layout, {
      x: area.x + area.width - 1,
      z: area.z + area.depth - 1,
    })
  );
}

function isInArea(area: CellRect, cell: Cell): boolean {
  return (
    cell.x >= area.x &&
    cell.z >= area.z &&
    cell.x < area.x + area.width &&
    cell.z < area.z + area.depth
  );
}

function areasOverlap(a: CellRect, b: CellRect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.z < b.z + b.depth &&
    b.z < a.z + a.depth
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

export function footprintOf({
  shape,
  cell,
  rotation,
}: Omit<PlacedFurniture, "id">): CellRect {
  const sideways = quarterTurns(rotation) % 2 === 1;

  return {
    x: cell.x,
    z: cell.z,
    width: sideways ? shape.depth : shape.width,
    depth: sideways ? shape.width : shape.depth,
  };
}

/**
 * 가구를 돌릴 때 축이 되는 칸입니다. 돌리지 않은 모양에서 가운데에 있는 칸이며,
 * 크기가 짝수라 가운데 칸이 둘이면 그 가운데 원점 쪽 칸입니다.
 * 이 칸은 가구와 함께 돌기 때문에, 가구를 네 번 돌리면 정확히 제자리로 돌아옵니다.
 */
export function middleCellOf(furniture: Omit<PlacedFurniture, "id">): Cell {
  const offset = middleOffset(furniture.shape, furniture.rotation);

  return { x: furniture.cell.x + offset.x, z: furniture.cell.z + offset.z };
}

/** shape 를 rotation 만큼 돌려 가운데 칸이 middle 에 오게 놓을 때, 가구가 차지한 칸들 가운데 원점에 가장 가까운 칸입니다. */
export function cellAround(
  shape: FurnitureShape,
  middle: Cell,
  rotation: number,
): Cell {
  const offset = middleOffset(shape, rotation);

  return { x: middle.x - offset.x, z: middle.z - offset.z };
}

/**
 * 벽에 거는 가구의 가운데 칸입니다. 바닥 가구처럼 너비가 짝수라 가운데 칸이 둘이면 원점 쪽 칸이고,
 * along 처럼 그 벽에 맞닿은 바닥 칸들을 원점부터 센 번호입니다.
 */
export function wallMiddleOf({
  shape,
  along,
}: Omit<WallFurniture, "id">): number {
  return along + wallMiddleOffset(shape);
}

/** shape 를 가운데 칸이 middle 에 오게 걸 때, 가구가 시작하는 칸의 번호(along)입니다. */
export function alongAround(shape: WallFurnitureShape, middle: number): number {
  return middle - wallMiddleOffset(shape);
}

function wallMiddleOffset(shape: WallFurnitureShape): number {
  return Math.floor((shape.width - 1) / 2);
}

/** 0° 이상 360° 미만으로 바꾼 회전입니다. 꾸미기는 놓거나 옮기거나 돌린 가구의 회전을 이 값으로 바꿔 저장합니다. */
export function normalizedRotation(rotation: number): number {
  return quarterTurns(rotation) * 90;
}

/** 돌린 가구가 차지한 칸 묶음 안에서, 원점 쪽 칸부터 가운데 칸까지의 칸 수입니다. */
function middleOffset(shape: FurnitureShape, rotation: number): Cell {
  let width = shape.width;
  let depth = shape.depth;
  let x = Math.floor((width - 1) / 2);
  let z = Math.floor((depth - 1) / 2);

  // PlacedFurniture.rotation 의 방향으로 90° 돌 때마다, 칸 묶음 안의 칸 (x, z)는 (z, width - 1 - x)로 가고 가로와 세로가 바뀝니다.
  for (let turn = 0; turn < quarterTurns(rotation); turn++) {
    [x, z] = [z, width - 1 - x];
    [width, depth] = [depth, width];
  }

  return { x, z };
}

/** 0 이상 4 미만으로 바꾼, 90°씩 돈 횟수입니다. */
function quarterTurns(rotation: number): number {
  return (((rotation / 90) % 4) + 4) % 4;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
