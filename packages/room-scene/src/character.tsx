import { CHARACTER_HEIGHT, type Stance } from "@no-blank/room-rules";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  type Ref,
  Suspense,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";
import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  Box3,
  type Group,
  type Material,
  MathUtils,
  Mesh,
  type Object3D,
} from "three";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import { LoadFailure } from "./load-failure";
import { LONGEST_FRAME } from "./measurements";

/** 모델은 +z 를 봅니다. 파일은 docs/research/character-asset.md 대로 다듬은 KayKit Rogue(CC0)입니다. */
const CHARACTER_MODEL = {
  url: new URL("./models/rogue.glb", import.meta.url).href,
  idle: "Idle",
  walk: "Walking_A",
} as const;

const BLEND_SECONDS = 0.2;

export interface PreloadCharacterProps {
  /** 캐릭터 모델을 다 받으면 한 번 알립니다. */
  readonly onLoaded: () => void;
  /** 캐릭터 모델을 불러오지 못하면 한 번 알립니다. */
  readonly onLoadFailed: () => void;
}

/**
 * 안에 아무도 없어도 캐릭터 모델을 미리 불러 둡니다. 첫 입장에서 캐릭터가 연출 중간에 늦게 나타나지 않게 하고,
 * 불러오지 못하면 입장하기 전에 알 수 있게 합니다.
 */
export function PreloadCharacter({
  onLoaded,
  onLoadFailed,
}: PreloadCharacterProps) {
  return (
    <LoadFailure onLoadFailed={onLoadFailed}>
      <Suspense fallback={null}>
        <LoadModel onLoaded={onLoaded} />
      </Suspense>
    </LoadFailure>
  );
}

function LoadModel({ onLoaded }: { readonly onLoaded: () => void }) {
  const reportLoaded = useEffectEvent(onLoaded);

  useLoader(GLTFLoader, CHARACTER_MODEL.url);

  useEffect(() => {
    reportLoaded();
  }, []);

  return null;
}

/** 모델을 불러오지 못하면 그리지 않습니다. 그 실패는 PreloadCharacter 가 알립니다. */
export function SelfCharacter({ ref }: CharacterProps) {
  return (
    <LoadFailure onLoadFailed={leaveToPreload}>
      <Suspense fallback={null}>
        <Character ref={ref} />
      </Suspense>
    </LoadFailure>
  );
}

function leaveToPreload(): void {}

export interface CharacterHandle {
  readonly pose: (stance: Stance, walking: boolean) => void;
  readonly setOpacity: (opacity: number) => void;
}

export interface CharacterProps {
  readonly ref: Ref<CharacterHandle>;
}

interface Rig {
  readonly model: Object3D;
  readonly mixer: AnimationMixer;
  readonly idle: AnimationAction;
  readonly walk: AnimationAction;
  readonly materials: readonly Material[];
  walking: boolean;
}

export function Character({ ref }: CharacterProps) {
  const gltf = useLoader(GLTFLoader, CHARACTER_MODEL.url);
  const body = useRef<Group>(null);
  const rig = useRef<Rig | null>(null);

  // 단계가 바뀌면 자기 캐릭터가 새로 만들어지는데, passive effect 에서 모델을 붙이면 그 전에 프레임이 끼어
  // 캐릭터 없는 화면이 그려지므로, 커밋 안에서 붙입니다.
  useLayoutEffect(() => {
    const group = body.current;

    if (!group) {
      return;
    }

    const built = rigOf(gltf);

    group.add(built.model);
    rig.current = built;

    return () => {
      group.remove(built.model);
      built.mixer.stopAllAction();
      built.materials.forEach((material) => {
        material.dispose();
      });
      rig.current = null;
    };
  }, [gltf]);

  useImperativeHandle(
    ref,
    () => ({
      pose: (stance, walking) => {
        body.current?.position.set(stance.at.x, 0, stance.at.z);
        body.current?.rotation.set(0, stance.facing, 0);

        if (rig.current) {
          rig.current.walking = walking;
        }
      },
      setOpacity: (opacity) => {
        if (rig.current) {
          fade(rig.current, opacity);
        }
      },
    }),
    [],
  );

  useFrame((_state, delta) => {
    if (!rig.current) {
      return;
    }

    const seconds = Math.min(delta, LONGEST_FRAME);

    blend(rig.current, seconds);
    rig.current.mixer.update(seconds);
  });

  return <group ref={body} />;
}

function rigOf(gltf: GLTF): Rig {
  // useLoader 는 같은 주소의 장면을 하나만 만들어 두므로, 캐릭터마다 뼈대까지 복제합니다.
  const model = clone(gltf.scene);
  const mixer = new AnimationMixer(model);
  const idle = mixer.clipAction(
    clipNamed(gltf.animations, CHARACTER_MODEL.idle),
  );
  const walk = mixer.clipAction(
    clipNamed(gltf.animations, CHARACTER_MODEL.walk),
  );

  idle.play();
  walk.setEffectiveWeight(0).play();
  mixer.update(0);
  model.updateMatrixWorld(true);

  const box = new Box3().setFromObject(model, true);
  const scale = CHARACTER_HEIGHT / (box.max.y - box.min.y);

  model.scale.setScalar(scale);
  model.position.y = -box.min.y * scale;

  const materials: Material[] = [];

  model.traverse((object) => {
    if (isMesh(object)) {
      object.castShadow = true;
      materials.push(...ownMaterials(object));
    }
  });

  return { model, mixer, idle, walk, materials, walking: false };
}

function isMesh(object: Object3D): object is Mesh {
  return object instanceof Mesh;
}

// 복제한 모델은 머티리얼을 원본과 함께 쓰므로, 같은 모델로 세운 다른 캐릭터까지 흐려지지 않게 캐릭터마다 복제합니다.
function ownMaterials(mesh: Mesh): Material[] {
  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map((material) => material.clone());

    return mesh.material;
  }

  mesh.material = mesh.material.clone();

  return [mesh.material];
}

function fade(rig: Rig, opacity: number): void {
  // 또렷할 때는 투명하게 그리지 않아서, 평소에는 다른 물체와 그리는 순서가 바뀌지 않습니다.
  const transparent = opacity < 1;

  for (const material of rig.materials) {
    if (material.transparent !== transparent) {
      material.transparent = transparent;
      material.needsUpdate = true;
    }

    material.opacity = opacity;
  }
}

function clipNamed(
  clips: readonly AnimationClip[],
  name: string,
): AnimationClip {
  const clip = clips.find((candidate) => candidate.name === name);

  if (!clip) {
    throw new Error(`캐릭터 모델에 ${name} 클립이 없습니다.`);
  }

  return clip;
}

// crossFadeTo 는 섞는 도중에 방향을 바꾸면 무게를 처음부터 다시 섞어서 자세가 튀므로, 지금 무게에서 이어 갑니다.
function blend(rig: Rig, seconds: number): void {
  const before = rig.walk.getEffectiveWeight();
  const step = seconds / BLEND_SECONDS;
  const after = MathUtils.clamp(before + (rig.walking ? step : -step), 0, 1);

  if (before === 0 && after > 0) {
    rig.walk.time = 0;
  }

  rig.walk.setEffectiveWeight(after);
  rig.idle.setEffectiveWeight(1 - after);
}
