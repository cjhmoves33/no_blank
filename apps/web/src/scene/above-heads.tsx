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

export interface AboveHeadsHandle {
  readonly place: (places: readonly NameTagPlace[]) => void;
  readonly placeSelfBubble: (point: ScreenPoint | null) => void;
}

export interface AboveHeadsProps {
  readonly ref: Ref<AboveHeadsHandle>;
  readonly occupants: readonly Occupant[];
  readonly self: OccupantId | null;
  readonly bubbles: SpeechBubbles;
}

export function AboveHeads({ ref, occupants, self, bubbles }: AboveHeadsProps) {
  const tags = useRef(new Map<OccupantId, HTMLElement>());
  const selfBubbleAnchor = useRef<HTMLDivElement>(null);
  const bubbleElements = useRef(new Map<HTMLElement, SpeechBubble>());
  const selfBubble = self === null ? undefined : bubbles.get(self);

  useImperativeHandle(
    ref,
    () => ({
      place(places) {
        const placeOf = new Map(places.map((place) => [place.id, place]));

        for (const [id, tag] of tags.current) {
          moveTo(tag, placeOf.get(id) ?? null);
        }

        hideBubblesPastTheirTime(bubbleElements.current);
      },
      placeSelfBubble(point) {
        const anchor = selfBubbleAnchor.current;

        if (anchor) {
          moveTo(anchor, point && belowTopEdge(point, anchor.offsetHeight));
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
              {bubble ? (
                <Bubble bubble={bubble} elements={bubbleElements} />
              ) : null}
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
        <div ref={selfBubbleAnchor} className={ANCHOR}>
          <div className={ABOVE_POINT}>
            <Bubble bubble={selfBubble} elements={bubbleElements} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface BubbleProps {
  readonly bubble: SpeechBubble;
  readonly elements: RefObject<Map<HTMLElement, SpeechBubble>>;
}

function Bubble({ bubble, elements }: BubbleProps) {
  return (
    <div
      ref={(element) => {
        if (element) {
          elements.current.set(element, bubble);
        }

        return () => {
          if (element) {
            elements.current.delete(element);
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

function hideBubblesPastTheirTime(
  elements: ReadonlyMap<HTMLElement, SpeechBubble>,
): void {
  const now = performance.now();

  for (const [element, bubble] of elements) {
    element.style.display = isShowing(bubble, now) ? "" : "none";
  }
}
