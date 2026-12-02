import type { NameTagPlace } from "@no-blank/room-scene";
import type { Visitor, VisitorId } from "@no-blank/shared";
import { type Ref, useImperativeHandle, useRef } from "react";

export interface NameTagsHandle {
  /** 이름표를 places 의 점으로 옮기고, places 에 없는 사람의 이름표는 숨깁니다. */
  readonly place: (places: readonly NameTagPlace[]) => void;
}

export interface NameTagsProps {
  readonly ref: Ref<NameTagsHandle>;
  readonly visitors: readonly Visitor[];
}

/**
 * 다른 사람의 캐릭터 위에 뜨는 이름표입니다. 캔버스 위에 얹은 HTML 이라 멀리서 보든 가까이서 보든 글자 크기가 같습니다.
 * 자리는 캐릭터가 움직일 때마다 바뀌므로, React 로 다시 그리지 않고 place 가 직접 옮깁니다.
 */
export function NameTags({ ref, visitors }: NameTagsProps) {
  const tags = useRef(new Map<VisitorId, HTMLElement>());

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
      {visitors.map(({ id, name, away }) => (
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
              {away ? " 💤" : null}
            </div>
            <div className="h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-white/90" />
          </div>
        </div>
      ))}
    </div>
  );
}
