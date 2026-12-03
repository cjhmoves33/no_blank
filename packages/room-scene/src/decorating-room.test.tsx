import { buildRoom, type FurnitureShape } from "@no-blank/room-rules";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { decorate, type DecoratingAction, startDecorating } from "./decorating";
import { DecoratingRoom } from "./decorating-room";
import { type Renderer, renderInteractive } from "./test-scene";

const BED: FurnitureShape = {
  kind: "bed",
  width: 2,
  depth: 3,
  walkable: false,
};
const CHAIR: FurnitureShape = {
  kind: "chair",
  width: 1,
  depth: 1,
  walkable: false,
};

// 침대는 (1..2, 0..2)에, 의자는 (4, 4)에 있습니다.
const ROOM = buildRoom({
  width: 6,
  depth: 6,
  start: { x: 0, z: 3 },
  furniture: [
    { id: 1, shape: BED, cell: { x: 1, z: 0 }, rotation: 0 },
    { id: 2, shape: CHAIR, cell: { x: 4, z: 4 }, rotation: 0 },
  ],
  wallFurniture: [],
});

// 테스트는 node 환경이라 window 가 없으므로, 키를 듣는 곳만 빈 EventTarget 으로 둡니다.
beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());

  return () => {
    vi.unstubAllGlobals();
  };
});

async function renderDecorating(actions: DecoratingAction[]) {
  const dispatched: DecoratingAction[] = [];
  const renderer = await renderInteractive(
    <DecoratingRoom
      decorating={actions.reduce(decorate, startDecorating(ROOM))}
      dispatch={(action) => dispatched.push(action)}
    />,
  );

  return { renderer, dispatched };
}

function named(renderer: Renderer, name: string) {
  return renderer.scene.findAll((node) => node.props.name === name);
}

async function click(renderer: Renderer, name: string): Promise<void> {
  const [found] = named(renderer, name);

  if (!found) {
    throw new Error(`${name} 이(가) 없습니다.`);
  }

  await renderer.fireEvent(found, "click");
}

describe("DecoratingRoom", () => {
  it("든 가구는 원래 자리에 보이지 않고 미리 보기로만 보인다", async () => {
    const { renderer } = await renderDecorating([
      { type: "point", pointing: { floor: { x: 3, z: 1 }, wall: null } },
      { type: "pickUp", id: 1 },
    ]);
    const [preview] = named(renderer, "preview");

    expect(named(renderer, "bed")).toHaveLength(1);
    expect(preview?.findAll((node) => node.props.name === "bed")).toHaveLength(
      1,
    );
  });

  it("들지 않았을 때 가구를 누르면 그 가구를 든다", async () => {
    const { renderer, dispatched } = await renderDecorating([]);

    await click(renderer, "chair");

    expect(dispatched).toEqual([{ type: "pickUp", id: 2 }]);
  });

  it("든 동안 가구를 누르면 내려놓는다", async () => {
    const { renderer, dispatched } = await renderDecorating([
      { type: "holdNew", shape: CHAIR },
    ]);

    await click(renderer, "bed");

    expect(dispatched).toEqual([{ type: "drop" }]);
  });
});
