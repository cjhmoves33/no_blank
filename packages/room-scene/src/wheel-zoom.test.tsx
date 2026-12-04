import {
  buildRoom,
  CHARACTER_HEIGHT,
  DEFAULT_ROOM,
} from "@no-blank/room-rules";
import { MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DioramaCamera } from "./diorama-camera";
import { dioramaView } from "./diorama-view";
import { KeepZoom } from "./kept-zoom";
import { DIORAMA } from "./measurements";
import { EntryFlight, ExitFlight, SelfStill } from "./self-flight";
import { renderOnSurface, wheelAt } from "./test-scene";
import { startStance } from "./third-person-view";
import { type SelfFrame, ThirdPersonWalk } from "./third-person-walk";

// 테스트는 node 환경이라 모델 파일을 읽을 수 없으므로, 자기 캐릭터를 빈 몸으로 바꿉니다.
vi.mock("./character", () => ({ SelfCharacter: () => null }));

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), { pointerLockElement: null }),
  );

  return () => {
    vi.unstubAllGlobals();
  };
});

const ROOM = buildRoom(DEFAULT_ROOM);
const FRAME = 1 / 60;
const UP_ONE_NOTCH = -100;
const DOWN_ONE_NOTCH = 100;
const START = startStance(ROOM, []);
const SETTLED = 240;
const WHOLE_FLIGHT = 70;
const STILL: SelfFrame = {
  stance: START,
  view: dioramaView(ROOM.layout, 1280 / 800),
};
const LOOK_AT_START = new Vector3(
  START.at.x,
  CHARACTER_HEIGHT * 0.75,
  START.at.z,
);

function scaleOf(camera: PerspectiveCamera): number {
  return (
    Math.tan(MathUtils.degToRad(DIORAMA.fov) / 2) /
    Math.tan(MathUtils.degToRad(camera.fov) / 2)
  );
}

describe("디오라마 시점의 휠 줌", () => {
  it("휠을 위로 한 칸 굴리면 0.25초 동안 남은 차이의 63%를 따라가고, 결국 1.08배가 된다", async () => {
    const { renderer, surface, camera } = await renderOnSurface(
      <KeepZoom>
        <DioramaCamera room={ROOM} tilts={false} />
      </KeepZoom>,
    );

    await renderer.advanceFrames(1, FRAME);
    surface.dispatchEvent(wheelAt(UP_ONE_NOTCH));
    await renderer.advanceFrames(15, FRAME);

    expect(scaleOf(camera)).toBeCloseTo(1.0506, 4);

    await renderer.advanceFrames(240, FRAME);

    expect(scaleOf(camera)).toBeCloseTo(1.08, 4);
  });
});

describe("디오라마 시점에서 빠질 때", () => {
  it("줌했더라도 카메라를 줌하지 않은 디오라마 화면으로 되돌려, 다음 시점이 좁힌 화각에서 시작하지 않는다", async () => {
    const { renderer, surface, camera } = await renderOnSurface(
      <KeepZoom>
        <DioramaCamera room={ROOM} tilts={false} />
      </KeepZoom>,
    );

    surface.dispatchEvent(wheelAt(UP_ONE_NOTCH * 2, 1100, 150));
    await renderer.advanceFrames(SETTLED, FRAME);
    await renderer.update(<KeepZoom>{null}</KeepZoom>);

    const unzoomed = dioramaView(ROOM.layout, 1280 / 800);

    expect(camera.fov).toBe(DIORAMA.fov);
    expect(
      camera.position.distanceTo(new Vector3(...unzoomed.position)),
    ).toBeCloseTo(0, 9);
  });
});

describe("캔버스 위의 휠", () => {
  it.each([
    {
      view: "디오라마 시점",
      element: <DioramaCamera room={ROOM} tilts={false} />,
    },
    {
      view: "3인칭 시점",
      element: <ThirdPersonWalk room={ROOM} start={START} />,
    },
    {
      view: "입장 연출",
      element: <EntryFlight room={ROOM} start={START} onEnd={() => {}} />,
    },
    {
      view: "나가기 연출",
      element: <ExitFlight room={ROOM} from={STILL} onEnd={() => {}} />,
    },
    { view: "동작 줄이기의 나가기", element: <SelfStill frame={STILL} /> },
  ])(
    "$view 에서 핀치(Ctrl+휠)로 페이지가 확대되지 않게 막는다",
    async ({ element }) => {
      const { surface } = await renderOnSurface(<KeepZoom>{element}</KeepZoom>);
      const pinch = Object.assign(wheelAt(-10), { ctrlKey: true });

      surface.dispatchEvent(pinch);

      expect(pinch.defaultPrevented).toBe(true);
    },
  );
});

