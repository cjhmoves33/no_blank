import { type Cell, CELL_SIZE, cellAt, type Wall } from "@no-blank/room-rules";
import { Plane, type Ray, Vector3 } from "three";

import { WALL_HEIGHT } from "./measurements";

/** 벽 하나와, 그 벽에 맞닿은 바닥 칸들을 원점부터 셌을 때의 칸 번호입니다. */
interface WallSpot {
  readonly wall: Wall;
  readonly along: number;
}

/** 마우스가 가리키는 바닥 칸과 벽입니다. 꾸미기는 든 가구에 따라 둘 가운데 하나를 씁니다. */
export interface Pointing {
  /**
   * 마우스 아래의 바닥, 벽, 가구에 닿은 곳 바로 아래의 칸입니다. 그런 것이 없으면 바닥 평면을 늘여 닿는 칸이라서
   * 방 밖의 칸일 수도 있고, 바닥 쪽을 가리키지 않으면 null 입니다.
   */
  readonly floor: Cell | null;
  /** 뒤쪽 벽 두 면 가운데 하나를 가리키지 않으면 null 입니다. */
  readonly wall: WallSpot | null;
}

export const POINTING_NOWHERE: Pointing = { floor: null, wall: null };

const FLOOR = new Plane(new Vector3(0, 1, 0), 0);

// 벽의 앞면은 칸의 경계(x = 0, z = 0)에 있어서, 닿은 점을 그대로 칸으로 바꾸면 계산 오차로 벽 너머 칸이 되기도 합니다.
// 닿은 점을 카메라 쪽으로 조금 당겨서 방 안쪽 칸이 되게 합니다.
const TOWARD_CAMERA = 0.001;

/** 바닥의 크기(미터)입니다. floorSize 로 구합니다. */
interface FloorSize {
  readonly width: number;
  readonly depth: number;
}

const WALLS: readonly {
  readonly wall: Wall;
  readonly plane: Plane;
  readonly along: (point: Vector3) => number;
  readonly length: (size: FloorSize) => number;
}[] = [
  {
    wall: "back",
    plane: new Plane(new Vector3(0, 0, 1), 0),
    along: (point) => point.x,
    length: (size) => size.width,
  },
  {
    wall: "left",
    plane: new Plane(new Vector3(1, 0, 0), 0),
    along: (point) => point.z,
    length: (size) => size.depth,
  },
];

/**
 * 카메라에서 마우스 쪽으로 나간 ray 가 가리키는 바닥 칸과 벽입니다.
 * hit 은 ray 가 방의 바닥, 벽, 가구에 처음 닿은 점이고, 닿지 않았으면 null 입니다.
 */
export function pointingOf(
  ray: Ray,
  floor: FloorSize,
  hit: Vector3 | null,
): Pointing {
  return { floor: floorCellOn(ray, hit), wall: wallSpotOn(ray, floor) };
}

export function isSamePointing(a: Pointing, b: Pointing): boolean {
  return isSameCell(a.floor, b.floor) && isSameSpot(a.wall, b.wall);
}

function isSameCell(a: Cell | null, b: Cell | null): boolean {
  return a === b || (a !== null && b !== null && a.x === b.x && a.z === b.z);
}

function isSameSpot(a: WallSpot | null, b: WallSpot | null): boolean {
  return (
    a === b ||
    (a !== null && b !== null && a.wall === b.wall && a.along === b.along)
  );
}

function floorCellOn(ray: Ray, hit: Vector3 | null): Cell | null {
  const point = hit
    ? hit.clone().addScaledVector(ray.direction, -TOWARD_CAMERA)
    : ray.intersectPlane(FLOOR, new Vector3());

  return point ? cellAt({ x: point.x, z: point.z }) : null;
}

function wallSpotOn(ray: Ray, size: FloorSize): WallSpot | null {
  const [nearest] = WALLS.map((wall) => wallHit(ray, wall, size))
    .filter((hit) => hit !== null)
    .toSorted((a, b) => a.distance - b.distance);

  return nearest?.spot ?? null;
}

/** ray 가 벽 하나의 높이와 길이 안에 닿은 곳과 그 거리입니다. 닿지 않으면 null 입니다. */
function wallHit(
  ray: Ray,
  { wall, plane, along, length }: (typeof WALLS)[number],
  size: FloorSize,
): { spot: WallSpot; distance: number } | null {
  const point = ray.intersectPlane(plane, new Vector3());

  if (
    !point ||
    point.y < 0 ||
    point.y > WALL_HEIGHT ||
    along(point) < 0 ||
    along(point) >= length(size)
  ) {
    return null;
  }

  return {
    spot: { wall, along: Math.floor(along(point) / CELL_SIZE) },
    distance: ray.origin.distanceTo(point),
  };
}
