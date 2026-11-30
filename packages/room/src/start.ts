import {
  type Cell,
  cellAt,
  cellCenter,
  cellsOf,
  type FloorPoint,
  isBlocked,
  type Room,
} from "./room.ts";

/**
 * 입장한 캐릭터가 나타날 위치입니다. 시작 칸이 비어 있으면 그 칸의 중심이고,
 * 다른 캐릭터가 서 있으면 시작 칸에서 가장 가까운 빈 칸의 중심입니다.
 */
export function startPosition(
  room: Room,
  others: readonly FloorPoint[],
): FloorPoint {
  const { start } = room.layout;
  const standing = others.map(cellAt);
  let nearest: Cell | undefined;
  let nearestDistance = Infinity;

  for (const cell of cellsOf(room.layout)) {
    const distance = (cell.x - start.x) ** 2 + (cell.z - start.z) ** 2;

    if (
      distance < nearestDistance &&
      !isBlocked(room, cell) &&
      !standing.some((other) => other.x === cell.x && other.z === cell.z)
    ) {
      nearest = cell;
      nearestDistance = distance;
    }
  }

  if (!nearest) {
    throw new Error("no free cell in the room");
  }

  return cellCenter(nearest);
}
