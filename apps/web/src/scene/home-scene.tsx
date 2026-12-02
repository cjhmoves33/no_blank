"use client";

import { buildRoom, DEFAULT_ROOM } from "@no-blank/room-rules";
import {
  DioramaCamera,
  OtherCharacters,
  Room,
  RoomCanvas,
} from "@no-blank/room-scene";
import type { Visitor } from "@no-blank/shared";
import { catchError } from "next/error";
import { useEffect, useReducer, useRef, useState } from "react";

import { connectToHome } from "@/lib/home-connection";
import { OWNER_PROFILE } from "@/lib/owner-profile";
import { changesVisitors, updateVisitors } from "@/lib/visitors";

import { NameTags, type NameTagsHandle } from "./name-tags";
import { ProblemNotice } from "./problem-notice";
import { ProfileCard } from "./profile-card";

const ROOM = buildRoom(DEFAULT_ROOM);

const NOBODY: readonly Visitor[] = [];

const NoticeOnRoomError = catchError(() => (
  <ProblemNotice>이 브라우저에서는 방을 그릴 수 없습니다.</ProblemNotice>
));

export function HomeScene() {
  const visitors = useHomeVisitors();
  const nameTags = useRef<NameTagsHandle>(null);
  const [charactersFailed, setCharactersFailed] = useState(false);

  return (
    <div className="fixed inset-0">
      <NoticeOnRoomError>
        <RoomCanvas room={ROOM}>
          <Room room={ROOM} />
          <DioramaCamera room={ROOM} />
          <OtherCharacters
            characters={visitors}
            onNameTags={(places) => {
              nameTags.current?.place(places);
            }}
            onLoadFailed={() => {
              setCharactersFailed(true);
            }}
          />
        </RoomCanvas>
      </NoticeOnRoomError>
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
      ) : (
        <NameTags ref={nameTags} visitors={visitors} />
      )}
      <ProfileCard profile={OWNER_PROFILE} />
    </div>
  );
}

function useHomeVisitors(): readonly Visitor[] {
  const [visitors, receive] = useReducer(updateVisitors, NOBODY);

  useEffect(() => {
    const connection = connectToHome((event) => {
      if (changesVisitors(event)) {
        receive(event);
      }
    });

    function noticeActivity(): void {
      connection.noticeActivity();
    }

    function noticeReturn(): void {
      if (document.visibilityState === "visible") {
        connection.noticeActivity();
      }
    }

    window.addEventListener("pointermove", noticeActivity);
    window.addEventListener("keydown", noticeActivity);
    document.addEventListener("visibilitychange", noticeReturn);

    return () => {
      window.removeEventListener("pointermove", noticeActivity);
      window.removeEventListener("keydown", noticeActivity);
      document.removeEventListener("visibilitychange", noticeReturn);
      connection.close();
    };
  }, []);

  return visitors;
}
