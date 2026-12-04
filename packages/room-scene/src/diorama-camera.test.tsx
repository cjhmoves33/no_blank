import { buildRoom, DEFAULT_ROOM } from "@no-blank/room-rules";
import {
  MathUtils,
  type PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
} from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DioramaCamera } from "./diorama-camera";
import { dioramaView } from "./diorama-view";
import { KeepZoom } from "./kept-zoom";
import { EntryFlight } from "./self-flight";
import {
  pointerLeave,
  pointerMove,
  renderOnSurface,
  scaleOf,
  SURFACE,
  wheelAt,
} from "./test-scene";
import { startStance } from "./third-person-view";

// 테스트는 node 환경이라 모델 파일을 읽을 수 없으므로, 자기 캐릭터를 빈 몸으로 바꿉니다.
vi.mock("./character", () => ({ SelfCharacter: () => null }));

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());

  return () => {
    vi.unstubAllGlobals();
  };
});

const ROOM = buildRoom(DEFAULT_ROOM);
const FRAME = 1 / 60;
const SETTLED = 600;
const RIGHT_EDGE = SURFACE.width;
const MIDDLE_HEIGHT = SURFACE.height / 2;
const UNTILTED = dioramaView(ROOM.layout, SURFACE.width / SURFACE.height);
const UNTILTED_LOOK = new Vector3(...UNTILTED.target)
  .sub(new Vector3(...UNTILTED.position))
  .normalize();

/** 기울지 않은 디오라마 시점에 대해 카메라가 바라보는 방향이 돈 각도(도)입니다. */
function tiltOf(camera: PerspectiveCamera): number {
  return MathUtils.radToDeg(
    camera.getWorldDirection(new Vector3()).angleTo(UNTILTED_LOOK),
  );
}

async function renderDiorama(tilts: boolean) {
  const rendered = await renderOnSurface(
    <KeepZoom>
      <DioramaCamera room={ROOM} tilts={tilts} />
    </KeepZoom>,
  );

  await rendered.renderer.advanceFrames(1, FRAME);

  return rendered;
}

describe("DioramaCamera: 커서 따라 기울기", () => {
  it("커서를 오른쪽 끝에 두면 0.7초 동안 남은 차이의 63%를 따라 기울고, 결국 1.5° 기운다", async () => {
    const { renderer, surface, camera } = await renderDiorama(true);

    surface.dispatchEvent(pointerMove(RIGHT_EDGE, MIDDLE_HEIGHT));
    await renderer.advanceFrames(42, FRAME);

    expect(tiltOf(camera)).toBeCloseTo(0.948, 2);

    await renderer.advanceFrames(SETTLED, FRAME);

    expect(tiltOf(camera)).toBeCloseTo(1.5, 3);
  });

  it("커서가 캔버스를 떠나면 기본 구도로 돌아온다", async () => {
    const { renderer, surface, camera } = await renderDiorama(true);

    surface.dispatchEvent(pointerMove(RIGHT_EDGE, MIDDLE_HEIGHT));
    await renderer.advanceFrames(SETTLED, FRAME);
    surface.dispatchEvent(pointerLeave());
    await renderer.advanceFrames(SETTLED, FRAME);

    expect(tiltOf(camera)).toBeCloseTo(0, 3);
  });

  it("tilts 가 false 면 커서를 움직여도 기울지 않는다", async () => {
    const { renderer, surface, camera } = await renderDiorama(false);

    surface.dispatchEvent(pointerMove(RIGHT_EDGE, MIDDLE_HEIGHT));
    await renderer.advanceFrames(SETTLED, FRAME);

    expect(tiltOf(camera)).toBeCloseTo(0, 6);
  });

  it("기울인 화면 위에서 줌도 함께 된다", async () => {
    const { renderer, surface, camera } = await renderDiorama(true);

    surface.dispatchEvent(pointerMove(RIGHT_EDGE, MIDDLE_HEIGHT));
    surface.dispatchEvent(wheelAt(-100, RIGHT_EDGE, MIDDLE_HEIGHT));
    await renderer.advanceFrames(SETTLED, FRAME);

    expect(tiltOf(camera)).toBeCloseTo(1.5, 3);
    expect(scaleOf(camera)).toBeCloseTo(1.08, 4);
  });

  it("기울어 있을 때 휠로 확대해도, 커서가 가리키던 곳은 커서 아래에 남는다", async () => {
    const { renderer, surface, camera } = await renderDiorama(true);
    const at = { clientX: 1100, clientY: 200 };
    const cursor = new Vector2(
      (at.clientX / SURFACE.width) * 2 - 1,
      -(at.clientY / SURFACE.height) * 2 + 1,
    );

    surface.dispatchEvent(pointerMove(at.clientX, at.clientY));
    await renderer.advanceFrames(SETTLED, FRAME);
    camera.updateMatrixWorld();

    const raycaster = new Raycaster();
    const targetPlane = new Plane().setFromNormalAndCoplanarPoint(
      camera.getWorldDirection(new Vector3()),
      new Vector3(...UNTILTED.target),
    );

    raycaster.setFromCamera(cursor, camera);

    const pointed = raycaster.ray.intersectPlane(targetPlane, new Vector3());

    if (!pointed) {
      throw new Error("보는 점의 평면에 닿지 않습니다.");
    }

    surface.dispatchEvent(wheelAt(-300, at.clientX, at.clientY));
    await renderer.advanceFrames(SETTLED, FRAME);
    camera.updateMatrixWorld();

    const shown = pointed.clone().project(camera);

    expect(tiltOf(camera)).toBeGreaterThan(1);
    expect(scaleOf(camera)).toBeCloseTo(1.15, 4);
    expect(shown.x).toBeCloseTo(cursor.x, 5);
    expect(shown.y).toBeCloseTo(cursor.y, 5);
  });

  it("입장 연출은 기울어진 화면에서 출발한다", async () => {
    const { renderer, surface, camera } = await renderDiorama(true);

    surface.dispatchEvent(pointerMove(RIGHT_EDGE, MIDDLE_HEIGHT));
    await renderer.advanceFrames(20, FRAME);

    const shown = { position: camera.position.clone(), tilt: tiltOf(camera) };

    await renderer.update(
      <KeepZoom>
        <EntryFlight
          room={ROOM}
          start={startStance(ROOM, [])}
          onEnd={() => {}}
        />
      </KeepZoom>,
    );
    await renderer.advanceFrames(1, 0);

    expect(shown.tilt).toBeGreaterThan(0.5);
    expect(tiltOf(camera)).toBeCloseTo(shown.tilt, 6);
    expect(camera.position.distanceTo(shown.position)).toBeCloseTo(0, 9);
  });
});
