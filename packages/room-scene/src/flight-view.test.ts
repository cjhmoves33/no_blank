import { buildRoom, DEFAULT_ROOM, startPosition } from "@no-blank/room-rules";
import { MathUtils } from "three";
import { describe, expect, it } from "vitest";

import { type CameraView, dioramaView } from "./diorama-view";
import { flightView } from "./flight-view";
import { THIRD_PERSON } from "./measurements";
import { ENTRY_VIEW_ANGLE, thirdPersonView } from "./third-person-view";

const DIORAMA_VIEW = dioramaView(DEFAULT_ROOM, 16 / 9);
const ENTRY_VIEW = thirdPersonView(
  startPosition(buildRoom(DEFAULT_ROOM), []),
  ENTRY_VIEW_ANGLE,
  THIRD_PERSON.distance,
);

function reachOf({ position, target, fov }: CameraView): number {
  const [px, py, pz] = position;
  const [tx, ty, tz] = target;

  return (
    Math.hypot(px - tx, py - ty, pz - tz) *
    Math.tan(MathUtils.degToRad(fov) / 2)
  );
}

function expectSameView(actual: CameraView, expected: CameraView): void {
  actual.position.forEach((value, axis) => {
    expect(value).toBeCloseTo(expected.position[axis] ?? Number.NaN, 9);
  });
  actual.target.forEach((value, axis) => {
    expect(value).toBeCloseTo(expected.target[axis] ?? Number.NaN, 9);
  });
  expect(actual.fov).toBeCloseTo(expected.fov, 9);
}

describe("flightView", () => {
  it("진행 0 에서는 출발 시점, 1 에서는 도착 시점과 같다", () => {
    expectSameView(flightView(DIORAMA_VIEW, ENTRY_VIEW, 0), DIORAMA_VIEW);
    expectSameView(flightView(DIORAMA_VIEW, ENTRY_VIEW, 1), ENTRY_VIEW);
  });

  it("카메라의 자리와 보는 점은 곧게 옮긴다", () => {
    const halfway = flightView(DIORAMA_VIEW, ENTRY_VIEW, 0.5);

    halfway.position.forEach((value, axis) => {
      expect(value).toBeCloseTo(
        ((DIORAMA_VIEW.position[axis] ?? 0) +
          (ENTRY_VIEW.position[axis] ?? 0)) /
          2,
        9,
      );
    });
  });

  it("디오라마 시점에서 들어갈 때 방은 진행 6분의 1쯤에서 시작의 약 96%까지 작아졌다가 커진다", () => {
    const start = reachOf(DIORAMA_VIEW);
    const sizes = Array.from({ length: 101 }, (_, step) => {
      const progress = step / 100;

      return {
        progress,
        size: start / reachOf(flightView(DIORAMA_VIEW, ENTRY_VIEW, progress)),
      };
    });
    const smallest = sizes.reduce((a, b) => (b.size < a.size ? b : a));

    expect(smallest.size).toBeGreaterThan(0.95);
    expect(smallest.size).toBeLessThan(0.97);
    expect(smallest.progress).toBeGreaterThan(0.12);
    expect(smallest.progress).toBeLessThan(0.22);
  });
});
