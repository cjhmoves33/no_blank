import type { Visitor } from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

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
    case "entered":
    case "entryRefused":
      return visitors;
  }
}
