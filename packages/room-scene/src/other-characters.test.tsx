import ReactThreeTestRenderer from "@react-three/test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CharacterProps } from "./character";
import {
  type NameTagPlace,
  type OtherCharacter,
  OtherCharacters,
} from "./other-characters";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

const model = vi.hoisted(() => ({ fails: false }));

// 테스트는 node 환경이라 모델 파일을 읽을 수 없으므로, 캐릭터를 모델 없이 바로 서는 몸으로 바꿉니다.
// model.fails 이면 모델을 불러오지 못했을 때처럼 오류를 던집니다.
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

  function Broken(): never {
    throw new Error("모델을 불러오지 못했습니다.");
  }

  return {
    Character: (props: CharacterProps) =>
      model.fails ? <Broken /> : <Standing {...props} />,
  };
});

const FRAME = 1 / 60;

let mounted: Renderer | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  model.fails = false;
  vi.restoreAllMocks();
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

  it("나간 사람이 같은 id 로 다시 들어오면, 지난 자리에서 미끄러져 오지 않고 받은 자리에 바로 선다", async () => {
    const there = { at: { x: 4.5, z: 1.5 }, facing: 1 };
    const scene = await renderCharacters([
      { id: 1, at: { x: 1.5, z: 4.5 }, facing: 0 },
      { id: 2, ...there },
    ]);

    await scene.renderer.advanceFrames(2, FRAME);
    // 탭이 가려진 동안 연결이 끊겼다가 다시 이어지면, 프레임 없이 목록만 비었다가 같은 id 로 다시 채워집니다.
    await scene.receive([]);
    await scene.receive([
      { id: 1, ...there },
      { id: 2, ...there },
    ]);
    await scene.renderer.advanceFrames(1, FRAME);

    const places = scene.latestNameTags();
    const returned = placeOf(places, 1);
    const standing = placeOf(places, 2);

    expect(returned.x).toBeCloseTo(standing.x, 6);
    expect(returned.y).toBeCloseTo(standing.y, 6);
  });

  it("캐릭터 모델을 불러오지 못하면 캔버스 밖으로 오류를 던지지 않고, 아무도 그리지 않는다", async () => {
    // React 가 오류 경계에서 받은 오류를 콘솔에 적으므로 테스트 출력에서 가립니다.
    vi.spyOn(console, "error").mockImplementation(() => {});
    model.fails = true;

    const scene = await renderCharacters([
      { id: 1, at: { x: 1.5, z: 4.5 }, facing: 0 },
    ]);

    await scene.renderer.advanceFrames(1, FRAME);
    await scene.receive([
      { id: 1, at: { x: 1.5, z: 4.5 }, facing: 0 },
      { id: 2, at: { x: 4.5, z: 1.5 }, facing: 1 },
    ]);
    await scene.renderer.advanceFrames(1, FRAME);

    expect(scene.latestNameTags()).toEqual([]);
  });
});
