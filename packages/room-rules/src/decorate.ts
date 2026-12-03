import {
  buildRoom,
  cellAround,
  checkFurniture,
  checkRotation,
  checkWallFurniture,
  type FurnitureProblem,
  furnitureProblems,
  middleCellOf,
  normalizedRotation,
  type PlacedFurniture,
  type Room,
  type RoomLayout,
  type WallFurniture,
  type WallFurnitureProblem,
  wallFurnitureProblems,
} from "./room.ts";

/**
 * 꾸미기 연산의 결과입니다. 성공하면 바뀐 방과 그 가구의 번호를, 실패하면 이유를 모두 돌려줍니다.
 * 실패해도 넘겨준 방은 그대로입니다.
 */
export type DecorateResult<Problem> =
  | { readonly ok: true; readonly room: Room; readonly id: number }
  | { readonly ok: false; readonly problems: readonly Problem[] };

/** 바닥 가구를 새로 놓습니다. 새 가구의 번호는 방에 있는 가구들의 가장 큰 번호보다 1 큽니다. */
export function placeFurniture(
  room: Room,
  furniture: Omit<PlacedFurniture, "id">,
): DecorateResult<FurnitureProblem> {
  checkFurniture(furniture);

  const { layout } = room;
  const placed: PlacedFurniture = {
    id: nextId(layout),
    shape: furniture.shape,
    cell: furniture.cell,
    rotation: normalizedRotation(furniture.rotation),
  };

  return settle(
    placed.id,
    furnitureProblems(layout, placed, layout.furniture),
    () => ({ ...layout, furniture: [...layout.furniture, placed] }),
  );
}

/** 놓인 바닥 가구를 다른 칸으로 옮기고, 회전도 함께 바꿉니다. 옮기기 전의 자기 자신과는 겹치지 않는 것으로 봅니다. */
export function moveFurniture(
  room: Room,
  id: number,
  to: Pick<PlacedFurniture, "cell" | "rotation">,
): DecorateResult<FurnitureProblem> {
  const { layout } = room;
  const furniture = floorFurniture(layout, id);

  checkFurniture({ ...furniture, ...to });

  const moved: PlacedFurniture = {
    ...furniture,
    cell: to.cell,
    rotation: normalizedRotation(to.rotation),
  };
  const others = layout.furniture.filter((other) => other.id !== id);

  return settle(id, furnitureProblems(layout, moved, others), () => ({
    ...layout,
    furniture: layout.furniture.map((other) =>
      other.id === id ? moved : other,
    ),
  }));
}

/**
 * 놓인 바닥 가구를 by(도)만큼 돌립니다. 가구는 가운데 칸(middleCellOf)을 축으로 돌아서,
 * 네 번 돌리면 정확히 제자리로 돌아옵니다. 각도가 커지는 방향은 PlacedFurniture.rotation 과 같습니다.
 */
export function rotateFurniture(
  room: Room,
  id: number,
  by: number,
): DecorateResult<FurnitureProblem> {
  const furniture = floorFurniture(room.layout, id);

  checkRotation(furniture.shape.kind, by);

  const rotation = furniture.rotation + by;

  return moveFurniture(room, id, {
    cell: cellAround(furniture.shape, middleCellOf(furniture), rotation),
    rotation,
  });
}

/** 바닥 가구나 벽에 거는 가구를 방에서 치웁니다. */
export function removeFurniture(room: Room, id: number): Room {
  const { layout } = room;

  if (!hasFurniture(layout, id)) {
    throw new Error(`no furniture ${id} in the room`);
  }

  return buildRoom({
    ...layout,
    furniture: layout.furniture.filter((furniture) => furniture.id !== id),
    wallFurniture: layout.wallFurniture.filter(
      (furniture) => furniture.id !== id,
    ),
  });
}

/** 벽에 거는 가구를 새로 겁니다. 번호는 placeFurniture 와 같은 방법으로 정합니다. */
export function placeWallFurniture(
  room: Room,
  furniture: Omit<WallFurniture, "id">,
): DecorateResult<WallFurnitureProblem> {
  checkWallFurniture(furniture);

  const { layout } = room;
  const placed: WallFurniture = {
    id: nextId(layout),
    shape: furniture.shape,
    wall: furniture.wall,
    along: furniture.along,
  };

  return settle(
    placed.id,
    wallFurnitureProblems(layout, placed, layout.wallFurniture),
    () => ({ ...layout, wallFurniture: [...layout.wallFurniture, placed] }),
  );
}

/** 걸린 벽 가구를 같은 벽의 다른 곳이나 다른 벽으로 옮깁니다. 옮기기 전의 자기 자신과는 겹치지 않는 것으로 봅니다. */
export function moveWallFurniture(
  room: Room,
  id: number,
  to: Pick<WallFurniture, "wall" | "along">,
): DecorateResult<WallFurnitureProblem> {
  const { layout } = room;
  const furniture = layout.wallFurniture.find((other) => other.id === id);

  if (!furniture) {
    throw new Error(`no wall furniture ${id} in the room`);
  }

  const moved: WallFurniture = { ...furniture, wall: to.wall, along: to.along };

  checkWallFurniture(moved);

  const others = layout.wallFurniture.filter((other) => other.id !== id);

  return settle(id, wallFurnitureProblems(layout, moved, others), () => ({
    ...layout,
    wallFurniture: layout.wallFurniture.map((other) =>
      other.id === id ? moved : other,
    ),
  }));
}

function settle<Problem>(
  id: number,
  problems: readonly Problem[],
  next: () => RoomLayout,
): DecorateResult<Problem> {
  if (problems.length > 0) {
    return { ok: false, problems };
  }

  return { ok: true, room: buildRoom(next()), id };
}

function floorFurniture(layout: RoomLayout, id: number): PlacedFurniture {
  const furniture = layout.furniture.find((other) => other.id === id);

  if (!furniture) {
    throw new Error(`no floor furniture ${id} in the room`);
  }

  return furniture;
}

function hasFurniture(layout: RoomLayout, id: number): boolean {
  return [...layout.furniture, ...layout.wallFurniture].some(
    (furniture) => furniture.id === id,
  );
}

function nextId(layout: RoomLayout): number {
  return (
    Math.max(
      0,
      ...[...layout.furniture, ...layout.wallFurniture].map(({ id }) => id),
    ) + 1
  );
}
