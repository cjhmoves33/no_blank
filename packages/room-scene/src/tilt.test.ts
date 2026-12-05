import { DEFAULT_ROOM } from "@no-blank/room-rules";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type CameraView, dioramaView } from "./diorama-view";
import { cameraTiltAwayFrom, tiltedView } from "./tilt";

const BASE = dioramaView(DEFAULT_ROOM, 16 / 9);

function toCamera(view: CameraView): Vector3 {
  return new Vector3(...view.position).sub(new Vector3(...view.target));
}

function screenAxes(): { right: Vector3; up: Vector3 } {
  const camera = new PerspectiveCamera(BASE.fov);

  camera.position.set(...BASE.position);
  camera.lookAt(...BASE.target);
  camera.updateMatrixWorld();

  return {
    right: new Vector3().setFromMatrixColumn(camera.matrixWorld, 0),
    up: new Vector3().setFromMatrixColumn(camera.matrixWorld, 1),
  };
}

function movedOf(view: CameraView): Vector3 {
  return new Vector3(...view.position).sub(new Vector3(...BASE.position));
}

const degrees = (radians: number) => MathUtils.radToDeg(radians);

describe("tiltedView", () => {
  it("커서가 오른쪽 끝에 있으면 카메라가 보는 점 둘레로 왼쪽으로 1.5° 돈다", () => {
    const view = tiltedView(BASE, cameraTiltAwayFrom({ x: 1, y: 0 }));

    expect(degrees(toCamera(view).angleTo(toCamera(BASE)))).toBeCloseTo(1.5, 9);
    expect(movedOf(view).dot(screenAxes().right)).toBeLessThan(0);
  });

  it("커서가 위쪽 끝에 있으면 카메라가 아래로 1.0° 돈다", () => {
    const view = tiltedView(BASE, cameraTiltAwayFrom({ x: 0, y: 1 }));

    expect(degrees(toCamera(view).angleTo(toCamera(BASE)))).toBeCloseTo(1, 9);
    expect(movedOf(view).dot(screenAxes().up)).toBeLessThan(0);
  });

  it("보는 점과 화각은 그대로이고, 보는 점까지의 거리도 그대로다", () => {
    const view = tiltedView(BASE, cameraTiltAwayFrom({ x: -0.6, y: 0.8 }));

    expect(view.target).toEqual(BASE.target);
    expect(view.fov).toBe(BASE.fov);
    expect(toCamera(view).length()).toBeCloseTo(toCamera(BASE).length(), 9);
  });

  it("커서가 캔버스 밖에 있으면 기울지 않는다", () => {
    expect(tiltedView(BASE, cameraTiltAwayFrom(null))).toEqual(BASE);
  });
});
