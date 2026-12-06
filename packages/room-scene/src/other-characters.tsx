import type { Stance } from "@no-blank/room-rules";
import { useFrame } from "@react-three/fiber";
import { type Ref, Suspense, useImperativeHandle, useRef } from "react";

import { Character, type CharacterHandle } from "./character";
import { glide } from "./glide";
import { LoadFailure } from "./load-failure";
import { nameTagPoint, type ScreenPoint } from "./name-tag-point";

export interface OtherCharacter extends Stance {
  readonly id: number;
}

/** 그 사람의 이름표를 둘 화면 위의 점입니다. 이름표의 아래 가운데가 이 점에 옵니다. */
export interface NameTagPlace extends ScreenPoint {
  readonly id: number;
}

export interface OtherCharactersProps {
  readonly characters: readonly OtherCharacter[];
  /** 매 프레임, 화면 앞쪽에 있는 캐릭터마다 이름표를 둘 점을 알립니다. */
  readonly onNameTags: (places: readonly NameTagPlace[]) => void;
}

/** 캐릭터 모델을 불러오지 못하면 아무도 그리지 않습니다. 모두 같은 모델을 쓰기 때문입니다. */
export function OtherCharacters({
  characters,
  onNameTags,
}: OtherCharactersProps) {
  const glidingCharacters = useRef(new Map<number, GlidingCharacterHandle>());

  useFrame(({ camera, size }, delta) => {
    const places: NameTagPlace[] = [];

    camera.updateMatrixWorld();

    for (const character of characters) {
      // 가려졌던 탭으로 돌아온 첫 프레임은 delta 가 몇 초이므로, 자르지 않고 넘겨야 그동안 받은 자리에 바로 섭니다.
      const shown =
        glidingCharacters.current
          .get(character.id)
          ?.glideTo(character, delta) ?? null;

      if (shown === null) {
        continue;
      }

      const point = nameTagPoint(shown.at, { camera, size });

      if (point !== null) {
        places.push({ id: character.id, ...point });
      }
    }

    onNameTags(places);
  });

  return (
    <LoadFailure>
      {characters.map(({ id }) => (
        <GlidingCharacter
          key={id}
          ref={(handle) => {
            if (handle) {
              glidingCharacters.current.set(id, handle);
            }

            return () => {
              glidingCharacters.current.delete(id);
            };
          }}
        />
      ))}
    </LoadFailure>
  );
}

interface GlidingCharacterHandle {
  /** 받은 자세 쪽으로 미끄러집니다. 캐릭터를 그렸으면 보이는 자세를, 아직 모델을 받는 중이면 null 을 돌려줍니다. */
  readonly glideTo: (target: Stance, seconds: number) => Stance | null;
}

/** 한 사람의 캐릭터입니다. 보이는 자세를 이 컴포넌트가 가지므로, 그 사람이 나가면 지난 자세도 함께 사라집니다. */
function GlidingCharacter({
  ref,
}: {
  readonly ref: Ref<GlidingCharacterHandle>;
}) {
  const shown = useRef<Stance | null>(null);
  const body = useRef<CharacterHandle>(null);

  useImperativeHandle(
    ref,
    () => ({
      glideTo: (target, seconds) => {
        const glided = shown.current
          ? glide(shown.current, target, seconds)
          : { stance: target, walking: false };

        shown.current = glided.stance;

        if (!body.current) {
          return null;
        }

        body.current.pose(glided.stance, glided.walking);

        return glided.stance;
      },
    }),
    [],
  );

  return (
    <Suspense fallback={null}>
      <Character ref={body} />
    </Suspense>
  );
}
