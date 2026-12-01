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
} from "@no-blank/room-scene";
import Link from "next/link";
import { type CSSProperties, useEffect, useState } from "react";
import type { Group, Vector3Tuple } from "three";

import { FreeOrbit } from "./free-orbit";
import type { Subject } from "./subjects";
import { WalkPrototypeBench } from "./walk-prototype";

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
  const [freeView, setFreeView] = useState(false);
  const [showCells, setShowCells] = useState(true);
  // PROTOTYPE: 3인칭 시점 프로토타입. ?variant= 가 있으면 바로 캐릭터로 걷기를 엽니다.
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("variant")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- PROTOTYPE: 버리는 프로토타입이라 주소의 ?variant= 를 처음 그릴 때 한 번 읽는 가장 짧은 방법을 씁니다.
      setWalking(true);
    }
  }, []);

  if (walking) {
    return (
      <WalkPrototypeBench
        room={ROOM}
        onExit={() => {
          window.history.replaceState(null, "", window.location.pathname);
          setWalking(false);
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
        {freeView && shown ? (
          <FreeOrbit around={shown} lookAt={undefined} />
        ) : null}
        {freeView ? null : <DioramaCamera room={ROOM} />}
      </RoomCanvas>
      <Link href="/" style={BACK}>
        목록
      </Link>
      <div style={ROOM_TOOLS}>
        <button
          type="button"
          onClick={() => {
            setFreeView(!freeView);
          }}
        >
          {freeView ? "디오라마 시점으로" : "자유 시점으로"}
        </button>
        <button
          type="button"
          onClick={() => {
            window.history.replaceState(null, "", "?variant=A");
            setWalking(true);
          }}
        >
          캐릭터로 걷기 (프로토타입)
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
