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
import { type CSSProperties, useState } from "react";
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

/** 방은 디오라마 시점으로 보고, 칸 겹쳐 보기를 켜고 끌 수 있습니다. */
function RoomBench() {
  const [shown, setShown] = useState<Group | null>(null);
  const [freeView, setFreeView] = useState(false);
  const [showCells, setShowCells] = useState(true);

  return (
    <div style={SCREEN}>
      <RoomCanvas layout={DEFAULT_ROOM}>
        <group ref={setShown}>
          <Room room={ROOM} />
        </group>
        {showCells ? <CellOverlay room={ROOM} /> : null}
        {freeView && shown ? (
          <FreeOrbit around={shown} lookAt={undefined} />
        ) : null}
        {freeView ? null : <DioramaCamera layout={DEFAULT_ROOM} />}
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
