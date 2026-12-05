import { type OccupantId, speechLength } from "@no-blank/shared";

import type { HomeEvent } from "./home-connection";

const SHORTEST_MILLISECONDS = 4000;
const MILLISECONDS_PER_CHARACTER = 100;

export interface SpeechBubble {
  readonly text: string;
  /** performance.now() 와 같은 밀리초입니다. */
  readonly until: number;
}

export type SpeechBubbles = ReadonlyMap<OccupantId, SpeechBubble>;

export const NO_SPEECH_BUBBLES: SpeechBubbles = new Map();

export type SpeechBubblesEvent = Extract<
  HomeEvent,
  { kind: "said" | "occupantLeft" | "disconnected" }
>;

export interface SpeechBubblesChange {
  readonly event: SpeechBubblesEvent;
  readonly now: number;
}

const CHANGES_SPEECH_BUBBLES: Record<HomeEvent["kind"], boolean> = {
  said: true,
  occupantLeft: true,
  disconnected: true,
  welcome: false,
  occupantArrived: false,
  moved: false,
  wentAway: false,
  cameBack: false,
  entered: false,
  entryRefused: false,
  enteredElsewhere: false,
  stoppedRetrying: false,
  resumedRetrying: false,
};

export function changesSpeechBubbles(
  event: HomeEvent,
): event is SpeechBubblesEvent {
  return CHANGES_SPEECH_BUBBLES[event.kind];
}

export function updateSpeechBubbles(
  bubbles: SpeechBubbles,
  { event, now }: SpeechBubblesChange,
): SpeechBubbles {
  switch (event.kind) {
    case "said": {
      const changed = new Map(bubbles);

      changed.set(event.id, {
        text: event.text,
        until: now + showsFor(event.text),
      });

      return changed;
    }

    case "occupantLeft": {
      const changed = new Map(bubbles);

      changed.delete(event.id);

      return changed;
    }

    case "disconnected":
      return NO_SPEECH_BUBBLES;
  }
}

export function isShowing(
  { until }: Pick<SpeechBubble, "until">,
  now: number,
): boolean {
  return now < until;
}

function showsFor(text: string): number {
  return (
    SHORTEST_MILLISECONDS + MILLISECONDS_PER_CHARACTER * speechLength(text)
  );
}
