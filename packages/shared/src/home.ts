/** 방 바닥 위의 점입니다. 미터이며, 원점은 뒤쪽 두 벽이 만나는 모서리입니다. */
export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}

/** 캐릭터가 바라보는 방향입니다. y축 회전 라디안이며, 0이면 +z 를 보고 커질수록 +x 쪽으로 돕니다(three 의 rotation.y 와 같습니다). */
export type Facing = number;

/** 입장할 때마다 서버가 새로 주는 번호입니다. 나갔다가 다시 입장하면 새 번호를 받습니다. */
export type VisitorId = number;

/** 한 방에 함께 입장해 있을 수 있는 방문자 수입니다. 주인 자리는 이와 별도입니다. */
export const VISITOR_SEATS = 4;

/** 방 안에 입장해 있는 사람입니다. 주인도 owner 가 true 인 Visitor 로 다닙니다. */
export interface Visitor {
  readonly id: VisitorId;
  readonly name: string;
  readonly at: FloorPoint;
  readonly facing: Facing;
  readonly away: boolean;
  readonly owner: boolean;
}

export type ClientMessage =
  | {
      readonly kind: "enter";
      /** 주인의 연결이면 server 는 이 이름 대신 계정의 이름을 씁니다. */
      readonly name: string;
      /** 웹이 시작 칸에서 정한, 캐릭터가 나타날 위치입니다. */
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | { readonly kind: "leave" }
  | {
      readonly kind: "moved";
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | { readonly kind: "wentAway" }
  | { readonly kind: "cameBack" };

export type ServerMessage =
  | {
      readonly kind: "welcome";
      readonly visitors: readonly Visitor[];
      /** 이 연결이 로그인한 주인의 것이면 그 계정의 이름입니다. */
      readonly ownerName: string | null;
    }
  | { readonly kind: "entered"; readonly id: VisitorId }
  | { readonly kind: "entryRefused" }
  | {
      readonly kind: "visitorArrived";
      readonly id: VisitorId;
      readonly name: string;
      readonly at: FloorPoint;
      readonly facing: Facing;
      readonly owner: boolean;
    }
  /** 같은 계정이 다른 연결에서 주인 자리에 입장해서, 이 연결의 주인은 방에서 나왔습니다. */
  | { readonly kind: "enteredElsewhere" }
  | { readonly kind: "visitorLeft"; readonly id: VisitorId }
  | {
      readonly kind: "moved";
      readonly id: VisitorId;
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | { readonly kind: "wentAway"; readonly id: VisitorId }
  | { readonly kind: "cameBack"; readonly id: VisitorId };

/** 네트워크로 받은 값을 ClientMessage 로 검증합니다. 수는 유한해야 하고, 알 수 없는 필드는 버립니다. */
export function parseClientMessage(input: unknown): ClientMessage {
  switch (kindOf(input)) {
    case "enter":
      return {
        kind: "enter",
        name: parseNameOf(input),
        ...parseAtAndFacing(input),
      };
    case "leave":
      return { kind: "leave" };
    case "moved":
      return { kind: "moved", ...parseAtAndFacing(input) };
    case "wentAway":
      return { kind: "wentAway" };
    case "cameBack":
      return { kind: "cameBack" };
  }

  throw invalid("a ClientMessage");
}

/** 서버가 보낸 값을 ServerMessage 로 검증합니다. 수는 유한해야 하고, 알 수 없는 필드는 버립니다. */
export function parseServerMessage(input: unknown): ServerMessage {
  const kind = kindOf(input);

  switch (kind) {
    case "welcome":
      return parseWelcome(input);
    case "entered":
    case "visitorLeft":
    case "wentAway":
    case "cameBack":
      return { kind, id: parseIdOf(input) };
    case "entryRefused":
    case "enteredElsewhere":
      return { kind };
    case "visitorArrived":
      return { kind, ...parseArrival(input) };
    case "moved":
      return { kind, id: parseIdOf(input), ...parseAtAndFacing(input) };
  }

  throw invalid("a ServerMessage");
}

export const LONGEST_NAME = 12;

const INVISIBLE = /[\p{Cc}\p{Zl}\p{Zp}]|(?!\u200D)\p{Cf}/u;
// 한글 채움 문자(U+3164 등)는 글자로, 점자 빈칸(U+2800)은 기호로 분류되지만 화면에 아무것도 그리지 않습니다.
const VISIBLE =
  /(?![\p{Default_Ignorable_Code_Point}\u2800])[\p{L}\p{N}\p{S}\p{P}]/u;

export type NameProblem = "empty" | "tooLong" | "invisible";

/** 입장할 때 쓸 수 없는 이름이면 그 이유를, 쓸 수 있으면 null 을 돌려줍니다. parseName 과 같은 규칙입니다. */
export function nameProblem(input: string): NameProblem | null {
  const name = tidyName(input);

  if (name.length === 0) {
    return "empty";
  }

  if ([...name].length > LONGEST_NAME) {
    return "tooLong";
  }

  if (!VISIBLE.test(name) || INVISIBLE.test(name)) {
    return "invisible";
  }

  return null;
}

export function parseName(input: unknown): string {
  if (typeof input === "string" && nameProblem(input) === null) {
    return tidyName(input);
  }

  throw invalid(`a name of 1 to ${LONGEST_NAME} characters`);
}

function tidyName(input: string): string {
  return input.normalize("NFC").trim();
}

function kindOf(input: unknown): unknown {
  return typeof input === "object" && input !== null && "kind" in input
    ? input.kind
    : undefined;
}

function parseWelcome(input: unknown): ServerMessage {
  if (
    typeof input === "object" &&
    input !== null &&
    "visitors" in input &&
    Array.isArray(input.visitors) &&
    "ownerName" in input
  ) {
    return {
      kind: "welcome",
      visitors: input.visitors.map(parseVisitor),
      ownerName: input.ownerName === null ? null : parseName(input.ownerName),
    };
  }

  throw invalid("a welcome");
}

function parseVisitor(input: unknown): Visitor {
  if (
    typeof input === "object" &&
    input !== null &&
    "away" in input &&
    typeof input.away === "boolean"
  ) {
    return { ...parseArrival(input), away: input.away };
  }

  throw invalid("{ id, name, at, facing, owner, away }");
}

function parseArrival(input: unknown): Omit<Visitor, "away"> {
  if (
    typeof input === "object" &&
    input !== null &&
    "owner" in input &&
    typeof input.owner === "boolean"
  ) {
    return {
      id: parseIdOf(input),
      name: parseNameOf(input),
      ...parseAtAndFacing(input),
      owner: input.owner,
    };
  }

  throw invalid("{ id, name, at, facing, owner }");
}

function parseNameOf(input: unknown): string {
  if (typeof input === "object" && input !== null && "name" in input) {
    return parseName(input.name);
  }

  throw invalid("a name");
}

function parseAtAndFacing(input: unknown): {
  readonly at: FloorPoint;
  readonly facing: Facing;
} {
  if (
    typeof input === "object" &&
    input !== null &&
    "at" in input &&
    "facing" in input
  ) {
    return { at: parseFloorPoint(input.at), facing: parseFinite(input.facing) };
  }

  throw invalid("{ at, facing }");
}

function parseIdOf(input: unknown): VisitorId {
  if (typeof input === "object" && input !== null && "id" in input) {
    return parseFinite(input.id);
  }

  throw invalid("an id");
}

function parseFloorPoint(input: unknown): FloorPoint {
  if (
    typeof input === "object" &&
    input !== null &&
    "x" in input &&
    "z" in input
  ) {
    return { x: parseFinite(input.x), z: parseFinite(input.z) };
  }

  throw invalid("{ x, z }");
}

function parseFinite(input: unknown): number {
  if (typeof input === "number" && Number.isFinite(input)) {
    return input;
  }

  throw invalid("a finite number");
}

function invalid(expected: string): Error {
  return new Error(`Invalid home message: expected ${expected}`);
}
