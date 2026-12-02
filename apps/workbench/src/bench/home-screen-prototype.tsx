"use client";

/* eslint-disable complexity, max-params, react-hooks/immutability, react-hooks/set-state-in-effect, @typescript-eslint/switch-exhaustiveness-check -- PROTOTYPE: 홈 화면 UI 를 정하려고 만든 버리는 코드라 다듬지 않습니다. 이 파일은 prototype/home-screen 브랜치에만 있고 main 에 들이지 않습니다. */

// PROTOTYPE: #64 PR 6 홈 화면의 UI 모양을 정하려고 만든 버리는 코드입니다. main 에 들이지 않습니다.
// 질문: 프로필 카드, 입장하기 버튼의 상태, 이름 칸, 나간 이유 안내, 나가기 버튼, 조작 안내, 이름표, 자리 비움 표시를
//       다섯 모양(?variant=A|B|C|D|E) 가운데 어떻게 그릴까? D, E 는 조사 문서(docs/research/home-screen-ui.md)가 추천한 조합입니다. 동작 줄이기의 어두워짐은 몇 초, 어떤 색으로 할까?
// 구조는 grill 에서 정했습니다(카드는 왼쪽 위, 그 아래 버튼, 버튼 자리에서 바뀌는 이름 칸, 안에서는 왼쪽 위 나가기와
// 아래 가운데 안내, HTML 이름표, 자리 비움은 흐리게 + 💤). 세 모양은 그 안에서 위계와 누르는 느낌을 다르게 했습니다.
// 이름 칸은 버튼 자리에서 바뀌는 것과 화면 위 가운데에 따로 뜨는 것을 패널에서 바꿔 봅니다.
// 입장 연출과 나가기 연출은 정한 계산(1초, 55% 섞기, ease-in-out)대로 날고, 동작 줄이기로 보면 어두워짐으로 바뀝니다.
// 카드의 캐릭터 그림은 실제로는 PNG 이지만, 여기서는 작은 캔버스로 대신 그립니다.
// 작업대의 /room 화면에서 "홈 화면 (프로토타입)"을 누르거나 /room?variant=A 로 엽니다.

import {
  CHARACTER_HEIGHT,
  type FloorPoint,
  type Room as BuiltRoom,
  type Stance,
  startPosition,
} from "@no-blank/room-rules";
import {
  aimCamera,
  type CameraView,
  Character,
  type CharacterHandle,
  DioramaCamera,
  dioramaView,
  ENTRY_VIEW_ANGLE,
  Room,
  RoomCanvas,
  thirdPersonView,
  ThirdPersonWalk,
} from "@no-blank/room-scene";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MathUtils, NoToneMapping, PerspectiveCamera, Vector3 } from "three";

// 상태 ------------------------------------------------------------------

const VARIANTS = {
  A: "말랑한 카드",
  B: "한 덩어리 패널",
  C: "장난감 스티커",
  D: "조합 1: 향수 먼저",
  E: "조합 2: 가림 최소",
} as const;

type Variant = keyof typeof VARIANTS;

const VARIANT_KEYS: readonly Variant[] = ["A", "B", "C", "D", "E"];

type Screen = "outside" | "inside";

/** 자기 자신의 단계입니다. 날아 들어가고 빠져나오는 동안을 따로 둡니다. */
type Phase = "outside" | "flyingIn" | "inside" | "flyingOut";

type NamingSpot = "top" | "button";

interface Frame {
  readonly stance: Stance;
  readonly view: CameraView;
}

type Door =
  | "connecting"
  | "disconnected"
  | "full"
  | "open"
  | "naming"
  | "entering"
  | "refused";

const DOORS: readonly { readonly door: Door; readonly name: string }[] = [
  { door: "connecting", name: "연결 중" },
  { door: "disconnected", name: "연결 끊김" },
  { door: "full", name: "꽉 참" },
  { door: "open", name: "입장하기" },
  { door: "naming", name: "이름 적기" },
  { door: "entering", name: "들어가는 중" },
  { door: "refused", name: "거절됨" },
];

type Notice = "none" | "lost" | "away";

const NOTICES: readonly { readonly notice: Notice; readonly name: string }[] = [
  { notice: "none", name: "없음" },
  { notice: "lost", name: "연결 끊김" },
  { notice: "away", name: "자리 비움 10분" },
];

const NOTICE_TEXT: Record<Exclude<Notice, "none">, string> = {
  lost: "연결이 끊겨 홈에서 나왔습니다",
  away: "자리를 10분 넘게 비워 홈에서 나왔습니다",
};

interface Profile {
  readonly name: string;
  readonly status: string;
}

interface Dim {
  /** 어두워지는 데, 그리고 다시 밝아지는 데 걸리는 초입니다. */
  readonly fade: number;
  /** 가장 어두운 채로 머무는 초입니다. 이 가운데에서 화면을 바꿉니다. */
  readonly hold: number;
  readonly color: string;
}

const DIM_COLORS = [
  { name: "거의 검정", color: "#15131a" },
  { name: "짙은 보라", color: "#2b2140" },
  { name: "흰색", color: "#fbf7f2" },
] as const;

interface Other {
  readonly id: number;
  readonly name: string;
  readonly at: FloorPoint;
  readonly facing: number;
  /** 이 둘레를 따라 계속 걷습니다. 이름표가 따라오는 모습을 보려고 둡니다. */
  readonly loop?: { readonly center: FloorPoint; readonly radius: number };
}

// 방 안의 다른 사람 셋입니다. 자기까지 넷이면 꽉 찹니다.
const OTHERS: readonly Other[] = [
  { id: 1, name: "모모", at: { x: 2.6, z: 3.2 }, facing: 0.6 },
  {
    id: 2,
    name: "열두글자이름도들어갑니다",
    at: { x: 4.6, z: 2.4 },
    facing: -0.4,
  },
  {
    id: 3,
    name: "🐻 곰",
    at: { x: 3, z: 1.8 },
    facing: 0,
    loop: { center: { x: 3, z: 1.8 }, radius: 0.7 },
  },
];

const WALK_SPEED = 1.3;
const ENTERING_MILLISECONDS = 600;
const FLIGHT_SECONDS = 1;
// 방이 화면에 담기는 폭을 "계속 커지는 폭"과 "선형 화각의 폭" 사이에서 이 비율로 섞습니다(2026-11-30 결정).
const FLIGHT_BLEND = 0.55;
const LONGEST_NAME = 12;

const FONT =
  'system-ui, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

const SCREEN: CSSProperties = { position: "fixed", inset: 0 };

// 버튼을 눌렀을 때 내려앉는 모양과 "연결 중"의 깜빡임은 인라인 스타일로 쓸 수 없어 여기 둡니다.
const GLOBAL_CSS = `
.proto-chunky:active:not(:disabled) { transform: translateY(3px); border-bottom-width: 2px !important; }
.proto-press:active:not(:disabled) { transform: scale(0.97); }
@keyframes proto-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.45 } }
.proto-pulse { animation: proto-pulse 1.2s ease-in-out infinite; }
`;

// 화면 ------------------------------------------------------------------

export interface HomeScreenPrototypeBenchProps {
  readonly room: BuiltRoom;
  readonly onExit: () => void;
}

