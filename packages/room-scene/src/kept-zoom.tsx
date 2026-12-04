import { useThree } from "@react-three/fiber";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
  useState,
} from "react";

import type { CameraView } from "./diorama-view";
import { THIRD_PERSON } from "./measurements";
import { type DioramaZoom, NO_ZOOM } from "./zoom";

/** 시점이 바뀌어 카메라를 움직이는 컴포넌트가 바뀌어도 남겨 둘 줌 값입니다. */
export interface KeptZoom {
  /** 휠로 정한 디오라마 시점의 줌입니다. */
  readonly dioramaZoomRef: RefObject<DioramaZoom>;
  /** 디오라마 시점이 마지막으로 보여 준 화면입니다. 디오라마 시점을 아직 보여 주지 않았으면 null 입니다. */
  readonly lastDioramaViewRef: RefObject<CameraView | null>;
  /** 휠로 정한 3인칭 시점의 거리(미터)입니다. */
  readonly thirdPersonDistanceRef: RefObject<number>;
}

const KeptZoomContext = createContext<KeptZoom | null>(null);

/**
 * children 안에서 바뀌는 시점들이 같은 줌 값을 남겨 두고 씁니다. 값은 이 컴포넌트가 있는 동안 남습니다.
 * 핀치는 브라우저가 Ctrl+휠로 보내므로, 연출처럼 줌하지 않는 동안에도 캔버스 위의 휠을 막아 페이지가 확대되지 않게 합니다.
 */
export function KeepZoom({ children }: { readonly children: ReactNode }) {
  const surface = useThree((state) => state.gl.domElement);

  useEffect(() => {
    const keepPage = (event: WheelEvent) => {
      event.preventDefault();
    };

    surface.addEventListener("wheel", keepPage, { passive: false });

    return () => {
      surface.removeEventListener("wheel", keepPage);
    };
  }, [surface]);

  const [kept] = useState<KeptZoom>(() => ({
    dioramaZoomRef: { current: NO_ZOOM },
    lastDioramaViewRef: { current: null },
    thirdPersonDistanceRef: { current: THIRD_PERSON.distance },
  }));

  return <KeptZoomContext value={kept}>{children}</KeptZoomContext>;
}

export function useKeptZoom(): KeptZoom {
  const kept = use(KeptZoomContext);

  if (!kept) {
    throw new Error("KeepZoom 안에서만 쓸 수 있습니다.");
  }

  return kept;
}
