import { describe, expect, it } from "vitest";

import { DEFAULT_ROOM } from "./default-room.ts";
import { buildRoom } from "./room.ts";

describe("DEFAULT_ROOM", () => {
  it("가구 배치 규칙을 지킨다", () => {
    expect(() => buildRoom(DEFAULT_ROOM)).not.toThrow();
  });

  it("12×12칸 바닥에 침대, 책상, 의자, 러그, 화분, 선반을 하나씩 둔다", () => {
    const kinds = DEFAULT_ROOM.furniture.map(({ shape }) => shape.kind);

    expect([DEFAULT_ROOM.width, DEFAULT_ROOM.depth]).toEqual([12, 12]);
    expect(kinds.toSorted()).toEqual(
      ["bed", "chair", "desk", "plant", "rug", "shelf"].toSorted(),
    );
  });
});