export function HomeScreenPrototypeBench({
  room,
  onExit,
}: HomeScreenPrototypeBenchProps) {
  const [variant, setVariant] = useVariant();
  const look = LOOKS[variant];
  const [phase, setPhase] = useState<Phase>("outside");
  const screen: Screen =
    phase === "inside" || phase === "flyingIn" ? "inside" : "outside";
  const [namingSpot, setNamingSpot] = useState<NamingSpot>("top");
  const [exitFrom, setExitFrom] = useState<Frame | null>(null);
  const lastFrame = useRef<Frame | null>(null);
  const entryStance = useMemo<Stance>(
    () => ({ at: startPosition(room, []), facing: ENTRY_VIEW_ANGLE.yaw }),
    [room],
  );
  const [door, setDoor] = useState<Door>("open");
  const [notice, setNotice] = useState<Notice>("none");
  const [typed, setTyped] = useState("모모");
  const [away, setAway] = useState<ReadonlySet<number>>(new Set([1]));
  const [tagSize, setTagSize] = useState(14);
  const [tagLift, setTagLift] = useState(0.12);
  const [lockPreview, setLockPreview] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dim, setDim] = useState<Dim>({
    fade: 0.25,
    hold: 0.1,
    color: DIM_COLORS[0].color,
  });
  const [inspect, setInspect] = useState(0);
  const [profile, setProfile] = useState<Profile>({
    name: "운영자",
    status: "놀러 와 주셔서 고마워요",
  });
  const [panelOpen, setPanelOpen] = useState(true);
  const locked = usePointerLocked();
  const points = useRef(new Map<number, FloorPoint>());
  const tags = useRef(new Map<number, HTMLElement>());
  const dimLayer = useRef<HTMLDivElement>(null);
  const playing = useRef<number | null>(null);
  const problem = nameProblem(typed);

  useEffect(() => {
    if (playing.current === null && dimLayer.current) {
      dimLayer.current.style.opacity = String(dimOpacity(dim, inspect));
    }
  }, [dim, inspect]);

  function switchScreen(next: Screen): void {
    if (phase === "flyingIn" || phase === "flyingOut" || next === phase) {
      return;
    }

    if (reducedMotion) {
      playDim(dimLayer.current, dim, playing, () => {
        setPhase(next);
      });

      return;
    }

    if (next === "inside") {
      setPhase("flyingIn");

      return;
    }

    setExitFrom(
      lastFrame.current ?? {
        stance: entryStance,
        view: thirdPersonView(entryStance.at, ENTRY_VIEW_ANGLE),
      },
    );
    setPhase("flyingOut");
  }

  function submit(): void {
    if (problem !== null || door !== "naming") {
      return;
    }

    setDoor("entering");
    window.setTimeout(() => {
      setDoor("open");
      switchScreen("inside");
    }, ENTERING_MILLISECONDS);
  }

  const outsideProps: OutsideProps = {
    profile,
    door,
    typed,
    problem,
    notice,
    namingSpot,
    onOpen: () => {
      setNotice("none");
      setDoor("naming");
    },
    onType: setTyped,
    onSubmit: submit,
    onCancel: () => {
      setDoor("open");
    },
  };

  const readout = {
    variant: `${variant} (${VARIANTS[variant]})`,
    phase,
    namingSpot,
    door,
    notice,
    away: [...away],
    tagSize,
    tagLift,
    reducedMotion,
    dim,
    pointerLocked: locked,
  };

  return (
    <div style={{ ...SCREEN, fontFamily: FONT }}>
      <style>{GLOBAL_CSS}</style>
      <RoomCanvas room={room}>
        <Room room={room} />
        {OTHERS.map((other) => (
          <OtherCharacter key={other.id} other={other} points={points} />
        ))}
        {phase === "outside" ? <DioramaCamera room={room} /> : null}
        {phase === "flyingIn" ? (
          <>
            <SelfStanding stance={entryStance} />
            <Flight
              from={(aspect) => dioramaView(room.layout, aspect)}
              to={() => thirdPersonView(entryStance.at, ENTRY_VIEW_ANGLE)}
              onDone={() => {
                setPhase("inside");
              }}
            />
          </>
        ) : null}
        {phase === "inside" ? (
          <ThirdPersonWalk
            room={room}
            onFrame={(stance, view) => {
              lastFrame.current = { stance, view };
            }}
          />
        ) : null}
        {phase === "flyingOut" && exitFrom ? (
          <>
            <SelfStanding stance={exitFrom.stance} />
            <Flight
              from={() => exitFrom.view}
              to={(aspect) => dioramaView(room.layout, aspect)}
              onDone={() => {
                setPhase("outside");
              }}
            />
          </>
        ) : null}
        {/* 카메라를 옮기는 컴포넌트보다 늦게 붙어야 같은 프레임의 카메라로 이름표를 옮깁니다. */}
        <TagTracker key={phase} points={points} tags={tags} lift={tagLift} />
      </RoomCanvas>

      <div style={TAG_LAYER}>
        {OTHERS.map((other) => (
          <div
            key={other.id}
            ref={(element) => {
              if (element) {
                tags.current.set(other.id, element);
              } else {
                tags.current.delete(other.id);
              }
            }}
            style={TAG_ANCHOR}
          >
            <div style={TAG_CENTER}>
              <look.Tag
                name={other.name}
                away={away.has(other.id)}
                size={tagSize}
              />
            </div>
          </div>
        ))}
      </div>

      {phase === "outside" ? <look.Outside {...outsideProps} /> : null}
      {phase === "outside" && namingSpot === "top" && isNaming(door) ? (
        <look.NamingWindow {...outsideProps} />
      ) : null}
      {phase === "inside" ? (
        <look.Inside
          locked={locked || lockPreview}
          ownerName={profile.name}
          onExit={() => {
            switchScreen("outside");
          }}
        />
      ) : null}

      <div
        ref={dimLayer}
        style={{ ...DIM_LAYER, background: dim.color, opacity: 0 }}
      />

      <VariantBar variant={variant} setVariant={setVariant} />

      {panelOpen ? (
        <div style={PANEL}>
          <div style={PANEL_HEAD}>
            <b>홈 화면 프로토타입</b>
            <span style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                style={PANEL_BUTTON}
                onClick={() => {
                  setPanelOpen(false);
                }}
              >
                숨기기
              </button>
              <button type="button" style={PANEL_BUTTON} onClick={onExit}>
                작업대로
              </button>
            </span>
          </div>

          <Section title="화면">
            <Choices
              options={[
                { value: "outside", name: "관중" },
                { value: "inside", name: "안" },
              ]}
              value={screen}
              onChange={(next) => {
                switchScreen(next);
              }}
            />
          </Section>

          <Section title="이름 칸 자리">
            <Choices
              options={[
                { value: "top", name: "화면 위 가운데" },
                { value: "button", name: "버튼 자리" },
              ]}
              value={namingSpot}
              onChange={setNamingSpot}
            />
          </Section>

          <Section title="입장하기 버튼 (관중일 때)">
            <Choices
              options={DOORS.map(({ door: value, name }) => ({ value, name }))}
              value={door}
              onChange={setDoor}
            />
          </Section>

          <Section title="나간 이유 안내 (관중일 때)">
            <Choices
              options={NOTICES.map(({ notice: value, name }) => ({
                value,
                name,
              }))}
              value={notice}
              onChange={setNotice}
            />
          </Section>

          <Section title="자리 비움인 사람">
            {OTHERS.map((other) => (
              <label key={other.id} style={PANEL_ROW}>
                <input
                  type="checkbox"
                  checked={away.has(other.id)}
                  onChange={(event) => {
                    const next = new Set(away);

                    if (event.target.checked) {
                      next.add(other.id);
                    } else {
                      next.delete(other.id);
                    }

                    setAway(next);
                  }}
                />
                {other.name}
              </label>
            ))}
          </Section>

          <Section title="이름표">
            <Slider
              label={`글자 크기 ${tagSize}px`}
              min={11}
              max={20}
              step={1}
              value={tagSize}
              onChange={setTagSize}
            />
            <Slider
              label={`머리 위 높이 ${tagLift.toFixed(2)}m`}
              min={-0.1}
              max={0.4}
              step={0.01}
              value={tagLift}
              onChange={setTagLift}
            />
          </Section>

          <Section title="안에서">
            <label style={PANEL_ROW}>
              <input
                type="checkbox"
                checked={lockPreview}
                onChange={(event) => {
                  setLockPreview(event.target.checked);
                }}
              />
              마우스 잠금 중의 안내 미리 보기 (실제 잠금: {locked ? "켬" : "끔"}
              )
            </label>
          </Section>

          <Section title="동작 줄이기의 어두워짐">
            <label style={PANEL_ROW}>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(event) => {
                  setReducedMotion(event.target.checked);
                }}
              />
              동작 줄이기로 보기 (끄면 날아 들어가는 입장 연출)
            </label>
            <Slider
              label={`어두워지는 시간 ${dim.fade.toFixed(2)}초 (밝아질 때도 같음)`}
              min={0.1}
              max={0.8}
              step={0.05}
              value={dim.fade}
              onChange={(fade) => {
                setDim({ ...dim, fade });
              }}
            />
            <Slider
              label={`가장 어두울 때 머무름 ${dim.hold.toFixed(2)}초`}
              min={0}
              max={0.4}
              step={0.05}
              value={dim.hold}
              onChange={(hold) => {
                setDim({ ...dim, hold });
              }}
            />
            <Choices
              options={DIM_COLORS.map(({ color, name }) => ({
                value: color,
                name,
              }))}
              value={dim.color}
              onChange={(color) => {
                setDim({ ...dim, color });
              }}
            />
            <Slider
              label={`멈춰서 보기: 진행 ${Math.round(inspect * 100)}% (0이면 끔)`}
              min={0}
              max={1}
              step={0.01}
              value={inspect}
              onChange={setInspect}
            />
            <button
              type="button"
              style={PANEL_BUTTON}
              onClick={() => {
                setInspect(0);
                playDim(dimLayer.current, dim, playing, () => {});
              }}
            >
              화면은 그대로 두고 어두워짐만 재생
            </button>
          </Section>

          <Section title="프로필 카드의 글">
            <input
              value={profile.name}
              style={PANEL_INPUT}
              onChange={(event) => {
                setProfile({ ...profile, name: event.target.value });
              }}
            />
            <input
              value={profile.status}
              style={PANEL_INPUT}
              onChange={(event) => {
                setProfile({ ...profile, status: event.target.value });
              }}
            />
          </Section>

          <Section title="지금 상태">
            <pre style={PANEL_PRE}>{JSON.stringify(readout, null, 1)}</pre>
            <button
              type="button"
              style={PANEL_BUTTON}
              onClick={() => {
                void navigator.clipboard.writeText(
                  JSON.stringify(readout, null, 2),
                );
              }}
            >
              값 복사
            </button>
          </Section>
        </div>
      ) : (
        <button
          type="button"
          style={{ ...PANEL_BUTTON, position: "fixed", top: 12, right: 12 }}
          onClick={() => {
            setPanelOpen(true);
          }}
        >
          패널
        </button>
      )}
    </div>
  );
}

