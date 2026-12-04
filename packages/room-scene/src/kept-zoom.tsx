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

export interface KeptZoom {
  readonly dioramaZoomRef: RefObject<DioramaZoom>;
  readonly lastDioramaViewRef: RefObject<CameraView | null>;
  readonly thirdPersonDistanceRef: RefObject<number>;
}

const KeptZoomContext = createContext<KeptZoom | null>(null);

export function KeepZoom({ children }: { readonly children: ReactNode }) {
  const surface = useThree((state) => state.gl.domElement);

  useBlockPageZoom(surface);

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

// 브라우저는 트랙패드 핀치를 Ctrl+휠로 보내고, 막지 않으면 페이지를 확대합니다.
function useBlockPageZoom(surface: HTMLElement): void {
  useEffect(() => {
    const keepPage = (event: WheelEvent) => {
      event.preventDefault();
    };

    surface.addEventListener("wheel", keepPage, { passive: false });

    return () => {
      surface.removeEventListener("wheel", keepPage);
    };
  }, [surface]);
}
