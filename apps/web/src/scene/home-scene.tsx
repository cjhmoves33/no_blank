"use client";

import { buildRoom, DEFAULT_ROOM } from "@no-blank/room-rules";
import {
  DioramaCamera,
  EntryFlight,
  ExitFlight,
  type NameTagPlace,
  OtherCharacters,
  PreloadCharacter,
  Room,
  RoomCanvas,
  type ScreenPoint,
  type SelfFrame,
  SelfStill,
  startStance,
  ThirdPersonWalk,
  useCharacterModelState,
} from "@no-blank/room-scene";
import type { OccupantId } from "@no-blank/shared";
import { type ReactNode, type Ref, useRef, useState } from "react";

import {
  type Door,
  doorOf,
  type Entry,
  type EntryEvent,
  type Headcount,
  headcountOf,
  leftNotice,
} from "@/lib/entry";
import {
  dispatchEntry,
  isShow,
  occupantsSnapshot,
  say,
  trackSelf,
  useHomeEntry,
  useOccupants,
  useSpeechBubbles,
  useVisitorSeatsTaken,
} from "@/lib/home-store";
import { lastName } from "@/lib/last-name";
import { OWNER_PROFILE } from "@/lib/owner-profile";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

import { AboveHeads, type AboveHeadsHandle } from "./above-heads";
import { AccountCorner } from "./account-corner";
import { DimCurtain } from "./dim-curtain";
import { InsideControls } from "./inside-controls";
import { NameWindow } from "./name-window";
import { OutsidePanel } from "./outside-panel";
import { ProblemNotice } from "./problem-notice";
import { ReportRoomError } from "./report-room-error";

const ROOM = buildRoom(DEFAULT_ROOM);

const SHOW_ENDED: EntryEvent = { kind: "showEnded" };

export function HomeScene() {
  const reducedMotion = usePrefersReducedMotion();
  const { entry, exitFrom, beforeShow } = useHomeEntry();
  const seatsTaken = useVisitorSeatsTaken();
  const modelState = useCharacterModelState();
  const aboveHeads = useRef<AboveHeadsHandle>(null);
  const charactersFailed = modelState === "failed";
  const { stage } = entry;
  const dims = reducedMotion || (stage.kind === "leaving" && exitFrom === null);
  const showing = isShow(stage);
  // 어두워짐 전환은 가장 어두울 때 화면을 바꾸므로, 그때까지는 조작부도 연출 직전의 단계를 보여 줍니다.
  const controlsEntry =
    showing && dims && beforeShow !== null
      ? { ...entry, stage: beforeShow }
      : entry;
  const door = doorOf(controlsEntry, seatsTaken, modelState);
  const headcount = headcountOf(controlsEntry, seatsTaken);

  return (
    <div className="fixed inset-0">
      <ReportRoomError
        onFailed={() => {
          dispatchEntry({ kind: "roomFailed" });
        }}
      >
        <RoomCanvas room={ROOM}>
          <Room room={ROOM} />
          <PreloadCharacter />
          <SelfView
            stage={stage}
            dims={dims}
            tilts={!reducedMotion}
            exitFrom={exitFrom}
            onFrame={trackSelf}
            onAboveHead={(point) => {
              aboveHeads.current?.placeSelfBubble(point);
            }}
            onEnd={() => {
              dispatchEntry(SHOW_ENDED);
            }}
          />
          <HomeOccupants
            onNameTags={(places) => {
              aboveHeads.current?.place(places);
            }}
          />
        </RoomCanvas>
      </ReportRoomError>
      {charactersFailed ? null : (
        <HomeAboveHeads
          ref={aboveHeads}
          self={stage.kind === "inside" ? stage.id : null}
        />
      )}
      <StageControls
        entry={controlsEntry}
        door={door}
        headcount={headcount}
        notices={
          <>
            {entry.roomFailed ? (
              <ProblemNotice>
                이 브라우저에서는 방을 그릴 수 없습니다.
              </ProblemNotice>
            ) : null}
            {charactersFailed ? (
              <ProblemNotice>
                캐릭터를 불러오지 못했습니다.
                <button
                  type="button"
                  className="rounded-full bg-[#b38cf0] px-3 py-1 text-xs font-bold text-white"
                  onClick={() => {
                    window.location.reload();
                  }}
                >
                  새로 고침
                </button>
              </ProblemNotice>
            ) : null}
          </>
        }
        onSay={sayWhileInside(stage)}
      />
      <AccountCorner />
      <DimCurtain />
    </div>
  );
}

