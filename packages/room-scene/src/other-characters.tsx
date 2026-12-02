import { CHARACTER_HEIGHT, type Stance } from "@no-blank/room-rules";
import { useFrame } from "@react-three/fiber";
import {
  Component,
  type ReactNode,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import { Vector3 } from "three";

import { Character, type CharacterHandle } from "./character";
import { glide } from "./glide";
import { NAME_TAG_LIFT } from "./measurements";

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
  /** 캐릭터 모델을 불러오지 못하면 한 번 알립니다. 모두 같은 모델을 쓰므로, 그 뒤로는 아무도 그리지 않습니다. */
  readonly onLoadFailed: () => void;
}

export function OtherCharacters({
  characters,
  onNameTags,
  onLoadFailed,
}: OtherCharactersProps) {
  const handles = useRef(new Map<number, CharacterHandle>());
  const shown = useRef(new Map<number, Stance>());
  const [head] = useState(() => new Vector3());

  // 탭이 가려지면 브라우저가 프레임을 멈추므로, 나간 사람의 지난 자세는 useFrame 이 아니라 목록이 바뀔 때 지웁니다.
  useEffect(() => {
    const present = new Set(characters.map(({ id }) => id));

    for (const id of shown.current.keys()) {
      if (!present.has(id)) {
        shown.current.delete(id);
      }
    }
  }, [characters]);

  useFrame(({ camera, size }, delta) => {
    const places: NameTagPlace[] = [];

    camera.updateMatrixWorld();

    for (const character of characters) {
      const before = shown.current.get(character.id);
      // 가려졌던 탭으로 돌아온 첫 프레임은 delta 가 몇 초이므로, 자르지 않고 넘겨야 그동안 받은 자리에 바로 섭니다.
      const glided = before
        ? glide(before, character, delta)
        : { stance: character, walking: false };
      const handle = handles.current.get(character.id);

      shown.current.set(character.id, glided.stance);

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

  return (
    <LoadFailure onLoadFailed={onLoadFailed}>
      {characters.map(({ id }) => (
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
      ))}
    </LoadFailure>
  );
}

interface LoadFailureProps {
  readonly onLoadFailed: () => void;
  readonly children: ReactNode;
}

// React 의 오류 경계는 클래스로만 만들 수 있습니다.
class LoadFailure extends Component<
  LoadFailureProps,
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    this.props.onLoadFailed();
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
