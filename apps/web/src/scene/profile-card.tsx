import Image from "next/image";

import type { Profile } from "@/lib/owner-profile";

export function ProfileCard({ profile }: { readonly profile: Profile }) {
  return (
    <section className="fixed top-5 left-5 flex w-72 items-center gap-3 rounded-[22px] bg-white/85 p-3.5 shadow-[0_8px_24px_rgba(120,90,140,0.18)] backdrop-blur-md">
      <Image
        src={profile.characterPicture}
        alt=""
        width={64}
        height={64}
        className="size-16 flex-none rounded-full bg-[#e6d6f6] object-cover"
      />
      <div className="min-w-0">
        <h1 className="text-[17px] font-bold text-[#3a3046]">{profile.name}</h1>
        <p className="mt-0.5 text-[13px] text-[#6d6378]">
          {profile.statusMessage}
        </p>
      </div>
    </section>
  );
}
