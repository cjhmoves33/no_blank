"use client";

import { buildRoom, DEFAULT_ROOM } from "@no-blank/room-rules";
import {
  DioramaCamera,
  EntryFlight,
  ExitFlight,
  OtherCharacters,
  PreloadCharacter,
  Room,
  RoomCanvas,
  type ScreenPoint,
  type SelfFrame,
  SelfStill,
  startStance,
  ThirdPersonWalk,
} from "@no-blank/room-scene";
import type { Occupant } from "@no-blank/shared";
import { catchError } from "next/error";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useReducer,
  useRef,
  useState,
} from "react";

import {
  type Door,
  doorOf,
  type Entry,
  type EntryEvent,
  type Headcount,
  headcountOf,
  INITIAL_ENTRY,
  leftNotice,
  stepEntry,
} from "@/lib/entry";
import { connectToHome, type HomeConnection } from "@/lib/home-connection";
import { lastName, rememberName } from "@/lib/last-name";
import { type MovedPace, paceMoved, startMovedPace } from "@/lib/moved-pace";
import {
  changesOccupants,
  updateOccupants,
  visitorSeatsTaken,
} from "@/lib/occupants";
import { OWNER_PROFILE } from "@/lib/owner-profile";
import {
  changesSpeechBubbles,
  NO_SPEECH_BUBBLES,
  type SpeechBubbles,
  updateSpeechBubbles,
} from "@/lib/speech-bubbles";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

import { AccountCorner } from "./account-corner";
import { DimCurtain, type DimCurtainHandle } from "./dim-curtain";
import { InsideControls } from "./inside-controls";
import { NameTags, type NameTagsHandle } from "./name-tags";
import { NameWindow } from "./name-window";
import { OutsidePanel } from "./outside-panel";
import { ProblemNotice } from "./problem-notice";

const ROOM = buildRoom(DEFAULT_ROOM);

const NOBODY: readonly Occupant[] = [];

const SHOW_ENDED: EntryEvent = { kind: "showEnded" };

const ReportRoomError = catchError(
  ({ onFailed }: { readonly onFailed: () => void }) => (
    <ReportFailure onFailed={onFailed} />
  ),
);

export function HomeScene() {
  const reducedMotion = usePrefersReducedMotion();
  const {
    occupants,
    bubbles,
    entry,
    exitFrom,
    beforeShow,
    dispatch,
    track,
    say,
  } = useHome();
  const nameTags = useRef<NameTagsHandle>(null);
  const curtain = useRef<DimCurtainHandle>(null);
  const [charactersFailed, setCharactersFailed] = useState(false);
  const { stage } = entry;
  const dims = reducedMotion || (stage.kind === "leaving" && exitFrom === null);
  const showing = isShow(stage);
  // 어두워짐 전환은 가장 어두울 때 화면을 바꾸므로, 그때까지는 조작부도 연출 직전의 단계를 보여 줍니다.
  const controlsEntry =
    showing && dims && beforeShow !== null
      ? { ...entry, stage: beforeShow }
      : entry;
  const seatsTaken = visitorSeatsTaken(occupants);
  const door = doorOf(controlsEntry, seatsTaken);
  const headcount = headcountOf(controlsEntry, seatsTaken);

  function noticeCharacterLoadFailed(): void {
    setCharactersFailed(true);
    dispatch({ kind: "characterLoadFailed" });
  }

  useEffect(() => {
    if (showing && dims) {
      curtain.current?.play(() => {
        dispatch(SHOW_ENDED);
      });
    }
  }, [showing, dims, stage.kind, dispatch]);

  return (
    <div className="fixed inset-0">
      <ReportRoomError
        onFailed={() => {
          dispatch({ kind: "roomFailed" });
        }}
      >
        <RoomCanvas room={ROOM}>
          <Room room={ROOM} />
          <PreloadCharacter
            onLoaded={() => {
              dispatch({ kind: "characterLoaded" });
            }}
            onLoadFailed={noticeCharacterLoadFailed}
          />
          <SelfView
            stage={stage}
            dims={dims}
            tilts={!reducedMotion}
            exitFrom={exitFrom}
            onFrame={track}
            onAboveHead={(point) => {
              nameTags.current?.placeSelf(point);
            }}
            onEnd={() => {
              dispatch(SHOW_ENDED);
            }}
          />
          <OtherCharacters
            characters={occupants}
            onNameTags={(places) => {
              nameTags.current?.place(places);
            }}
            onLoadFailed={noticeCharacterLoadFailed}
          />
        </RoomCanvas>
      </ReportRoomError>
      {charactersFailed ? null : (
        <NameTags
          ref={nameTags}
          occupants={occupants}
          self={stage.kind === "inside" ? stage.id : null}
          bubbles={bubbles}
        />
      )}
      <StageControls
        entry={controlsEntry}
        door={door}
        headcount={headcount}
        occupants={occupants}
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
        dispatch={dispatch}
        onSay={say}
      />
      <AccountCorner />
      <DimCurtain ref={curtain} />
    </div>
  );
}