// 3D 안의 다른 사람과 이름표 ---------------------------------------------

function OtherCharacter({
  other,
  points,
}: {
  readonly other: Other;
  readonly points: RefObject<Map<number, FloorPoint>>;
}) {
  const handle = useRef<CharacterHandle>(null);
  const walked = useRef(0);

  useFrame((_state, delta) => {
    let stance: Stance = { at: other.at, facing: other.facing };

    if (other.loop) {
      walked.current += Math.min(delta, 0.1);

      const { center, radius } = other.loop;
      const angle = (walked.current * WALK_SPEED) / radius;

      stance = {
        at: {
          x: center.x + radius * Math.cos(angle),
          z: center.z + radius * Math.sin(angle),
        },
        facing: Math.atan2(-Math.sin(angle), Math.cos(angle)),
      };
    }

    points.current.set(other.id, stance.at);
    handle.current?.pose(stance, other.loop !== undefined);
  });

  return (
    <Suspense fallback={null}>
      <Character ref={handle} />
    </Suspense>
  );
}

function TagTracker({
  points,
  tags,
  lift,
}: {
  readonly points: RefObject<Map<number, FloorPoint>>;
  readonly tags: RefObject<Map<number, HTMLElement>>;
  /** 캐릭터 키 위로 이름표의 아래 끝을 띄우는 높이(미터)입니다. */
  readonly lift: number;
}) {
  const point = useMemo(() => new Vector3(), []);

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();

    for (const [id, element] of tags.current) {
      const at = points.current.get(id);

      if (!at) {
        continue;
      }

      point.set(at.x, CHARACTER_HEIGHT + lift, at.z).project(camera);
      element.style.visibility = point.z > 1 ? "hidden" : "visible";
      element.style.transform = `translate(${((point.x + 1) / 2) * size.width}px, ${((1 - point.y) / 2) * size.height}px)`;
    }
  });

  return null;
}

const TAG_LAYER: CSSProperties = {
  ...SCREEN,
  pointerEvents: "none",
  overflow: "hidden",
};

const TAG_ANCHOR: CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  visibility: "hidden",
  willChange: "transform",
};

const TAG_CENTER: CSSProperties = {
  transform: "translate(-50%, -100%)",
  whiteSpace: "nowrap",
};

const DIM_LAYER: CSSProperties = { ...SCREEN, pointerEvents: "none" };

// 입장 연출과 나가기 연출 ------------------------------------------------

/** 날아 들어가거나 빠져나오는 동안 서 있는 자기 캐릭터입니다. */
function SelfStanding({ stance }: { readonly stance: Stance }) {
  const handle = useRef<CharacterHandle>(null);

  useFrame(() => {
    handle.current?.pose(stance, false);
  });

  return (
    <Suspense fallback={null}>
      <Character ref={handle} />
    </Suspense>
  );
}

/** FLIGHT_SECONDS 동안 카메라를 from 에서 to 로 옮깁니다. 두 시점은 붙는 순간의 화면 비율로 한 번 계산합니다. */
function Flight({
  from,
  to,
  onDone,
}: {
  readonly from: (aspect: number) => CameraView;
  readonly to: (aspect: number) => CameraView;
  readonly onDone: () => void;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const [views] = useState(() => {
    const aspect = size.width / size.height;

    return { from: from(aspect), to: to(aspect) };
  });
  const elapsed = useRef(0);
  const done = useRef(false);

  useFrame((_state, delta) => {
    elapsed.current += Math.min(delta, 0.1);

    const progress = Math.min(elapsed.current / FLIGHT_SECONDS, 1);

    if (camera instanceof PerspectiveCamera) {
      aimCamera(camera, flightView(views.from, views.to, easeInOut(progress)));
    }

    if (progress >= 1 && !done.current) {
      done.current = true;
      onDone();
    }
  });

  return null;
}

/**
 * 진행 t(0~1)에서의 카메라입니다. 자리와 보는 점은 곧게 옮기고, 화각은 방이 화면에 담기는 폭으로 정합니다.
 * 폭 = 거리 × tan(화각/2) 를 "시작과 끝의 폭을 로그 비율로 잇는 폭"과 "화각을 곧게 옮긴 폭"으로 구해 FLIGHT_BLEND 로 섞습니다.
 */
function flightView(from: CameraView, to: CameraView, t: number): CameraView {
  const position = mix3(from.position, to.position, t);
  const target = mix3(from.target, to.target, t);
  const distance = gap(position, target);
  const widthOf = (view: CameraView) =>
    gap(view.position, view.target) *
    Math.tan(MathUtils.degToRad(view.fov) / 2);
  const steady = widthOf(from) ** (1 - t) * widthOf(to) ** t;
  const straight =
    distance *
    Math.tan(MathUtils.degToRad(from.fov + (to.fov - from.fov) * t) / 2);
  const width = steady ** (1 - FLIGHT_BLEND) * straight ** FLIGHT_BLEND;

  return {
    position,
    target,
    fov: MathUtils.radToDeg(2 * Math.atan(width / distance)),
  };
}

function mix3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function gap(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

// 카드의 캐릭터 그림 (실제로는 PNG) --------------------------------------

function Portrait({ framing }: { readonly framing: "head" | "body" }) {
  const head = framing === "head";

  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ toneMapping: NoToneMapping, alpha: true }}
      camera={{
        position: head ? [0, 0.62, 1.05] : [0, 0.42, 2.1],
        fov: head ? 28 : 26,
      }}
      onCreated={({ camera }) => {
        camera.lookAt(0, head ? 0.58 : 0.4, 0);
      }}
    >
      <hemisphereLight args={["#ffffff", "#f1dcc8", 2.2]} />
      <directionalLight position={[1.5, 3, 2.5]} intensity={1.6} />
      <Suspense fallback={null}>
        <Character ref={null} />
      </Suspense>
    </Canvas>
  );
}

// 세 모양이 함께 쓰는 것 -------------------------------------------------

