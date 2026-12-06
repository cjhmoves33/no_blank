import type { Room as BuiltRoom } from "@no-blank/room-rules";
import { aimCamera, dioramaView } from "@no-blank/room-scene";
import { extend, useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import {
  Box3,
  type Camera,
  MOUSE,
  type Object3D,
  PerspectiveCamera,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// 카메라의 near(0.05 m)보다 가까워지면 보려던 곳이 잘려 나갑니다.
const CLOSEST = 0.15;

const MOUSE_BUTTONS = {
  LEFT: MOUSE.PAN,
  MIDDLE: MOUSE.DOLLY,
  RIGHT: MOUSE.ROTATE,
};

class CenteredOrbitControls extends OrbitControls {
  constructor(camera: Camera, surface: HTMLElement, around: Object3D) {
    super(camera, surface);
    new Box3().setFromObject(around).getCenter(this.target);
    this.update();
  }
}

const CenteredOrbit = extend(CenteredOrbitControls);

export interface FreeOrbitProps {
  readonly room: BuiltRoom;
  readonly around: Object3D;
}

export function FreeOrbit({ room, around }: FreeOrbitProps) {
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const controls = useRef<CenteredOrbitControls>(null);
  const aimedAtStart = useRef(false);

  useFrame(({ size }) => {
    if (
      !aimedAtStart.current &&
      size.height > 0 &&
      camera instanceof PerspectiveCamera
    ) {
      aimCamera(camera, dioramaView(room.layout, size.width / size.height));
      aimedAtStart.current = true;
    }

    controls.current?.update();
  });

  return (
    <CenteredOrbit
      ref={controls}
      args={[camera, surface, around]}
      mouseButtons={MOUSE_BUTTONS}
      zoomToCursor
      minDistance={CLOSEST}
      enableDamping
    />
  );
}
