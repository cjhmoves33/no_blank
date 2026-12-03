import { useEffect, useState } from "react";

import { currentAccount, logOut, type SessionAccount } from "@/lib/session";

export function AccountCorner() {
  const [account, setAccount] = useState<SessionAccount>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let current = true;

    currentAccount().then(
      (found) => {
        if (current) {
          setAccount(found);
        }
      },
      // server 에 닿지 못하면 로그인했는지 모르므로 아무것도 보여 주지 않습니다.
      () => {},
    );

    return () => {
      current = false;
    };
  }, []);

  async function leave(): Promise<void> {
    setLeaving(true);

    try {
      await logOut();
      setAccount(null);
    } finally {
      setLeaving(false);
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
        disabled={leaving}
        className="cursor-pointer font-bold text-[#8f63d6] disabled:cursor-default disabled:text-[#b2a6c0]"
        onClick={() => {
          void leave().catch(() => {});
        }}
      >
        로그아웃
      </button>
    </p>
  );
}
