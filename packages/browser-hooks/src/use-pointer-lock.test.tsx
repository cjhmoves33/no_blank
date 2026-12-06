import { act } from "@react-three/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeElement, render, unmountRendered } from "./test-renderer";
import { type PointerLock, usePointerLock } from "./use-pointer-lock";

class FakeDocument extends EventTarget {
  pointerLockElement: Element | null = null;

  exitPointerLock(): void {
    this.changeLock(null);
  }

  changeLock(element: Element | null): void {
    this.pointerLockElement = element;
    this.dispatchEvent(new Event("pointerlockchange"));
  }
}

let fakeDocument: FakeDocument;

beforeEach(() => {
  fakeDocument = new FakeDocument();
  vi.stubGlobal("document", fakeDocument);
});

afterEach(async () => {
  await unmountRendered();
  vi.unstubAllGlobals();
});

async function lockable(): Promise<HTMLElement> {
  const { element } = await fakeElement();

  return Object.assign(element, {
    requestPointerLock: () => {
      fakeDocument.changeLock(element);

      return Promise.resolve();
    },
  });
}

async function refusing(): Promise<HTMLElement> {
  const { element } = await fakeElement();

  return Object.assign(element, {
    requestPointerLock: () =>
      Promise.reject(new DOMException("거절", "NotAllowedError")),
  });
}

function Locker({
  target,
  onRender,
}: {
  readonly target: HTMLElement;
  readonly onRender: (pointerLock: PointerLock) => void;
}) {
  onRender(usePointerLock(target));

  return null;
}

interface RenderedLocker {
  readonly latest: () => PointerLock;
  readonly changeTarget: (target: HTMLElement) => Promise<void>;
}

async function renderLocker(target: HTMLElement): Promise<RenderedLocker> {
  const rendered: PointerLock[] = [];
  const onRender = (lock: PointerLock) => rendered.push(lock);
  const renderer = await render(<Locker target={target} onRender={onRender} />);

  return {
    latest: () => {
      const last = rendered.at(-1);

      if (last === undefined) {
        throw new Error("usePointerLock 을 부르지 못했습니다");
      }

      return last;
    },
    changeTarget: async (next) => {
      await renderer.update(<Locker target={next} onRender={onRender} />);
    },
  };
}

describe("usePointerLock", () => {
  it("lock 으로 target 을 잠그면 locked 가 true 가 되고, unlock 으로 풀면 false 가 된다", async () => {
    const target = await lockable();
    const { latest } = await renderLocker(target);

    await act(async () => {
      latest().lock();
    });

    expect(fakeDocument.pointerLockElement).toBe(target);
    expect(latest().locked).toBe(true);

    await act(async () => {
      latest().unlock();
    });

    expect(fakeDocument.pointerLockElement).toBeNull();
    expect(latest().locked).toBe(false);
  });

  it("target 이 잠긴 채로 unmount 되면 잠금을 푼다", async () => {
    const target = await lockable();
    const { latest } = await renderLocker(target);

    await act(async () => {
      latest().lock();
    });
    await unmountRendered();

    expect(fakeDocument.pointerLockElement).toBeNull();
  });

  it("다른 요소가 잠겨 있으면 unlock 해도, unmount 되어도 그 잠금은 그대로 둔다", async () => {
    const target = await lockable();
    const other = await lockable();
    const { latest } = await renderLocker(target);

    await act(async () => {
      fakeDocument.changeLock(other);
    });

    expect(latest().locked).toBe(false);

    await act(async () => {
      latest().unlock();
    });
    await unmountRendered();

    expect(fakeDocument.pointerLockElement).toBe(other);
  });

  it("target 이 바뀌면 이전 target 의 잠금을 푼다", async () => {
    const first = await lockable();
    const second = await lockable();
    const { latest, changeTarget } = await renderLocker(first);

    await act(async () => {
      latest().lock();
    });

    expect(fakeDocument.pointerLockElement).toBe(first);

    await changeTarget(second);

    expect(fakeDocument.pointerLockElement).toBeNull();
  });

  it("브라우저가 잠금을 거절해도 오류 없이 잠기지 않은 채로 둔다", async () => {
    const target = await refusing();
    const { latest } = await renderLocker(target);

    await act(async () => {
      latest().lock();
    });

    expect(fakeDocument.pointerLockElement).toBeNull();
    expect(latest().locked).toBe(false);
  });
});
