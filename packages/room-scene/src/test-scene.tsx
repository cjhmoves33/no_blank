import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ReactElement } from "react";
import { Object3D, PerspectiveCamera } from "three";
import { afterEach } from "vitest";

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

const SURFACE = { width: 1280, height: 800 } as const;

/**
 * 휠과 포인터 이벤트를 받는 캔버스에 element 를 그립니다. 테스트 렌더러의 캔버스는 이벤트를 받지 않으므로,
 * 캔버스에 붙는 리스너를 surface 로 옮기고 캔버스의 자리를 화면 왼쪽 위 1280×800 으로 둡니다. camera 는 캔버스의 카메라입니다.
 */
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

/** 캔버스의 clientX, clientY 에서 휠을 deltaY px 굴리는 이벤트입니다. */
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

/** 캔버스의 clientX, clientY 에서 일어난 포인터 이벤트입니다. */
export function pointerAt(
  type: "pointermove" | "pointerleave",
  clientX = SURFACE.width / 2,
  clientY = SURFACE.height / 2,
): Event {
  return Object.assign(new Event(type), { clientX, clientY });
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
