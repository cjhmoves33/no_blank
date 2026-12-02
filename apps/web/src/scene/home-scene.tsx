"use client";

import { buildRoom, DEFAULT_ROOM } from "@no-blank/room-rules";
import {
  DioramaCamera,
  OtherCharacters,
  Room,
  RoomCanvas,
} from "@no-blank/room-scene";
import type { Visitor } from "@no-blank/shared";
import { useEffect, useReducer, useRef } from "react";

import { connectToHome } from "@/lib/home-connection";
import { OWNER_PROFILE } from "@/lib/owner-profile";
import { updateVisitors } from "@/lib/visitors";

import { NameTags, type NameTagsHandle } from "./name-tags";
import { ProfileCard } from "./profile-card";

const ROOM = buildRoom(DEFAULT_ROOM);

const NOBODY: readonly Visitor[] = [];

/** 관중이 보는 홈입니다. 운영자의 홈을 디오라마 시점으로 보고, 안에 있는 사람들이 움직이는 모습을 그대로 봅니다. */
export function HomeScene() {
  const visitors = useHomeVisitors();
  const nameTags = useRef<NameTagsHandle>(null);

  return (
    <div className="fixed inset-0">
      <RoomCanvas room={ROOM}>
        <Room room={ROOM} />
        <DioramaCamera room={ROOM} />
        <OtherCharacters
          characters={visitors}
          onNameTags={(places) => {
            nameTags.current?.place(places);
          }}
        />
      </RoomCanvas>
      <NameTags ref={nameTags} visitors={visitors} />
      <ProfileCard profile={OWNER_PROFILE} />
    </div>
  );
}

/** 홈에 연결해 지금 안에 있는 사람들을 돌려줍니다. 커서를 움직이거나 키를 누르거나 탭으로 돌아오면 활동으로 칩니다. */
function useHomeVisitors(): readonly Visitor[] {
  const [visitors, receive] = useReducer(updateVisitors, NOBODY);

  useEffect(() => {
    const connection = connectToHome(receive);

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
