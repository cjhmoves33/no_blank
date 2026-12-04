import { floorSize, type Room as BuiltRoom } from "@no-blank/room-rules";
import { Canvas } from "@react-three/fiber";
import { type ReactNode, useMemo } from "react";
import { NoToneMapping, Object3D } from "three";

import { KeepZoom } from "./kept-zoom";
import { DIORAMA } from "./measurements";
import { LIGHT, PALETTE } from "./palette";

export interface RoomCanvasProps {
  readonly room: BuiltRoom;
  readonly children: ReactNode;
}

// 파스텔 색이 그대로 나오도록 톤 매핑을 하지 않습니다.
const RENDERER = { toneMapping: NoToneMapping };
// 작업대의 자유 시점 카메라로 가구에 바짝 다가가도 잘리지 않도록 near 를 짧게 둡니다.
const CAMERA = { fov: DIORAMA.fov, near: 0.05, far: 500 };
const SHADOW_MAP: [number, number] = [2048, 2048];

/**
 * 방을 그리는 캔버스입니다. 배경, 빛, 그림자를 담고, 카메라는 자식이 정합니다.
 * 휠로 정한 줌은 캔버스가 있는 동안 남아서, 시점이 바뀌었다가 돌아와도 그대로입니다.
 */
export function RoomCanvas({ room, children }: RoomCanvasProps) {
  return (
    <Canvas dpr={[1, 2]} shadows="percentage" gl={RENDERER} camera={CAMERA}>
      <color attach="background" args={[PALETTE.background]} />
      <hemisphereLight args={[LIGHT.sky, LIGHT.ground, LIGHT.skyIntensity]} />
      <Sunlight room={room} />
      <KeepZoom>{children}</KeepZoom>
    </Canvas>
  );
}

// three 의 객체는 만들 때 Math.random() 으로 id 를 정하므로, 서버에서 미리 그리는 캔버스 바깥이 아니라 캔버스 안에서 만듭니다.
function Sunlight({ room }: { readonly room: BuiltRoom }) {
  const { width, depth } = floorSize(room.layout);
  const shadowReach = Math.max(width, depth);
  // 햇빛의 target 은 장면 밖에 있어 three 가 위치를 갱신하지 않으므로, 만들 때 직접 갱신합니다.
  const center = useMemo(() => {
    const target = new Object3D();

    target.position.set(width / 2, 0, depth / 2);
    target.updateMatrixWorld();

    return target;
  }, [width, depth]);

  return (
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
      shadow-camera-left={-shadowReach}
      shadow-camera-right={shadowReach}
      shadow-camera-top={shadowReach}
      shadow-camera-bottom={-shadowReach}
      shadow-camera-far={60}
    />
  );
}
