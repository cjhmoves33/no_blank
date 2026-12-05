/** 방 바닥 위의 점입니다. 미터이며, 원점은 뒤쪽 두 벽이 만나는 모서리입니다. */
export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}

/** 캐릭터가 바라보는 방향입니다. y축 회전 라디안이며, 0이면 +z 를 보고 커질수록 +x 쪽으로 돕니다(three 의 rotation.y 와 같습니다). */
export type Facing = number;

/** 입장할 때마다 서버가 새로 주는 번호입니다. 나갔다가 다시 입장하면 새 번호를 받습니다. */
export type OccupantId = number;

export const VISITOR_SEATS = 4;

export interface Occupant {
  readonly id: OccupantId;
  readonly name: string;
  readonly at: FloorPoint;
  readonly facing: Facing;
  readonly away: boolean;
  readonly owner: boolean;
}

export type ClientMessage =
  | {
      readonly kind: "enter";
      readonly name: string;
      /** 웹이 시작 칸에서 정한, 캐릭터가 나타날 위치입니다. */
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | {
      readonly kind: "enterAsOwner";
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
  | { readonly kind: "cameBack" }
  | { readonly kind: "say"; readonly text: string };

export type ServerMessage =
  | {
      readonly kind: "welcome";
      readonly occupants: readonly Occupant[];
      readonly asOwner: boolean;
    }
  | { readonly kind: "entered"; readonly id: OccupantId }
  | { readonly kind: "entryRefused" }
  | {
      readonly kind: "occupantArrived";
      readonly id: OccupantId;
      readonly name: string;
      readonly at: FloorPoint;
      readonly facing: Facing;
      readonly owner: boolean;
    }
  | { readonly kind: "enteredElsewhere" }
  | { readonly kind: "occupantLeft"; readonly id: OccupantId }
  | {
      readonly kind: "moved";
      readonly id: OccupantId;
      readonly at: FloorPoint;
      readonly facing: Facing;
    }
  | { readonly kind: "wentAway"; readonly id: OccupantId }
  | { readonly kind: "cameBack"; readonly id: OccupantId }
  | { readonly kind: "said"; readonly id: OccupantId; readonly text: string };

/** 네트워크로 받은 값을 ClientMessage 로 검증합니다. 수는 유한해야 하고, 알 수 없는 필드는 버립니다. */
export function parseClientMessage(input: unknown): ClientMessage {
  switch (kindOf(input)) {
    case "enter":
      return {
        kind: "enter",
        name: parseNameOf(input),
        ...parseAtAndFacing(input),
      };
    case "enterAsOwner":
      return { kind: "enterAsOwner", ...parseAtAndFacing(input) };
    case "leave":
      return { kind: "leave" };
    case "moved":
      return { kind: "moved", ...parseAtAndFacing(input) };
    case "wentAway":
      return { kind: "wentAway" };
    case "cameBack":
      return { kind: "cameBack" };
    case "say":
      return { kind: "say", text: parseTextOf(input) };
  }

  throw invalid("a ClientMessage");
}

/** 서버가 보낸 값을 ServerMessage 로 검증합니다. 수는 유한해야 하고, 알 수 없는 필드는 버립니다. */
export function parseServerMessage(input: unknown): ServerMessage {
  const kind = kindOf(input);

  switch (kind) {
    case "welcome":
      return parseWelcome(input);
    case "entryRefused":
    case "enteredElsewhere":
      return { kind };
  }

  return parseOccupantMessage(kind, input);
}

function parseOccupantMessage(kind: unknown, input: unknown): ServerMessage {
  switch (kind) {
    case "occupantArrived":
      return { kind, ...parseArrival(input) };
    case "entered":
    case "occupantLeft":
    case "wentAway":
    case "cameBack":
      return { kind, id: parseIdOf(input) };
    case "moved":
      return { kind, id: parseIdOf(input), ...parseAtAndFacing(input) };
    case "said":
      return { kind, id: parseIdOf(input), text: parseTextOf(input) };
  }

  throw invalid("a ServerMessage");
}

export const LONGEST_NAME = 12;

// 이모지는 ZWJ, 변형 선택자, 태그 문자처럼 그 자체로는 보이지 않는 글자를 이어 붙여 만들므로, 이모지를 뺀 나머지만 검사합니다.
const EMOJI = /\p{RGI_Emoji}/gv;
// 점자 빈칸(U+2800)은 기호로 분류되고 Default_Ignorable_Code_Point 도 아니지만 화면에 아무것도 그리지 않습니다.
const INVISIBLE =
  /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u;
const VISIBLE = /[\p{L}\p{N}\p{S}\p{P}]/u;

export type NameProblem = "empty" | "tooLong" | "invisible";

/** 입장할 때 쓸 수 없는 이름이면 그 이유를, 쓸 수 있으면 null 을 돌려줍니다. parseName 과 같은 규칙입니다. */
export function nameProblem(input: string): NameProblem | null {
  return textProblem(tidyText(input), LONGEST_NAME);
}

export function parseName(input: unknown): string {
  if (typeof input === "string" && nameProblem(input) === null) {
    return tidyText(input);
  }

  throw invalid(`a name of 1 to ${LONGEST_NAME} characters`);
}

export const LONGEST_SPEECH = 50;

/** 말풍선의 글은 이름과 같은 규칙으로 검사하므로, 문제의 종류도 같습니다. */
export type SpeechProblem = NameProblem;

/** 말할 수 없는 글이면 그 이유를, 말할 수 있으면 null 을 돌려줍니다. say 와 said 의 글과 같은 규칙입니다. */
export function speechProblem(input: string): SpeechProblem | null {
  return textProblem(tidyText(input), LONGEST_SPEECH);
}

/** speechProblem 이 LONGEST_SPEECH 와 견주는 글자 수입니다. */
export function speechLength(input: string): number {
  return countCharacters(tidyText(input));
}

function parseSpeech(input: unknown): string {
  if (typeof input === "string" && speechProblem(input) === null) {
    return tidyText(input);
  }

  throw invalid(`a text of 1 to ${LONGEST_SPEECH} characters`);
}

function textProblem(text: string, longest: number): NameProblem | null {
  if (text.length === 0) {
    return "empty";
  }

  if (countCharacters(text) > longest) {
    return "tooLong";
  }

  if (!VISIBLE.test(text) || INVISIBLE.test(text.replace(EMOJI, ""))) {
    return "invisible";
  }

  return null;
}

function tidyText(input: string): string {
  return input.normalize("NFC").trim();
}

function countCharacters(text: string): number {
  return [...text].length;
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
    "occupants" in input &&
    Array.isArray(input.occupants) &&
    "asOwner" in input &&
    typeof input.asOwner === "boolean"
  ) {
    return {
      kind: "welcome",
      occupants: input.occupants.map(parseOccupant),
      asOwner: input.asOwner,
    };
  }

  throw invalid("a welcome");
}

function parseOccupant(input: unknown): Occupant {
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

function parseArrival(input: unknown): Omit<Occupant, "away"> {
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

function parseTextOf(input: unknown): string {
  if (typeof input === "object" && input !== null && "text" in input) {
    return parseSpeech(input.text);
  }

  throw invalid("a text");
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

function parseIdOf(input: unknown): OccupantId {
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
