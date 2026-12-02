import type { Door } from "@/lib/entry";

export const DOOR_LABEL: Record<Door, string> = {
  connecting: "연결 중",
  stopped: "연결 끊김",
  full: "꽉 참",
  entering: "들어가는 중",
  loading: "불러오는 중",
  unavailable: "입장할 수 없음",
  undrawable: "입장할 수 없음",
  open: "입장하기",
};

export const LIVE_BUTTON =
  "h-11 cursor-pointer rounded-full bg-[#b38cf0] text-[15px] font-bold text-white shadow-[0_6px_16px_rgba(150,110,210,0.35)] active:scale-[0.97]";

export const LOCKED_BUTTON =
  "h-11 rounded-full bg-[#ddd3ea] text-[15px] font-bold text-[#8a8096]";