interface StageControlsProps {
  readonly entry: Entry;
  readonly door: Door;
  readonly headcount: Headcount | null;
  readonly notices: ReactNode;
  readonly onSay: ((text: string) => void) | null;
}

function StageControls({
  entry,
  door,
  headcount,
  notices,
  onSay,
}: StageControlsProps) {
  const [typed, setTyped] = useState("");
  const { stage } = entry;

  return (
    <>
      {stage.kind === "watching" ||
      stage.kind === "naming" ||
      stage.kind === "entering" ? (
        <OutsidePanel
          profile={OWNER_PROFILE}
          door={door}
          headcount={headcount}
          notice={leftNotice(entry)}
          onOpen={() => {
            if (stage.kind === "watching") {
              setTyped(lastName());
            }

            dispatchEntry({
              kind: "open",
              start: startStance(
                ROOM,
                occupantsSnapshot().map(({ at }) => at),
              ),
            });
          }}
        />
      ) : null}
      {/* 이름 창이 문제 안내를 가리지 않게, 화면 위 가운데에서 안내 아래로 쌓습니다. */}
      <div className="fixed top-5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2.5">
        {notices}
        {!entry.asOwner &&
        (stage.kind === "naming" || stage.kind === "entering") ? (
          <NameWindow
            door={door}
            typed={typed}
            onType={setTyped}
            onSubmit={() => {
              if (door === "open") {
                dispatchEntry({
                  kind: "submit",
                  typed,
                  start: startStance(
                    ROOM,
                    occupantsSnapshot().map(({ at }) => at),
                  ),
                });
              }
            }}
            onClose={() => {
              dispatchEntry({ kind: "close" });
            }}
          />
        ) : null}
      </div>
      {stage.kind === "inside" ? (
        <InsideControls
          onExit={() => {
            dispatchEntry({ kind: "exit" });
          }}
          onSay={onSay}
        />
      ) : null}
    </>
  );
}

interface SelfViewProps {
  readonly stage: Entry["stage"];
  readonly dims: boolean;
  readonly tilts: boolean;
  readonly exitFrom: SelfFrame | null;
  readonly onFrame: (frame: SelfFrame) => void;
  readonly onAboveHead: (point: ScreenPoint | null) => void;
  readonly onEnd: () => void;
}

function SelfView({
  stage,
  dims,
  tilts,
  exitFrom,
  onFrame,
  onAboveHead,
  onEnd,
}: SelfViewProps) {
  switch (stage.kind) {
    case "watching":
    case "naming":
    case "entering":
      return <DioramaCamera room={ROOM} tilts={tilts} />;
    case "arriving":
      return dims ? (
        <DioramaCamera room={ROOM} tilts={tilts} />
      ) : (
        <EntryFlight
          room={ROOM}
          start={stage.start}
          onFrame={onFrame}
          onEnd={onEnd}
        />
      );
    case "inside":
      return (
        <ThirdPersonWalk
          room={ROOM}
          start={stage.start}
          onFrame={onFrame}
          onAboveHead={onAboveHead}
        />
      );
    case "leaving":
      if (exitFrom === null) {
        return <DioramaCamera room={ROOM} tilts={tilts} />;
      }

      return dims ? (
        <SelfStill frame={exitFrom} />
      ) : (
        <ExitFlight room={ROOM} from={exitFrom} onEnd={onEnd} />
      );
  }
}

function sayWhileInside(
  stage: Entry["stage"],
): ((text: string) => void) | null {
  return stage.kind === "inside" ? say : null;
}

interface HomeOccupantsProps {
  readonly onNameTags: (places: readonly NameTagPlace[]) => void;
}

function HomeOccupants({ onNameTags }: HomeOccupantsProps) {
  const occupants = useOccupants();

  return <OtherCharacters characters={occupants} onNameTags={onNameTags} />;
}

interface HomeAboveHeadsProps {
  readonly ref: Ref<AboveHeadsHandle>;
  readonly self: OccupantId | null;
}

function HomeAboveHeads({ ref, self }: HomeAboveHeadsProps) {
  const occupants = useOccupants();
  const bubbles = useSpeechBubbles();

  return (
    <AboveHeads ref={ref} occupants={occupants} self={self} bubbles={bubbles} />
  );
}
