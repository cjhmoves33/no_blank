import type { Stance } from "@no-blank/room-rules";
import {
  type ClientMessage,
  LONGEST_NAME,
  type NameProblem,
  nameProblem,
  parseName,
  VISITOR_SEATS,
  type VisitorId,
} from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

type Link = "connecting" | "linked" | "stopped";

/** 스스로 누르지 않은 나가기의 이유입니다. */
type ExitReason = "disconnected" | "away";

type Stage =
  | { readonly kind: "watching"; readonly notice: ExitReason | null }
  | { readonly kind: "naming" }
  | { readonly kind: "entering"; readonly start: Stance }
  /** 입장 연출 중입니다. 동작 줄이기를 켠 사람에게는 어두워짐 전환 중입니다. */
  | {
      readonly kind: "arriving";
      readonly id: VisitorId;
      readonly start: Stance;
    }
  | { readonly kind: "inside"; readonly id: VisitorId; readonly start: Stance }
  /** 나가기 연출 중입니다. 동작 줄이기를 켠 사람에게는 어두워짐 전환 중입니다. */
  | { readonly kind: "leaving"; readonly notice: ExitReason | null };

type Entering = Extract<Stage, { kind: "entering" }>;
type Seated = Extract<Stage, { kind: "arriving" | "inside" }>;
type Leaving = Extract<Stage, { kind: "leaving" }>;

export interface Entry {
  readonly link: Link;
  readonly hidden: boolean;
  /** 캐릭터 모델을 불러오지 못했으면 새로 고칠 때까지 입장할 수 없습니다. */
  readonly characterLoadFailed: boolean;
  readonly stage: Stage;
}

export type EntryEvent =
  | HomeEvent
  | { readonly kind: "open" }
  | { readonly kind: "close" }
  | { readonly kind: "exit" }
  | { readonly kind: "characterLoadFailed" }
  | { readonly kind: "tabHidden" }
  | { readonly kind: "tabShown" }
  /** 입장 연출이나 나가기 연출, 또는 그 대신 보여 준 어두워짐 전환이 끝났습니다. */
  | { readonly kind: "showEnded" }
  | { readonly kind: "submit"; readonly typed: string; readonly start: Stance };

export type Door =
  "connecting" | "stopped" | "full" | "entering" | "unavailable" | "open";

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
  hidden: false,
  characterLoadFailed: false,
  stage: { kind: "watching", notice: null },
};

export function stepEntry(entry: Entry, event: EntryEvent): Stepped {
  const { stage } = entry;
  const next = {
    ...entry,
    link: linkAfter(entry.link, event),
    hidden: hiddenAfter(entry.hidden, event),
    characterLoadFailed:
      entry.characterLoadFailed || event.kind === "characterLoadFailed",
  };

  switch (stage.kind) {
    case "watching":
      return fromWatching(next, event);
    case "naming":
      return fromNaming(next, event);
    case "entering":
      return fromEntering(next, stage, event);
    case "arriving":
    case "inside":
      return fromSeated(next, stage, event);
    case "leaving":
      return fromLeaving(next, stage, event);
  }
}

/** 입장하기 버튼의 상태입니다. seatsTaken 은 지금 홈 안에 있는 사람 수입니다. */
export function doorOf(entry: Entry, seatsTaken: number): Door {
  if (entry.stage.kind === "entering") {
    return "entering";
  }

  if (entry.characterLoadFailed) {
    return "unavailable";
  }

  if (entry.link !== "linked") {
    return entry.link;
  }

  return seatsTaken >= VISITOR_SEATS ? "full" : "open";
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
};

/** 이름 창의 입장 버튼 아래 안내 한 줄입니다. */
export function namingHint(door: Door, typed: string): Hint {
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
  disconnected: "연결이 끊겨 홈에서 나왔습니다",
  away: "자리를 10분 넘게 비워 홈에서 나왔습니다",
};

/** 스스로 누르지 않고 나왔을 때 카드 아래에 띄우는 안내입니다. */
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

function fromWatching(entry: Entry, event: EntryEvent): Stepped {
  if (event.kind === "open") {
    return stay({ ...entry, stage: { kind: "naming" } });
  }

  return stay(entry);
}

function fromNaming(entry: Entry, event: EntryEvent): Stepped {
  if (event.kind === "close") {
    return stay({ ...entry, stage: { kind: "watching", notice: null } });
  }

  if (
    event.kind !== "submit" ||
    entry.link !== "linked" ||
    entry.characterLoadFailed ||
    nameProblem(event.typed) !== null
  ) {
    return stay(entry);
  }

  const { typed, start } = event;

  return {
    entry: { ...entry, stage: { kind: "entering", start } },
    send: [
      {
        kind: "enter",
        name: parseName(typed),
        at: start.at,
        facing: start.facing,
      },
    ],
  };
}

function fromEntering(
  entry: Entry,
  { start }: Entering,
  event: EntryEvent,
): Stepped {
  if (event.kind === "entryRefused" || event.kind === "disconnected") {
    return stay({ ...entry, stage: { kind: "naming" } });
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

  if (event.kind === "visitorLeft" && event.id === seated.id) {
    return stay(sentOut(entry, "away"));
  }

  if (event.kind === "tabHidden") {
    return { entry, send: [{ kind: "wentAway" }] };
  }

  if (event.kind === "tabShown") {
    return { entry, send: [{ kind: "cameBack" }] };
  }

  return stay(entry);
}

/** 탭이 가려져 있으면 나가기 연출 없이 바로 관중으로 돌아갑니다. */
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
