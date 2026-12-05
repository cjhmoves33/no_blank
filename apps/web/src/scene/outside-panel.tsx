import type { Door, Headcount } from "@/lib/entry";
import type { Profile } from "@/lib/owner-profile";

import { LIVE_BUTTON, LOCKED_BUTTON } from "./control-styles";
import { DOOR_LABEL } from "./door-label";
import { ProfileCard } from "./profile-card";

export interface OutsidePanelProps {
  readonly profile: Profile;
  readonly door: Door;
  readonly headcount: Headcount | null;
  readonly notice: string | null;
  readonly onOpen: () => void;
}

export function OutsidePanel({
  profile,
  door,
  headcount,
  notice,
  onOpen,
}: OutsidePanelProps) {
  const live = door === "open";

  return (
    <div className="fixed top-5 left-5 flex w-72 flex-col gap-2.5">
      <ProfileCard profile={profile} />
      <button
        type="button"
        disabled={!live}
        className={live ? LIVE_BUTTON : LOCKED_BUTTON}
        onClick={onOpen}
      >
        <span
          className={
            door === "connecting" || door === "loading"
              ? "animate-pulse"
              : undefined
          }
        >
          {DOOR_LABEL[door]}
        </span>
        {headcount === null ? null : (
          <>
            {" "}
            <span className="ml-0.5 font-semibold tabular-nums opacity-80">
              {headcount.visitors}/{headcount.seats}
            </span>
          </>
        )}
      </button>
      {notice === null ? null : (
        <p className="rounded-[14px] border border-[#f6d7a7] bg-[#fff4e6] px-3 py-2 text-[13px] text-[#7a5a2e]">
          ⓘ {notice}
        </p>
      )}
    </div>
  );
}
