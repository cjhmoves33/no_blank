import type { NameTagPlace, ScreenPoint } from "@no-blank/room-scene";
import type { Occupant, OccupantId } from "@no-blank/shared";
import { type Ref, type RefObject, useImperativeHandle, useRef } from "react";

import {
  isShowing,
  type SpeechBubble,
  type SpeechBubbles,
} from "@/lib/speech-bubbles";

const ANCHOR = "invisible absolute top-0 left-0";
const ABOVE_POINT =
  "flex -translate-x-1/2 -translate-y-full flex-col items-center";

export interface NameTagsHandle {
  readonly place: (places: readonly NameTagPlace[]) => void;
  /** 자기 캐릭터 머리 위, 다른 사람의 이름표와 같은 높이의 점입니다. 자기 이름표는 그리지 않고 자기 말풍선만 이 점에 띄웁니다. */
  readonly placeSelf: (point: ScreenPoint | null) => void;
}

export interface NameTagsProps {
  readonly ref: Ref<NameTagsHandle>;
  readonly occupants: readonly Occupant[];
  /** 방 안에 입장해 있으면 자기 번호입니다. */
  readonly self: OccupantId | null;
  readonly bubbles: SpeechBubbles;
}

/** 다른 사람의 캐릭터 위에 이름표를, 말한 사람의 캐릭터 위에 말풍선을 띄웁니다. 말풍선은 이름표 바로 위에 뜹니다. */
export function NameTags({ ref, occupants, self, bubbles }: NameTagsProps) {
  const tags = useRef(new Map<OccupantId, HTMLElement>());
  const selfTag = useRef<HTMLDivElement>(null);
  const shownBubbles = useRef(new Map<HTMLElement, SpeechBubble>());
  const selfBubble = self === null ? undefined : bubbles.get(self);

  useImperativeHandle(
    ref,
    () => ({
      place(places) {
        const placeOf = new Map(places.map((place) => [place.id, place]));

        for (const [id, tag] of tags.current) {
          moveTo(tag, placeOf.get(id) ?? null);
        }

        hideBubblesPastTheirTime(shownBubbles.current);
      },
      placeSelf(point) {
        const tag = selfTag.current;

        if (tag) {
          moveTo(tag, point && belowTopEdge(point, tag.offsetHeight));
        }
      },
    }),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      {occupants.map(({ id, name, away, owner }) => {
        const bubble = bubbles.get(id);

        return (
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
            className={ANCHOR}
          >
            <div className={`${ABOVE_POINT} gap-1`}>
              {bubble ? <Bubble bubble={bubble} shown={shownBubbles} /> : null}
              <div
                className={`flex flex-col items-center whitespace-nowrap ${away ? "opacity-50" : ""}`}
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
          </div>
        );
      })}
      {self !== null && selfBubble ? (
        <div ref={selfTag} className={ANCHOR}>
          <div className={ABOVE_POINT}>
            <Bubble bubble={selfBubble} shown={shownBubbles} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface BubbleProps {
  readonly bubble: SpeechBubble;
  /** 떠 있는 말풍선입니다. 이름표를 옮기는 매 프레임, 시간이 지난 말풍선을 여기서 찾아 숨깁니다. */
  readonly shown: RefObject<Map<HTMLElement, SpeechBubble>>;
}

function Bubble({ bubble, shown }: BubbleProps) {
  return (
    <div
      ref={(element) => {
        if (element) {
          shown.current.set(element, bubble);
        }

        return () => {
          if (element) {
            shown.current.delete(element);
          }
        };
      }}
      className="flex flex-col items-center"
    >
      <div className="w-max max-w-[220px] rounded-2xl bg-white px-3 py-1.5 text-center text-sm leading-snug text-[#3a3046] break-keep wrap-anywhere shadow-[0_4px_12px_rgba(80,60,100,0.2)]">
        {bubble.text}
      </div>
      <div className="h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent border-t-white" />
    </div>
  );
}

function moveTo(tag: HTMLElement, point: ScreenPoint | null): void {
  tag.style.visibility = point ? "visible" : "hidden";

  if (point) {
    tag.style.transform = `translate(${point.x}px, ${point.y}px)`;
  }
}

// 벽을 등지면 3인칭 카메라가 캐릭터 쪽으로 당겨져 머리 위가 화면 위로 벗어나는데, 그때도 자기 말풍선은 화면 위 끝에 남깁니다.
function belowTopEdge(point: ScreenPoint, height: number): ScreenPoint {
  return { x: point.x, y: Math.max(point.y, height) };
}

// 말풍선은 이름표의 visibility 를 물려받아야 하므로, visibility 가 아니라 display 로 숨깁니다.
function hideBubblesPastTheirTime(
  shown: ReadonlyMap<HTMLElement, SpeechBubble>,
): void {
  const now = performance.now();

  for (const [element, bubble] of shown) {
    element.style.display = isShowing(bubble, now) ? "" : "none";
  }
}
