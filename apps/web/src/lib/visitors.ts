import type { Visitor } from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

export type VisitorsEvent = Extract<
  HomeEvent,
  {
    kind:
      | "welcome"
      | "visitorArrived"
      | "visitorLeft"
      | "moved"
      | "wentAway"
      | "cameBack"
      | "disconnected";
  }
>;

const CHANGES_VISITORS: Record<HomeEvent["kind"], boolean> = {
  welcome: true,
  visitorArrived: true,
  visitorLeft: true,
  moved: true,
  wentAway: true,
  cameBack: true,
  disconnected: true,
  entered: false,
  entryRefused: false,
  enteredElsewhere: false,
  stoppedRetrying: false,
  resumedRetrying: false,
};

export function changesVisitors(event: HomeEvent): event is VisitorsEvent {
  return CHANGES_VISITORS[event.kind];
}

export function updateVisitors(
  visitors: readonly Visitor[],
  event: VisitorsEvent,
): readonly Visitor[] {
  switch (event.kind) {
    case "welcome":
      return event.visitors;
    case "visitorArrived": {
      const { id, name, at, facing, owner } = event;

      return [...visitors, { id, name, at, facing, away: false, owner }];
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
  }
}

export function visitorSeatsTaken(visitors: readonly Visitor[]): number {
  return visitors.filter(({ owner }) => !owner).length;
}