describe("3인칭 시점의 휠 줌", () => {
  it("휠을 아래로 한 칸 굴리면 캐릭터와의 거리가 2.6m 에서 2.808m 가 된다", async () => {
    const { renderer, surface, camera } = await renderOnSurface(
      <KeepZoom>
        <ThirdPersonWalk room={ROOM} start={START} />
      </KeepZoom>,
    );

    await renderer.advanceFrames(1, FRAME);

    expect(camera.position.distanceTo(LOOK_AT_START)).toBeCloseTo(2.6, 4);

    surface.dispatchEvent(wheelAt(DOWN_ONE_NOTCH));
    await renderer.advanceFrames(240, FRAME);

    expect(camera.position.distanceTo(LOOK_AT_START)).toBeCloseTo(2.808, 4);
  });
});

describe("단계가 바뀌어도 남는 줌", () => {
  it("방 안에서 바꾼 거리는 나갔다가 다시 입장한 뒤에도 그대로다", async () => {
    const { renderer, surface, camera } = await renderOnSurface(
      <KeepZoom>
        <ThirdPersonWalk room={ROOM} start={START} />
      </KeepZoom>,
    );

    surface.dispatchEvent(wheelAt(DOWN_ONE_NOTCH));
    await renderer.advanceFrames(SETTLED, FRAME);
    await renderer.update(
      <KeepZoom>
        <DioramaCamera room={ROOM} tilts={false} />
      </KeepZoom>,
    );
    await renderer.advanceFrames(1, FRAME);
    await renderer.update(
      <KeepZoom>
        <EntryFlight room={ROOM} start={START} onEnd={() => {}} />
      </KeepZoom>,
    );
    await renderer.advanceFrames(WHOLE_FLIGHT, FRAME);

    expect(camera.position.distanceTo(LOOK_AT_START)).toBeCloseTo(2.808, 4);
  });

  it("나가기 연출은 들어가기 전에 휠로 정한 디오라마 줌으로 돌아간다", async () => {
    const { renderer, surface, camera } = await renderOnSurface(
      <KeepZoom>
        <DioramaCamera room={ROOM} tilts={false} />
      </KeepZoom>,
    );

    surface.dispatchEvent(wheelAt(UP_ONE_NOTCH * 2, 1100, 150));
    await renderer.advanceFrames(SETTLED, FRAME);

    const zoomed = { position: camera.position.clone(), fov: camera.fov };
    const frames: SelfFrame[] = [];

    await renderer.update(
      <KeepZoom>
        <ThirdPersonWalk
          room={ROOM}
          start={START}
          onFrame={(frame) => {
            frames.push(frame);
          }}
        />
      </KeepZoom>,
    );
    await renderer.advanceFrames(10, FRAME);

    const last = frames.at(-1);

    if (!last) {
      throw new Error("3인칭 시점이 프레임을 알리지 않았습니다.");
    }

    await renderer.update(
      <KeepZoom>
        <ExitFlight room={ROOM} from={last} onEnd={() => {}} />
      </KeepZoom>,
    );
    await renderer.advanceFrames(WHOLE_FLIGHT, FRAME);

    expect(scaleOf(camera)).toBeGreaterThan(1.1);
    expect(camera.fov).toBeCloseTo(zoomed.fov, 9);
    expect(camera.position.distanceTo(zoomed.position)).toBeCloseTo(0, 9);
  });

  it("입장 연출은 줌이 따라가는 도중에도 그 순간 보이던 화면에서 출발한다", async () => {
    const { renderer, surface, camera } = await renderOnSurface(
      <KeepZoom>
        <DioramaCamera room={ROOM} tilts={false} />
      </KeepZoom>,
    );

    surface.dispatchEvent(wheelAt(UP_ONE_NOTCH * 2, 1100, 150));
    await renderer.advanceFrames(5, FRAME);

    const shown = { position: camera.position.clone(), fov: camera.fov };

    await renderer.update(
      <KeepZoom>
        <EntryFlight room={ROOM} start={START} onEnd={() => {}} />
      </KeepZoom>,
    );
    await renderer.advanceFrames(1, 0);

    expect(scaleOf(camera)).toBeGreaterThan(1.02);
    expect(camera.fov).toBeCloseTo(shown.fov, 9);
    expect(camera.position.distanceTo(shown.position)).toBeCloseTo(0, 9);
  });
});
