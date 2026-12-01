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

/** 방문자 자리 하나를 차지한, 입장한 사람입니다. */
interface Seat {
  readonly connection: ConnectionId;
  readonly id: VisitorId;
  readonly name: string;
  readonly at: FloorPoint;
  readonly facing: Facing;
  /** 자리를 비우기 시작한 시각(밀리초)입니다. 자리에 있으면 null 입니다. */
  readonly awaySince: number | null;
}

export interface Home {
  /** 연결해 있는 모든 사람입니다. 입장하지 않은 사람은 관중입니다. */
  readonly connections: readonly ConnectionId[];
  /** 먼저 입장한 사람이 앞에 있습니다. */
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

/** 입장한 사람을 관중으로 돌립니다. 본인도 알 수 있도록 본인을 포함한 모두에게 알립니다. */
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

  // 이미 같은 상태이면 처음 자리를 비운 시각을 그대로 둡니다.
  if (
    seat === undefined ||
    (seat.awaySince === null) === (awaySince === null)
  ) {
    return { home, deliveries: [] };
  }

  return {
    home: reseat(home, { ...seat, awaySince }),
    deliveries: send(everyoneBut(home, connection), {
      kind: awaySince === null ? "cameBack" : "wentAway",
      id: seat.id,
    }),
  };
}

/** 자리를 비운 지 AWAY_LIMIT_MILLISECONDS 가 지난 사람들을 나가기를 누른 것처럼 관중으로 돌립니다. */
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
