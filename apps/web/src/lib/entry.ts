import type { Stance } from "@no-blank/room-rules";
import type { CharacterModelState } from "@no-blank/room-scene";
import {
  type ClientMessage,
  LONGEST_NAME,
  type NameProblem,
  nameProblem,
  type OccupantId,
  parseName,
  VISITOR_SEATS,
} from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

type Link = "connecting" | "linked" | "stopped";

type ExitReason = "disconnected" | "away" | "elsewhere";

type Stage =
  | { readonly kind: "watching"; readonly notice: ExitReason | null }
  | { readonly kind: "naming" }
  | { readonly kind: "entering"; readonly start: Stance }
  | {
      readonly kind: "arriving";
      readonly id: OccupantId;
      readonly start: Stance;
    }
  | { readonly kind: "inside"; readonly id: OccupantId; readonly start: Stance }
  | { readonly kind: "leaving"; readonly notice: ExitReason | null };

type Entering = Extract<Stage, { kind: "entering" }>;
type Seated = Extract<Stage, { kind: "arriving" | "inside" }>;
type Leaving = Extract<Stage, { kind: "leaving" }>;

export interface Entry {
  readonly link: Link;
  readonly asOwner: boolean;
  readonly hidden: boolean;
  readonly roomFailed: boolean;
  readonly stage: Stage;
}

export type EntryEvent =
  | HomeEvent
  | { readonly kind: "open"; readonly start: Stance }
  | { readonly kind: "close" }
  | { readonly kind: "exit" }
  | { readonly kind: "roomFailed" }
  | { readonly kind: "tabHidden" }
  | { readonly kind: "tabShown" }
  | { readonly kind: "showEnded" }
  | { readonly kind: "submit"; readonly typed: string; readonly start: Stance };

export type Door =
  | "connecting"
  | "stopped"
  | "full"
  | "entering"
  | "loading"
  | "unavailable"
  | "undrawable"
  | "open";

export interface Headcount {
  readonly visitors: number;
  readonly seats: number;
}

interface Hint {
  readonly text: string;
  readonly bad: boolean;
}

interface Stepped {
  readonly entry: Entry;
  readonly send: readonly ClientMessage[];
}

export const INITIAL_ENTRY: Entry = {
  link: "connecting",
  asOwner: false,
  hidden: false,
  roomFailed: false,
  stage: { kind: "watching", notice: null },
};

export function stepEntry(
  entry: Entry,
  event: EntryEvent,
  modelState: CharacterModelState,
): Stepped {
  const { stage } = entry;
  const next = {
    ...entry,
    link: linkAfter(entry.link, event),
    asOwner: event.kind === "welcome" ? event.asOwner : entry.asOwner,
    hidden: hiddenAfter(entry.hidden, event),
    roomFailed: entry.roomFailed || event.kind === "roomFailed",
  };
  const ready = readyToEnter(next, modelState);

  switch (stage.kind) {
    case "watching":
      return fromWatching(next, event, ready);
    case "naming":
      return fromNaming(next, event, ready);
    case "entering":
      return fromEntering(next, stage, event);
    case "arriving":
    case "inside":
      return fromSeated(next, stage, event);
    case "leaving":
      return fromLeaving(next, stage, event);
  }
}

export function isShow(stage: Entry["stage"]): boolean {
  return stage.kind === "arriving" || stage.kind === "leaving";
}

export function sameEntry(a: Entry, b: Entry): boolean {
  const others = new Map<string, unknown>(Object.entries(b));

  return Object.entries(a).every(([key, value]) =>
    Object.is(value, others.get(key)),
  );
}

export function doorOf(
  entry: Entry,
  seatsTaken: number,
  modelState: CharacterModelState,
): Door {
  if (entry.stage.kind === "entering") {
    return "entering";
  }

  if (entry.roomFailed) {
    return "undrawable";
  }

  if (modelState === "failed") {
    return "unavailable";
  }

  if (entry.link !== "linked") {
    return entry.link;
  }

  if (modelState === "loading") {
    return "loading";
  }

  return seatsTaken >= VISITOR_SEATS && !entry.asOwner ? "full" : "open";
}

export function headcountOf(
  entry: Entry,
  seatsTaken: number,
): Headcount | null {
  return entry.link === "linked"
    ? { visitors: seatsTaken, seats: VISITOR_SEATS }
    : null;
}

const PROBLEM_TEXT: Record<NameProblem, string> = {
  empty: "이름을 적어 주세요",
  tooLong: `${LONGEST_NAME}자까지 적을 수 있습니다`,
  invisible: "보이지 않는 글자는 쓸 수 없습니다",
};

const LOCKED_DOOR_TEXT: Partial<Record<Door, string>> = {
  connecting: "연결이 끊겨 다시 연결하고 있습니다",
  stopped: "연결이 끊겼습니다",
  full: "남은 자리가 없습니다",
  unavailable: "캐릭터를 불러오지 못했습니다",
  undrawable: "이 브라우저에서는 방을 그릴 수 없습니다",
};

