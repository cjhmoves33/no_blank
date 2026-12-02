import type { Stance } from "@no-blank/room-rules";
import { describe, expect, it } from "vitest";

import { glide } from "./glide";

const SHOWN: Stance = { at: { x: 2, z: 2 }, facing: 0 };

function gap(a: Stance, b: Stance): number {
  return Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z);
}

describe("glide", () => {
  it("받은 자리를 약 0.1초에 걸쳐 따라간다", () => {
    const received: Stance = { at: { x: 3, z: 2 }, facing: 0 };

    const after100ms = glide(SHOWN, received, 0.1).stance;
    const after300ms = glide(SHOWN, received, 0.3).stance;

    expect(gap(after100ms, received)).toBeLessThan(0.5);
    expect(gap(after100ms, received)).toBeGreaterThan(0.2);
    expect(gap(after300ms, received)).toBeLessThan(0.06);
  });

  it("프레임 길이와 상관없이 같은 빠르기로 따라간다", () => {
    const received: Stance = { at: { x: 3, z: 2.5 }, facing: 0 };
    let tenFrames = SHOWN;

    for (let frame = 0; frame < 10; frame++) {
      tenFrames = glide(tenFrames, received, 0.01).stance;
    }

    const oneFrame = glide(SHOWN, received, 0.1).stance;

    expect(tenFrames.at.x).toBeCloseTo(oneFrame.at.x, 9);
    expect(tenFrames.at.z).toBeCloseTo(oneFrame.at.z, 9);
  });

  it("받은 자리로 움직이는 동안에는 걷고, 다 따라오면 그 자리에 서 있다", () => {
    const received: Stance = { at: { x: 2.4, z: 2 }, facing: 0 };

    expect(glide(SHOWN, received, 0.02).walking).toBe(true);

    const settled = glide(SHOWN, received, 1);

    expect(settled).toEqual({ stance: received, walking: false });
  });

  it("제자리에서 방향만 바뀌면 서 있는 채로 그쪽으로 돈다", () => {
    const received: Stance = { at: SHOWN.at, facing: 1 };

    const turning = glide(SHOWN, received, 0.02);

    expect(turning.walking).toBe(false);
    expect(turning.stance.at).toEqual(SHOWN.at);
    expect(turning.stance.facing).toBeGreaterThan(0.1);
    expect(turning.stance.facing).toBeLessThan(0.3);
    expect(glide(SHOWN, received, 1).stance.facing).toBeCloseTo(1, 3);
  });

  it("방향은 짧은 쪽으로 돈다", () => {
    const degree = Math.PI / 180;
    const shown: Stance = { at: SHOWN.at, facing: 170 * degree };
    const received: Stance = { at: SHOWN.at, facing: -170 * degree };

    const facing = glide(shown, received, 0.02).stance.facing;
    const turned = Math.atan2(
      Math.sin(facing - shown.facing),
      Math.cos(facing - shown.facing),
    );

    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThan(20 * degree);
  });
});
