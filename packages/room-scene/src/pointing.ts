import {
  type Cell,
  CELL_SIZE,
  cellAt,
  floorSize,
  type RoomLayout,
  type Wall,
} from "@no-blank/room-rules";
import { Plane, type Ray, Vector3 } from "three";

import { WALL_HEIGHT } from "./measurements";

/** 벽 하나와, 그 벽에 맞닿은 바닥 칸들을 원점부터 셌을 때의 칸 번호입니다. */
interface WallSpot {
  readonly wall: Wall;
  readonly along: number;
}

/** 마우스가 가리키는 바닥 칸과 벽입니다. 꾸미기는 든 가구에 따라 둘 가운데 하나를 씁니다. */
export interface Pointing {
  /** 바닥 쪽을 가리키지 않으면 null 입니다. 가구나 벽에 가려도 그 뒤의 바닥 칸이고, 방 밖의 칸일 수도 있습니다. */
  readonly floor: Cell | null;
  /** 뒤쪽 벽 두 면 가운데 하나를 가리키지 않으면 null 입니다. */
  readonly wall: WallSpot | null;
}

export const POINTING_NOWHERE: Pointing = { floor: null, wall: null };

const FLOOR = new Plane(new Vector3(0, 1, 0), 0);

const WALLS: readonly {
  readonly wall: Wall;
  readonly plane: Plane;
  readonly along: (point: Vector3) => number;
  readonly length: (size: { width: number; depth: number }) => number;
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

/** 카메라에서 마우스 쪽으로 나간 ray 가 가리키는 바닥 칸과 벽입니다. */
export function pointingOf(ray: Ray, layout: RoomLayout): Pointing {
  return { floor: floorCellOn(ray), wall: wallSpotOn(ray, layout) };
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

function floorCellOn(ray: Ray): Cell | null {
  const point = ray.intersectPlane(FLOOR, new Vector3());

  return point ? cellAt({ x: point.x, z: point.z }) : null;
}

function wallSpotOn(ray: Ray, layout: RoomLayout): WallSpot | null {
  const size = floorSize(layout);
  const [nearest] = WALLS.map((wall) => wallHit(ray, wall, size))
    .filter((hit) => hit !== null)
    .toSorted((a, b) => a.distance - b.distance);

  return nearest?.spot ?? null;
}

/** ray 가 벽 하나의 높이와 길이 안에 닿은 곳과 그 거리입니다. 닿지 않으면 null 입니다. */
function wallHit(
  ray: Ray,
  { wall, plane, along, length }: (typeof WALLS)[number],
  size: { width: number; depth: number },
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
