import type { Room as BuiltRoom } from "@no-blank/room-rules";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { PerspectiveCamera } from "three";

import { type CameraView, dioramaView } from "./diorama-view";

export interface DioramaCameraProps {
  readonly room: BuiltRoom;
}

/** 캔버스의 카메라를 디오라마 시점에 둡니다. 화면 크기가 바뀌면 방이 다시 화면에 꼭 맞게 거리를 고칩니다. */
export function DioramaCamera({ room }: DioramaCameraProps) {
  const camera = useThree((state) => state.camera);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || height === 0) {
      return;
    }

    aim(camera, dioramaView(room.layout, width / height));
  }, [camera, room, width, height]);

  return null;
}

function aim(camera: PerspectiveCamera, view: CameraView): void {
  camera.position.set(...view.position);
  camera.fov = view.fov;
  camera.lookAt(...view.target);
  camera.updateProjectionMatrix();
}
