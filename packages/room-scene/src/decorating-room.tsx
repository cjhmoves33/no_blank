import { floorSize } from "@no-blank/room-rules";
import { type ThreeEvent, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { type Group, type Object3D, Raycaster, Vector2 } from "three";

import {
  type Decorating,
  type DecoratingAction,
  previewOf,
  roomWithoutHeld,
} from "./decorating";
import { FurniturePreview } from "./furniture-preview";
import {
  isSamePointing,
  type Pointing,
  POINTING_NOWHERE,
  pointingOf,
} from "./pointing";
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
  const [aimed, setAimed] = useState<Group | null>(null);

  usePointing(aimed, floor, dispatch);
  useKeyActions(dispatch);

  const drop = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    dispatch({ type: "drop" });
  };

  return (
    <group onClick={drop}>
      {/* 마우스가 가리키는 곳은 이 안의 방에서만 찾고, 미리 보기는 빼야 미리 보기가 마우스를 가리지 않습니다. */}
      <group ref={setAimed}>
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

/**
 * 마우스를 움직일 때마다 room 에서 가리키는 바닥 칸과 벽을 알립니다. 캔버스 밖으로 나가면 아무 데도 가리키지 않습니다.
 * 가구를 놓아 방이 바뀌어도 다시 구독하지 않아서, 마지막으로 알린 곳을 잊지 않습니다.
 */
function usePointing(
  room: Object3D | null,
  floor: { readonly width: number; readonly depth: number },
  dispatch: (action: DecoratingAction) => void,
): void {
  const { width, depth } = floor;
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);

  useEffect(() => {
    if (!room) {
      return;
    }

    const raycaster = new Raycaster();
    const screen = new Vector2();
    let last = POINTING_NOWHERE;

    const report = (pointing: Pointing) => {
      if (!isSamePointing(pointing, last)) {
        last = pointing;
        dispatch({ type: "point", pointing });
      }
    };

    const move = (event: PointerEvent) => {
      const rect = surface.getBoundingClientRect();

      screen.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(screen, camera);

      const [first] = raycaster.intersectObject(room, true);

      report(pointingOf(raycaster.ray, { width, depth }, first?.point ?? null));
    };

    const leave = () => {
      report(POINTING_NOWHERE);
    };

    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerleave", leave);

    return () => {
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerleave", leave);
    };
  }, [room, camera, surface, width, depth, dispatch]);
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
