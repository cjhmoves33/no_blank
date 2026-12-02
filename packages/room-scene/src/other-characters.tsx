import {
  CHARACTER_HEIGHT,
  type FloorPoint,
  type Stance,
} from "@no-blank/room-rules";
import { useFrame } from "@react-three/fiber";
import { Suspense, useRef, useState } from "react";
import { Vector3 } from "three";

import { Character, type CharacterHandle } from "./character";
import { glide } from "./glide";
import { LONGEST_FRAME, NAME_TAG_LIFT } from "./measurements";

/** 서버에서 받은 다른 사람의 캐릭터 하나입니다. */
export interface OtherCharacter {
  readonly id: number;
  readonly at: FloorPoint;
  readonly facing: number;
}

/** 이름표를 둘 화면 위의 점입니다. 캔버스의 왼쪽 위에서 잰 픽셀이며, 이름표의 아래 가운데가 이 점에 옵니다. */
export interface NameTagPlace {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

export interface OtherCharactersProps {
  readonly characters: readonly OtherCharacter[];
  /** 매 프레임, 화면 앞쪽에 있는 캐릭터마다 이름표를 둘 점을 알립니다. */
  readonly onNameTags: (places: readonly NameTagPlace[]) => void;
}

/** 다른 사람들의 캐릭터입니다. 받은 자세로 바로 뛰지 않고 glide 로 따라가며, 자리가 움직이는 동안 걷습니다. */
export function OtherCharacters({
  characters,
  onNameTags,
}: OtherCharactersProps) {
  const handles = useRef(new Map<number, CharacterHandle>());
  const shown = useRef(new Map<number, Stance>());
  const [head] = useState(() => new Vector3());

  useFrame(({ camera, size }, delta) => {
    const seconds = Math.min(delta, LONGEST_FRAME);
    const places: NameTagPlace[] = [];
    const present = new Set<number>();

    camera.updateMatrixWorld();

    for (const { id, at, facing } of characters) {
      const received: Stance = { at, facing };
      const before = shown.current.get(id);
      // 처음 보는 사람은 받은 자리에 바로 나타납니다.
      const now = before
        ? glide(before, received, seconds)
        : { stance: received, walking: false };

      present.add(id);
      shown.current.set(id, now.stance);
      handles.current.get(id)?.pose(now.stance, now.walking);
      head
        .set(now.stance.at.x, CHARACTER_HEIGHT + NAME_TAG_LIFT, now.stance.at.z)
        .project(camera);

      if (head.z < 1) {
        places.push({
          id,
          x: ((head.x + 1) / 2) * size.width,
          y: ((1 - head.y) / 2) * size.height,
        });
      }
    }

    for (const id of shown.current.keys()) {
      if (!present.has(id)) {
        shown.current.delete(id);
      }
    }

    onNameTags(places);
  });

  return characters.map(({ id }) => (
    <Suspense key={id} fallback={null}>
      <Character
        ref={(handle) => {
          if (handle) {
            handles.current.set(id, handle);
          }

          return () => {
            handles.current.delete(id);
          };
        }}
      />
    </Suspense>
  ));
}
