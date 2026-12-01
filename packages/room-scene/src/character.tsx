import type { Stance } from "@no-blank/room-rules";
import { useFrame, useLoader } from "@react-three/fiber";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  Box3,
  type Group,
  Mesh,
  type Object3D,
} from "three";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import { CHARACTER_HEIGHT } from "./measurements";

/**
 * 캐릭터 모델과 그 클립 이름입니다. 모델은 +z 를 봅니다.
 * 앱은 url 에 docs/research/character-asset.md 대로 다듬은 KayKit Rogue(CC0)를 둡니다.
 */
const CHARACTER_MODEL = {
  url: "/models/rogue.glb",
  idle: "Idle",
  walk: "Walking_A",
} as const;

// 서 있기와 걷기를 이 시간에 걸쳐 섞어 바꿉니다.
const BLEND_SECONDS = 0.2;
// 탭이 가려졌다 돌아오면 delta 가 몇 초가 되므로, 그동안의 동작은 건너뜁니다.
const LONGEST_FRAME = 0.1;

export interface CharacterHandle {
  /** 캐릭터를 stance 에 세우고, walking 이면 걷기를, 아니면 서 있기를 보여 줍니다. */
  readonly pose: (stance: Stance, walking: boolean) => void;
}

export interface CharacterProps {
  readonly ref: Ref<CharacterHandle>;
}

interface Rig {
  readonly model: Object3D;
  readonly mixer: AnimationMixer;
  readonly idle: AnimationAction;
  readonly walk: AnimationAction;
  playing: AnimationAction;
}

/** 키 0.8 m 의 캐릭터입니다. 모델을 불러오는 동안은 Suspense 로 기다립니다. */
export function Character({ ref }: CharacterProps) {
  const gltf = useLoader(GLTFLoader, CHARACTER_MODEL.url);
  const body = useRef<Group>(null);
  const rig = useRef<Rig | null>(null);

  useEffect(() => {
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
          play(rig.current, walking ? rig.current.walk : rig.current.idle);
        }
      },
    }),
    [],
  );

  useFrame((_state, delta) => {
    rig.current?.mixer.update(Math.min(delta, LONGEST_FRAME));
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
  mixer.update(0);
  model.updateMatrixWorld(true);

  // 서 있는 자세에서 뼈의 움직임을 반영한 크기로 키를 맞추고, 발을 바닥에 붙입니다.
  const box = new Box3().setFromObject(model, true);
  const scale = CHARACTER_HEIGHT / (box.max.y - box.min.y);

  model.scale.setScalar(scale);
  model.position.y = -box.min.y * scale;
  model.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
    }
  });

  return { model, mixer, idle, walk, playing: idle };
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

function play(rig: Rig, next: AnimationAction): void {
  if (rig.playing === next) {
    return;
  }

  next.reset().play();
  rig.playing.crossFadeTo(next, BLEND_SECONDS, false);
  rig.playing = next;
}