interface OutsideProps {
  readonly profile: Profile;
  readonly door: Door;
  readonly typed: string;
  readonly problem: string | null;
  readonly notice: Notice;
  readonly namingSpot: NamingSpot;
  readonly onOpen: () => void;
  readonly onType: (typed: string) => void;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
}

interface InsideProps {
  readonly locked: boolean;
  readonly ownerName: string;
  readonly onExit: () => void;
}

interface TagProps {
  readonly name: string;
  readonly away: boolean;
  readonly size: number;
}

interface Look {
  readonly Outside: (props: OutsideProps) => ReactNode;
  readonly NamingWindow: (props: OutsideProps) => ReactNode;
  readonly Inside: (props: InsideProps) => ReactNode;
  readonly Tag: (props: TagProps) => ReactNode;
}

function isNaming(door: Door): boolean {
  return door === "naming" || door === "entering" || door === "refused";
}

function doorLabel(door: Door): string {
  switch (door) {
    case "connecting":
      return "연결 중";
    case "disconnected":
      return "연결 끊김";
    case "full":
    case "refused":
      return "꽉 참";
    case "open":
      return "입장하기";
    case "naming":
      return "입장";
    case "entering":
      return "들어가는 중";
  }
}

/** 이름 칸이 버튼 자리에 없을 때 카드 아래 버튼의 글자입니다. */
function cardDoorLabel(door: Door): string {
  switch (door) {
    case "naming":
      return "입장하기";
    case "entering":
      return "들어가는 중";
    default:
      return doorLabel(door);
  }
}

/** 이름 창이 떠 있는 동안에도 카드 아래 버튼은 누를 수 있는 모습으로 둡니다. */
function cardDoorLive(door: Door): boolean {
  return door === "open" || door === "naming";
}

function nameHint(door: Door, problem: string | null): string {
  if (door === "refused") {
    return "방금 자리가 찼습니다";
  }

  return problem ?? "Enter로 입장 · Esc로 닫기";
}

function nameBlocked(door: Door, problem: string | null): boolean {
  return door !== "naming" || problem !== null;
}

function onNameKey(
  event: KeyboardEvent<HTMLInputElement>,
  onSubmit: () => void,
  onCancel: () => void,
): void {
  // 한글을 조합하는 중의 Enter 는 글자를 확정할 뿐이라 입장으로 치지 않습니다.
  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
    onSubmit();
  } else if (event.key === "Escape") {
    onCancel();
  }
}

function nameProblem(raw: string): string | null {
  const name = raw.normalize("NFC").trim();

  if (name.length === 0) {
    return "이름을 적어 주세요";
  }

  if ([...name].length > LONGEST_NAME) {
    return `${LONGEST_NAME}자까지 적을 수 있습니다`;
  }

  return null;
}

// A: 말랑한 카드 ---------------------------------------------------------
// 카드와 버튼이 따로 떠 있는 둥근 조각입니다. 버튼은 알약 모양이고, 이름표는 꼬리가 달린 흰 알약입니다.

const A_INK = "#3a3046";
const A_MAUVE = "#b38cf0";

const A = {
  wrap: {
    position: "fixed",
    top: 20,
    left: 20,
    width: 288,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  card: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 22,
    background: "rgba(255, 255, 255, 0.86)",
    backdropFilter: "blur(8px)",
    boxShadow: "0 8px 24px rgba(120, 90, 140, 0.18)",
  },
  portrait: {
    width: 64,
    height: 64,
    flex: "none",
    borderRadius: "50%",
    overflow: "hidden",
    background: "#e6d6f6",
  },
  name: { fontSize: 17, fontWeight: 700, color: A_INK },
  status: { marginTop: 2, fontSize: 13, color: "#6d6378" },
  button: {
    height: 44,
    border: "none",
    borderRadius: 999,
    background: A_MAUVE,
    color: "#ffffff",
    fontSize: 15,
    fontWeight: 700,
    boxShadow: "0 6px 16px rgba(150, 110, 210, 0.35)",
    cursor: "pointer",
  },
  buttonOff: {
    height: 44,
    border: "none",
    borderRadius: 999,
    background: "#ddd3ea",
    color: "#8a8096",
    fontSize: 15,
    fontWeight: 700,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    padding: "0 16px",
    border: "2px solid #d9c8f3",
    borderRadius: 999,
    background: "#ffffff",
    color: A_INK,
    fontSize: 15,
    outline: "none",
  },
  window: {
    position: "fixed",
    top: 20,
    left: "50%",
    transform: "translateX(-50%)",
    width: 360,
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: 16,
    borderRadius: 22,
    background: "rgba(255, 255, 255, 0.92)",
    backdropFilter: "blur(8px)",
    boxShadow: "0 10px 30px rgba(120, 90, 140, 0.22)",
  },
  windowTitle: { paddingLeft: 4, fontSize: 14, fontWeight: 700, color: A_INK },
  hint: { paddingLeft: 16, fontSize: 12, color: "#8a8096" },
  hintBad: { paddingLeft: 16, fontSize: 12, color: "#c2506a" },
  notice: {
    padding: "8px 12px",
    border: "1px solid #f6d7a7",
    borderRadius: 14,
    background: "#fff4e6",
    color: "#7a5a2e",
    fontSize: 13,
  },
  exit: {
    position: "fixed",
    top: 20,
    left: 20,
    height: 40,
    padding: "0 18px",
    border: "none",
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.9)",
    color: A_INK,
    fontSize: 14,
    fontWeight: 700,
    boxShadow: "0 6px 18px rgba(120, 90, 140, 0.18)",
    cursor: "pointer",
  },
  guide: {
    position: "fixed",
    bottom: 20,
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "8px 14px",
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.7)",
    color: "#4b4257",
    fontSize: 13,
    whiteSpace: "nowrap",
  },
  key: {
    display: "inline-block",
    minWidth: 18,
    padding: "1px 6px",
    border: "1px solid #d8d0e2",
    borderRadius: 6,
    background: "#ffffff",
    fontSize: 12,
    fontWeight: 600,
    textAlign: "center",
  },
  tag: {
    padding: "3px 10px",
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.92)",
    color: A_INK,
    fontWeight: 600,
    boxShadow: "0 2px 8px rgba(80, 60, 100, 0.18)",
  },
  tagTail: {
    width: 0,
    height: 0,
    borderLeft: "5px solid transparent",
    borderRight: "5px solid transparent",
    borderTop: "6px solid rgba(255, 255, 255, 0.92)",
  },
} satisfies Record<string, CSSProperties>;

function OutsideA(props: OutsideProps) {
  const { profile, door, notice, onOpen } = props;

  return (
    <div style={A.wrap}>
      <div style={A.card}>
        <div style={A.portrait}>
          <Portrait framing="head" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={A.name}>{profile.name}</div>
          <div style={A.status}>{profile.status}</div>
        </div>
      </div>
      {isNaming(door) && props.namingSpot === "button" ? (
        <NamingA {...props} />
      ) : (
        <button
          type="button"
          className="proto-press"
          disabled={!cardDoorLive(door)}
          style={cardDoorLive(door) ? A.button : A.buttonOff}
          onClick={onOpen}
        >
          <span className={door === "connecting" ? "proto-pulse" : undefined}>
            {cardDoorLabel(door)}
          </span>
        </button>
      )}
      {notice === "none" ? null : (
        <div style={A.notice}>ⓘ {NOTICE_TEXT[notice]}</div>
      )}
    </div>
  );
}

function NamingA({
  door,
  typed,
  problem,
  onType,
  onSubmit,
  onCancel,
}: OutsideProps) {
  const blocked = nameBlocked(door, problem);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          autoFocus
          value={typed}
          placeholder="이름"
          disabled={door === "entering"}
          style={A.input}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onChange={(event) => {
            onType(event.target.value);
          }}
          onKeyDown={(event) => {
            onNameKey(event, onSubmit, onCancel);
          }}
        />
        <button
          type="button"
          className="proto-press"
          disabled={blocked}
          style={{
            ...(blocked ? A.buttonOff : A.button),
            padding: "0 18px",
            whiteSpace: "nowrap",
          }}
          onClick={onSubmit}
        >
          {doorLabel(door)}
        </button>
      </div>
      <div style={door === "refused" || problem !== null ? A.hintBad : A.hint}>
        {nameHint(door, problem)}
      </div>
    </div>
  );
}

