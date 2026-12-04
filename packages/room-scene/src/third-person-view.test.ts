import {
  CHARACTER_RADIUS,
  DEFAULT_ROOM,
  type FloorPoint,
} from "@no-blank/room-rules";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { type CameraView, dioramaView } from "./diorama-view";
import { THIRD_PERSON } from "./measurements";
import {
  characterOpacity,
  ENTRY_VIEW_ANGLE,
  thirdPersonView,
  trail,
  turnView,
} from "./third-person-view";

const MIDDLE: FloorPoint = { x: 3, z: 3 };

function horizontalLook(view: {
  readonly position: readonly number[];
  readonly target: readonly number[];
}): Vector3 {
  const [px = 0, , pz = 0] = view.position;
  const [tx = 0, , tz = 0] = view.target;

  return new Vector3(tx - px, 0, tz - pz).normalize();
}

describe("thirdPersonView", () => {
  it("처음에는 디오라마 시점과 같은 방위에서 캐릭터를 바라본다", () => {
    const look = horizontalLook(
      thirdPersonView(MIDDLE, ENTRY_VIEW_ANGLE, THIRD_PERSON.distance),
    );
    const dioramaLook = horizontalLook(dioramaView(DEFAULT_ROOM, 16 / 9));

    expect(look.angleTo(dioramaLook)).toBeCloseTo(0, 9);
  });

  it("캐릭터에서 2.6m 떨어져 18°로 내려다본다", () => {
    const view = thirdPersonView(
      MIDDLE,
      ENTRY_VIEW_ANGLE,
      THIRD_PERSON.distance,
    );
    const toCamera = new Vector3(...view.position).sub(
      new Vector3(...view.target),
    );

    expect(toCamera.length()).toBeCloseTo(2.6, 9);
    expect(Math.asin(toCamera.y / toCamera.length())).toBeCloseTo(
      (18 * Math.PI) / 180,
      9,
    );
  });

  it("거리를 3m 로 주면 캐릭터에서 3m 떨어진다", () => {
    const view = thirdPersonView(MIDDLE, ENTRY_VIEW_ANGLE, 3);
    const toCamera = new Vector3(...view.position).sub(
      new Vector3(...view.target),
    );

    expect(toCamera.length()).toBeCloseTo(3, 9);
  });

  it("거리를 늘려서 뒤쪽 벽 밖으로 나가게 된 카메라는 벽 앞까지 당긴다", () => {
    const view = thirdPersonView(
      { x: 3, z: 2.8 },
      { yaw: 0, pitch: ENTRY_VIEW_ANGLE.pitch },
      3.12,
    );

    expect(view.position[2]).toBeCloseTo(0.12, 9);
  });

  it("키 0.8m 캐릭터의 0.6m 높이를 화각 45°로 본다", () => {
    const view = thirdPersonView(
      MIDDLE,
      ENTRY_VIEW_ANGLE,
      THIRD_PERSON.distance,
    );

    const [x, y, z] = view.target;

    expect([x, y, z].map((value) => value.toFixed(9))).toEqual([
      "3.000000000",
      "0.600000000",
      "3.000000000",
    ]);
    expect(view.fov).toBe(45);
  });

  it.each([
    { wall: "뒤쪽 벽", focus: { x: 3, z: 0.5 }, yaw: 0, axis: 2 },
    { wall: "왼쪽 벽", focus: { x: 0.5, z: 3 }, yaw: Math.PI / 2, axis: 0 },
  ])(
    "$wall 밖으로 나가는 카메라는 벽 앞까지 캐릭터 쪽으로 당긴다",
    ({ focus, yaw, axis }) => {
      const angle = { yaw, pitch: ENTRY_VIEW_ANGLE.pitch };
      const view = thirdPersonView(focus, angle, THIRD_PERSON.distance);
      const open = thirdPersonView(
        { x: 3, z: 3 },
        angle,
        THIRD_PERSON.distance,
      );

      expect(view.position[axis]).toBeCloseTo(0.12, 9);
      expect(horizontalLook(view).angleTo(horizontalLook(open))).toBeCloseTo(
        0,
        9,
      );
    },
  );
});

const degrees = (value: number) => (value * Math.PI) / 180;

describe("turnView", () => {
  it("오른쪽으로 끌면 1px 에 0.3°씩 시점이 오른쪽으로 돈다", () => {
    const turned = turnView({ yaw: 0, pitch: ENTRY_VIEW_ANGLE.pitch }, 300, 0);

    expect(turned.yaw).toBeCloseTo(degrees(-90), 9);
  });

  it("아래로 끌면 더 높이서 내려다보되 60°를 넘지 않는다", () => {
    expect(turnView(ENTRY_VIEW_ANGLE, 0, 100).pitch).toBeCloseTo(
      degrees(48),
      9,
    );
    expect(turnView(ENTRY_VIEW_ANGLE, 0, 1000).pitch).toBeCloseTo(
      degrees(60),
      9,
    );
  });

  it("위로 끌면 낮게 보되 -5°보다 낮아지지 않는다", () => {
    expect(turnView(ENTRY_VIEW_ANGLE, 0, -1000).pitch).toBeCloseTo(
      degrees(-5),
      9,
    );
  });
});

describe("trail", () => {
  it("보는 점은 0.12초 동안 캐릭터까지 남은 거리의 63%를 따라간다", () => {
    const followed = trail({ x: 0, z: 0 }, { x: 1, z: 0 }, 0.12);

    expect(followed.x).toBeCloseTo(1 - Math.exp(-1), 9);
    expect(followed.z).toBe(0);
  });

  it("프레임을 잘게 나눠도 같은 곳에 간다", () => {
    let stepped = { x: 0, z: 0 };

    for (let i = 0; i < 12; i++) {
      stepped = trail(stepped, { x: 1, z: 2 }, 0.01);
    }

    const once = trail({ x: 0, z: 0 }, { x: 1, z: 2 }, 0.12);

    expect(stepped.x).toBeCloseTo(once.x, 9);
    expect(stepped.z).toBeCloseTo(once.z, 9);
  });
});

describe("characterOpacity", () => {
  it("2.6m 떨어진 카메라로는 캐릭터를 또렷하게 보여 준다", () => {
    const view = thirdPersonView(
      MIDDLE,
      ENTRY_VIEW_ANGLE,
      THIRD_PERSON.distance,
    );

    expect(characterOpacity(view, MIDDLE)).toBe(1);
  });

  it("벽에 붙어 방 쪽을 보면, 벽 앞까지 당긴 카메라를 가리지 않게 캐릭터를 감춘다", () => {
    const atWall: FloorPoint = { x: CHARACTER_RADIUS, z: 3 };
    const view = thirdPersonView(
      atWall,
      { yaw: Math.PI / 2, pitch: ENTRY_VIEW_ANGLE.pitch },
      THIRD_PERSON.distance,
    );

    expect(characterOpacity(view, atWall)).toBe(0);
  });

  it("그 사이에서는 카메라가 가까울수록 흐려진다", () => {
    const view: CameraView = {
      position: [3, 0.6, 3.75],
      target: [3, 0.6, 3],
      fov: 45,
    };

    expect(characterOpacity(view, MIDDLE)).toBeCloseTo(0.5, 9);
  });
});
