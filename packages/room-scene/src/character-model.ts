import { useSyncExternalStore } from "react";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** 모델은 +z 를 봅니다. 파일은 docs/research/character-asset.md 대로 다듬은 KayKit Rogue(CC0)입니다. */
export const CHARACTER_MODEL = {
  url: new URL("./models/rogue.glb", import.meta.url).href,
  idle: "Idle",
  walk: "Walking_A",
} as const;

export type CharacterModelState = "loading" | "loaded" | "failed";

let model: Promise<GLTF> | null = null;
let state: CharacterModelState = "loading";
const listeners = new Set<() => void>();

/** use 에 넘기는 Promise 는 매번 같아야 하므로, 처음 부를 때 한 번 만들고 그 뒤로는 같은 Promise 를 돌려줍니다. */
export function characterModel(): Promise<GLTF> {
  if (model === null) {
    model = new GLTFLoader().loadAsync(CHARACTER_MODEL.url).then(
      (gltf) => {
        settle("loaded");

        return gltf;
      },
      (error: unknown) => {
        settle("failed");

        throw error;
      },
    );
  }

  return model;
}

export function characterModelState(): CharacterModelState {
  return state;
}

/** 캐릭터 모델을 불러오는 상태입니다. 처음 구독할 때 불러오기를 시작합니다. */
export function useCharacterModelState(): CharacterModelState {
  return useSyncExternalStore(
    subscribeToCharacterModel,
    characterModelState,
    () => "loading",
  );
}

function subscribeToCharacterModel(onChange: () => void): () => void {
  listeners.add(onChange);
  void characterModel().catch(stayFailed);

  return () => {
    listeners.delete(onChange);
  };
}

function settle(next: CharacterModelState): void {
  state = next;
  listeners.forEach((listener) => {
    listener();
  });
}

function stayFailed(): void {}