function NamingWindowA(props: OutsideProps) {
  return (
    <div style={A.window}>
      <div style={A.windowTitle}>들어갈 때 쓸 이름</div>
      <NamingA {...props} />
    </div>
  );
}

function InsideA({ locked, onExit }: InsideProps) {
  return (
    <>
      <button
        type="button"
        className="proto-press"
        style={A.exit}
        onClick={onExit}
      >
        ← 나가기
      </button>
      <div style={A.guide}>
        {locked ? (
          <>
            <kbd style={A.key}>Esc</kbd> 잠금 풀기
          </>
        ) : (
          <>
            <kbd style={A.key}>W</kbd>
            <kbd style={A.key}>A</kbd>
            <kbd style={A.key}>S</kbd>
            <kbd style={A.key}>D</kbd> 걷기 · 오른쪽 버튼 끌기로 시점 ·{" "}
            <kbd style={A.key}>C</kbd> 마우스 잠금
          </>
        )}
      </div>
    </>
  );
}

function TagA({ name, away, size }: TagProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: away ? 0.5 : 1,
      }}
    >
      <div style={{ ...A.tag, fontSize: size }}>
        {name}
        {away ? " 💤" : ""}
      </div>
      <div style={A.tagTail} />
    </div>
  );
}

// B: 한 덩어리 패널 ------------------------------------------------------
// 큰 전신 그림이 위에 있고, 입장하기 버튼은 패널 맨 아래에 붙은 띠입니다. 이름표는 배경 없는 글자입니다.

const B_INK = "#2f2a33";
const B_HALO =
  "0 0 3px #ffffff, 0 0 3px #ffffff, 0 0 6px #ffffff, 0 0 6px #ffffff";

const B = {
  panel: {
    position: "fixed",
    top: 20,
    left: 20,
    width: 228,
    overflow: "hidden",
    border: "1px solid #efe4d8",
    borderRadius: 18,
    background: "#fffaf5",
    boxShadow: "0 4px 14px rgba(90, 70, 50, 0.12)",
  },
  portrait: {
    height: 176,
    background: "linear-gradient(160deg, #f7d5dd, #dce7f6)",
  },
  body: { padding: "12px 14px 14px" },
  name: { fontSize: 18, fontWeight: 700, color: B_INK },
  status: { marginTop: 4, fontSize: 13, color: "#6a6470", lineHeight: 1.45 },
  notice: {
    padding: "8px 14px",
    background: "#fde8ec",
    color: "#9a3d52",
    fontSize: 12,
  },
  footer: {
    width: "100%",
    height: 48,
    border: "none",
    borderTop: "1px solid #e3ebf5",
    background: "#b9d4f3",
    color: "#24364f",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
  },
  footerOff: {
    width: "100%",
    height: 48,
    border: "none",
    borderTop: "1px solid #efe4d8",
    background: "#eef0f3",
    color: "#9aa3ad",
    fontSize: 15,
    fontWeight: 700,
  },
  naming: { borderTop: "1px solid #efe4d8" },
  window: {
    position: "fixed",
    top: 20,
    left: "50%",
    transform: "translateX(-50%)",
    width: 320,
    overflow: "hidden",
    border: "1px solid #efe4d8",
    borderRadius: 18,
    background: "#fffaf5",
    boxShadow: "0 6px 20px rgba(90, 70, 50, 0.16)",
  },
  windowTitle: {
    padding: "12px 14px 10px",
    fontSize: 14,
    fontWeight: 700,
    color: B_INK,
  },
  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    height: 44,
    padding: "0 14px",
    border: "none",
    background: "#ffffff",
    color: B_INK,
    fontSize: 15,
    outline: "none",
  },
  hint: {
    padding: "4px 14px 8px",
    background: "#ffffff",
    fontSize: 12,
    color: "#9a94a0",
  },
  hintBad: {
    padding: "4px 14px 8px",
    background: "#ffffff",
    fontSize: 12,
    color: "#c2506a",
  },
  cancel: {
    flex: 1,
    height: 44,
    border: "none",
    borderTop: "1px solid #efe4d8",
    background: "#fffaf5",
    color: "#6a6470",
    fontSize: 14,
    cursor: "pointer",
  },
  here: {
    position: "fixed",
    top: 20,
    left: 20,
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "8px 8px 8px 14px",
    border: "1px solid #efe4d8",
    borderRadius: 14,
    background: "#fffaf5",
    boxShadow: "0 4px 14px rgba(90, 70, 50, 0.12)",
  },
  exit: {
    height: 34,
    padding: "0 14px",
    border: "none",
    borderRadius: 10,
    background: "#b9d4f3",
    color: "#24364f",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  guide: {
    position: "fixed",
    bottom: 18,
    left: "50%",
    transform: "translateX(-50%)",
    color: "#4b4257",
    fontSize: 13,
    textShadow: B_HALO,
    whiteSpace: "nowrap",
  },
  tag: { fontWeight: 700, color: B_INK, textShadow: B_HALO },
} satisfies Record<string, CSSProperties>;

function OutsideB(props: OutsideProps) {
  const { profile, door, notice, onOpen } = props;

  return (
    <div style={B.panel}>
      <div style={B.portrait}>
        <Portrait framing="body" />
      </div>
      <div style={B.body}>
        <div style={B.name}>{profile.name}</div>
        <div style={B.status}>“{profile.status}”</div>
      </div>
      {notice === "none" ? null : (
        <div style={B.notice}>{NOTICE_TEXT[notice]}</div>
      )}
      {isNaming(door) && props.namingSpot === "button" ? (
        <NamingB {...props} />
      ) : (
        <button
          type="button"
          disabled={!cardDoorLive(door)}
          style={cardDoorLive(door) ? B.footer : B.footerOff}
          onClick={onOpen}
        >
          <span className={door === "connecting" ? "proto-pulse" : undefined}>
            {cardDoorLabel(door)}
          </span>
        </button>
      )}
    </div>
  );
}

function NamingB({
  door,
  typed,
  problem,
  onType,
  onSubmit,
  onCancel,
}: OutsideProps) {
  const blocked = nameBlocked(door, problem);

  return (
    <div style={B.naming}>
      <input
        autoFocus
        value={typed}
        placeholder="들어갈 때 쓸 이름"
        disabled={door === "entering"}
        style={B.input}
        onFocus={(event) => {
          event.currentTarget.select();
        }}
        onChange={(event) => {
          onType(event.target.value);
        }}
        onKeyDown={(event) => {
          onNameKey(event, onSubmit, onCancel);
        }}
      />
      <div style={door === "refused" || problem !== null ? B.hintBad : B.hint}>
        {nameHint(door, problem)}
      </div>
      <div style={{ display: "flex" }}>
        <button
          type="button"
          disabled={door === "entering"}
          style={B.cancel}
          onClick={onCancel}
        >
          닫기
        </button>
        <button
          type="button"
          disabled={blocked}
          style={{ ...(blocked ? B.footerOff : B.footer), flex: 2 }}
          onClick={onSubmit}
        >
          {doorLabel(door)}
        </button>
      </div>
    </div>
  );
}

function NamingWindowB(props: OutsideProps) {
  return (
    <div style={B.window}>
      <div style={B.windowTitle}>들어갈 때 쓸 이름</div>
      <NamingB {...props} />
    </div>
  );
}

function InsideB({ locked, ownerName, onExit }: InsideProps) {
  return (
    <>
      <div style={B.here}>
        <span style={{ fontSize: 13, color: "#6a6470" }}>
          <b style={{ color: B_INK }}>{ownerName}</b>의 홈
        </span>
        <button type="button" style={B.exit} onClick={onExit}>
          나가기
        </button>
      </div>
      <div style={B.guide}>
        {locked
          ? "Esc로 잠금 풀기"
          : "WASD 걷기 · 오른쪽 버튼 끌기로 시점 · C 마우스 잠금"}
      </div>
    </>
  );
}

