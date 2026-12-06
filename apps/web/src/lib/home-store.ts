import { characterModelState, type SelfFrame } from "@no-blank/room-scene";
import type { ClientMessage, Occupant } from "@no-blank/shared";
import { useSyncExternalStore } from "react";

import { playCurtain } from "./dim-curtain";
import { type Entry, type EntryEvent, INITIAL_ENTRY, stepEntry } from "./entry";
import {
  connectToHome,
  type HomeConnection,
  type HomeEvent,
} from "./home-connection";
import { rememberName } from "./last-name";
import { type MovedPace, paceMoved, startMovedPace } from "./moved-pace";
import {
  changesOccupants,
  updateOccupants,
  visitorSeatsTaken,
} from "./occupants";
import {
  changesSpeechBubbles,
  NO_SPEECH_BUBBLES,
  type SpeechBubbles,
  updateSpeechBubbles,
} from "./speech-bubbles";
import { prefersReducedMotion } from "./use-prefers-reduced-motion";

export interface HomeEntry {
  readonly entry: Entry;
  /** 나가기 연출이 시작할 자기 캐릭터의 마지막 모습입니다. 3인칭 화면 없이 나가면 null 입니다. */
  readonly exitFrom: SelfFrame | null;
  /** 연출이 시작되기 직전의 단계입니다. */
  readonly beforeShow: Entry["stage"] | null;
}

const NOBODY: readonly Occupant[] = [];

const SHOW_ENDED: EntryEvent = { kind: "showEnded" };

const FIRST_HOME_ENTRY: HomeEntry = {
  entry: INITIAL_ENTRY,
  exitFrom: null,
  beforeShow: null,
};

let homeEntry = FIRST_HOME_ENTRY;
let lastFrame: SelfFrame | null = null;
let pace: MovedPace | null = null;
let occupants = NOBODY;
let bubbles = NO_SPEECH_BUBBLES;
let connection: HomeConnection | null = null;
const listeners = new Set<() => void>();

export function subscribeToHome(onChange: () => void): () => void {
  listeners.add(onChange);

  if (listeners.size === 1) {
    openHome();
  }

  return () => {
    listeners.delete(onChange);

    if (listeners.size === 0) {
      closeHome();
    }
  };
}

export function useHomeEntry(): HomeEntry {
  return useSyncExternalStore(
    subscribeToHome,
    entrySnapshot,
    () => FIRST_HOME_ENTRY,
  );
}

export function useOccupants(): readonly Occupant[] {
  return useSyncExternalStore(subscribeToHome, occupantsSnapshot, () => NOBODY);
}

export function useVisitorSeatsTaken(): number {
  return useSyncExternalStore(subscribeToHome, visitorSeatsSnapshot, () => 0);
}

export function useSpeechBubbles(): SpeechBubbles {
  return useSyncExternalStore(
    subscribeToHome,
    speechBubblesSnapshot,
    () => NO_SPEECH_BUBBLES,
  );
}

export function entrySnapshot(): HomeEntry {
  return homeEntry;
}

export function occupantsSnapshot(): readonly Occupant[] {
  return occupants;
}

export function visitorSeatsSnapshot(): number {
  return visitorSeatsTaken(occupants);
}

export function speechBubblesSnapshot(): SpeechBubbles {
  return bubbles;
}

export function dispatchEntry(event: EntryEvent): void {
  const curtained = stepHome(event);

  notify();

  if (curtained) {
    playCurtain(endShow);
  }
}

export function trackSelf(frame: SelfFrame): void {
  const { stage } = homeEntry.entry;

  lastFrame = frame;

  if (stage.kind !== "inside") {
    return;
  }

  const paced = paceMoved(
    pace ?? startMovedPace(stage.start),
    frame.stance,
    performance.now() / 1000,
  );

  pace = paced.pace;

  if (paced.send !== null) {
    const { at, facing } = paced.send;

    connection?.send({ kind: "moved", at, facing });
  }
}

export function say(text: string): void {
  if (homeEntry.entry.stage.kind === "inside") {
    connection?.send({ kind: "say", text });
  }
}

function openHome(): void {
  connection = connectToHome(receive);

  if (document.visibilityState === "hidden") {
    dispatchEntry({ kind: "tabHidden" });
  }

  window.addEventListener("pointermove", noticeActivity);
  window.addEventListener("keydown", noticeActivity);
  document.addEventListener("visibilitychange", noticeVisibility);

  if (dimShowing()) {
    playCurtain(endShow);
  }
}

function closeHome(): void {
  window.removeEventListener("pointermove", noticeActivity);
  window.removeEventListener("keydown", noticeActivity);
  document.removeEventListener("visibilitychange", noticeVisibility);
  connection?.close();
  connection = null;
}

function noticeActivity(): void {
  connection?.noticeActivity();
}

function noticeVisibility(): void {
  const shown = document.visibilityState === "visible";

  if (shown) {
    noticeActivity();
  }

  dispatchEntry({ kind: shown ? "tabShown" : "tabHidden" });
}

function receive(event: HomeEvent): void {
  if (changesOccupants(event)) {
    occupants = updateOccupants(occupants, event);
  }

  if (changesSpeechBubbles(event)) {
    bubbles = updateSpeechBubbles(bubbles, { event, now: performance.now() });
  }

  const curtained = stepHome(event);

  notify();

  if (curtained) {
    playCurtain(endShow);
  }
}

function stepHome(event: EntryEvent): boolean {
  const before = homeEntry.entry;
  const { entry: after, send } = stepEntry(
    before,
    event,
    characterModelState(),
  );
  const entered = after.stage.kind !== before.stage.kind;

  if (entered && after.stage.kind === "arriving") {
    lastFrame = null;
    pace = null;
  }

  if (!sameEntry(before, after)) {
    homeEntry = nextHomeEntry(homeEntry, after, entered);
  }

  sendAll(send);

  return entered && dimShowing();
}

function nextHomeEntry(
  { entry: before, exitFrom, beforeShow }: HomeEntry,
  after: Entry,
  entered: boolean,
): HomeEntry {
  return {
    entry: after,
    exitFrom: entered && after.stage.kind === "leaving" ? lastFrame : exitFrom,
    beforeShow:
      isShow(after.stage) && !isShow(before.stage) ? before.stage : beforeShow,
  };
}

function sendAll(messages: readonly ClientMessage[]): void {
  for (const message of messages) {
    connection?.send(message);

    if (message.kind === "enter") {
      rememberName(message.name);
    }
  }
}

function dimShowing(): boolean {
  const { entry, exitFrom } = homeEntry;

  return (
    isShow(entry.stage) &&
    (prefersReducedMotion() ||
      (entry.stage.kind === "leaving" && exitFrom === null))
  );
}

function endShow(): void {
  dispatchEntry(SHOW_ENDED);
}

function sameEntry(a: Entry, b: Entry): boolean {
  return (
    a.stage === b.stage &&
    a.link === b.link &&
    a.asOwner === b.asOwner &&
    a.hidden === b.hidden &&
    a.roomFailed === b.roomFailed
  );
}

export function isShow(stage: Entry["stage"]): boolean {
  return stage.kind === "arriving" || stage.kind === "leaving";
}

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}
