import {
  CELL_SIZE,
  footprintOf,
  type PlacedFurniture,
  type Room as BuiltRoom,
  type WallFurniture,
} from "@no-blank/room-rules";
import { MathUtils } from "three";

import { Block } from "./block";
import { FURNITURE_MODELS, WindowModel } from "./furniture-models";
import { FLOOR_THICKNESS, WALL_HEIGHT, WALL_THICKNESS } from "./measurements";
import { PALETTE } from "./palette";

export interface RoomProps {
  readonly room: BuiltRoom;
}

/** 바닥, 뒤쪽 벽 두 면, 가구입니다. 카메라 쪽 벽과 천장은 없습니다. */
export function Room({ room }: RoomProps) {
  const { layout } = room;
  const width = layout.width * CELL_SIZE;
  const depth = layout.depth * CELL_SIZE;

  return (
    <group>
      <Block
        name="floor"
        size={[width, FLOOR_THICKNESS, depth]}
        position={[width / 2, -FLOOR_THICKNESS / 2, depth / 2]}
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
      {layout.furniture.map((furniture) => (
        <FurnitureInPlace
          key={`${furniture.cell.x},${furniture.cell.z}`}
          furniture={furniture}
        />
      ))}
      {layout.wallFurniture?.map((furniture) => (
        <WallFurnitureInPlace
          key={`${furniture.wall}:${furniture.along}`}
          furniture={furniture}
        />
      ))}
    </group>
  );
}

function FurnitureInPlace({
  furniture,
}: {
  readonly furniture: PlacedFurniture;
}) {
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
    >
      <Model
        width={furniture.shape.width * CELL_SIZE}
        depth={furniture.shape.depth * CELL_SIZE}
      />
    </group>
  );
}

function WallFurnitureInPlace({
  furniture,
}: {
  readonly furniture: WallFurniture;
}) {
  const middle = (furniture.along + furniture.shape.width / 2) * CELL_SIZE;
  const onBackWall = furniture.wall === "back";

  return (
    <group
      name={furniture.shape.kind}
      position={onBackWall ? [middle, 0, 0] : [0, 0, middle]}
      rotation-y={onBackWall ? 0 : Math.PI / 2}
    >
      <WindowModel width={furniture.shape.width * CELL_SIZE} />
    </group>
  );
}
