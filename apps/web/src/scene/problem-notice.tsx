import type { ReactNode } from "react";

export function ProblemNotice({ children }: { readonly children: ReactNode }) {
  return (
    <div
      role="alert"
      className="fixed top-5 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#f6d7a7] bg-[#fff4e6] px-4 py-2 text-[13px] whitespace-nowrap text-[#7a5a2e] shadow-[0_6px_18px_rgba(120,90,140,0.18)]"
    >
      ⓘ {children}
    </div>
  );
}
