import ReactThreeTestRenderer from "@react-three/test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CharacterProps } from "./character";
import {
  type NameTagPlace,
  type OtherCharacter,
  OtherCharacters,
} from "./other-characters";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

// 테스트는 node 환경이라 모델 파일을 읽을 수 없으므로, 캐릭터를 모델 없이 바로 서는 몸으로 바꿉니다.
vi.mock("./character", async () => {
  const { useImperativeHandle } = await import("react");

  function Standing({ ref }: CharacterProps) {
    useImperativeHandle(
      ref,
      () => ({
        pose: () => {},
        setOpacity: () => {},
      }),
      [],
    );

    return <group />;
  }

  return { Character: Standing };
});

const FRAME = 1 / 60;

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

async function renderCharacters(characters: readonly OtherCharacter[]) {
  const nameTags: (readonly NameTagPlace[])[] = [];

  function scene(shown: readonly OtherCharacter[]) {
    return (
      <OtherCharacters
        characters={shown}
        onNameTags={(places) => {
          nameTags.push(places);
        }}
      />
    );
  }

  const renderer = await ReactThreeTestRenderer.create(scene(characters));

  mounted = renderer;

  return {
    renderer,
    receive: (shown: readonly OtherCharacter[]) =>
      renderer.update(scene(shown)),
    latestNameTags: () => nameTags.at(-1),
  };
}

function placeOf(
  places: readonly NameTagPlace[] | undefined,
  id: number,
): NameTagPlace {
  const place = places?.find((candidate) => candidate.id === id);

  if (!place) {
    throw new Error(`${String(id)}번의 이름표 자리가 없습니다.`);
  }

  return place;
}

describe("OtherCharacters", () => {
  it("탭이 가려진 동안 움직인 사람은, 돌아와 처음 그린 프레임에 받은 자리에 서 있다", async () => {
    const there = { at: { x: 4.5, z: 1.5 }, facing: 1 };
    const scene = await renderCharacters([
      { id: 1, at: { x: 1.5, z: 4.5 }, facing: 0 },
      { id: 2, ...there },
    ]);

    await scene.renderer.advanceFrames(2, FRAME);
    // 가려진 탭에서는 프레임이 돌지 않으므로, 움직인 자리를 받은 뒤 몇 초 만에 다음 프레임을 그립니다.
    await scene.receive([
      { id: 1, ...there },
      { id: 2, ...there },
    ]);
    await scene.renderer.advanceFrames(1, 3);

    const places = scene.latestNameTags();
    const moved = placeOf(places, 1);
    const standing = placeOf(places, 2);

    expect(moved.x).toBeCloseTo(standing.x, 6);
    expect(moved.y).toBeCloseTo(standing.y, 6);
  });
});
