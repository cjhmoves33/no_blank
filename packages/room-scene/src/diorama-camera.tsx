import type { Room as BuiltRoom } from "@no-blank/room-rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { PerspectiveCamera } from "three";

import { aimCamera } from "./aim-camera";
import { type CameraView, dioramaView } from "./diorama-view";
import { MOVES_CAMERA } from "./frame-order";
import { useKeptZoom } from "./kept-zoom";
import { LONGEST_FRAME } from "./measurements";
import { useWheelZoom } from "./wheel-zoom";
import { type DioramaZoom, followZoom, zoomDiorama, zoomedView } from "./zoom";

export interface DioramaCameraProps {
  readonly room: BuiltRoom;
}

/** 방 전체가 화면에 꼭 담기는 1배 화면과, 그 화면의 가로 ÷ 세로입니다. */
interface Unzoomed {
  readonly view: CameraView;
  readonly aspect: number;
}

/**
 * 캔버스의 카메라를 디오라마 시점에 둡니다. 화면 크기가 바뀌면 방이 다시 화면에 꼭 맞게 거리를 고칩니다.
 * 휠로 커서 쪽을 조금 확대하거나 축소할 수 있고, 화면은 휠로 정한 줌을 부드럽게 따라갑니다.
 * 빠질 때는 카메라를 1배 화면으로 되돌려서, 다음 시점이 좁힌 화각에서 시작하지 않게 합니다.
 */
export function DioramaCamera({ room }: DioramaCameraProps) {
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const { dioramaZoomRef, lastDioramaViewRef } = useKeptZoom();
  const unzoomed = useMemo<Unzoomed | null>(() => {
    if (height === 0) {
      return null;
    }

    const aspect = width / height;

    return { view: dioramaView(room.layout, aspect), aspect };
  }, [room, width, height]);
  const shownZoom = useRef<DioramaZoom | null>(null);

  useWheelZoom(surface, (notches, cursor) => {
    dioramaZoomRef.current = zoomDiorama(
      dioramaZoomRef.current,
      notches,
      cursor,
    );
  });

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !unzoomed) {
      return;
    }

    lastDioramaViewRef.current = show(
      camera,
      unzoomed,
      shownZoom.current ?? dioramaZoomRef.current,
    );

    return () => {
      aimCamera(camera, unzoomed.view);
    };
  }, [camera, unzoomed, dioramaZoomRef, lastDioramaViewRef]);

  useFrame((_state, delta) => {
    if (!(camera instanceof PerspectiveCamera) || !unzoomed) {
      return;
    }

    const target = dioramaZoomRef.current;
    const zoom = followZoom(
      shownZoom.current ?? target,
      target,
      Math.min(delta, LONGEST_FRAME),
    );

    shownZoom.current = zoom;
    lastDioramaViewRef.current = show(camera, unzoomed, zoom);
  }, MOVES_CAMERA);

  return null;
}

function show(
  camera: PerspectiveCamera,
  { view, aspect }: Unzoomed,
  zoom: DioramaZoom,
): CameraView {
  const zoomed = zoomedView(view, zoom, aspect);

  aimCamera(camera, zoomed);

  return zoomed;
}
