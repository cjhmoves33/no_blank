import { CELL_SIZE, type RoomLayout } from "@no-blank/room-rules";
import { Canvas } from "@react-three/fiber";
import { type ReactNode, useMemo } from "react";
import { NoToneMapping, Object3D } from "three";

import { DIORAMA } from "./measurements";
import { LIGHT, PALETTE } from "./palette";

export interface RoomCanvasProps {
  readonly layout: RoomLayout;
  readonly children: ReactNode;
}

// 파스텔 색이 그대로 나오도록 톤 매핑을 하지 않습니다.
const RENDERER = { toneMapping: NoToneMapping };
const CAMERA = { fov: DIORAMA.fov, near: 1, far: 500 };
const SHADOW_MAP: [number, number] = [2048, 2048];

/** 방을 그리는 캔버스입니다. 배경, 빛, 그림자를 담고, 카메라는 자식이 정합니다. */
export function RoomCanvas({ layout, children }: RoomCanvasProps) {
  const width = layout.width * CELL_SIZE;
  const depth = layout.depth * CELL_SIZE;
  const reach = Math.max(width, depth);
  // 햇빛의 target 은 장면 밖에 있어 three 가 위치를 갱신하지 않으므로, 만들 때 직접 갱신합니다.
  const center = useMemo(() => {
    const target = new Object3D();

    target.position.set(width / 2, 0, depth / 2);
    target.updateMatrixWorld();

    return target;
  }, [width, depth]);

  return (
    <Canvas dpr={[1, 2]} shadows="soft" gl={RENDERER} camera={CAMERA}>
      <color attach="background" args={[PALETTE.background]} />
      <hemisphereLight args={[LIGHT.sky, LIGHT.ground, LIGHT.skyIntensity]} />
      <directionalLight
        castShadow
        color={LIGHT.sun}
        intensity={LIGHT.sunIntensity}
        position={[
          width / 2 + LIGHT.sunFrom[0],
          LIGHT.sunFrom[1],
          depth / 2 + LIGHT.sunFrom[2],
        ]}
        target={center}
        shadow-mapSize={SHADOW_MAP}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-far={60}
      />
      {children}
    </Canvas>
  );
}
