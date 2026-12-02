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
import type { CameraView } from "./diorama-view";
import { LONGEST_FRAME } from "./measurements";
import { ENTRY_VIEW_ANGLE, follow, thirdPersonView } from "./third-person-view";
import { useViewTurning, useWalkKeys } from "./walk-controls";

export interface ThirdPersonWalkProps {
  readonly room: BuiltRoom;
  /** PROTOTYPE: 나가기 연출이 지금 자리에서 출발하도록, 매 프레임의 자세와 카메라를 알립니다. */
  readonly onFrame?: (stance: Stance, view: CameraView) => void;
}

/**
 * 자기 캐릭터로 방 안을 걷는 3인칭 시점입니다. WASD 로 걷고, 오른쪽 버튼으로 끌거나 마우스 잠금으로 시점을 돌립니다.
 * 캐릭터는 시작 칸에서 디오라마 시점과 같은 방향을 바라보며 나타납니다.
 */
export function ThirdPersonWalk({ room, onFrame }: ThirdPersonWalkProps) {
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const keys = useWalkKeys();
  const angle = useViewTurning(surface);
  const character = useRef<CharacterHandle>(null);
  const stance = useRef<Stance | null>(null);
  const focus = useRef<FloorPoint | null>(null);

  useFrame((_state, delta) => {
    const seconds = Math.min(delta, LONGEST_FRAME);
    const from = stance.current ?? {
      at: startPosition(room, []),
      facing: ENTRY_VIEW_ANGLE.yaw,
    };
    const walked = walk(room, from, {
      keys: keys.current,
      ahead: angle.current.yaw,
      seconds,
    });

    stance.current = walked.stance;
    focus.current = follow(focus.current ?? from.at, walked.stance.at, seconds);
    character.current?.pose(walked.stance, walked.walking);

    const view = thirdPersonView(focus.current, angle.current);

    if (camera instanceof PerspectiveCamera) {
      aimCamera(camera, view);
    }

    onFrame?.(walked.stance, view);
  });

  return (
    <Suspense fallback={null}>
      <Character ref={character} />
    </Suspense>
  );
}
