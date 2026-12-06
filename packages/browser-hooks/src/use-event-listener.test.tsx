import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useEventListener } from "./use-event-listener";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

let mounted: Renderer | undefined;

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", new EventTarget());
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.unstubAllGlobals();
});

async function render(element: ReactElement): Promise<Renderer> {
  mounted = await ReactThreeTestRenderer.create(element);

  return mounted;
}

interface FakeElement {
  readonly element: HTMLElement;
  readonly dispatch: (event: Event) => void;
}

async function fakeElement(): Promise<FakeElement> {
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

function KeysOnWindow({
  type,
  onKey,
}: {
  readonly type: "keydown" | "keyup";
  readonly onKey: (event: KeyboardEvent) => void;
}) {
  useEventListener("window", type, onKey);

  return null;
}

function MouseOnDocument({
  onMove,
}: {
  readonly onMove: (event: MouseEvent) => void;
}) {
  useEventListener("document", "mousemove", onMove);

  return null;
}

function WheelOn({
  target,
  onWheel,
}: {
  readonly target: HTMLElement | null;
  readonly onWheel: (event: WheelEvent) => void;
}) {
  useEventListener(target, "wheel", onWheel);

  return null;
}

describe("useEventListener", () => {
  it("window 의 이벤트를 받고, unmount 되면 더 받지 않는다", async () => {
    const received: Event[] = [];
    const renderer = await render(
      <KeysOnWindow type="keydown" onKey={(event) => received.push(event)} />,
    );
    const pressed = new Event("keydown");

    window.dispatchEvent(pressed);
    await renderer.unmount();
    window.dispatchEvent(new Event("keydown"));

    expect(received).toEqual([pressed]);
  });

  it("document 의 이벤트를 받고, unmount 되면 더 받지 않는다", async () => {
    const received: Event[] = [];
    const renderer = await render(
      <MouseOnDocument onMove={(event) => received.push(event)} />,
    );
    const moved = new Event("mousemove");

    document.dispatchEvent(moved);
    await renderer.unmount();
    document.dispatchEvent(new Event("mousemove"));

    expect(received).toEqual([moved]);
  });

  it("핸들러가 렌더링마다 바뀌어도 다시 구독하지 않고, 이벤트마다 가장 최근의 핸들러를 한 번만 부른다", async () => {
    const calls: string[] = [];
    const onOtherKey = () => calls.push("다른 리스너");
    const renderer = await render(
      <>
        <KeysOnWindow type="keydown" onKey={() => calls.push("처음")} />
        <KeysOnWindow type="keydown" onKey={onOtherKey} />
      </>,
    );

    await renderer.update(
      <>
        <KeysOnWindow type="keydown" onKey={() => calls.push("나중")} />
        <KeysOnWindow type="keydown" onKey={onOtherKey} />
      </>,
    );
    window.dispatchEvent(new Event("keydown"));

    // 다시 구독했다면 먼저 붙은 리스너가 다른 리스너 뒤로 밀려서 순서가 바뀝니다.
    expect(calls).toEqual(["나중", "다른 리스너"]);
  });

  it("이벤트 type 이 바뀌면 이전 type 의 이벤트는 더 받지 않는다", async () => {
    const received: Event[] = [];
    const onKey = (event: Event) => received.push(event);
    const renderer = await render(
      <KeysOnWindow type="keydown" onKey={onKey} />,
    );

    await renderer.update(<KeysOnWindow type="keyup" onKey={onKey} />);

    const released = new Event("keyup");

    window.dispatchEvent(new Event("keydown"));
    window.dispatchEvent(released);

    expect(received).toEqual([released]);
  });

  it("대상이 null 이면 window 와 document 도 듣지 않고, 대상 요소가 바뀌면 이전 요소에서는 더 받지 않는다", async () => {
    const first = await fakeElement();
    const second = await fakeElement();
    const received: Event[] = [];
    const onWheel = (event: Event) => received.push(event);
    const renderer = await render(<WheelOn target={null} onWheel={onWheel} />);

    window.dispatchEvent(new Event("wheel"));
    document.dispatchEvent(new Event("wheel"));
    await renderer.update(<WheelOn target={first.element} onWheel={onWheel} />);

    const onFirst = new Event("wheel");

    first.dispatch(onFirst);
    await renderer.update(
      <WheelOn target={second.element} onWheel={onWheel} />,
    );

    const onSecond = new Event("wheel");

    first.dispatch(new Event("wheel"));
    second.dispatch(onSecond);
    await renderer.update(<WheelOn target={null} onWheel={onWheel} />);
    second.dispatch(new Event("wheel"));

    expect(received).toEqual([onFirst, onSecond]);
  });
});
