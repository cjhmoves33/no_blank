import { CHARACTER_HEIGHT, type Stance } from "@no-blank/room-rules";
import { useFrame } from "@react-three/fiber";
import {
  type Ref,
  Suspense,
  use,
  useCallback,
  useImperativeHandle,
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
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import { CHARACTER_MODEL, characterModel } from "./character-model";
import { LoadFailure } from "./load-failure";
import { LONGEST_FRAME } from "./measurements";

const BLEND_SECONDS = 0.2;

/**
 * 안에 아무도 없어도 캐릭터 모델을 미리 불러 둡니다. React 가 그 Promise 를 미리 한 번 읽어 두어야,
 * 첫 입장에서 자기 캐릭터가 이미 받은 모델을 다시 기다리느라 연출 첫 프레임에 빠지지 않습니다.
 */
export function PreloadCharacter() {
  return (
    <LoadFailure>
      <Suspense fallback={null}>
        <ReadModel />
      </Suspense>
    </LoadFailure>
  );
}

function ReadModel() {
  use(characterModel());

  return null;
}

export function SelfCharacter({ ref }: CharacterProps) {
  return (
    <LoadFailure>
      <Suspense fallback={null}>
        <Character ref={ref} />
      </Suspense>
    </LoadFailure>
  );
}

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
  const gltf = use(characterModel());
  const body = useRef<Group | null>(null);
  const rig = useRef<Rig | null>(null);

  // 단계가 바뀌면 자기 캐릭터가 새로 만들어지는데, ref callback 은 커밋 안에서 불리므로 캐릭터 없는 프레임이 끼지 않습니다.
  // callback 이 바뀌면 모델을 다시 만들므로 useCallback 으로 고정합니다.
  const attachRig = useCallback(
    (group: Group | null) => {
      if (!group) {
        return;
      }

      const built = rigOf(gltf);

      group.add(built.model);
      body.current = group;
      rig.current = built;

      return () => {
        group.remove(built.model);
        built.mixer.stopAllAction();
        built.materials.forEach((material) => {
          material.dispose();
        });
        body.current = null;
        rig.current = null;
      };
    },
    [gltf],
  );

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

  return <group ref={attachRig} />;
}

function rigOf(gltf: GLTF): Rig {
  // 모델 store 는 장면을 하나만 가지므로, 캐릭터마다 뼈대까지 복제합니다.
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
