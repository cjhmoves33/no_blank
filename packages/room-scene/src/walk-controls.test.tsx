import type { WalkKeys } from "@no-blank/room-rules";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { RefObject } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useWalkKeys } from "./walk-controls";

class FakeInput extends EventTarget {
  readonly type = "text";
}

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("HTMLInputElement", FakeInput);
  vi.stubGlobal("HTMLTextAreaElement", class {});
  vi.stubGlobal("HTMLElement", class {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderWalkKeys(): Promise<RefObject<WalkKeys>> {
  const rendered: RefObject<WalkKeys>[] = [];

  function Probe() {
    rendered.push(useWalkKeys());

    return null;
  }

  await ReactThreeTestRenderer.create(<Probe />);

  const walkKeys = rendered.at(-1);

  if (walkKeys === undefined) {
    throw new Error("useWalkKeys 를 부르지 못했습니다");
  }

  return walkKeys;
}

function key(type: "keydown" | "keyup", code: string): Event {
  return Object.assign(new Event(type), {
    code,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
  });
}

function focusOn(target: EventTarget): Event {
  const event = new Event("focusin");

  Object.defineProperty(event, "target", { value: target });

  return event;
}

describe("useWalkKeys", () => {
  it("W 를 누르면 앞으로 걷고, 떼면 멈춘다", async () => {
    const keys = await renderWalkKeys();

    window.dispatchEvent(key("keydown", "KeyW"));
    expect(keys.current).toEqual({ forward: 1, right: 0 });

    window.dispatchEvent(key("keyup", "KeyW"));
    expect(keys.current).toEqual({ forward: 0, right: 0 });
  });

  it("W 를 누른 채 글 입력 칸에 포커스가 가면, W 를 떼기 전에도 멈춘다", async () => {
    const keys = await renderWalkKeys();

    window.dispatchEvent(key("keydown", "KeyW"));
    window.dispatchEvent(focusOn(new FakeInput()));

    expect(keys.current).toEqual({ forward: 0, right: 0 });
  });

  it("글 입력 칸이 아닌 곳에 포커스가 가면 계속 걷는다", async () => {
    const keys = await renderWalkKeys();

    window.dispatchEvent(key("keydown", "KeyW"));
    window.dispatchEvent(focusOn(new EventTarget()));

    expect(keys.current).toEqual({ forward: 1, right: 0 });
  });
});
