import { DEFAULT_ROOM } from "@no-blank/room-rules";
import { MathUtils, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type CameraView, dioramaView } from "./diorama-view";
import { tiltedView, tiltToward } from "./tilt";

const BASE = dioramaView(DEFAULT_ROOM, 16 / 9);
const UP = new Vector3(0, 1, 0);

function toCamera(view: CameraView): Vector3 {
  return new Vector3(...view.position).sub(new Vector3(...view.target));
}

/** BASE 화면의 오른쪽과 위쪽 방향입니다. */
function screenAxes(): { right: Vector3; up: Vector3 } {
  const forward = toCamera(BASE).negate().normalize();
  const right = forward.clone().cross(UP).normalize();

  return { right, up: right.clone().cross(forward) };
}

function movedOf(view: CameraView): Vector3 {
  return new Vector3(...view.position).sub(new Vector3(...BASE.position));
}

const degrees = (radians: number) => MathUtils.radToDeg(radians);

describe("tiltedView", () => {
  it("커서가 오른쪽 끝에 있으면 카메라가 보는 점 둘레로 왼쪽으로 1.5° 돈다", () => {
    const view = tiltedView(BASE, tiltToward({ x: 1, y: 0 }));

    expect(degrees(toCamera(view).angleTo(toCamera(BASE)))).toBeCloseTo(1.5, 9);
    expect(movedOf(view).dot(screenAxes().right)).toBeLessThan(0);
  });

  it("커서가 위쪽 끝에 있으면 카메라가 아래로 1.0° 돈다", () => {
    const view = tiltedView(BASE, tiltToward({ x: 0, y: 1 }));

    expect(degrees(toCamera(view).angleTo(toCamera(BASE)))).toBeCloseTo(1, 9);
    expect(movedOf(view).dot(screenAxes().up)).toBeLessThan(0);
  });

  it("보는 점과 화각은 그대로이고, 보는 점까지의 거리도 그대로다", () => {
    const view = tiltedView(BASE, tiltToward({ x: -0.6, y: 0.8 }));

    expect(view.target).toEqual(BASE.target);
    expect(view.fov).toBe(BASE.fov);
    expect(toCamera(view).length()).toBeCloseTo(toCamera(BASE).length(), 9);
  });

  it("커서가 캔버스 밖에 있으면 기울지 않는다", () => {
    expect(tiltedView(BASE, tiltToward(null))).toEqual(BASE);
  });
});