function ReportFailure({ onFailed }: { readonly onFailed: () => void }) {
  const reportFailed = useEffectEvent(onFailed);

  useEffect(() => {
    reportFailed();
  }, []);

  return null;
}

interface StageControlsProps {
  readonly entry: Entry;
  readonly door: Door;
  readonly headcount: Headcount | null;
  readonly occupants: readonly Occupant[];
  readonly notices: ReactNode;
  readonly dispatch: (event: EntryEvent) => void;
  readonly onSay: ((text: string) => void) | null;
}

function StageControls({
  entry,
  door,
  headcount,
  occupants,
  notices,
  dispatch,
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

            dispatch({
              kind: "open",
              start: startStance(
                ROOM,
                occupants.map(({ at }) => at),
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
                dispatch({
                  kind: "submit",
                  typed,
                  start: startStance(
                    ROOM,
                    occupants.map(({ at }) => at),
                  ),
                });
              }
            }}
            onClose={() => {
              dispatch({ kind: "close" });
            }}
          />
        ) : null}
      </div>
      {stage.kind === "inside" ? (
        <InsideControls
          onExit={() => {
            dispatch({ kind: "exit" });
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

function isShow(stage: Entry["stage"]): boolean {
  return stage.kind === "arriving" || stage.kind === "leaving";
}

interface Home {
  readonly occupants: readonly Occupant[];
  readonly bubbles: SpeechBubbles;
  readonly entry: Entry;
  readonly exitFrom: SelfFrame | null;
  readonly beforeShow: Entry["stage"] | null;
  readonly dispatch: (event: EntryEvent) => void;
  readonly track: (frame: SelfFrame) => void;
  /** 방 안에 입장해 있을 때만 있습니다. */
  readonly say: ((text: string) => void) | null;
}

function useHome(): Home {
  const [occupants, receiveOccupants] = useReducer(updateOccupants, NOBODY);
  const [bubbles, receiveBubbles] = useReducer(
    updateSpeechBubbles,
    NO_SPEECH_BUBBLES,
  );
  const [entry, setEntry] = useState(INITIAL_ENTRY);
  const [exitFrom, setExitFrom] = useState<SelfFrame | null>(null);
  const [beforeShow, setBeforeShow] = useState<Entry["stage"] | null>(null);
  const current = useRef(INITIAL_ENTRY);
  const connection = useRef<HomeConnection | null>(null);
  const lastFrame = useRef<SelfFrame | null>(null);
  const pace = useRef<MovedPace | null>(null);

  const dispatch = useCallback((event: EntryEvent) => {
    const before = current.current.stage;
    const { entry: after, send } = stepEntry(current.current, event);

    current.current = after;

    if (isShow(after.stage) && !isShow(before)) {
      setBeforeShow(before);
    }

    if (after.stage.kind === "arriving" && before.kind !== "arriving") {
      lastFrame.current = null;
      pace.current = null;
    }

    if (after.stage.kind === "leaving" && before.kind !== "leaving") {
      setExitFrom(lastFrame.current);
    }

    setEntry(after);

    for (const message of send) {
      connection.current?.send(message);

      if (message.kind === "enter") {
        rememberName(message.name);
      }
    }
  }, []);

  const track = useCallback((frame: SelfFrame) => {
    const { stage } = current.current;

    lastFrame.current = frame;

    if (stage.kind !== "inside") {
      return;
    }

    const paced = paceMoved(
      pace.current ?? startMovedPace(stage.start),
      frame.stance,
      performance.now() / 1000,
    );

    pace.current = paced.pace;

    if (paced.send !== null) {
      const { at, facing } = paced.send;

      connection.current?.send({ kind: "moved", at, facing });
    }
  }, []);

  const say = useCallback((text: string) => {
    if (current.current.stage.kind === "inside") {
      connection.current?.send({ kind: "say", text });
    }
  }, []);

  useEffect(() => {
    const opened = connectToHome((event) => {
      if (changesOccupants(event)) {
        receiveOccupants(event);
      }

      if (changesSpeechBubbles(event)) {
        receiveBubbles({ event, now: performance.now() });
      }

      dispatch(event);
    });

    function noticeActivity(): void {
      opened.noticeActivity();
    }

    function noticeVisibility(): void {
      const shown = document.visibilityState === "visible";

      if (shown) {
        opened.noticeActivity();
      }

      dispatch({ kind: shown ? "tabShown" : "tabHidden" });
    }

    connection.current = opened;

    if (document.visibilityState === "hidden") {
      dispatch({ kind: "tabHidden" });
    }

    window.addEventListener("pointermove", noticeActivity);
    window.addEventListener("keydown", noticeActivity);
    document.addEventListener("visibilitychange", noticeVisibility);

    return () => {
      window.removeEventListener("pointermove", noticeActivity);
      window.removeEventListener("keydown", noticeActivity);
      document.removeEventListener("visibilitychange", noticeVisibility);
      opened.close();
      connection.current = null;
    };
  }, [dispatch]);

  return {
    occupants,
    bubbles,
    entry,
    exitFrom,
    beforeShow,
    dispatch,
    track,
    say: entry.stage.kind === "inside" ? say : null,
  };
}
