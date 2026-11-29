import { describe, expect, it } from "vitest";

import { DEFAULT_ROOM } from "./default-room.ts";
import { buildRoom } from "./room.ts";

describe("DEFAULT_ROOM", () => {
  it("가구 배치 규칙을 지킨다", () => {
    expect(() => buildRoom(DEFAULT_ROOM)).not.toThrow();
  });
});
