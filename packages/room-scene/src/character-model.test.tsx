import ReactThreeTestRenderer from "@react-three/test-renderer";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CharacterModelState } from "./character-model";

const loader = vi.hoisted(() => ({
  calls: 0,
  finish: (_outcome: "loaded" | "failed") => {},
}));

// 테스트는 node 환경이라 모델 파일을 읽을 수 없으므로, 불러오기를 테스트가 끝내는 가짜로 바꿉니다.
vi.mock("three/addons/loaders/GLTFLoader.js", () => ({
  GLTFLoader: class {
    loadAsync(): Promise<object> {
      loader.calls += 1;

      return new Promise((resolve, reject) => {
        loader.finish = (outcome) => {
          if (outcome === "loaded") {
            resolve({ scene: {}, animations: [] });
          } else {
            reject(new Error("모델을 불러오지 못했습니다."));
          }
        };
      });
    }
  },
}));

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

let mounted: Renderer | undefined;

beforeEach(() => {
  vi.resetModules();
  loader.calls = 0;
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

async function watchState() {
  const { characterModel, useCharacterModelState } =
    await import("./character-model");
  const seen: CharacterModelState[] = [];

  function Watcher() {
    seen.push(useCharacterModelState());

    return null;
  }

  mounted = await ReactThreeTestRenderer.create(<Watcher />);

  return { seen, characterModel };
}

async function finish(outcome: "loaded" | "failed") {
  await act(async () => {
    loader.finish(outcome);
    await Promise.resolve();
  });
}

describe("캐릭터 모델 store", () => {
  it("구독만 해서는 불러오지 않고, 처음 읽으면 불러오기를 시작해 다 받으면 loaded 가 된다", async () => {
    const { seen, characterModel } = await watchState();

    expect(loader.calls).toBe(0);
    expect(seen.at(-1)).toBe("loading");

    void characterModel();

    expect(loader.calls).toBe(1);

    await finish("loaded");

    expect(seen.at(-1)).toBe("loaded");
  });

  it("불러오지 못하면 failed 가 된다", async () => {
    const { seen, characterModel } = await watchState();
    const loading = characterModel();

    await finish("failed");

    expect(seen.at(-1)).toBe("failed");
    await expect(loading).rejects.toThrow("모델을 불러오지 못했습니다.");
  });

  it("여러 곳에서 읽어도 한 번만 불러오고, 같은 Promise 를 돌려준다", async () => {
    const { characterModel } = await watchState();

    expect(characterModel()).toBe(characterModel());
    expect(loader.calls).toBe(1);
  });
});
