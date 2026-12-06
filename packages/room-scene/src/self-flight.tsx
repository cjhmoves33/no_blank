import type { Room as BuiltRoom, Stance } from "@no-blank/room-rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { PerspectiveCamera } from "three";

import { aimCamera } from "./aim-camera";
import { type CharacterHandle, SelfCharacter } from "./character";
import { type CameraView, dioramaView } from "./diorama-view";
import { flightView } from "./flight-view";
import { MOVES_CAMERA } from "./frame-order";
import { useKeptZoom } from "./kept-zoom";
import { FLIGHT, LONGEST_FRAME } from "./measurements";
import {
  characterOpacity,
  ENTRY_VIEW_ANGLE,
  thirdPersonView,
} from "./third-person-view";
import type { SelfFrame } from "./third-person-walk";
import { zoomedView } from "./zoom";

export interface EntryFlightProps {
  readonly room: BuiltRoom;
  readonly start: Stance;
  readonly onFrame?: (frame: SelfFrame) => void;
  readonly onEnd: () => void;
}

/**
 * 입장 연출입니다. 캐릭터는 시작 칸에 서 있고, 카메라가 디오라마 시점에서 그 등 뒤의 3인칭 시점으로 날아 들어갑니다.
 * 디오라마 시점이 마지막으로 보여 준 화면에서 출발해서, 휠로 정한 3인칭 거리에 도착합니다.
 */
export function EntryFlight({ room, start, onFrame, onEnd }: EntryFlightProps) {
  const aspect = useAspect();
  const { lastDioramaViewRef, thirdPersonDistanceRef } = useKeptZoom();

  return (
    <Flight
      routeAtStart={() => ({
        from: lastDioramaViewRef.current ?? dioramaView(room.layout, aspect),
        to: thirdPersonView(
          start.at,
          ENTRY_VIEW_ANGLE,
          thirdPersonDistanceRef.current,
        ),
      })}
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

/**
 * 나가기 연출입니다. 캐릭터는 마지막 자리에 서 있고, 카메라가 그 자리의 시점에서 디오라마 시점으로 빠져나옵니다.
 * 들어가기 전에 휠로 정한 디오라마 줌으로 돌아갑니다.
 */
export function ExitFlight({ room, from, onEnd }: ExitFlightProps) {
  const aspect = useAspect();
  const { dioramaZoomRef } = useKeptZoom();

  return (
    <Flight
      routeAtStart={() => ({
        from: from.view,
        to: zoomedView(
          dioramaView(room.layout, aspect),
          dioramaZoomRef.current,
          aspect,
        ),
      })}
      stance={from.stance}
      onEnd={onEnd}
    />
  );
}

export interface SelfStillProps {
  readonly frame: SelfFrame;
}

export function SelfStill({ frame }: SelfStillProps) {
  return (
    <Flight
      routeAtStart={() => ({ from: frame.view, to: frame.view })}
      stance={frame.stance}
      onEnd={stayStill}
    />
  );
}

function stayStill(): void {}

interface Route {
  readonly from: CameraView;
  readonly to: CameraView;
}

interface FlightProps {
  readonly routeAtStart: () => Route;
  readonly stance: Stance;
  readonly onView?: (view: CameraView) => void;
  readonly onEnd: () => void;
}

function Flight({ routeAtStart, stance, onView, onEnd }: FlightProps) {
  const camera = useThree((state) => state.camera);
  const route = useRef<Route | null>(null);
  const character = useRef<CharacterHandle>(null);
  const elapsed = useRef(0);
  const ended = useRef(false);

  useFrame((_state, delta) => {
    elapsed.current += Math.min(delta, LONGEST_FRAME);
    if (route.current === null) {
      route.current = routeAtStart();
    }

    const progress = Math.min(elapsed.current / FLIGHT.seconds, 1);
    const view = flightView(
      route.current.from,
      route.current.to,
      easeInOut(progress),
    );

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

  return <SelfCharacter ref={character} />;
}

function useAspect(): number {
  const size = useThree((state) => state.size);

  return size.width / size.height;
}

function easeInOut(progress: number): number {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
}