function TagB({ name, away, size }: TagProps) {
  return (
    <div
      style={{
        ...B.tag,
        fontSize: size,
        color: away ? "#9a94a0" : B_INK,
      }}
    >
      {away ? "💤 " : ""}
      {name}
    </div>
  );
}

// C: 장난감 스티커 -------------------------------------------------------
// 동그란 그림에서 상태 메시지가 말풍선으로 나오고, 버튼과 이름표는 아랫면이 두꺼운 장난감 블록입니다.

const C_INK = "#3d3346";

const C = {
  wrap: {
    position: "fixed",
    top: 22,
    left: 22,
    width: 300,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 14,
  },
  portrait: {
    width: 84,
    height: 84,
    overflow: "hidden",
    border: "4px solid #ffffff",
    borderRadius: "50%",
    background: "#c7e5c4",
    boxShadow: "0 4px 12px rgba(60, 90, 60, 0.2)",
  },
  name: {
    position: "relative",
    marginTop: -14,
    padding: "2px 10px",
    borderBottom: "3px solid #e2b874",
    borderRadius: 8,
    background: "#f6d7a7",
    color: "#5b4320",
    fontSize: 14,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },
  bubble: {
    position: "relative",
    marginTop: 14,
    padding: "10px 14px",
    borderRadius: 16,
    background: "#ffffff",
    color: C_INK,
    fontSize: 14,
    lineHeight: 1.4,
    boxShadow: "0 4px 12px rgba(60, 50, 70, 0.14)",
  },
  bubbleTail: {
    position: "absolute",
    top: 14,
    left: -8,
    width: 0,
    height: 0,
    borderTop: "7px solid transparent",
    borderBottom: "7px solid transparent",
    borderRight: "9px solid #ffffff",
  },
  button: {
    minWidth: 200,
    padding: "12px 22px",
    border: "none",
    borderBottom: "5px solid #d98f9b",
    borderRadius: 14,
    background: "#f5c1c8",
    color: "#5a2b33",
    fontSize: 16,
    fontWeight: 800,
    cursor: "pointer",
  },
  buttonOff: {
    minWidth: 200,
    padding: "12px 22px",
    border: "none",
    borderBottom: "5px solid #d4cbce",
    borderRadius: 14,
    background: "#ece6e8",
    color: "#9b8f93",
    fontSize: 16,
    fontWeight: 800,
  },
  input: {
    width: 170,
    height: 46,
    boxSizing: "border-box",
    padding: "0 14px",
    border: "3px solid #f5c1c8",
    borderRadius: 14,
    background: "#ffffff",
    color: C_INK,
    fontSize: 15,
    fontWeight: 700,
    outline: "none",
  },
  window: {
    position: "fixed",
    top: 22,
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: "14px 16px",
    borderBottom: "5px solid #e6d6f6",
    borderRadius: 18,
    background: "#ffffff",
    boxShadow: "0 6px 16px rgba(60, 50, 70, 0.18)",
  },
  windowTitle: { fontSize: 15, fontWeight: 800, color: C_INK },
  hint: { fontSize: 12, fontWeight: 600, color: "#9b8f93" },
  hintBad: { fontSize: 12, fontWeight: 700, color: "#c2506a" },
  notice: {
    padding: "8px 12px",
    borderRadius: 6,
    background: "#fff6c9",
    color: "#6b5a1f",
    fontSize: 13,
    boxShadow: "0 3px 8px rgba(110, 90, 30, 0.18)",
    transform: "rotate(-1.5deg)",
  },
  exit: {
    position: "fixed",
    top: 22,
    left: 22,
    padding: "10px 18px",
    border: "none",
    borderBottom: "5px solid #a9bfdc",
    borderRadius: 14,
    background: "#dce7f6",
    color: "#2c3e5a",
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
  },
  guide: {
    position: "fixed",
    bottom: 18,
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "8px 14px",
    borderRadius: 16,
    background: "rgba(255, 255, 255, 0.75)",
    color: C_INK,
    fontSize: 13,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  key: {
    display: "inline-block",
    minWidth: 20,
    padding: "2px 7px",
    border: "2px solid #d9d2dc",
    borderBottomWidth: 4,
    borderRadius: 7,
    background: "#ffffff",
    fontSize: 12,
    fontWeight: 800,
    textAlign: "center",
  },
  tag: {
    position: "relative",
    padding: "3px 9px",
    borderBottom: "3px solid #e6d6f6",
    borderRadius: 10,
    background: "#ffffff",
    color: C_INK,
    fontWeight: 800,
  },
  tagAway: {
    position: "absolute",
    top: -12,
    right: -14,
    padding: "1px 5px",
    borderRadius: 999,
    background: "#ffffff",
    fontSize: 13,
    boxShadow: "0 2px 6px rgba(60, 50, 70, 0.2)",
  },
} satisfies Record<string, CSSProperties>;

function OutsideC(props: OutsideProps) {
  const { profile, door, notice, onOpen } = props;

  return (
    <div style={C.wrap}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            flex: "none",
          }}
        >
          <div style={C.portrait}>
            <Portrait framing="head" />
          </div>
          <div style={C.name}>{profile.name}</div>
        </div>
        <div style={C.bubble}>
          <div style={C.bubbleTail} />
          {profile.status}
        </div>
      </div>
      {isNaming(door) && props.namingSpot === "button" ? (
        <NamingC {...props} />
      ) : (
        <button
          type="button"
          className="proto-chunky"
          disabled={!cardDoorLive(door)}
          style={cardDoorLive(door) ? C.button : C.buttonOff}
          onClick={onOpen}
        >
          <span className={door === "connecting" ? "proto-pulse" : undefined}>
            {cardDoorLabel(door)}
          </span>
        </button>
      )}
      {notice === "none" ? null : (
        <div style={C.notice}>📌 {NOTICE_TEXT[notice]}</div>
      )}
    </div>
  );
}

function NamingC({
  door,
  typed,
  problem,
  onType,
  onSubmit,
  onCancel,
}: OutsideProps) {
  const blocked = nameBlocked(door, problem);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <input
          autoFocus
          value={typed}
          placeholder="이름"
          disabled={door === "entering"}
          style={C.input}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onChange={(event) => {
            onType(event.target.value);
          }}
          onKeyDown={(event) => {
            onNameKey(event, onSubmit, onCancel);
          }}
        />
        <button
          type="button"
          className="proto-chunky"
          disabled={blocked}
          style={{
            ...(blocked ? C.buttonOff : C.button),
            minWidth: 0,
            padding: "10px 16px",
            whiteSpace: "nowrap",
          }}
          onClick={onSubmit}
        >
          {doorLabel(door)}
        </button>
      </div>
      <div style={door === "refused" || problem !== null ? C.hintBad : C.hint}>
        {nameHint(door, problem)}
      </div>
    </div>
  );
}

function NamingWindowC(props: OutsideProps) {
  return (
    <div style={C.window}>
      <div style={C.windowTitle}>들어갈 때 쓸 이름</div>
      <NamingC {...props} />
    </div>
  );
}

function InsideC({ locked, onExit }: InsideProps) {
  return (
    <>
      <button
        type="button"
        className="proto-chunky"
        style={C.exit}
        onClick={onExit}
      >
        🚪 나가기
      </button>
      <GuideC locked={locked} />
    </>
  );
}

function GuideC({ locked }: { readonly locked: boolean }) {
  return (
    <div style={C.guide}>
      {locked ? (
        <>
          <kbd style={C.key}>Esc</kbd> 잠금 풀기
        </>
      ) : (
        <>
          <kbd style={C.key}>W</kbd>
          <kbd style={C.key}>A</kbd>
          <kbd style={C.key}>S</kbd>
          <kbd style={C.key}>D</kbd> 걷기
          <kbd style={C.key}>오른쪽 끌기</kbd> 시점
          <kbd style={C.key}>C</kbd> 마우스 잠금
        </>
      )}
    </div>
  );
}

function TagC({ name, away, size }: TagProps) {
  return (
    <div style={{ ...C.tag, fontSize: size, opacity: away ? 0.55 : 1 }}>
      {name}
      {away ? <span style={C.tagAway}>💤</span> : null}
    </div>
  );
}

