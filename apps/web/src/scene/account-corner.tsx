import { useEffect, useState } from "react";

import { currentAccount, type LoggedInAccount, logOut } from "@/lib/session";

export function AccountCorner() {
  const [account, setAccount] = useState<LoggedInAccount>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let current = true;

    void currentAccount()
      .catch(() => null)
      .then((found) => {
        if (current) {
          setAccount(found);
        }
      });

    return () => {
      current = false;
    };
  }, []);

  async function submitLogOut(): Promise<void> {
    setLoggingOut(true);

    try {
      await logOut();
      reconnectHomeLoggedOut();
    } finally {
      setLoggingOut(false);
    }
  }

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
          void submitLogOut().catch(() => {});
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
