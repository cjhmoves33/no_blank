import { attachCurtain } from "@/lib/dim-curtain";

export function DimCurtain() {
  return (
    <div
      ref={attachCurtain}
      className="pointer-events-none fixed inset-0 bg-[#15131a] opacity-0"
    />
  );
}
