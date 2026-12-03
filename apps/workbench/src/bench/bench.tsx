"use client";

import {
  GYM,
  GymCanvas,
  HeavyBagsInPlace,
  Ring,
  WallClockInPlace,
  WreckingBallInPlace,
} from "@no-blank/gym";
import {
  buildRoom,
  DEFAULT_ROOM,
  FURNITURE,
  type FurnitureKind,
  type Room as BuiltRoom,
  WALL_FURNITURE,
  type WallFurnitureKind,
} from "@no-blank/room-rules";
import {
  CellOverlay,
  decorate,
  type Decorating,
  type DecoratingAction,
  DecoratingRoom,
  DioramaCamera,
  type Preview,
  previewOf,
  Room,
  RoomCanvas,
  roomWithoutHeld,
  startDecorating,
  startStance,
  ThirdPersonWalk,
} from "@no-blank/room-scene";
import Link from "next/link";
import { type CSSProperties, useMemo, useReducer, useState } from "react";
import type { Group, Vector3Tuple } from "three";

import { FreeOrbit } from "./free-orbit";
import type { Subject } from "./subjects";

const SCREEN: CSSProperties = { position: "fixed", inset: 0 };

const BACK: CSSProperties = {
  position: "fixed",
  top: 12,
  left: 12,
  padding: "4px 10px",
  background: "rgba(255, 255, 255, 0.8)",
  color: "#222",
};

const ROOM_TOOLS: CSSProperties = {
  position: "fixed",
  top: 12,
  left: 72,
  display: "flex",
  gap: 8,
  alignItems: "center",
  padding: "4px 10px",
  background: "rgba(255, 255, 255, 0.8)",
  color: "#222",
};

const ROOM = buildRoom(DEFAULT_ROOM);

const FURNITURE_NAMES: Record<FurnitureKind | WallFurnitureKind, string> = {
  bed: "침대",
  desk: "책상",
  chair: "의자",
  rug: "러그",
  plant: "화분",
  shelf: "선반",
  window: "창",
};

const DECORATING_TOOLS: CSSProperties = {
  position: "fixed",
  top: 52,
  left: 12,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: "8px 10px",
  background: "rgba(255, 255, 255, 0.8)",
  color: "#222",
};

// 이유 글이 마우스를 받으면 캔버스에 pointerleave 가 와서 미리 보기와 이 글이 사라졌다가, 다시 나타나기를 되풀이합니다.
const PROBLEM: CSSProperties = {
  pointerEvents: "none",
  position: "fixed",
  top: 12,
  left: "50%",
  transform: "translateX(-50%)",
  padding: "4px 10px",
  background: "rgba(255, 255, 255, 0.9)",
  color: "#c92a2a",
};

const ROOM_VIEWS = [
  { view: "diorama", name: "디오라마 시점" },
  { view: "free", name: "자유 시점" },
  { view: "walk", name: "캐릭터로 걷기" },
] as const;

type RoomView = (typeof ROOM_VIEWS)[number]["view"];

const WALK_HINT: CSSProperties = {
  position: "fixed",
  bottom: 12,
  right: 12,
  padding: "4px 10px",
  background: "rgba(255, 255, 255, 0.8)",
  color: "#222",
};

const LOOK_AT_REST: Partial<Record<Subject, Vector3Tuple>> = {
  "wrecking-ball": [...GYM.wreckingBall.restCenter],
};

type GymSubject = Exclude<Subject, "room">;

export interface BenchProps {
  readonly subject: Subject;
}

export function Bench({ subject }: BenchProps) {
  return subject === "room" ? <RoomBench /> : <GymBench subject={subject} />;
}

function GymBench({ subject }: { readonly subject: GymSubject }) {
  const [shown, setShown] = useState<Group | null>(null);

  return (
    <div style={SCREEN}>
      <GymCanvas reducedMotion={false}>
        <group ref={setShown}>
          <SubjectInPlace subject={subject} />
        </group>
        {shown ? (
          <FreeOrbit around={shown} lookAt={LOOK_AT_REST[subject]} />
        ) : null}
      </GymCanvas>
      <Link href="/" style={BACK}>
        목록
      </Link>
    </div>
  );
}