// D: 조합 1, 향수 먼저 ---------------------------------------------------
// docs/research/home-screen-ui.md 의 조합 1입니다. 카드는 B 의 세로 패널(싸이월드 미니홈피의 왼쪽 프로필 영역과 같은 배치),
// 버튼은 B 처럼 패널 아래에 붙이되 C 처럼 아랫면이 두껍고 더 진한 색이며, 이름표와 조작 안내는 C 입니다.

const D_FACE = "#a9c8f0";
const D_EDGE = "#7da2d4";
const D_INK = "#1d3354";

const D = {
  door: { padding: "2px 12px 14px" },
  button: {
    width: "100%",
    padding: "11px 0",
    border: "none",
    borderBottom: `5px solid ${D_EDGE}`,
    borderRadius: 12,
    background: D_FACE,
    color: D_INK,
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
  },
  buttonOff: {
    width: "100%",
    padding: "11px 0",
    border: "none",
    borderBottom: "5px solid #d5dae1",
    borderRadius: 12,
    background: "#eef0f3",
    color: "#9aa3ad",
    fontSize: 15,
    fontWeight: 800,
  },
  cancel: {
    flex: "none",
    padding: "11px 14px",
    whiteSpace: "nowrap",
    border: "none",
    borderBottom: "5px solid #e2d8cc",
    borderRadius: 12,
    background: "#f6efe7",
    color: "#6a6470",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    height: 44,
    padding: "0 12px",
    border: `3px solid ${D_FACE}`,
    borderRadius: 12,
    background: "#ffffff",
    color: B_INK,
    fontSize: 15,
    fontWeight: 700,
    outline: "none",
  },
  hint: { fontSize: 12, color: "#9a94a0" },
  hintBad: { fontSize: 12, fontWeight: 700, color: "#c2506a" },
  window: {
    position: "fixed",
    top: 20,
    left: "50%",
    transform: "translateX(-50%)",
    width: 320,
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: 14,
    border: "1px solid #efe4d8",
    borderRadius: 18,
    background: "#fffaf5",
    boxShadow: "0 6px 20px rgba(90, 70, 50, 0.16)",
  },
  windowTitle: { fontSize: 14, fontWeight: 700, color: B_INK },
  exit: {
    padding: "7px 14px",
    border: "none",
    borderBottom: `4px solid ${D_EDGE}`,
    borderRadius: 10,
    background: D_FACE,
    color: D_INK,
    fontSize: 14,
    fontWeight: 800,
    cursor: "pointer",
  },
} satisfies Record<string, CSSProperties>;

function OutsideD(props: OutsideProps) {
  const { profile, door, notice, onOpen } = props;

  return (
    <div style={B.panel}>
      <div style={B.portrait}>
        <Portrait framing="body" />
      </div>
      <div style={B.body}>
        <div style={B.name}>{profile.name}</div>
        <div style={B.status}>“{profile.status}”</div>
      </div>
      {notice === "none" ? null : (
        <div style={B.notice}>{NOTICE_TEXT[notice]}</div>
      )}
      <div style={D.door}>
        {isNaming(door) && props.namingSpot === "button" ? (
          <NamingD {...props} />
        ) : (
          <button
            type="button"
            className="proto-chunky"
            disabled={!cardDoorLive(door)}
            style={cardDoorLive(door) ? D.button : D.buttonOff}
            onClick={onOpen}
          >
            <span className={door === "connecting" ? "proto-pulse" : undefined}>
              {cardDoorLabel(door)}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

function NamingD({
  door,
  typed,
  problem,
  onType,
  onSubmit,
  onCancel,
}: OutsideProps) {
  const blocked = nameBlocked(door, problem);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input
        autoFocus
        value={typed}
        placeholder="이름"
        disabled={door === "entering"}
        style={D.input}
        onFocus={(event) => {
          event.currentTarget.select();
        }}
        onChange={(event) => {
          onType(event.target.value);
        }}
        onKeyDown={(event) => {
          onNameKey(event, onSubmit, onCancel);
        }}
      />
      <div style={door === "refused" || problem !== null ? D.hintBad : D.hint}>
        {nameHint(door, problem)}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="proto-chunky"
          disabled={door === "entering"}
          style={D.cancel}
          onClick={onCancel}
        >
          닫기
        </button>
        <button
          type="button"
          className="proto-chunky"
          disabled={blocked}
          style={blocked ? D.buttonOff : D.button}
          onClick={onSubmit}
        >
          {doorLabel(door)}
        </button>
      </div>
    </div>
  );
}

function NamingWindowD(props: OutsideProps) {
  return (
    <div style={D.window}>
      <div style={D.windowTitle}>들어갈 때 쓸 이름</div>
      <NamingD {...props} />
    </div>
  );
}

function InsideD({ locked, ownerName, onExit }: InsideProps) {
  return (
    <>
      <div style={B.here}>
        <span style={{ fontSize: 13, color: "#6a6470" }}>
          <b style={{ color: B_INK }}>{ownerName}</b>의 홈
        </span>
        <button
          type="button"
          className="proto-chunky"
          style={D.exit}
          onClick={onExit}
        >
          나가기
        </button>
      </div>
      <GuideC locked={locked} />
    </>
  );
}

// E: 조합 2, 가림 최소 ---------------------------------------------------
// docs/research/home-screen-ui.md 의 조합 2입니다. 배치는 A(가로 카드와 그 아래 따로 뜬 버튼)이되,
// 반투명과 흐림 대신 C 의 흰 바탕과 두꺼운 아랫면을 쓰고, 이름표와 조작 안내와 나가기는 C 입니다.

const E_FACE = "#c4a8f4";
const E_EDGE = "#9d7fd6";
const E_INK = "#34225a";

const E = {
  card: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderBottom: "5px solid #e6d6f6",
    borderRadius: 20,
    background: "#ffffff",
    boxShadow: "0 4px 12px rgba(60, 50, 70, 0.14)",
  },
  name: { fontSize: 17, fontWeight: 800, color: C_INK },
  status: { marginTop: 2, fontSize: 13, color: "#6d6378" },
  button: {
    height: 50,
    border: "none",
    borderBottom: `5px solid ${E_EDGE}`,
    borderRadius: 14,
    background: E_FACE,
    color: E_INK,
    fontSize: 16,
    fontWeight: 800,
    cursor: "pointer",
  },
  buttonOff: {
    height: 50,
    border: "none",
    borderBottom: "5px solid #d4cbce",
    borderRadius: 14,
    background: "#ece6e8",
    color: "#9b8f93",
    fontSize: 16,
    fontWeight: 800,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 48,
    boxSizing: "border-box",
    padding: "0 14px",
    border: "3px solid #d9c8f3",
    borderRadius: 14,
    background: "#ffffff",
    color: C_INK,
    fontSize: 15,
    fontWeight: 700,
    outline: "none",
  },
  window: {
    position: "fixed",
    top: 22,
    left: "50%",
    transform: "translateX(-50%)",
    width: 340,
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: "14px 16px",
    borderBottom: "5px solid #e6d6f6",
    borderRadius: 18,
    background: "#ffffff",
    boxShadow: "0 6px 16px rgba(60, 50, 70, 0.18)",
  },
} satisfies Record<string, CSSProperties>;

function OutsideE(props: OutsideProps) {
  const { profile, door, notice, onOpen } = props;

  return (
    <div style={{ ...A.wrap, gap: 12 }}>
      <div style={E.card}>
        <div style={A.portrait}>
          <Portrait framing="head" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={E.name}>{profile.name}</div>
          <div style={E.status}>{profile.status}</div>
        </div>
      </div>
      {isNaming(door) && props.namingSpot === "button" ? (
        <NamingE {...props} />
      ) : (
        <button
          type="button"
          className="proto-chunky"
          disabled={!cardDoorLive(door)}
          style={cardDoorLive(door) ? E.button : E.buttonOff}
          onClick={onOpen}
        >
          <span className={door === "connecting" ? "proto-pulse" : undefined}>
            {cardDoorLabel(door)}
          </span>
        </button>
      )}
      {notice === "none" ? null : (
        <div style={{ ...C.notice, alignSelf: "flex-start" }}>
          📌 {NOTICE_TEXT[notice]}
        </div>
      )}
    </div>
  );
}

function NamingE({
  door,
  typed,
  problem,
  onType,
  onSubmit,
  onCancel,
}: OutsideProps) {
  const blocked = nameBlocked(door, problem);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <input
          autoFocus
          value={typed}
          placeholder="이름"
          disabled={door === "entering"}
          style={E.input}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onChange={(event) => {
            onType(event.target.value);
          }}
          onKeyDown={(event) => {
            onNameKey(event, onSubmit, onCancel);
          }}
        />
        <button
          type="button"
          className="proto-chunky"
          disabled={blocked}
          style={{
            ...(blocked ? E.buttonOff : E.button),
            height: 48,
            padding: "0 16px",
            whiteSpace: "nowrap",
          }}
          onClick={onSubmit}
        >
          {doorLabel(door)}
        </button>
      </div>
      <div style={door === "refused" || problem !== null ? C.hintBad : C.hint}>
        {nameHint(door, problem)}
      </div>
    </div>
  );
}

function NamingWindowE(props: OutsideProps) {
  return (
    <div style={E.window}>
      <div style={C.windowTitle}>들어갈 때 쓸 이름</div>
      <NamingE {...props} />
    </div>
  );
}

const LOOKS: Record<Variant, Look> = {
  A: {
    Outside: OutsideA,
    NamingWindow: NamingWindowA,
    Inside: InsideA,
    Tag: TagA,
  },
  B: {
    Outside: OutsideB,
    NamingWindow: NamingWindowB,
    Inside: InsideB,
    Tag: TagB,
  },
  C: {
    Outside: OutsideC,
    NamingWindow: NamingWindowC,
    Inside: InsideC,
    Tag: TagC,
  },
  D: {
    Outside: OutsideD,
    NamingWindow: NamingWindowD,
    Inside: InsideD,
    Tag: TagC,
  },
  E: {
    Outside: OutsideE,
    NamingWindow: NamingWindowE,
    Inside: InsideC,
    Tag: TagC,
  },
};

// 어두워짐 ---------------------------------------------------------------

function playDim(
  layer: HTMLDivElement | null,
  dim: Dim,
  playing: RefObject<number | null>,
  swap: () => void,
): void {
  if (!layer) {
    swap();

    return;
  }

  if (playing.current !== null) {
    cancelAnimationFrame(playing.current);
  }

  const total = (dim.fade * 2 + dim.hold) * 1000;
  const start = performance.now();
  const swapAt = (dim.fade + dim.hold / 2) / (dim.fade * 2 + dim.hold);
  let swapped = false;

  const tick = (now: number) => {
    const progress = Math.min((now - start) / total, 1);

    layer.style.opacity = String(dimOpacity(dim, progress));

    if (!swapped && progress >= swapAt) {
      swapped = true;
      swap();
    }

    if (progress < 1) {
      playing.current = requestAnimationFrame(tick);
    } else {
      playing.current = null;
      layer.style.opacity = "0";
    }
  };

  playing.current = requestAnimationFrame(tick);
}

function dimOpacity({ fade, hold }: Dim, progress: number): number {
  if (progress <= 0) {
    return 0;
  }

  const time = progress * (fade * 2 + hold);

  if (time < fade) {
    return smooth(time / fade);
  }

  if (time < fade + hold) {
    return 1;
  }

  return smooth(1 - (time - fade - hold) / fade);
}

function smooth(x: number): number {
  const clamped = Math.min(Math.max(x, 0), 1);

  return clamped * clamped * (3 - 2 * clamped);
}

// 마우스 잠금 ------------------------------------------------------------

function usePointerLocked(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("pointerlockchange", onChange);

      return () => {
        document.removeEventListener("pointerlockchange", onChange);
      };
    },
    () => document.pointerLockElement !== null,
    () => false,
  );
}

