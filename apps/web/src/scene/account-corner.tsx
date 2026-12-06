import { useState } from "react";

import { logOut, useLoggedInAccount } from "@/lib/session";

export function AccountCorner() {
  const account = useLoggedInAccount();
  const [loggingOut, setLoggingOut] = useState(false);

  if (account === null) {
    return null;
  }

  return (
    <p className="fixed top-5 right-5 flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-1.5 text-[13px] text-[#6d6378] shadow-[0_6px_18px_rgba(120,90,140,0.14)] backdrop-blur-md">
      운영자로 로그인함 ·
      <button
        type="button"
        disabled={loggingOut}
        className="cursor-pointer font-bold text-[#8f63d6] disabled:cursor-default disabled:text-[#b2a6c0]"
        onClick={() => {
          setLoggingOut(true);
          void logOut()
            .then(reconnectHomeLoggedOut)
            .catch(() => {})
            .finally(() => {
              setLoggingOut(false);
            });
        }}
      >
        로그아웃
      </button>
    </p>
  );
}

function reconnectHomeLoggedOut(): void {
  window.location.reload();
}
