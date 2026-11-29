import { CELL_SIZE } from "./measurements.ts";
import { type Cell, type FloorPoint, isBlocked, type Room } from "./room.ts";

/**
 * 입장한 캐릭터가 나타날 자리입니다. 시작 칸이 비어 있으면 그 칸의 중심이고,
 * 다른 캐릭터가 서 있으면 시작 칸에서 가장 가까운 빈 칸의 중심입니다.
 */
export function startPosition(
  room: Room,
  others: readonly FloorPoint[],
): FloorPoint {
  const { start, width, depth } = room.layout;
  const standing = new Set(others.map((point) => key(cellAt(point))));
  let nearest: Cell | undefined;
  let nearestDistance = Infinity;

  for (let z = 0; z < depth; z++) {
    for (let x = 0; x < width; x++) {
      const distance = (x - start.x) ** 2 + (z - start.z) ** 2;

      if (
        distance < nearestDistance &&
        !isBlocked(room, { x, z }) &&
        !standing.has(key({ x, z }))
      ) {
        nearest = { x, z };
        nearestDistance = distance;
      }
    }
  }

  if (!nearest) {
    throw new Error("no free cell in the room");
  }

  return {
    x: (nearest.x + 0.5) * CELL_SIZE,
    z: (nearest.z + 0.5) * CELL_SIZE,
  };
}

function cellAt(point: FloorPoint): Cell {
  return {
    x: Math.floor(point.x / CELL_SIZE),
    z: Math.floor(point.z / CELL_SIZE),
  };
}

function key(cell: Cell): string {
  return `${cell.x},${cell.z}`;
}
