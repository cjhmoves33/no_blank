import { buildRoom, type FurnitureShape } from "@no-blank/room-rules";
import { act } from "@react-three/test-renderer";
import type { PerspectiveCamera, Vector3Tuple } from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { decorate, type DecoratingAction, startDecorating } from "./decorating";
import { DecoratingRoom } from "./decorating-room";
import { POINTING_NOWHERE } from "./pointing";
import {
  pointerLeave,
  pointerMove,
  type Renderer,
  renderInteractive,
  renderOnSurface,
} from "./test-scene";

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

const FRAME = 1 / 60;

function look(
  camera: PerspectiveCamera,
  from: Vector3Tuple,
  at: { readonly x: number; readonly z: number },
): void {
  camera.up.set(0, 0, -1);
  camera.position.set(...from);
  camera.lookAt(at.x, 0, at.z);
}

describe("DecoratingRoom: 가리키는 곳", () => {
  it("커서가 멈춰 있어도 카메라가 움직이면, 그 프레임에 커서 아래의 칸을 다시 알린다", async () => {
    const dispatched: DecoratingAction[] = [];
    const { renderer, surface, camera } = await renderOnSurface(
      <DecoratingRoom
        decorating={startDecorating(ROOM)}
        dispatch={(action) => dispatched.push(action)}
      />,
    );

    look(camera, [0.25, 6, 2.25], { x: 0.25, z: 2.25 });
    camera.updateMatrixWorld();
    surface.dispatchEvent(pointerMove());
    await renderer.advanceFrames(1, FRAME);
    look(camera, [1.75, 6, 3.75], { x: 1.75, z: 1.75 });
    await renderer.advanceFrames(1, FRAME);

    expect(dispatched.at(-1)).toEqual({
      type: "point",
      pointing: { floor: { x: 3, z: 3 }, wall: null },
    });
  });

  it("커서가 캔버스를 떠나면 가리키는 곳이 없다고 한 번만 알리고, 그 뒤의 프레임에서는 알리지 않는다", async () => {
    const dispatched: DecoratingAction[] = [];
    const { renderer, surface } = await renderOnSurface(
      <DecoratingRoom
        decorating={startDecorating(ROOM)}
        dispatch={(action) => dispatched.push(action)}
      />,
    );

    surface.dispatchEvent(pointerMove());
    await renderer.advanceFrames(1, FRAME);
    dispatched.length = 0;
    surface.dispatchEvent(pointerLeave());
    await act(async () => {
      await renderer.advanceFrames(30, FRAME);
    });

    expect(dispatched).toEqual([{ type: "point", pointing: POINTING_NOWHERE }]);
  });

  it("다시 마운트된 뒤 커서를 움직이기 전에는, 남아 있던 가리키는 곳을 지우지 않는다", async () => {
    const dispatched: DecoratingAction[] = [];
    const pointed = decorate(startDecorating(ROOM), {
      type: "point",
      pointing: { floor: { x: 3, z: 3 }, wall: null },
    });
    const { renderer } = await renderOnSurface(
      <DecoratingRoom
        decorating={pointed}
        dispatch={(action) => dispatched.push(action)}
      />,
    );

    await act(async () => {
      await renderer.advanceFrames(30, FRAME);
    });

    expect(dispatched).toEqual([]);
  });
});
