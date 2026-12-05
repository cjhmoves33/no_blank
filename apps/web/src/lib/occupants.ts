import type { Occupant } from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

export type OccupantsEvent = Extract<
  HomeEvent,
  {
    kind:
      | "welcome"
      | "occupantArrived"
      | "occupantLeft"
      | "moved"
      | "wentAway"
      | "cameBack"
      | "disconnected";
  }
>;

const CHANGES_OCCUPANTS: Record<HomeEvent["kind"], boolean> = {
  welcome: true,
  occupantArrived: true,
  occupantLeft: true,
  moved: true,
  wentAway: true,
  cameBack: true,
  disconnected: true,
  entered: false,
  entryRefused: false,
  enteredElsewhere: false,
  stoppedRetrying: false,
  resumedRetrying: false,
  said: false,
};

export function changesOccupants(event: HomeEvent): event is OccupantsEvent {
  return CHANGES_OCCUPANTS[event.kind];
}

export function updateOccupants(
  occupants: readonly Occupant[],
  event: OccupantsEvent,
): readonly Occupant[] {
  switch (event.kind) {
    case "welcome":
      return event.occupants;
    case "occupantArrived": {
      const { id, name, at, facing, owner } = event;

      return [...occupants, { id, name, at, facing, away: false, owner }];
    }

    case "occupantLeft":
      return occupants.filter((occupant) => occupant.id !== event.id);
    case "moved": {
      const { id, at, facing } = event;

      return occupants.map((occupant) =>
        occupant.id === id ? { ...occupant, at, facing } : occupant,
      );
    }

    case "wentAway":
    case "cameBack": {
      const { id, kind } = event;

      return occupants.map((occupant) =>
        occupant.id === id
          ? { ...occupant, away: kind === "wentAway" }
          : occupant,
      );
    }

    case "disconnected":
      return [];
  }
}

export function visitorSeatsTaken(occupants: readonly Occupant[]): number {
  return occupants.filter(({ owner }) => !owner).length;
}
