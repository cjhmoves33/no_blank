import { DEFAULT_ROOM } from "@no-blank/room-rules";
import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type CameraView, dioramaView } from "./diorama-view";
import type { ScreenPoint } from "./screen-point";
import {
  type DioramaZoom,
  NO_ZOOM,
  wheelNotches,
  zoomDiorama,
  zoomDistance,
  zoomedView,
} from "./zoom";

const PIXELS = 0;
const LINES = 1;

describe("wheelNotches", () => {
  it("마우스 휠을 아래로 100px 굴리면 한 칸이다", () => {
    expect(
      wheelNotches({ deltaY: 100, deltaMode: PIXELS, ctrlKey: false }),
    ).toBe(1);
  });

  it("위로 굴리면 음수다", () => {
    expect(
      wheelNotches({ deltaY: -250, deltaMode: PIXELS, ctrlKey: false }),
    ).toBe(-2.5);
  });

  it("줄 단위로 오는 휠은 세 줄이 한 칸이다", () => {
    expect(wheelNotches({ deltaY: 3, deltaMode: LINES, ctrlKey: false })).toBe(
      1,
    );
  });

  it.each([100, -120])(
    "Ctrl 을 누른 채 마우스 휠을 한 칸(%ipx) 굴려도 한 칸이다",
    (deltaY) => {
      expect(wheelNotches({ deltaY, deltaMode: PIXELS, ctrlKey: true })).toBe(
        Math.sign(deltaY),
      );
    },
  );

  it("핀치(Ctrl+휠)는 같은 양을 굴린 휠의 네 배로 센다", () => {
    expect(wheelNotches({ deltaY: 25, deltaMode: PIXELS, ctrlKey: true })).toBe(
      1,
    );
  });
});

const MIDDLE = { x: 0, y: 0 };

function rolled(notches: readonly number[], from = NO_ZOOM): DioramaZoom {
  return notches.reduce((zoom, n) => zoomDiorama(zoom, n, MIDDLE), from);
}

describe("zoomDiorama: 배율", () => {
  it("휠을 위로 한 칸 굴리면 1.08배가 된다", () => {
    expect(rolled([-1]).scale).toBeCloseTo(1.08, 9);
  });

  it("아무리 위로 굴려도 1.15배에서 멈춘다", () => {
    expect(rolled([-1, -1, -1, -10]).scale).toBeCloseTo(1.15, 9);
  });

  it("아무리 아래로 굴려도 0.95배에서 멈춘다", () => {
    expect(rolled([1, 1, 10]).scale).toBeCloseTo(0.95, 9);
  });

  it("끝을 넘어 굴린 양은 쌓이지 않아서, 반대로 한 칸만 굴려도 바로 작아진다", () => {
    expect(rolled([-10, -10, 1]).scale).toBeCloseTo(1.064815, 6);
  });
});

const ASPECT = 16 / 9;
const BASE = dioramaView(DEFAULT_ROOM, ASPECT);

function cameraOf(view: CameraView): PerspectiveCamera {
  const camera = new PerspectiveCamera(view.fov, ASPECT, 0.1, 1000);

  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();

  return camera;
}

/** view 의 화면에서 at 에 보이는, 1배 화면의 보는 점을 지나 화면과 나란한 평면 위의 점입니다. */
function pointAt(view: CameraView, at: ScreenPoint): Vector3 {
  const toTarget = new Vector3(...BASE.target).sub(
    new Vector3(...BASE.position),
  );
  const plane = new Plane().setFromNormalAndCoplanarPoint(
    toTarget.normalize(),
    new Vector3(...BASE.target),
  );
  const raycaster = new Raycaster();

  raycaster.setFromCamera(new Vector2(at.x, at.y), cameraOf(view));

  const point = raycaster.ray.intersectPlane(plane, new Vector3());

  if (!point) {
    throw new Error("평면에 닿지 않습니다.");
  }

  return point;
}

function screenOf(view: CameraView, point: Vector3): ScreenPoint {
  const { x, y } = point.clone().project(cameraOf(view));

  return { x, y };
}

describe("zoomDiorama: 커서 쪽 확대", () => {
  it.each([
    { cursor: { x: 0.5, y: -0.4 }, from: NO_ZOOM },
    {
      cursor: { x: -0.3, y: 0.6 },
      from: { scale: 1.08, center: { x: 0.03, y: -0.02 } },
    },
  ])(
    "커서 $cursor.x, $cursor.y 가 가리키던 곳은 확대한 뒤에도 커서 아래에 있다",
    ({ cursor, from }) => {
      const before = zoomedView(BASE, from, ASPECT);
      const pointed = pointAt(before, cursor);
      const after = zoomedView(BASE, zoomDiorama(from, -1, cursor), ASPECT);
      const shown = screenOf(after, pointed);

      expect(shown.x).toBeCloseTo(cursor.x, 9);
      expect(shown.y).toBeCloseTo(cursor.y, 9);
    },
  );
});

function rolledAt(
  steps: readonly { readonly notches: number; readonly cursor: ScreenPoint }[],
): DioramaZoom {
  return steps.reduce(
    (zoom, { notches, cursor }) => zoomDiorama(zoom, notches, cursor),
    NO_ZOOM,
  );
}

const TOP_RIGHT = { x: 1, y: 1 };
const BOTTOM_LEFT = { x: -1, y: -1 };

describe("zoomDiorama: 1배 화면 안으로 막기", () => {
  it("오른쪽 위에서 확대한 뒤 왼쪽 아래에서 축소해도, 화면은 1배 화면의 오른쪽 위 끝까지만 간다", () => {
    const zoom = rolledAt([
      { notches: -3, cursor: TOP_RIGHT },
      { notches: 1, cursor: BOTTOM_LEFT },
    ]);
    const view = zoomedView(BASE, zoom, ASPECT);
    const corner = screenOf(BASE, pointAt(view, TOP_RIGHT));

    expect(zoom.scale).toBeGreaterThan(1);
    expect(corner.x).toBeCloseTo(1, 9);
    expect(corner.y).toBeCloseTo(1, 9);
  });

  it("1배 이하로 축소하면 방 가운데를 본다", () => {
    const zoom = rolledAt([
      { notches: -2, cursor: TOP_RIGHT },
      { notches: 3, cursor: TOP_RIGHT },
    ]);

    expect(zoom.scale).toBeLessThan(1);
    expect(zoomedView(BASE, zoom, ASPECT).target).toEqual(BASE.target);
  });
});

describe("zoomDistance", () => {
  it("휠을 아래로 한 칸 굴리면 캐릭터에서 8% 멀어진다", () => {
    expect(zoomDistance(2.6, 1)).toBeCloseTo(2.808, 9);
  });

  it("위로 한 칸 굴리면 8% 가까워진다", () => {
    expect(zoomDistance(2.6, -1)).toBeCloseTo(2.407407, 6);
  });

  it("2.6m 의 ±20% 인 2.08~3.12m 에서 멈춘다", () => {
    expect([zoomDistance(2.6, 10), zoomDistance(2.6, -10)]).toEqual([
      expect.closeTo(3.12, 9),
      expect.closeTo(2.08, 9),
    ]);
  });
});