function RoomBench() {
  const [shown, setShown] = useState<Group | null>(null);
  const [view, setView] = useState<RoomView>("diorama");
  const [showCells, setShowCells] = useState(true);
  const [decorating, dispatch] = useReducer(decorate, ROOM, startDecorating);
  const [decorates, setDecorates] = useState(false);
  const { room } = decorating;
  const start = useMemo(() => startStance(room, []), [room]);
  // 든 가구는 원래 자리에 그리지 않으므로, 그 칸도 막힌 칸으로 표시하지 않습니다.
  const cellRoom = useMemo(
    () => roomWithoutHeld(room, decorating.held),
    [room, decorating.held],
  );
  const stopDecorating = () => {
    setDecorates(false);
    dispatch({ type: "cancel" });
  };

  return (
    <div style={SCREEN}>
      <RoomCanvas room={room}>
        <group ref={setShown}>
          {decorates ? (
            <DecoratingRoom decorating={decorating} dispatch={dispatch} />
          ) : (
            <Room room={room} />
          )}
        </group>
        {showCells ? <CellOverlay room={cellRoom} /> : null}
        {view === "diorama" ? <DioramaCamera room={room} /> : null}
        {view === "free" && shown ? (
          <FreeOrbit around={shown} lookAt={undefined} />
        ) : null}
        {view === "walk" ? <ThirdPersonWalk room={room} start={start} /> : null}
      </RoomCanvas>
      <Link href="/" style={BACK}>
        목록
      </Link>
      <div style={ROOM_TOOLS}>
        {ROOM_VIEWS.map((option) => (
          <button
            key={option.view}
            type="button"
            disabled={option.view === view}
            onClick={() => {
              stopDecorating();
              setView(option.view);
            }}
          >
            {option.name}
          </button>
        ))}
        <label>
          <input
            type="checkbox"
            checked={showCells}
            onChange={(event) => {
              setShowCells(event.target.checked);
            }}
          />{" "}
          칸 겹쳐 보기
        </label>
        <label>
          <input
            type="checkbox"
            checked={decorates}
            disabled={view !== "diorama"}
            onChange={(event) => {
              if (event.target.checked) {
                setDecorates(true);
              } else {
                stopDecorating();
              }
            }}
          />{" "}
          꾸미기
        </label>
      </div>
      {decorates ? (
        <DecoratingTools decorating={decorating} dispatch={dispatch} />
      ) : null}
      {view === "walk" ? (
        <div style={WALK_HINT}>
          WASD로 걷기 · 오른쪽 버튼으로 끌어 시점 돌리기 · C로 마우스 잠금 켜고
          끄기(Esc로도 풀림)
        </div>
      ) : null}
    </div>
  );
}

interface DecoratingToolsProps {
  readonly decorating: Decorating;
  readonly dispatch: (action: DecoratingAction) => void;
}

/** 꾸미는 동안의 가구 목록, 기본 방으로 돌아가는 버튼, 놓을 수 없는 이유, 조작 안내입니다. */
function DecoratingTools({ decorating, dispatch }: DecoratingToolsProps) {
  const preview = previewOf(decorating);

  return (
    <>
      <div style={DECORATING_TOOLS}>
        {Object.values(FURNITURE).map((shape) => (
          <button
            key={shape.kind}
            type="button"
            onClick={() => {
              dispatch({ type: "holdNew", shape });
            }}
          >
            {FURNITURE_NAMES[shape.kind]}
          </button>
        ))}
        {Object.values(WALL_FURNITURE).map((shape) => (
          <button
            key={shape.kind}
            type="button"
            onClick={() => {
              dispatch({ type: "holdNewWall", shape });
            }}
          >
            {FURNITURE_NAMES[shape.kind]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            dispatch({ type: "reset", room: ROOM });
          }}
        >
          기본 방으로
        </button>
      </div>
      {preview && preview.problems.length > 0 ? (
        <div style={PROBLEM}>{problemText(preview, decorating.room)}</div>
      ) : null}
      <div style={WALK_HINT}>
        가구를 눌러 들기 · 눌러 내려놓기 · R로 돌리기 · Delete나 Backspace로
        치우기 · Esc로 취소
      </div>
    </>
  );
}

/** 미리 보기대로 가구를 놓을 수 없는 이유를 한 줄로 적습니다. */
function problemText(preview: Preview, room: BuiltRoom): string {
  const placed = [...room.layout.furniture, ...room.layout.wallFurniture];
  const namesOf = (ids: readonly number[]) =>
    ids
      .map((id) => placed.find((furniture) => furniture.id === id)?.shape.kind)
      .filter((kind) => kind !== undefined)
      .map((kind) => FURNITURE_NAMES[kind])
      .join(", ");

  return preview.problems
    .map((problem) => {
      switch (problem.kind) {
        case "outsideRoom":
          return "방 밖으로 나갑니다";
        case "outsideWall":
          return "벽 밖으로 나갑니다";
        case "blocksStart":
          return "시작 칸을 막습니다";
        case "overlap":
          return `다른 가구와 겹칩니다(${namesOf(problem.ids)})`;
      }
    })
    .join(" · ");
}

function SubjectInPlace({ subject }: { readonly subject: GymSubject }) {
  switch (subject) {
    case "ring":
      return <Ring />;
    case "wrecking-ball":
      return (
        <WreckingBallInPlace
          ref={null}
          reducedMotion={false}
          onJolt={ignoreJolt}
        />
      );
    case "heavy-bags":
      return <HeavyBagsInPlace />;
    case "wall-clock":
      return <WallClockInPlace />;
  }
}

function ignoreJolt(): void {}
