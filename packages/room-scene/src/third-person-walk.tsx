import {
  type FloorPoint,
  type Room as BuiltRoom,
  type Stance,
  startPosition,
  walk,
} from "@no-blank/room-rules";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { PerspectiveCamera } from "three";

import { aimCamera } from "./aim-camera";
import { Character, type CharacterHandle } from "./character";
import { follow, START_ORBIT, thirdPersonView } from "./third-person-view";
import { useMouseLook, useWalkKeys } from "./walk-controls";

// 탭이 가려졌다 돌아오면 delta 가 몇 초가 되므로, 그동안의 걸음은 건너뜁니다.
const LONGEST_FRAME = 0.1;

export interface ThirdPersonWalkProps {
  readonly room: BuiltRoom;
}

/**
 * 자기 캐릭터로 방 안을 걷는 3인칭 시점입니다. WASD 로 걷고, 오른쪽 버튼으로 끌거나 마우스 잠금으로 시점을 돌립니다.
 * 캐릭터는 시작 칸에서 디오라마 시점과 같은 방향을 바라보며 나타납니다.
 */
export function ThirdPersonWalk({ room }: ThirdPersonWalkProps) {
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const keys = useWalkKeys();
  const orbit = useMouseLook(surface);
  const character = useRef<CharacterHandle>(null);
  const stance = useRef<Stance | null>(null);
  const focus = useRef<FloorPoint | null>(null);

  useFrame((_state, delta) => {
    const seconds = Math.min(delta, LONGEST_FRAME);
    const from = stance.current ?? {
      at: startPosition(room, []),
      facing: START_ORBIT.yaw,
    };
    const walked = walk(room, from, {
      keys: keys.current,
      ahead: orbit.current.yaw,
      seconds,
    });

    stance.current = walked.stance;
    focus.current = follow(focus.current ?? from.at, walked.stance.at, seconds);
    character.current?.pose(walked.stance, walked.walking);

    if (camera instanceof PerspectiveCamera) {
      aimCamera(camera, thirdPersonView(focus.current, orbit.current));
    }
  });

  return (
    <Suspense fallback={null}>
      <Character ref={character} />
    </Suspense>
  );
}
