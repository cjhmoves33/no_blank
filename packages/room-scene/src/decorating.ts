import {
  type Cell,
  cellAround,
  type DecorateResult,
  type FurnitureProblem,
  type FurnitureShape,
  middleCellOf,
  moveFurniture,
  moveWallFurniture,
  type PlacedFurniture,
  placeFurniture,
  placeWallFurniture,
  removeFurniture,
  type Room,
  type WallFurniture,
  type WallFurnitureProblem,
  type WallFurnitureShape,
} from "@no-blank/room-rules";

import { type Pointing, POINTING_NOWHERE } from "./pointing";

/**
 * 꾸미는 동안 손에 든 가구입니다. id 가 null 이면 가구 목록에서 새로 고른 가구이고,
 * 아니면 방에 놓여 있던 가구를 든 것입니다.
 * grip 은 가구를 들 때 마우스가 가리킨 칸에서 가구의 가운데 칸까지의 거리라서, 든 가구가 마우스 아래로 건너뛰지 않습니다.
 */
export type HeldFurniture =
  | {
      readonly on: "floor";
      readonly shape: FurnitureShape;
      readonly id: number | null;
      readonly rotation: number;
      readonly grip: Cell;
    }
  | {
      readonly on: "wall";
      readonly shape: WallFurnitureShape;
      readonly id: number | null;
      readonly grip: number;
    };

/** 꾸미기의 상태입니다. room 은 지금까지 꾸민 방이고, 든 가구는 내려놓기 전까지 room 에 반영되지 않습니다. */
export interface Decorating {
  readonly room: Room;
  readonly held: HeldFurniture | null;
  readonly pointing: Pointing;
}

export type DecoratingAction =
  /** 가구 목록에서 바닥 가구를 고릅니다. */
  | { readonly type: "holdNew"; readonly shape: FurnitureShape }
  /** 가구 목록에서 벽에 거는 가구를 고릅니다. */
  | { readonly type: "holdNewWall"; readonly shape: WallFurnitureShape }
  /** 방에 놓인 가구를 듭니다. 이미 든 가구가 있으면 무시합니다. */
  | { readonly type: "pickUp"; readonly id: number }
  | { readonly type: "point"; readonly pointing: Pointing }
  /** 든 바닥 가구를 가운데 칸을 축으로 90° 돌립니다. */
  | { readonly type: "rotate" }
  /** 든 가구를 미리 보기대로 내려놓습니다. 놓을 수 없으면 계속 들고 있습니다. */
  | { readonly type: "drop" }
  /** 든 가구를 치웁니다. 방에 놓여 있던 가구면 방에서도 사라집니다. */
  | { readonly type: "remove" }
  /** 든 가구를 내려놓지 않고 손에서 놓습니다. 방에 놓여 있던 가구는 원래 자리에 그대로 있습니다. */
  | { readonly type: "cancel" }
  /** 든 가구를 놓고 room 에서 다시 꾸미기 시작합니다. */
  | { readonly type: "reset"; readonly room: Room };

/** 든 가구를 마우스가 가리키는 곳에 내려놓으면 놓일 모습과, 놓을 수 없다면 그 이유입니다. */
export type Preview =
  | {
      readonly on: "floor";
      readonly furniture: Omit<PlacedFurniture, "id">;
      readonly problems: readonly FurnitureProblem[];
    }
  | {
      readonly on: "wall";
      readonly furniture: Omit<WallFurniture, "id">;
      readonly problems: readonly WallFurnitureProblem[];
    };

export function startDecorating(room: Room): Decorating {
  return { room, held: null, pointing: POINTING_NOWHERE };
}

export function decorate(
  state: Decorating,
  action: DecoratingAction,
): Decorating {
  switch (action.type) {
    case "holdNew":
      return {
        ...state,
        held: {
          on: "floor",
          shape: action.shape,
          id: null,
          rotation: 0,
          grip: { x: 0, z: 0 },
        },
      };
    case "holdNewWall":
      return {
        ...state,
        held: { on: "wall", shape: action.shape, id: null, grip: 0 },
      };
    case "pickUp":
      return pickUp(state, action.id);
    case "point":
      return { ...state, pointing: action.pointing };
    case "rotate":
      return rotateHeld(state);
    case "drop":
      return dropHeld(state);
    case "remove":
      return {
        ...state,
        room: roomWithoutHeld(state.room, state.held),
        held: null,
      };
    case "cancel":
      return { ...state, held: null };
    case "reset":
      return { ...state, room: action.room, held: null };
  }
}

