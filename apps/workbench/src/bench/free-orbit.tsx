import type { Room as BuiltRoom } from "@no-blank/room-rules";
import { aimCamera, dioramaView } from "@no-blank/room-scene";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import {
  Box3,
  MOUSE,
  type Object3D,
  PerspectiveCamera,
  type Vector3,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// 카메라의 near(0.05 m)보다 가까워지면 보려던 곳이 잘려 나갑니다.
const CLOSEST = 0.15;

export interface FreeOrbitProps {
  readonly room: BuiltRoom;
  readonly around: Object3D;
}

export function FreeOrbit({ room, around }: FreeOrbitProps) {
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const controls = useRef<OrbitControls>(null);
  const aimedAtStart = useRef(false);

  useEffect(() => {
    const orbit = new OrbitControls(camera, surface);

    centerOf(around, orbit.target);
    orbit.mouseButtons = {
      LEFT: MOUSE.PAN,
      MIDDLE: MOUSE.DOLLY,
      RIGHT: MOUSE.ROTATE,
    };
    orbit.zoomToCursor = true;
    orbit.minDistance = CLOSEST;
    orbit.enableDamping = true;
    orbit.update();
    controls.current = orbit;

    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, surface, around]);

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

  return null;
}

function centerOf(object: Object3D, target: Vector3): void {
  new Box3().setFromObject(object).getCenter(target);
}
