import {
  CELL_SIZE,
  floorSize,
  footprintOf,
  type PlacedFurniture,
  type Room as BuiltRoom,
  type Wall,
  type WallFurniture,
} from "@no-blank/room-rules";
import type { ThreeEvent } from "@react-three/fiber";
import { MathUtils, type Vector3Tuple } from "three";

import { Block } from "./block";
import { FURNITURE_MODELS, WALL_FURNITURE_MODELS } from "./furniture-models";
import { FLOOR_THICKNESS, WALL_HEIGHT, WALL_THICKNESS } from "./measurements";
import { PALETTE } from "./palette";

export interface RoomProps {
  readonly room: BuiltRoom;
  /** 주면 가구를 누를 수 있습니다. 누른 가구 뒤에 있는 것은 눌리지 않습니다. */
  readonly onFurnitureClick?: (id: number) => void;
}

// 이웃한 가구와 맞붙어 보이지 않도록, 차지한 칸의 가장자리에서 이만큼 안쪽에 그립니다.
const GAP = 0.02;

/** 벽을 따라 middle(미터)만큼 간 곳에 거는 가구의 자리와 회전입니다. 가구 모델의 +z 가 방 안쪽을 보게 됩니다. */
const WALL_MOUNTS: Record<
  Wall,
  (middle: number) => { readonly position: Vector3Tuple; readonly turn: number }
> = {
  back: (middle) => ({ position: [middle, 0, 0], turn: 0 }),
  left: (middle) => ({ position: [0, 0, middle], turn: Math.PI / 2 }),
};

/** 바닥, 뒤쪽 벽 두 면, 가구입니다. 카메라 쪽 벽과 천장은 없습니다. */
export function Room({ room, onFurnitureClick }: RoomProps) {
  const { width, depth } = floorSize(room.layout);
  const clickOf = (id: number) =>
    onFurnitureClick
      ? (event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onFurnitureClick(id);
        }
      : undefined;

  return (
    <group>
      {/* 바닥판을 벽 아래까지 넓혀야 벽의 앞쪽 끝 아래가 비어 보이지 않습니다. */}
      <Block
        name="floor"
        size={[width + WALL_THICKNESS, FLOOR_THICKNESS, depth + WALL_THICKNESS]}
        position={[
          (width - WALL_THICKNESS) / 2,
          -FLOOR_THICKNESS / 2,
          (depth - WALL_THICKNESS) / 2,
        ]}
        color={PALETTE.floor}
        radius={0.03}
      />
      <Block
        name="back-wall"
        size={[width + WALL_THICKNESS, WALL_HEIGHT, WALL_THICKNESS]}
        position={[
          (width - WALL_THICKNESS) / 2,
          WALL_HEIGHT / 2,
          -WALL_THICKNESS / 2,
        ]}
        color={PALETTE.backWall}
        radius={0.03}
      />
      <Block
        name="left-wall"
        size={[WALL_THICKNESS, WALL_HEIGHT, depth]}
        position={[-WALL_THICKNESS / 2, WALL_HEIGHT / 2, depth / 2]}
        color={PALETTE.leftWall}
        radius={0.03}
      />
      {room.layout.furniture.map((furniture) => (
        <FurnitureInPlace
          key={furniture.id}
          furniture={furniture}
          onClick={clickOf(furniture.id)}
        />
      ))}
      {room.layout.wallFurniture.map((furniture) => (
        <WallFurnitureInPlace
          key={furniture.id}
          furniture={furniture}
          onClick={clickOf(furniture.id)}
        />
      ))}
    </group>
  );
}

interface InPlaceProps<Furniture> {
  readonly furniture: Furniture;
  readonly onClick?: ((event: ThreeEvent<MouseEvent>) => void) | undefined;
}

export function FurnitureInPlace({
  furniture,
  onClick,
}: InPlaceProps<Omit<PlacedFurniture, "id">>) {
  const area = footprintOf(furniture);
  const Model = FURNITURE_MODELS[furniture.shape.kind];

  return (
    <group
      name={furniture.shape.kind}
      position={[
        (area.x + area.width / 2) * CELL_SIZE,
        0,
        (area.z + area.depth / 2) * CELL_SIZE,
      ]}
      rotation-y={MathUtils.degToRad(furniture.rotation)}
      {...(onClick && { onClick })}
    >
      <Model
        width={furniture.shape.width * CELL_SIZE - GAP * 2}
        depth={furniture.shape.depth * CELL_SIZE - GAP * 2}
      />
    </group>
  );
}

export function WallFurnitureInPlace({
  furniture,
  onClick,
}: InPlaceProps<Omit<WallFurniture, "id">>) {
  const { shape, wall, along } = furniture;
  const { position, turn } = WALL_MOUNTS[wall](
    (along + shape.width / 2) * CELL_SIZE,
  );
  const Model = WALL_FURNITURE_MODELS[shape.kind];

  return (
    <group
      name={shape.kind}
      position={position}
      rotation-y={turn}
      {...(onClick && { onClick })}
    >
      <Model width={shape.width * CELL_SIZE - GAP * 2} />
    </group>
  );
}
