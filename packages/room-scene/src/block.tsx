import { extend } from "@react-three/fiber";
import { createContext, useContext, useMemo } from "react";
import { Color, type Vector3Tuple } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const RoundedBox = extend(RoundedBoxGeometry);

/** 안에 있는 상자들을 한꺼번에 반투명하게, color 쪽으로 amount 만큼 섞은 색으로 칠합니다. 꾸미기의 미리 보기가 씁니다. */
export interface BlockTint {
  readonly color: string;
  readonly amount: number;
  readonly opacity: number;
}

export const BlockTintContext = createContext<BlockTint | null>(null);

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
  const tint = useContext(BlockTintContext);
  const shown = useMemo(
    () =>
      tint
        ? `#${new Color(color).lerp(new Color(tint.color), tint.amount).getHexString()}`
        : color,
    [color, tint],
  );
  // 둥근 모서리의 반지름이 가장 짧은 변의 절반을 넘으면 모양이 뒤집힙니다.
  const rounding = Math.min(radius, width / 2, height / 2, depth / 2) * 0.99;

  return (
    <mesh
      name={name}
      position={position}
      castShadow={tint === null}
      receiveShadow
    >
      <RoundedBox args={[width, height, depth, 4, rounding]} />
      <meshStandardMaterial
        color={shown}
        roughness={0.85}
        transparent={tint !== null}
        opacity={tint?.opacity ?? 1}
      />
    </mesh>
  );
}
