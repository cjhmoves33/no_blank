import {
  type FloorPoint,
  type Room as BuiltRoom,
  type Stance,
  walk,
} from "@no-blank/room-rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, useState } from "react";
import { PerspectiveCamera, Vector3 } from "three";

import { aimCamera } from "./aim-camera";
import { type CharacterHandle, SelfCharacter } from "./character";
import type { CameraView } from "./diorama-view";
import { MOVES_CAMERA } from "./frame-order";
import { useKeptZoom } from "./kept-zoom";
import { LONGEST_FRAME } from "./measurements";
import { nameTagPoint, type ScreenPoint } from "./name-tag-point";
import { characterOpacity, thirdPersonView, trail } from "./third-person-view";
import { useViewTurning, useWalkKeys } from "./walk-controls";
import { useWheelZoom } from "./wheel-zoom";
import { follow, zoomDistance } from "./zoom";

export interface SelfFrame {
  readonly stance: Stance;
  readonly view: CameraView;
}

export interface ThirdPersonWalkProps {
  readonly room: BuiltRoom;
  readonly start: Stance;
  readonly onFrame?: (frame: SelfFrame) => void;
  /** 매 프레임, 자기 캐릭터 머리 위에서 다른 사람이라면 이름표가 뜰 높이의 점을 알립니다. 자기 말풍선이 이 점에 뜹니다. */
  readonly onAboveHead?: (point: ScreenPoint | null) => void;
}

/**
 * 자기 캐릭터로 방 안을 걷는 3인칭 시점입니다. WASD 로 걷고, 오른쪽 버튼으로 끌거나 마우스 잠금으로 시점을 돌리며,
 * 휠로 캐릭터와의 거리를 조금 줄이거나 늘립니다.
 * 캐릭터는 start 에서 나타나고, 카메라는 그 등 뒤에서 시작합니다.
 */
export function ThirdPersonWalk({
  room,
  start,
  onFrame,
  onAboveHead,
}: ThirdPersonWalkProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const surface = useThree((state) => state.gl.domElement);
  const keys = useWalkKeys();
  const angle = useViewTurning(surface);
  const character = useRef<CharacterHandle>(null);
  const stance = useRef<Stance | null>(null);
  const focus = useRef<FloorPoint | null>(null);
  const { thirdPersonDistanceRef } = useKeptZoom();
  const shownDistance = useRef<number | null>(null);
  const [head] = useState(() => new Vector3());

  useWheelZoom(surface, (notches) => {
    thirdPersonDistanceRef.current = zoomDistance(
      thirdPersonDistanceRef.current,
      notches,
    );
  });

  // 이 시점을 떠난 뒤의 시점이 3인칭 카메라의 화각과 자리에서 시작하지 않도록, 들어오기 전의 카메라로 되돌립니다.
  // 같은 커밋에서 DioramaCamera 가 카메라를 겨누기 전에 되돌려야 하므로 useLayoutEffect 를 씁니다.
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) {
      return;
    }

    const position = camera.position.clone();
    const quaternion = camera.quaternion.clone();
    const { fov } = camera;

    return () => {
      camera.position.copy(position);
      camera.quaternion.copy(quaternion);
      camera.fov = fov;
      camera.updateProjectionMatrix();
    };
  }, [camera]);

  useFrame((_state, delta) => {
    const seconds = Math.min(delta, LONGEST_FRAME);
    const from = stance.current ?? start;
    const walked = walk(room, from, {
      keys: keys.current,
      ahead: angle.current.yaw,
      seconds,
    });

    stance.current = walked.stance;
    focus.current = trail(focus.current ?? from.at, walked.stance.at, seconds);
    shownDistance.current = follow(
      shownDistance.current ?? thirdPersonDistanceRef.current,
      thirdPersonDistanceRef.current,
      seconds,
    );

    const view = thirdPersonView(
      focus.current,
      angle.current,
      shownDistance.current,
    );

    character.current?.pose(walked.stance, walked.walking);
    character.current?.setOpacity(characterOpacity(view, walked.stance.at));

    if (camera instanceof PerspectiveCamera) {
      aimCamera(camera, view);
    }

    onFrame?.({ stance: walked.stance, view });

    if (onAboveHead) {
      camera.updateMatrixWorld();
      onAboveHead(nameTagPoint(walked.stance.at, { camera, size }, head));
    }
  }, MOVES_CAMERA);

  return <SelfCharacter ref={character} />;
}