export function previewOf(state: Decorating): Preview | null {
  const tried = attempt(state);

  if (!tried) {
    return null;
  }

  return tried.on === "floor"
    ? {
        on: "floor",
        furniture: tried.furniture,
        problems: problemsOf(tried.result),
      }
    : {
        on: "wall",
        furniture: tried.furniture,
        problems: problemsOf(tried.result),
      };
}

/** 든 가구를 꺼낸 방입니다. 꾸미는 동안에는 든 가구가 원래 자리에 보이지 않습니다. */
export function roomWithoutHeld(room: Room, held: HeldFurniture | null): Room {
  return held?.id == null ? room : removeFurniture(room, held.id);
}

function pickUp(state: Decorating, id: number): Decorating {
  if (state.held) {
    return state;
  }

  const { room, pointing } = state;
  const floor = room.layout.furniture.find((furniture) => furniture.id === id);
  const wall = room.layout.wallFurniture.find(
    (furniture) => furniture.id === id,
  );

  if (floor) {
    const middle = middleCellOf(floor);
    const at = pointing.floor ?? middle;
    const grip = { x: middle.x - at.x, z: middle.z - at.z };

    return {
      ...state,
      held: {
        on: "floor",
        shape: floor.shape,
        id,
        rotation: floor.rotation,
        grip,
      },
    };
  }

  if (!wall) {
    throw new Error(`no furniture ${id} to pick up`);
  }

  const middle = wall.along + wallMiddleOffset(wall.shape);
  const at = pointing.wall?.wall === wall.wall ? pointing.wall.along : middle;

  return {
    ...state,
    held: { on: "wall", shape: wall.shape, id, grip: middle - at },
  };
}

function rotateHeld(state: Decorating): Decorating {
  const { held } = state;

  return held?.on === "floor"
    ? { ...state, held: { ...held, rotation: (held.rotation + 90) % 360 } }
    : state;
}

function dropHeld(state: Decorating): Decorating {
  const result = attempt(state)?.result;

  return result?.ok ? { ...state, room: result.room, held: null } : state;
}

type Attempt =
  | {
      readonly on: "floor";
      readonly furniture: Omit<PlacedFurniture, "id">;
      readonly result: DecorateResult<FurnitureProblem>;
    }
  | {
      readonly on: "wall";
      readonly furniture: Omit<WallFurniture, "id">;
      readonly result: DecorateResult<WallFurnitureProblem>;
    };

/** 든 가구를 마우스가 가리키는 곳에 내려놓아 봅니다. 든 가구가 없거나 놓을 곳을 가리키지 않으면 null 입니다. */
function attempt(state: Decorating): Attempt | null {
  const { room, held, pointing } = state;

  if (held?.on === "floor" && pointing.floor) {
    const { shape, id, rotation, grip } = held;
    const middle = {
      x: pointing.floor.x + grip.x,
      z: pointing.floor.z + grip.z,
    };
    const cell = cellAround(shape, middle, rotation);

    return {
      on: "floor",
      furniture: { shape, cell, rotation },
      result:
        id === null
          ? placeFurniture(room, { shape, cell, rotation })
          : moveFurniture(room, id, { cell, rotation }),
    };
  }

  if (held?.on === "wall" && pointing.wall) {
    const { shape, id, grip } = held;
    const { wall } = pointing.wall;
    const along = pointing.wall.along + grip - wallMiddleOffset(shape);

    return {
      on: "wall",
      furniture: { shape, wall, along },
      result:
        id === null
          ? placeWallFurniture(room, { shape, wall, along })
          : moveWallFurniture(room, id, { wall, along }),
    };
  }

  return null;
}

function problemsOf<Problem>(
  result: DecorateResult<Problem>,
): readonly Problem[] {
  return result.ok ? [] : result.problems;
}

/** 벽에 거는 가구의 가운데 칸입니다. 바닥 가구처럼, 너비가 짝수면 원점 쪽 칸입니다. */
function wallMiddleOffset(shape: WallFurnitureShape): number {
  return Math.floor((shape.width - 1) / 2);
}