// 패널 -------------------------------------------------------------------

const PANEL: CSSProperties = {
  position: "fixed",
  top: 12,
  right: 12,
  bottom: 12,
  width: 270,
  overflowY: "auto",
  padding: 12,
  borderRadius: 10,
  background: "rgba(28, 26, 33, 0.94)",
  color: "#eeeeee",
  fontFamily: "ui-monospace, Menlo, monospace",
  fontSize: 11,
};

const PANEL_HEAD: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: 8,
  fontSize: 12,
};

const PANEL_ROW: CSSProperties = {
  display: "flex",
  gap: 6,
  alignItems: "center",
  margin: "2px 0",
};

const PANEL_BUTTON: CSSProperties = {
  padding: "3px 8px",
  border: "1px solid #555",
  borderRadius: 6,
  background: "#2d2a35",
  color: "#eeeeee",
  fontFamily: "inherit",
  fontSize: 11,
  cursor: "pointer",
};

const PANEL_INPUT: CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  marginTop: 4,
  padding: "3px 6px",
  border: "1px solid #555",
  borderRadius: 4,
  background: "#15131a",
  color: "#eeeeee",
  fontSize: 12,
};

const PANEL_PRE: CSSProperties = {
  margin: "0 0 6px",
  whiteSpace: "pre-wrap",
  wordBreak: "break-all",
  color: "#b8f0c0",
};

function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid #3a3742" }}
    >
      <div style={{ marginBottom: 4, color: "#a99fbe" }}>{title}</div>
      {children}
    </div>
  );
}

function Choices<T extends string>({
  options,
  value,
  onChange,
}: {
  readonly options: readonly { readonly value: T; readonly name: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          style={{
            ...PANEL_BUTTON,
            background: option.value === value ? "#7a5cc0" : "#2d2a35",
          }}
          onClick={() => {
            onChange(option.value);
          }}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (value: number) => void;
}) {
  return (
    <label style={{ display: "block", margin: "6px 0" }}>
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ display: "block", width: "100%" }}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
      />
    </label>
  );
}

// 모양 고르기 -----------------------------------------------------------

function useVariant(): [Variant, (variant: Variant) => void] {
  const [variant, setVariant] = useState<Variant>("A");

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("variant");
    const found = VARIANT_KEYS.find((key) => key === fromUrl);

    if (found) {
      setVariant(found);
    }
  }, []);

  return [
    variant,
    (next) => {
      setVariant(next);
      window.history.replaceState(null, "", `?variant=${next}`);
    },
  ];
}

const BAR: CSSProperties = {
  position: "fixed",
  bottom: 20,
  left: 72,
  display: "flex",
  gap: 10,
  alignItems: "center",
  padding: "6px 10px",
  borderRadius: 999,
  background: "#111111",
  color: "#ffffff",
  fontFamily: "ui-monospace, Menlo, monospace",
  fontSize: 12,
  boxShadow: "0 4px 14px rgba(0, 0, 0, 0.3)",
};

const BAR_BUTTON: CSSProperties = {
  border: "none",
  background: "transparent",
  color: "#ffffff",
  fontSize: 14,
  cursor: "pointer",
};

function VariantBar({
  variant,
  setVariant,
}: {
  readonly variant: Variant;
  readonly setVariant: (variant: Variant) => void;
}) {
  const shift = (by: number) => {
    const index = VARIANT_KEYS.indexOf(variant);
    const next =
      VARIANT_KEYS[(index + by + VARIANT_KEYS.length) % VARIANT_KEYS.length];

    if (next) {
      setVariant(next);
    }
  };

  const latest = useRef(shift);

  useEffect(() => {
    latest.current = shift;
  });

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        latest.current(-1);
      } else if (event.key === "ArrowRight") {
        latest.current(1);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <div style={BAR}>
      <button
        type="button"
        style={BAR_BUTTON}
        onClick={() => {
          shift(-1);
        }}
      >
        ←
      </button>
      <span>
        {variant} ({VARIANTS[variant]})
      </span>
      <button
        type="button"
        style={BAR_BUTTON}
        onClick={() => {
          shift(1);
        }}
      >
        →
      </button>
    </div>
  );
}

/* eslint-enable complexity, max-params, react-hooks/immutability, react-hooks/set-state-in-effect, @typescript-eslint/switch-exhaustiveness-check -- 위에서 끈 규칙을 파일 끝에서 다시 켭니다. */
