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
