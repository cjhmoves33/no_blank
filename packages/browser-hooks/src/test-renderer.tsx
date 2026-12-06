import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ReactElement } from "react";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

let mounted: Renderer | undefined;

export async function render(element: ReactElement): Promise<Renderer> {
  mounted = await ReactThreeTestRenderer.create(element);

  return mounted;
}

export async function unmountRendered(): Promise<void> {
  await mounted?.unmount();
  mounted = undefined;
}

export interface FakeElement {
  readonly element: HTMLElement;
  readonly dispatch: (event: Event) => void;
}

export async function fakeElement(): Promise<FakeElement> {
  const events = new EventTarget();
  let element: HTMLElement | undefined;
  const renderer = await ReactThreeTestRenderer.create(<group />, {
    beforeReturn(canvas) {
      Object.assign(canvas, {
        addEventListener: events.addEventListener.bind(events),
        removeEventListener: events.removeEventListener.bind(events),
      });
      element = canvas;
    },
  });

  await renderer.unmount();

  if (element === undefined) {
    throw new Error("테스트 렌더러가 캔버스를 주지 않았습니다");
  }

  return { element, dispatch: (event) => events.dispatchEvent(event) };
}
