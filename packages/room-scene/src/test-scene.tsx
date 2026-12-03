import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ReactElement } from "react";
import { Object3D } from "three";
import { afterEach } from "vitest";

export type Renderer = Awaited<
  ReturnType<typeof ReactThreeTestRenderer.create>
>;

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

/** element 를 그린 renderer 입니다. fireEvent 로 눌러 볼 때 씁니다. 장면은 테스트가 끝나면 치웁니다. */
export async function renderInteractive(
  element: ReactElement,
): Promise<Renderer> {
  mounted = await ReactThreeTestRenderer.create(element);

  return mounted;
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
