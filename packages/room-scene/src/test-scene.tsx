import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ReactElement } from "react";
import { MathUtils, Object3D, PerspectiveCamera } from "three";
import { afterEach } from "vitest";

import { DIORAMA } from "./measurements";

export type Renderer = Awaited<
  ReturnType<typeof ReactThreeTestRenderer.create>
>;

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

export async function renderInteractive(
  element: ReactElement,
): Promise<Renderer> {
  mounted = await ReactThreeTestRenderer.create(element);

  return mounted;
}

export const SURFACE = { width: 1280, height: 800 } as const;

/** @react-three/test-renderer 의 캔버스는 addEventListener 가 아무것도 하지 않으므로, 리스너를 surface 로 옮깁니다. */
export async function renderOnSurface(element: ReactElement): Promise<{
  readonly renderer: Renderer;
  readonly surface: EventTarget;
  readonly camera: PerspectiveCamera;
}> {
  const surface = new EventTarget();
  const camera = new PerspectiveCamera();

  mounted = await ReactThreeTestRenderer.create(element, {
    ...SURFACE,
    camera,
    beforeReturn(canvas) {
      Object.assign(canvas, {
        addEventListener: surface.addEventListener.bind(surface),
        removeEventListener: surface.removeEventListener.bind(surface),
        getBoundingClientRect: () => ({ left: 0, top: 0, ...SURFACE }),
      });
    },
  });

  return { renderer: mounted, surface, camera };
}

export function wheelAt(
  deltaY: number,
  clientX = SURFACE.width / 2,
  clientY = SURFACE.height / 2,
): Event {
  return Object.assign(new Event("wheel", { cancelable: true }), {
    deltaY,
    deltaMode: 0,
    ctrlKey: false,
    clientX,
    clientY,
  });
}

export function pointerMove(
  clientX = SURFACE.width / 2,
  clientY = SURFACE.height / 2,
): Event {
  return Object.assign(new Event("pointermove"), { clientX, clientY });
}

export function pointerLeave(): Event {
  return new Event("pointerleave");
}

/** 테스트에서 element 를 그린 장면을 월드 행렬까지 갱신해서 돌려줍니다. 장면은 테스트가 끝나면 치웁니다. */
export async function renderScene(element: ReactElement): Promise<Object3D> {
  mounted = await ReactThreeTestRenderer.create(element);

  const scene: unknown = mounted.scene.instance;

  if (!(scene instanceof Object3D)) {
    throw new Error("장면이 없습니다.");
  }

  scene.updateMatrixWorld(true);

  return scene;
}

/** 디오라마 시점의 화각에 대해 camera 의 화각이 몇 배 확대된 것인지입니다. */
export function scaleOf(camera: PerspectiveCamera): number {
  return (
    Math.tan(MathUtils.degToRad(DIORAMA.fov) / 2) /
    Math.tan(MathUtils.degToRad(camera.fov) / 2)
  );
}
