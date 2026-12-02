"use client";

import {
  GYM,
  GymCanvas,
  HeavyBagsInPlace,
  Ring,
  WallClockInPlace,
  WreckingBallInPlace,
} from "@no-blank/gym";
import { buildRoom, DEFAULT_ROOM } from "@no-blank/room-rules";
import {
  CellOverlay,
  DioramaCamera,
  Room,
  RoomCanvas,
  ThirdPersonWalk,
} from "@no-blank/room-scene";
import Link from "next/link";
import { type CSSProperties, useEffect, useState } from "react";
import type { Group, Vector3Tuple } from "three";

import { FreeOrbit } from "./free-orbit";
import { HomeScreenPrototypeBench } from "./home-screen-prototype";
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

const ROOM_VIEWS = [
  { view: "diorama", name: "디오라마 시점" },
  { view: "free", name: "자유 시점" },
  { view: "walk", name: "캐릭터로 걷기" },
] as const;

type RoomView = (typeof ROOM_VIEWS)[number]["view"];

const WALK_HINT: CSSProperties = {
  position: "fixed",
  bottom: 12,
  left: 12,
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
  // PROTOTYPE: 홈 화면 프로토타입. ?variant= 가 있으면 바로 엽니다.
  const [prototype, setPrototype] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("variant")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- PROTOTYPE: 주소의 ?variant= 를 처음 그릴 때 한 번 읽습니다.
      setPrototype(true);
    }
  }, []);

  if (prototype) {
    return (
      <HomeScreenPrototypeBench
        room={ROOM}
        onExit={() => {
          window.history.replaceState(null, "", window.location.pathname);
          setPrototype(false);
        }}
      />
    );
  }

  return (
    <div style={SCREEN}>
      <RoomCanvas room={ROOM}>
        <group ref={setShown}>
          <Room room={ROOM} />
        </group>
        {showCells ? <CellOverlay room={ROOM} /> : null}
        {view === "diorama" ? <DioramaCamera room={ROOM} /> : null}
        {view === "free" && shown ? (
          <FreeOrbit around={shown} lookAt={undefined} />
        ) : null}
        {view === "walk" ? <ThirdPersonWalk room={ROOM} /> : null}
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
              setView(option.view);
            }}
          >
            {option.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            window.history.replaceState(null, "", "?variant=A");
            setPrototype(true);
          }}
        >
          홈 화면 (프로토타입)
        </button>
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
      </div>
      {view === "walk" ? (
        <div style={WALK_HINT}>
          WASD로 걷기 · 오른쪽 버튼으로 끌어 시점 돌리기 · C로 마우스 잠금 켜고
          끄기(Esc로도 풀림)
        </div>
      ) : null}
    </div>
  );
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
