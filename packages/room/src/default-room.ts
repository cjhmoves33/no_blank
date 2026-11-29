import type { FurnitureKind, FurnitureShape, RoomLayout } from "./room.ts";

/** 가구 종류마다의 모양입니다. 크기는 칸 수(한 칸 0.5m)입니다. */
export const FURNITURE = {
  bed: { kind: "bed", width: 2, depth: 4, walkable: false },
  desk: { kind: "desk", width: 2, depth: 1, walkable: false },
  chair: { kind: "chair", width: 1, depth: 1, walkable: false },
  rug: { kind: "rug", width: 4, depth: 3, walkable: true },
  plant: { kind: "plant", width: 1, depth: 1, walkable: false },
  shelf: { kind: "shelf", width: 2, depth: 1, walkable: false },
} as const satisfies { [K in FurnitureKind]: FurnitureShape & { kind: K } };

/**
 * 모든 홈이 놓이는 기본 방입니다. x 는 뒤쪽 벽을 따라, z 는 왼쪽 벽을 따라 앞으로 갑니다.
 * 가구 자리는 임시이며, 작업대에서 3D로 보며 정합니다.
 */
export const DEFAULT_ROOM: RoomLayout = {
  width: 12,
  depth: 12,
  start: { x: 6, z: 9 },
  furniture: [
    { shape: FURNITURE.bed, cell: { x: 0, z: 0 }, rotation: 0 },
    { shape: FURNITURE.shelf, cell: { x: 4, z: 0 }, rotation: 0 },
    { shape: FURNITURE.desk, cell: { x: 8, z: 0 }, rotation: 0 },
    { shape: FURNITURE.chair, cell: { x: 8, z: 1 }, rotation: 180 },
    { shape: FURNITURE.plant, cell: { x: 11, z: 0 }, rotation: 0 },
    { shape: FURNITURE.rug, cell: { x: 4, z: 5 }, rotation: 0 },
  ],
};
