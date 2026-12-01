import {
  type Facing,
  type FloorPoint,
  type ServerMessage,
  type Visitor,
  VISITOR_SEATS,
  type VisitorId,
} from "@no-blank/shared";

const AWAY_LIMIT_MILLISECONDS = 10 * 60 * 1000;

/** 홈에 연결한 사람 하나입니다. 다시 연결하면 새 ConnectionId 를 받습니다. */
export type ConnectionId = string;

interface Seat {
  readonly connection: ConnectionId;
  readonly id: VisitorId;
  readonly name: string;
  readonly at: FloorPoint;
  readonly facing: Facing;
  readonly awaySince: number | null;
}

export interface Home {
  readonly connections: readonly ConnectionId[];
  readonly seats: readonly Seat[];
  readonly nextId: VisitorId;
}

export type HomeEvent =
  | { readonly kind: "connected"; readonly connection: ConnectionId }
  | { readonly kind: "disconnected"; readonly connection: ConnectionId }
  | {
      readonly kind: "enter";
      readonly connection: ConnectionId;
      readonly name: string;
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
  return { connections: [], seats: [], nextId: 1 };
}

export function step(home: Home, event: HomeEvent): Stepped {
  switch (event.kind) {
    case "connected":
      return connect(home, event.connection);
    case "disconnected":
      return leave(
        { ...home, connections: everyoneBut(home, event.connection) },
        event.connection,
      );
    case "enter":
      return enter(home, event);
    case "moved":
      return move(home, event);
    case "leave":
      return leave(home, event.connection);
    case "wentAway":
      return changeAway(home, event.connection, event.now);
    case "cameBack":
      return changeAway(home, event.connection, null);
    case "ticked":
      return leaveLongAway(home, event.now);
  }
}

function connect(home: Home, connection: ConnectionId): Stepped {
  return {
    home: { ...home, connections: [...home.connections, connection] },
    deliveries: send([connection], {
      kind: "welcome",
      visitors: home.seats.map(visitorOf),
    }),
  };
}

function enter(
  home: Home,
  { connection, name, at, facing }: Extract<HomeEvent, { kind: "enter" }>,
): Stepped {
  if (seatOf(home, connection) !== undefined) {
    return { home, deliveries: [] };
  }

  if (home.seats.length >= VISITOR_SEATS) {
    return { home, deliveries: send([connection], { kind: "entryRefused" }) };
  }

  const id = home.nextId;

  return {
    home: {
      ...home,
      seats: [
        ...home.seats,
        { connection, id, name, at, facing, awaySince: null },
      ],
      nextId: id + 1,
    },
    deliveries: [
      ...send([connection], { kind: "entered", id }),
      ...send(everyoneBut(home, connection), {
        kind: "visitorArrived",
        id,
        name,
        at,
        facing,
      }),
    ],
  };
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
    deliveries: send(home.connections, { kind: "visitorLeft", id: seat.id }),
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

function visitorOf({ id, name, at, facing, awaySince }: Seat): Visitor {
  return { id, name, at, facing, away: awaySince !== null };
}

function everyoneBut(home: Home, connection: ConnectionId): ConnectionId[] {
  return home.connections.filter((present) => present !== connection);
}

function send(to: readonly ConnectionId[], message: ServerMessage): Delivery[] {
  return to.map((connection) => ({ to: connection, message }));
}
