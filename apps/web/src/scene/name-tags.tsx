import type { NameTagPlace } from "@no-blank/room-scene";
import type { Occupant, OccupantId } from "@no-blank/shared";
import { type Ref, useImperativeHandle, useRef } from "react";

export interface NameTagsHandle {
  readonly place: (places: readonly NameTagPlace[]) => void;
}

export interface NameTagsProps {
  readonly ref: Ref<NameTagsHandle>;
  readonly occupants: readonly Occupant[];
}

export function NameTags({ ref, occupants }: NameTagsProps) {
  const tags = useRef(new Map<OccupantId, HTMLElement>());

  useImperativeHandle(
    ref,
    () => ({
      place(places) {
        const placeOf = new Map(places.map((place) => [place.id, place]));

        for (const [id, tag] of tags.current) {
          const place = placeOf.get(id);

          tag.style.visibility = place ? "visible" : "hidden";

          if (place) {
            tag.style.transform = `translate(${place.x}px, ${place.y}px)`;
          }
        }
      },
    }),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      {occupants.map(({ id, name, away, owner }) => (
        <div
          key={id}
          ref={(tag) => {
            if (tag) {
              tags.current.set(id, tag);
            }

            return () => {
              tags.current.delete(id);
            };
          }}
          className="invisible absolute top-0 left-0"
        >
          <div
            className={`flex -translate-x-1/2 -translate-y-full flex-col items-center whitespace-nowrap ${away ? "opacity-50" : ""}`}
          >
            <div className="rounded-full bg-white/90 px-2.5 py-0.5 text-sm font-semibold text-[#3a3046] shadow-[0_2px_8px_rgba(80,60,100,0.18)]">
              {name}
              {owner ? (
                <span className="ml-1.5 rounded-full bg-[#b38cf0] px-1.5 py-px text-[11px] font-bold text-white">
                  주인
                </span>
              ) : null}
              {away ? " 💤" : null}
            </div>
            <div className="h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-white/90" />
          </div>
        </div>
      ))}
    </div>
  );
}
