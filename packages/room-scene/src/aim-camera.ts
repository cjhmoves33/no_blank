import type { PerspectiveCamera } from "three";

import type { CameraView } from "./diorama-view";

/** 카메라를 view 의 자리에 두고 보는 점을 향하게 합니다. */
export function aimCamera(camera: PerspectiveCamera, view: CameraView): void {
  camera.position.set(...view.position);
  camera.fov = view.fov;
  camera.lookAt(...view.target);
  camera.updateProjectionMatrix();
}
