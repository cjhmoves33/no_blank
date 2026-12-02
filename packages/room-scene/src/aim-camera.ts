import type { PerspectiveCamera } from "three";

import type { CameraView } from "./diorama-view";

export function aimCamera(camera: PerspectiveCamera, view: CameraView): void {
  camera.position.set(...view.position);
  camera.fov = view.fov;
  camera.lookAt(...view.target);
  camera.updateProjectionMatrix();
}
