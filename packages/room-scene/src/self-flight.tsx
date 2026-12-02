import type { Room as BuiltRoom, Stance } from "@no-blank/room-rules";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useRef, useState } from "react";
import { PerspectiveCamera } from "three";

import { aimCamera } from "./aim-camera";
import { Character, type CharacterHandle } from "./character";
import { type CameraView, dioramaView } from "./diorama-view";
import { flightView } from "./flight-view";
import { MOVES_CAMERA } from "./frame-order";
import { FLIGHT, LONGEST_FRAME } from "./measurements";
import {
  characterOpacity,
  ENTRY_VIEW_ANGLE,
  thirdPersonView,
} from "./third-person-view";
import type { SelfFrame } from "./third-person-walk";

export interface EntryFlightProps {
  readonly room: BuiltRoom;
  readonly start: Stance;
  readonly onFrame?: (frame: SelfFrame) => void;
  readonly onEnd: () => void;
}

/** 입장 연출입니다. 캐릭터는 시작 칸에 서 있고, 카메라가 디오라마 시점에서 그 등 뒤의 3인칭 시점으로 날아 들어갑니다. */
export function EntryFlight({ room, start, onFrame, onEnd }: EntryFlightProps) {
  const aspect = useAspect();
  const [route] = useState(() => ({
    from: dioramaView(room.layout, aspect),
    to: thirdPersonView(start.at, ENTRY_VIEW_ANGLE),
  }));

  return (
    <Flight
      route={route}
      stance={start}
      onView={(view) => onFrame?.({ stance: start, view })}
      onEnd={onEnd}
    />
  );
}

export interface ExitFlightProps {
  readonly room: BuiltRoom;
  readonly from: SelfFrame;
  readonly onEnd: () => void;
}

/** 나가기 연출입니다. 캐릭터는 마지막 자리에 서 있고, 카메라가 그 자리의 시점에서 디오라마 시점으로 빠져나옵니다. */
export function ExitFlight({ room, from, onEnd }: ExitFlightProps) {
  const aspect = useAspect();
  const [route] = useState(() => ({
    from: from.view,
    to: dioramaView(room.layout, aspect),
  }));

  return <Flight route={route} stance={from.stance} onEnd={onEnd} />;
}

export interface SelfStillProps {
  readonly frame: SelfFrame;
}

/** 카메라와 서 있는 캐릭터를 한 프레임에 붙잡아 둡니다. 동작 줄이기에서 어두워지는 동안 보여 줍니다. */
export function SelfStill({ frame }: SelfStillProps) {
  const [route] = useState(() => ({ from: frame.view, to: frame.view }));

  return <Flight route={route} stance={frame.stance} onEnd={stayStill} />;
}

function stayStill(): void {}

interface FlightProps {
  readonly route: { readonly from: CameraView; readonly to: CameraView };
  readonly stance: Stance;
  readonly onView?: (view: CameraView) => void;
  readonly onEnd: () => void;
}

function Flight({ route, stance, onView, onEnd }: FlightProps) {
  const camera = useThree((state) => state.camera);
  const character = useRef<CharacterHandle>(null);
  const elapsed = useRef(0);
  const ended = useRef(false);

  useFrame((_state, delta) => {
    elapsed.current += Math.min(delta, LONGEST_FRAME);

    const progress = Math.min(elapsed.current / FLIGHT.seconds, 1);
    const view = flightView(route.from, route.to, easeInOut(progress));

    if (camera instanceof PerspectiveCamera) {
      aimCamera(camera, view);
    }

    character.current?.pose(stance, false);
    character.current?.setOpacity(characterOpacity(view, stance.at));
    onView?.(view);

    if (progress === 1 && !ended.current) {
      ended.current = true;
      onEnd();
    }
  }, MOVES_CAMERA);

  return (
    <Suspense fallback={null}>
      <Character ref={character} />
    </Suspense>
  );
}

function useAspect(): number {
  const size = useThree((state) => state.size);

  return size.width / size.height;
}

function easeInOut(progress: number): number {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
}
