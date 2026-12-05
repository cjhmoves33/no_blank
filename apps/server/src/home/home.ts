import {
  type Facing,
  type FloorPoint,
  type Occupant,
  type OccupantId,
  type ServerMessage,
  VISITOR_SEATS,
} from "@no-blank/shared";

const AWAY_LIMIT_MILLISECONDS = 10 * 60 * 1000;
const SAY_INTERVAL_MILLISECONDS = 1000;

/** 홈에 연결한 사람 하나입니다. 다시 연결하면 새 ConnectionId 를 받습니다. */
export type ConnectionId = string;

export interface Owner {
  readonly name: string;
}

interface Seat {
  readonly connection: ConnectionId;
  readonly id: OccupantId;
  readonly name: string;
  readonly at: FloorPoint;
  readonly facing: Facing;
  readonly awaySince: number | null;
  readonly saidAt: number | null;
  readonly owner: boolean;
}

export interface Home {
  readonly connections: readonly ConnectionId[];
  readonly owners: ReadonlyMap<ConnectionId, Owner>;
  readonly seats: readonly Seat[];
  readonly nextId: OccupantId;
}

export type HomeEvent =
  | {
      readonly kind: "connected";
      readonly connection: ConnectionId;
      readonly owner: Owner | null;
    }
  | { readonly kind: "disconnected"; readonly connection: ConnectionId }
  | {
      readonly kind: "enter";
      readonly connection: ConnectionId;
      readonly name: string;
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | {
      readonly kind: "enterAsOwner";
      readonly connection: ConnectionId;
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | {
      readonly kind: "moved";
      readonly connection: ConnectionId;
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | { readonly kind: "leave"; readonly connection: ConnectionId }
  | {
      readonly kind: "wentAway";
      readonly connection: ConnectionId;
      readonly now: number;
    }
  | { readonly kind: "cameBack"; readonly connection: ConnectionId }
  | {
      readonly kind: "say";
      readonly connection: ConnectionId;
      readonly text: string;
      readonly now: number;
    }
  | { readonly kind: "ticked"; readonly now: number };

interface Delivery {
  readonly to: ConnectionId;
  readonly message: ServerMessage;
}

interface Stepped {
  readonly home: Home;
  readonly deliveries: readonly Delivery[];
}

export function emptyHome(): Home {
  return { connections: [], owners: new Map(), seats: [], nextId: 1 };
}

export function step(home: Home, event: HomeEvent): Stepped {
  if (event.kind === "ticked") {
    return leaveLongAway(home, event.now);
  }

  return stepFromConnection(home, event);
}

function stepFromConnection(
  home: Home,
  event: Exclude<HomeEvent, { kind: "ticked" }>,
): Stepped {
  switch (event.kind) {
    case "connected":
      return connect(home, event);
    case "disconnected":
      return leave(disconnect(home, event.connection), event.connection);
    case "enter":
      return enterAsVisitor(home, event);
    case "enterAsOwner":
      return enterAsOwner(home, event);
    case "moved":
      return move(home, event);
    case "leave":
      return leave(home, event.connection);
    case "wentAway":
      return changeAway(home, event.connection, event.now);
    case "cameBack":
      return changeAway(home, event.connection, null);
    case "say":
      return say(home, event);
  }
}

function connect(
  home: Home,
  { connection, owner }: Extract<HomeEvent, { kind: "connected" }>,
): Stepped {
  const owners = new Map(home.owners);

  if (owner !== null) {
    owners.set(connection, owner);
  }

  return {
    home: { ...home, connections: [...home.connections, connection], owners },
    deliveries: send([connection], {
      kind: "welcome",
      occupants: home.seats.map(occupantOf),
      asOwner: owner !== null,
    }),
  };
}

function disconnect(home: Home, connection: ConnectionId): Home {
  const owners = new Map(home.owners);

  owners.delete(connection);

  return { ...home, connections: everyoneBut(home, connection), owners };
}

function enterAsVisitor(
  home: Home,
  { connection, name, at, facing }: Extract<HomeEvent, { kind: "enter" }>,
): Stepped {
  if (seatOf(home, connection) !== undefined) {
    return { home, deliveries: [] };
  }

  if (home.owners.has(connection) || visitorsIn(home) >= VISITOR_SEATS) {
    return refuse(home, connection);
  }

  return sit(home, { connection, name, at, facing, owner: false });
}

function enterAsOwner(
  home: Home,
  { connection, at, facing }: Extract<HomeEvent, { kind: "enterAsOwner" }>,
): Stepped {
  if (seatOf(home, connection) !== undefined) {
    return { home, deliveries: [] };
  }

  const owner = home.owners.get(connection);

  if (owner === undefined) {
    return refuse(home, connection);
  }

  const vacated = vacateOwnerSeat(home);
  const seated = sit(vacated.home, {
    connection,
    name: owner.name,
    at,
    facing,
    owner: true,
  });

  return {
    home: seated.home,
    deliveries: [...vacated.deliveries, ...seated.deliveries],
  };
}

function refuse(home: Home, connection: ConnectionId): Stepped {
  return { home, deliveries: send([connection], { kind: "entryRefused" }) };
}

function vacateOwnerSeat(home: Home): Stepped {
  const previous = home.seats.find(({ owner }) => owner);

  if (previous === undefined) {
    return { home, deliveries: [] };
  }

  const left = leave(home, previous.connection);

  return {
    home: left.home,
    deliveries: [
      ...send([previous.connection], { kind: "enteredElsewhere" }),
      ...left.deliveries,
    ],
  };
}

function sit(
  home: Home,
  {
    connection,
    name,
    at,
    facing,
    owner,
  }: Omit<Seat, "id" | "awaySince" | "saidAt">,
): Stepped {
  const id = home.nextId;

  return {
    home: {
      ...home,
      seats: [
        ...home.seats,
        {
          connection,
          id,
          name,
          at,
          facing,
          awaySince: null,
          saidAt: null,
          owner,
        },
      ],
      nextId: id + 1,
    },
    deliveries: [
      ...send([connection], { kind: "entered", id }),
      ...send(everyoneBut(home, connection), {
        kind: "occupantArrived",
        id,
        name,
        at,
        facing,
        owner,
      }),
    ],
  };
}

function visitorsIn(home: Home): number {
  return home.seats.filter(({ owner }) => !owner).length;
}

function move(
  home: Home,
  { connection, at, facing }: Extract<HomeEvent, { kind: "moved" }>,
): Stepped {
  const seat = seatOf(home, connection);

  if (seat === undefined) {
    return { home, deliveries: [] };
  }

  return {
    home: reseat(home, { ...seat, at, facing }),
    deliveries: send(everyoneBut(home, connection), {
      kind: "moved",
      id: seat.id,
      at,
      facing,
    }),
  };
}

function leave(home: Home, connection: ConnectionId): Stepped {
  const seat = seatOf(home, connection);

  if (seat === undefined) {
    return { home, deliveries: [] };
  }

  return {
    home: { ...home, seats: home.seats.filter((seated) => seated !== seat) },
    deliveries: send(home.connections, { kind: "occupantLeft", id: seat.id }),
  };
}

function changeAway(
  home: Home,
  connection: ConnectionId,
  awaySince: number | null,
): Stepped {
  const seat = seatOf(home, connection);

  if (seat === undefined) {
    return { home, deliveries: [] };
  }

  const wasAway = seat.awaySince !== null;
  const goesAway = awaySince !== null;

  if (wasAway === goesAway) {
    return { home, deliveries: [] };
  }

  return {
    home: reseat(home, { ...seat, awaySince }),
    deliveries: send(everyoneBut(home, connection), {
      kind: goesAway ? "wentAway" : "cameBack",
      id: seat.id,
    }),
  };
}

function say(
  home: Home,
  { connection, text, now }: Extract<HomeEvent, { kind: "say" }>,
): Stepped {
  const seat = seatOf(home, connection);

  if (
    seat === undefined ||
    (seat.saidAt !== null && now - seat.saidAt < SAY_INTERVAL_MILLISECONDS)
  ) {
    return { home, deliveries: [] };
  }

  return {
    home: reseat(home, { ...seat, saidAt: now }),
    deliveries: send(home.connections, { kind: "said", id: seat.id, text }),
  };
}

function leaveLongAway(home: Home, now: number): Stepped {
  const expired = home.seats.filter(
    ({ awaySince }) =>
      awaySince !== null && now - awaySince >= AWAY_LIMIT_MILLISECONDS,
  );

  return expired.reduce<Stepped>(
    (stepped, { connection }) => {
      const left = leave(stepped.home, connection);

      return {
        home: left.home,
        deliveries: [...stepped.deliveries, ...left.deliveries],
      };
    },
    { home, deliveries: [] },
  );
}

function seatOf(home: Home, connection: ConnectionId): Seat | undefined {
  return home.seats.find((seat) => seat.connection === connection);
}

function reseat(home: Home, changed: Seat): Home {
  return {
    ...home,
    seats: home.seats.map((seat) =>
      seat.connection === changed.connection ? changed : seat,
    ),
  };
}

function occupantOf({
  id,
  name,
  at,
  facing,
  awaySince,
  owner,
}: Seat): Occupant {
  return { id, name, at, facing, away: awaySince !== null, owner };
}

function everyoneBut(home: Home, connection: ConnectionId): ConnectionId[] {
  return home.connections.filter((present) => present !== connection);
}

function send(to: readonly ConnectionId[], message: ServerMessage): Delivery[] {
  return to.map((connection) => ({ to: connection, message }));
}
