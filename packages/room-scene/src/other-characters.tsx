import { CHARACTER_HEIGHT, type Stance } from "@no-blank/room-rules";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useRef, useState } from "react";
import { Vector3 } from "three";

import { Character, type CharacterHandle } from "./character";
import { glide } from "./glide";
import { LONGEST_FRAME, NAME_TAG_LIFT } from "./measurements";

/** 서버에서 받은 다른 사람의 캐릭터 하나입니다. */
export interface OtherCharacter extends Stance {
  readonly id: number;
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

  // 탭이 가려져 프레임이 멈춘 동안에도 나간 사람의 지난 자세를 지워서, 같은 id 로 다시 들어온 사람이 지난 자리에서 미끄러져 오지 않게 합니다.
  useEffect(() => {
    const present = new Set(characters.map(({ id }) => id));

    for (const id of shown.current.keys()) {
      if (!present.has(id)) {
        shown.current.delete(id);
      }
    }
  }, [characters]);

  useFrame(({ camera, size }, delta) => {
    const seconds = Math.min(delta, LONGEST_FRAME);
    const places: NameTagPlace[] = [];

    camera.updateMatrixWorld();

    for (const character of characters) {
      const before = shown.current.get(character.id);
      // 처음 보는 사람은 받은 자리에 바로 나타납니다.
      const glided = before
        ? glide(before, character, seconds)
        : { stance: character, walking: false };
      const handle = handles.current.get(character.id);

      shown.current.set(character.id, glided.stance);

      // 모델을 불러오는 동안에는 캐릭터가 없으므로 이름표도 띄우지 않습니다.
      if (!handle) {
        continue;
      }

      handle.pose(glided.stance, glided.walking);
      head
        .set(
          glided.stance.at.x,
          CHARACTER_HEIGHT + NAME_TAG_LIFT,
          glided.stance.at.z,
        )
        .project(camera);

      if (head.z < 1) {
        places.push({
          id: character.id,
          x: ((head.x + 1) / 2) * size.width,
          y: ((1 - head.y) / 2) * size.height,
        });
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
