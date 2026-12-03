import { buildRoom, type FurnitureShape } from "@no-blank/room-rules";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { decorate, type DecoratingAction, startDecorating } from "./decorating";
import { DecoratingRoom } from "./decorating-room";
import { Room } from "./room";

type Renderer = Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>;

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

// 침대는 (1..2, 0..2)에, 의자는 (4, 4)에 있고, 창은 뒤쪽 벽에 걸려 있습니다.
const ROOM = buildRoom({
  width: 6,
  depth: 6,
  start: { x: 0, z: 3 },
  furniture: [
    { id: 1, shape: BED, cell: { x: 1, z: 0 }, rotation: 0 },
    { id: 2, shape: CHAIR, cell: { x: 4, z: 4 }, rotation: 0 },
  ],
  wallFurniture: [
    { id: 3, shape: { kind: "window", width: 2 }, wall: "back", along: 0 },
  ],
});

let mounted: Renderer | undefined;

// 테스트는 node 환경이라 window 가 없으므로, 키를 듣는 곳만 빈 EventTarget 으로 둡니다.
beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.unstubAllGlobals();
});

function named(renderer: Renderer, name: string) {
  return renderer.scene.findAll((node) => node.props.name === name);
}

describe("Room", () => {
  it("가구를 누르면 그 가구의 번호를 알린다. 벽에 거는 가구도 마찬가지다", async () => {
    const clicked: number[] = [];

    mounted = await ReactThreeTestRenderer.create(
      <Room room={ROOM} onFurnitureClick={(id) => clicked.push(id)} />,
    );

    for (const name of ["chair", "window", "bed"]) {
      const [furniture] = named(mounted, name);

      if (furniture) {
        await mounted.fireEvent(furniture, "click");
      }
    }

    expect(clicked).toEqual([2, 3, 1]);
  });
});

describe("DecoratingRoom", () => {
  async function renderDecorating(actions: DecoratingAction[]) {
    const dispatched: DecoratingAction[] = [];
    const decorating = actions.reduce(decorate, startDecorating(ROOM));

    mounted = await ReactThreeTestRenderer.create(
      <DecoratingRoom
        decorating={decorating}
        dispatch={(action) => dispatched.push(action)}
      />,
    );

    return { renderer: mounted, dispatched };
  }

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

  it("들지 않았을 때 가구를 누르면 그 가구를 들고, 든 동안 누르면 내려놓는다", async () => {
    const before = await renderDecorating([]);
    const [chair] = named(before.renderer, "chair");

    if (chair) {
      await before.renderer.fireEvent(chair, "click");
    }

    await before.renderer.unmount();

    const holding = await renderDecorating([{ type: "holdNew", shape: CHAIR }]);
    const [bed] = named(holding.renderer, "bed");

    if (bed) {
      await holding.renderer.fireEvent(bed, "click");
    }

    expect([...before.dispatched, ...holding.dispatched]).toEqual([
      { type: "pickUp", id: 2 },
      { type: "drop" },
    ]);
  });
});
