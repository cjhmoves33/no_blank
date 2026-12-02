import type { Visitor } from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

/** 홈에서 일어난 일을 받은 뒤, 지금 홈 안에 있는 사람들입니다. */
export function updateVisitors(
  visitors: readonly Visitor[],
  event: HomeEvent,
): readonly Visitor[] {
  switch (event.kind) {
    case "welcome":
      return event.visitors;
    case "visitorArrived": {
      const { id, name, at, facing } = event;

      return [...visitors, { id, name, at, facing, away: false }];
    }

    case "visitorLeft":
      return visitors.filter((visitor) => visitor.id !== event.id);
    case "moved": {
      const { id, at, facing } = event;

      return visitors.map((visitor) =>
        visitor.id === id ? { ...visitor, at, facing } : visitor,
      );
    }

    case "wentAway":
    case "cameBack": {
      const { id, kind } = event;

      return visitors.map((visitor) =>
        visitor.id === id ? { ...visitor, away: kind === "wentAway" } : visitor,
      );
    }

    case "disconnected":
      return [];
    // 입장을 시도한 본인에게만 오는 응답이고, 본인은 이 목록에 들지 않습니다.
    case "entered":
    case "entryRefused":
      return visitors;
  }
}
