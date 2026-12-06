import ReactThreeTestRenderer from "@react-three/test-renderer";
import { act } from "react";
import { Mesh, Object3D } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PreloadCharacter } from "./character";
import { characterModel } from "./character-model";
import { type OtherCharacter, OtherCharacters } from "./other-characters";

// 테스트는 node 환경이라 모델 파일을 읽을 수 없으므로, 몸 하나와 두 클립만 있는 모델을 바로 돌려줍니다.
vi.mock("three/addons/loaders/GLTFLoader.js", async () => {
  const { AnimationClip, BoxGeometry, Group, Mesh, MeshStandardMaterial } =
    await import("three");

  return {
    GLTFLoader: class {
      loadAsync(): Promise<object> {
        const scene = new Group();
        const body = new Mesh(
          new BoxGeometry(0.5, 1.6, 0.3),
          new MeshStandardMaterial(),
        );

        body.name = "몸";
        scene.add(body);

        return Promise.resolve({
          scene,
          animations: [
            new AnimationClip("Idle", 1, []),
            new AnimationClip("Walking_A", 1, []),
          ],
        });
      }
    },
  };
});

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

function scene(characters: readonly OtherCharacter[]) {
  return (
    <>
      <PreloadCharacter />
      <OtherCharacters characters={characters} onNameTags={() => {}} />
    </>
  );
}

function bodiesIn(renderer: Renderer): string[] {
  const root: unknown = renderer.scene.instance;
  const bodies: string[] = [];

  if (!(root instanceof Object3D)) {
    throw new Error("장면이 없습니다.");
  }

  root.traverse((object) => {
    if (object instanceof Mesh && object.name === "몸") {
      bodies.push(object.uuid);
    }
  });

  return bodies;
}

describe("Character", () => {
  it("다른 사람의 목록이 바뀌어 다시 그려져도, 캐릭터마다 복제한 모델을 새로 만들지 않는다", async () => {
    mounted = await ReactThreeTestRenderer.create(
      scene([{ id: 1, at: { x: 1.5, z: 1.5 }, facing: 0 }]),
    );
    await act(async () => {
      await characterModel();
    });

    const before = bodiesIn(mounted);

    for (const x of [2.5, 3.5, 4.5]) {
      await mounted.update(scene([{ id: 1, at: { x, z: 1.5 }, facing: 0 }]));
    }

    expect(before).toHaveLength(1);
    expect(bodiesIn(mounted)).toEqual(before);
  });
});
