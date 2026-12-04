import type { Room as BuiltRoom } from "@no-blank/room-rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { PerspectiveCamera } from "three";

import { aimCamera } from "./aim-camera";
import { dioramaView } from "./diorama-view";
import { MOVES_CAMERA } from "./frame-order";
import { useKeptZoom } from "./kept-zoom";
import { LONGEST_FRAME } from "./measurements";
import { useWheelZoom } from "./wheel-zoom";
import { type DioramaZoom, followZoom, zoomDiorama, zoomedView } from "./zoom";

export interface DioramaCameraProps {
  readonly room: BuiltRoom;
}

/**
 * 캔버스의 카메라를 디오라마 시점에 둡니다. 화면 크기가 바뀌면 방이 다시 화면에 꼭 맞게 거리를 고칩니다.
 * 휠로 커서 쪽을 조금 확대하거나 축소할 수 있고, 화면은 휠로 정한 줌을 부드럽게 따라갑니다.
 */
export function DioramaCamera({ room }: DioramaCameraProps) {
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const { dioramaRef, lastDioramaViewRef } = useKeptZoom();
  // 방 전체가 화면에 꼭 담기는 1배 화면입니다.
  const whole = useMemo(() => {
    if (height === 0) {
      return null;
    }

    const aspect = width / height;

    return { view: dioramaView(room.layout, aspect), aspect };
  }, [room, width, height]);
  const shown = useRef<DioramaZoom | null>(null);

  useWheelZoom(surface, (notches, cursor) => {
    dioramaRef.current = zoomDiorama(dioramaRef.current, notches, cursor);
  });

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !whole) {
      return;
    }

    const view = zoomedView(
      whole.view,
      shown.current ?? dioramaRef.current,
      whole.aspect,
    );

    aimCamera(camera, view);
    lastDioramaViewRef.current = view;
  }, [camera, whole, dioramaRef, lastDioramaViewRef]);

  useFrame((_state, delta) => {
    if (!(camera instanceof PerspectiveCamera) || !whole) {
      return;
    }

    const target = dioramaRef.current;
    const zoom = followZoom(
      shown.current ?? target,
      target,
      Math.min(delta, LONGEST_FRAME),
    );

    const view = zoomedView(whole.view, zoom, whole.aspect);

    shown.current = zoom;
    aimCamera(camera, view);
    lastDioramaViewRef.current = view;
  }, MOVES_CAMERA);

  return null;
}
