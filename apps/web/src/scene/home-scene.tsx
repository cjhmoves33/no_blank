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
