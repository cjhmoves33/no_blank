import { type FloorSize, floorSize } from "@no-blank/room-rules";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Group, type Object3D, Raycaster, Vector2 } from "three";

import {
  type Decorating,
  type DecoratingAction,
  previewOf,
  roomWithoutHeld,
} from "./decorating";
import { FurniturePreview } from "./furniture-preview";
import { ndcOf, type NdcPoint } from "./ndc";
import { POINTING_NOWHERE, pointingOf } from "./pointing";
import { Room } from "./room";
import { isShortcut, isTyping } from "./walk-controls";

export interface DecoratingRoomProps {
  readonly decorating: Decorating;
  readonly dispatch: (action: DecoratingAction) => void;
}

/** 한/영 상태와 상관없도록 자판의 위치(KeyboardEvent.code)로 읽습니다. */
const KEY_ACTIONS: Readonly<Record<string, DecoratingAction>> = {
  KeyR: { type: "rotate" },
  Delete: { type: "remove" },
  Backspace: { type: "remove" },
  Escape: { type: "cancel" },
};

/**
 * 꾸미는 동안의 방입니다. 놓인 가구를 눌러 들고, 마우스를 움직여 옮기고, 다시 눌러 내려놓습니다.
 * 든 동안 R 로 돌리고, Delete 나 Backspace 로 치우고, Esc 로 취소합니다.
 * 든 가구는 원래 자리에 보이지 않고, 마우스가 가리키는 곳에 미리 보기로 보입니다.
 */
export function DecoratingRoom({ decorating, dispatch }: DecoratingRoomProps) {
  const { room, held } = decorating;
  const shown = useMemo(() => roomWithoutHeld(room, held), [room, held]);
  const preview = previewOf(decorating);
  const floor = floorSize(room.layout);
  const [roomGroup, setRoomGroup] = useState<Group | null>(null);

  usePointing(roomGroup, floor, dispatch);
  useKeyActions(dispatch);

  const drop = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    dispatch({ type: "drop" });
  };

  return (
    <group onClick={drop}>
      <group ref={setRoomGroup}>
        <Room
          room={shown}
          onFurnitureClick={(id) => {
            dispatch(held ? { type: "drop" } : { type: "pickUp", id });
          }}
        />
      </group>
      {preview ? <FurniturePreview preview={preview} /> : null}
    </group>
  );
}

function usePointing(
  room: Object3D | null,
  floor: FloorSize,
  dispatch: (action: DecoratingAction) => void,
): void {
  const { width, depth } = floor;
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const cursor = useRef<NdcPoint | null>(null);
  const raycaster = useMemo(() => new Raycaster(), []);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      cursor.current = ndcOf(surface, event);
    };

    const leave = () => {
      cursor.current = null;
      dispatch({ type: "point", pointing: POINTING_NOWHERE });
    };

    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerleave", leave);

    return () => {
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerleave", leave);
    };
  }, [surface, dispatch]);

  useFrame(() => {
    if (!room || !cursor.current) {
      return;
    }

    // three.js 는 카메라의 월드 행렬을 그릴 때에야 갱신하므로, 이 프레임에 옮긴 카메라로 찾으려면 먼저 갱신합니다.
    camera.updateMatrixWorld();
    raycaster.setFromCamera(
      new Vector2(cursor.current.x, cursor.current.y),
      camera,
    );

    const [first] = raycaster.intersectObject(room, true);

    dispatch({
      type: "point",
      pointing: pointingOf(
        raycaster.ray,
        { width, depth },
        first?.point ?? null,
      ),
    });
  });
}

function useKeyActions(dispatch: (action: DecoratingAction) => void): void {
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const action = KEY_ACTIONS[event.code];

      if (!action || event.repeat || isTyping(event) || isShortcut(event)) {
        return;
      }

      event.preventDefault();
      dispatch(action);
    };

    window.addEventListener("keydown", down);

    return () => {
      window.removeEventListener("keydown", down);
    };
  }, [dispatch]);
}
