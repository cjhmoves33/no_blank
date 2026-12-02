import type { Stance } from "@no-blank/room-rules";
import { describe, expect, it } from "vitest";

import { type MovedPace, paceMoved, startMovedPace } from "./moved-pace";

const START: Stance = { at: { x: 1.5, z: 2.5 }, facing: 0.8 };

function stepTo(x: number): Stance {
  return { at: { x, z: START.at.z }, facing: START.facing };
}

/** [초, 자세] 프레임을 차례로 넘기고, 보낸 자세를 [초, x] 로 모읍니다. */
function framesSent(
  frames: readonly (readonly [number, Stance])[],
): readonly (readonly [number, number])[] {
  let pace: MovedPace = startMovedPace(START);
  const sent: [number, number][] = [];

  for (const [seconds, stance] of frames) {
    const paced = paceMoved(pace, stance, seconds);

    pace = paced.pace;

    if (paced.send !== null) {
      sent.push([seconds, paced.send.at.x]);
    }
  }

  return sent;
}

describe("paceMoved", () => {
  it("시작 자세 그대로면 보내지 않는다", () => {
    expect(
      framesSent([
        [0, START],
        [1, START],
      ]),
    ).toEqual([]);
  });

  it("자세가 바뀌면 바로 보내고, 멈춰 있는 동안에는 보내지 않는다", () => {
    expect(
      framesSent([
        [0, stepTo(2)],
        [0.5, stepTo(2)],
        [1, stepTo(2)],
      ]),
    ).toEqual([[0, 2]]);
  });

  it("방향만 바뀌어도 보낸다", () => {
    let pace = startMovedPace(START);
    const turned = { ...START, facing: 1.2 };

    pace = paceMoved(pace, START, 0).pace;

    expect(paceMoved(pace, turned, 0.1).send).toEqual(turned);
  });

  it("보낸 지 0.05초 안에 바뀐 자세는 미뤘다가, 0.05초가 지나면 그때의 마지막 자세를 보낸다", () => {
    expect(
      framesSent([
        [0, stepTo(2)],
        [0.02, stepTo(2.1)],
        [0.04, stepTo(2.2)],
        [0.045, stepTo(2.2)],
        [0.06, stepTo(2.2)],
        [0.2, stepTo(2.2)],
      ]),
    ).toEqual([
      [0, 2],
      [0.06, 2.2],
    ]);
  });

  it("1초 동안 60번 바뀌어도 20번까지만 보낸다", () => {
    const frames = Array.from(
      { length: 60 },
      (_, frame) => [frame / 60, stepTo(2 + frame / 60)] as const,
    );

    expect(framesSent(frames).length).toBeLessThanOrEqual(20);
  });
});
