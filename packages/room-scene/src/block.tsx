import { extend } from "@react-three/fiber";
import type { Vector3Tuple } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { useTinted } from "./tint";

const RoundedBox = extend(RoundedBoxGeometry);

export interface BlockProps {
  readonly size: Vector3Tuple;
  readonly position?: Vector3Tuple;
  readonly color: string;
  readonly radius?: number;
  readonly name?: string;
}

/** 모서리가 둥근 상자 하나입니다. 방의 장난감 같은 모양은 이 상자들을 쌓아서 만듭니다. */
export function Block({
  size: [width, height, depth],
  position = [0, 0, 0],
  color,
  radius = 0.05,
  name = "",
}: BlockProps) {
  const { material, castShadow } = useTinted(color);
  // 둥근 모서리의 반지름이 가장 짧은 변의 절반을 넘으면 모양이 뒤집힙니다.
  const rounding = Math.min(radius, width / 2, height / 2, depth / 2) * 0.99;

  return (
    <mesh name={name} position={position} castShadow={castShadow} receiveShadow>
      <RoundedBox args={[width, height, depth, 4, rounding]} />
      <meshStandardMaterial {...material} roughness={0.85} />
    </mesh>
  );
}