export function namingHint(door: Door, typed: string): Hint {
  if (door === "entering") {
    return { text: "잠시만 기다려 주세요", bad: false };
  }

  const locked = LOCKED_DOOR_TEXT[door];

  if (locked !== undefined) {
    return { text: locked, bad: true };
  }

  const problem = nameProblem(typed);

  if (problem !== null) {
    return { text: PROBLEM_TEXT[problem], bad: true };
  }

  return { text: "Enter로 입장 · Esc로 닫기", bad: false };
}

const NOTICE_TEXT: Record<ExitReason, string> = {
  disconnected: "연결이 끊겨 방에서 나왔습니다",
  away: "자리를 10분 넘게 비워 방에서 나왔습니다",
  elsewhere: "다른 곳에서 입장해서 방에서 나왔습니다",
};

export function leftNotice(entry: Entry): string | null {
  const { stage } = entry;

  return stage.kind === "watching" && stage.notice !== null
    ? NOTICE_TEXT[stage.notice]
    : null;
}

const LINK_AFTER: Partial<Record<EntryEvent["kind"], Link>> = {
  welcome: "linked",
  disconnected: "connecting",
  resumedRetrying: "connecting",
  stoppedRetrying: "stopped",
};

function linkAfter(link: Link, event: EntryEvent): Link {
  return LINK_AFTER[event.kind] ?? link;
}

function hiddenAfter(hidden: boolean, event: EntryEvent): boolean {
  if (event.kind === "tabHidden" || event.kind === "tabShown") {
    return event.kind === "tabHidden";
  }

  return hidden;
}

function fromWatching(
  entry: Entry,
  event: EntryEvent,
  ready: boolean,
): Stepped {
  if (event.kind !== "open") {
    return stay(entry);
  }

  return entry.asOwner
    ? enterAsOwner(entry, event.start, ready)
    : stay({ ...entry, stage: { kind: "naming" } });
}

function fromNaming(entry: Entry, event: EntryEvent, ready: boolean): Stepped {
  if (event.kind === "close") {
    return stay({ ...entry, stage: { kind: "watching", notice: null } });
  }

  if (event.kind === "open" && entry.asOwner) {
    return enterAsOwner(entry, event.start, ready);
  }

  if (event.kind !== "submit" || !ready || nameProblem(event.typed) !== null) {
    return stay(entry);
  }

  const { at, facing } = event.start;

  return startEntering(entry, event.start, {
    kind: "enter",
    name: parseName(event.typed),
    at,
    facing,
  });
}

function enterAsOwner(entry: Entry, start: Stance, ready: boolean): Stepped {
  if (!ready) {
    return stay(entry);
  }

  return startEntering(entry, start, {
    kind: "enterAsOwner",
    at: start.at,
    facing: start.facing,
  });
}

function readyToEnter(entry: Entry, modelState: CharacterModelState): boolean {
  return (
    entry.link === "linked" && modelState === "loaded" && !entry.roomFailed
  );
}

function startEntering(
  entry: Entry,
  start: Stance,
  message: ClientMessage,
): Stepped {
  return {
    entry: { ...entry, stage: { kind: "entering", start } },
    send: [message],
  };
}

function fromEntering(
  entry: Entry,
  { start }: Entering,
  event: EntryEvent,
): Stepped {
  if (event.kind === "entryRefused" || event.kind === "disconnected") {
    return stay({
      ...entry,
      stage: entry.asOwner
        ? { kind: "watching", notice: null }
        : { kind: "naming" },
    });
  }

  if (event.kind !== "entered") {
    return stay(entry);
  }

  return {
    entry: { ...entry, stage: { kind: "arriving", id: event.id, start } },
    send: entry.hidden ? [{ kind: "wentAway" }] : [],
  };
}

function fromSeated(entry: Entry, seated: Seated, event: EntryEvent): Stepped {
  if (event.kind === "showEnded") {
    return stay({ ...entry, stage: { ...seated, kind: "inside" } });
  }

  if (event.kind === "exit") {
    return {
      entry: { ...entry, stage: { kind: "leaving", notice: null } },
      send: [{ kind: "leave" }],
    };
  }

  if (event.kind === "disconnected") {
    return stay(sentOut(entry, "disconnected"));
  }

  if (event.kind === "occupantLeft" && event.id === seated.id) {
    return stay(sentOut(entry, "away"));
  }

  if (event.kind === "enteredElsewhere") {
    return stay(sentOut(entry, "elsewhere"));
  }

  if (event.kind === "tabHidden") {
    return { entry, send: [{ kind: "wentAway" }] };
  }

  if (event.kind === "tabShown") {
    return { entry, send: [{ kind: "cameBack" }] };
  }

  return stay(entry);
}

function sentOut(entry: Entry, reason: ExitReason): Entry {
  return {
    ...entry,
    stage: { kind: entry.hidden ? "watching" : "leaving", notice: reason },
  };
}

function fromLeaving(
  entry: Entry,
  { notice }: Leaving,
  event: EntryEvent,
): Stepped {
  if (event.kind === "showEnded") {
    return stay({ ...entry, stage: { kind: "watching", notice } });
  }

  return stay(entry);
}

function stay(entry: Entry): Stepped {
  return { entry, send: [] };
}
