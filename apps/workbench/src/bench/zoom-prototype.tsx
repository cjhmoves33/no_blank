// 프로토타입: 디오라마 시점과 3인칭 시점의 휠 줌은 어떤 방식과 범위가 좋을까?
// 디오라마 시점에서 커서를 따라 방이 살짝 기울면 어떤 느낌일까?
// 작업대의 /room 화면 왼쪽 아래 패널에서 값을 바꿉니다. 바꾼 값은 바로 반영됩니다. main 에 병합하지 않습니다.

import type { Room as BuiltRoom } from "@no-blank/room-rules";
import { aimCamera, type CameraView, dioramaView } from "@no-blank/room-scene";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";

interface ZoomSettings {
  readonly method: "fov" | "dolly";
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly center: "room" | "cursor";
  readonly walkRange: number;
  readonly edge: "stop" | "spring";
  readonly step: number;
  readonly follow: number;
  readonly tilt: "on" | "off";
  readonly tiltWay: "toward" | "away";
  readonly tiltYaw: number;
  readonly tiltPitch: number;
  readonly tiltTime: number;
}

type Variant = "정한 값" | "A" | "B" | "C" | "D";

const VARIANT_NAMES: readonly Variant[] = ["정한 값", "A", "B", "C", "D"];

const TILT = {
  tilt: "on",
  tiltWay: "toward",
  tiltYaw: 1.5,
  tiltPitch: 1,
  tiltTime: 0.7,
} as const;

const VARIANTS: Record<Variant, ZoomSettings> = {
  "정한 값": {
    method: "fov",
    minZoom: 0.95,
    maxZoom: 1.15,
    center: "cursor",
    walkRange: 0.2,
    edge: "stop",
    step: 0.08,
    follow: 0.25,
    ...TILT,
  },
  A: {
    method: "fov",
    minZoom: 1,
    maxZoom: 1.25,
    center: "room",
    walkRange: 0.2,
    edge: "stop",
    step: 0.08,
    follow: 0.12,
    ...TILT,
  },
  B: {
    method: "fov",
    minZoom: 0.9,
    maxZoom: 1.25,
    center: "cursor",
    walkRange: 0.2,
    edge: "spring",
    step: 0.08,
    follow: 0.12,
    ...TILT,
  },
  C: {
    method: "dolly",
    minZoom: 1,
    maxZoom: 1.25,
    center: "room",
    walkRange: 0.3,
    edge: "stop",
    step: 0.08,
    follow: 0.12,
    ...TILT,
  },
  D: {
    method: "dolly",
    minZoom: 0.9,
    maxZoom: 1.25,
    center: "cursor",
    walkRange: 0.3,
    edge: "spring",
    step: 0.08,
    follow: 0.12,
    ...TILT,
  },
};

/** room-scene 의 THIRD_PERSON.distance 와 같은 값입니다. */
const WALK_DISTANCE = 2.6;
const PIXELS_PER_NOTCH = 100;
const PINCH_BOOST = 4;
const SPRING_ROOM = 0.04;
const SPRING_GIVE = 0.35;
const SPRING_WAIT_MS = 140;
const LONGEST_FRAME = 0.1;
const UP = new Vector3(0, 1, 0);

export interface ZoomPrototype {
  readonly settingsRef: RefObject<ZoomSettings>;
  readonly walkDistanceRef: RefObject<number>;
  readonly dioramaZoomRef: RefObject<number>;
  readonly resets: number;
  readonly panel: ReactNode;
}

export function useZoomPrototype(): ZoomPrototype {
  const [variant, setVariant] = useState<Variant>("정한 값");
  const [values, setValues] = useState<ZoomSettings>(VARIANTS["정한 값"]);
  const [resets, setResets] = useState(0);
  const settingsRef = useRef<ZoomSettings>(VARIANTS["정한 값"]);
  const walkDistanceRef = useRef(WALK_DISTANCE);
  const dioramaZoomRef = useRef(1);

  useEffect(() => {
    settingsRef.current = values;
  }, [values]);

  const choose = (next: Variant) => {
    setVariant(next);
    setValues(VARIANTS[next]);
  };

  const reset = () => {
    walkDistanceRef.current = WALK_DISTANCE;
    setResets((count) => count + 1);
  };

  return {
    settingsRef,
    walkDistanceRef,
    dioramaZoomRef,
    resets,
    panel: (
      <ZoomPanel
        variant={variant}
        values={values}
        onVariant={choose}
        onChange={setValues}
        onReset={reset}
        dioramaZoomRef={dioramaZoomRef}
        walkDistanceRef={walkDistanceRef}
      />
    ),
  };
}

interface Pan {
  readonly x: number;
  readonly y: number;
}

interface Range {
  readonly low: number;
  readonly high: number;
}

interface DioramaZoom {
  readonly raw: number;
  readonly target: number;
  readonly now: number;
  readonly panTarget: Pan;
  readonly panNow: Pan;
  readonly lastWheel: number;
}

const DIORAMA_REST: DioramaZoom = {
  raw: 1,
  target: 1,
  now: 1,
  panTarget: { x: 0, y: 0 },
  panNow: { x: 0, y: 0 },
  lastWheel: 0,
};

export interface ZoomDioramaCameraProps {
  readonly room: BuiltRoom;
  readonly settingsRef: RefObject<ZoomSettings>;
  readonly readoutRef: RefObject<number>;
}

export function ZoomDioramaCamera({
  room,
  settingsRef,
  readoutRef,
}: ZoomDioramaCameraProps) {
  const camera = useThree((three) => three.camera);
  const surface = useThree((three) => three.gl.domElement);
  const width = useThree((three) => three.size.width);
  const height = useThree((three) => three.size.height);
  const aspect = height === 0 ? 1 : width / height;
  const base = useMemo(() => dioramaView(room.layout, aspect), [room, aspect]);
  const baseRef = useRef(base);
  const zoomRef = useRef<DioramaZoom>(DIORAMA_REST);
  const cursorRef = useRef<Cursor | null>(null);
  const tiltRef = useRef<Pan>({ x: 0, y: 0 });

  useEffect(() => {
    baseRef.current = base;
  }, [base]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      cursorRef.current = cursorOn(surface, event);
    };

    const onLeave = () => {
      cursorRef.current = null;
    };

    surface.addEventListener("pointermove", onMove);
    surface.addEventListener("pointerleave", onLeave);

    return () => {
      surface.removeEventListener("pointermove", onMove);
      surface.removeEventListener("pointerleave", onLeave);
    };
  }, [surface]);

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();

      const chosen = settingsRef.current;
      const range = { low: chosen.minZoom, high: chosen.maxZoom };
      const before = zoomRef.current;
      const raw = windUp(
        before.raw * (1 + chosen.step) ** -wheelNotches(event),
        range,
        chosen.edge,
      );
      const target = bounded(raw, range, chosen.edge);

      zoomRef.current = {
        ...before,
        raw,
        target,
        panTarget:
          chosen.center === "cursor"
            ? panTowardCursor(before.panTarget, {
                event,
                surface,
                shrink:
                  halfHeight(baseRef.current) / before.target -
                  halfHeight(baseRef.current) / target,
              })
            : before.panTarget,
        lastWheel: performance.now(),
      };
    };

    surface.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      surface.removeEventListener("wheel", onWheel);
    };
  }, [surface, settingsRef]);

  useFrame((_three, delta) => {
    if (!(camera instanceof PerspectiveCamera)) {
      return;
    }

    const chosen = settingsRef.current;
    const zoom = settle(zoomRef.current, chosen);
    const half = halfHeight(base);
    const slack = Math.max(0, half - half / zoom.target);
    const panTarget =
      chosen.center === "room"
        ? { x: 0, y: 0 }
        : {
            x: MathUtils.clamp(
              zoom.panTarget.x,
              -slack * aspect,
              slack * aspect,
            ),
            y: MathUtils.clamp(zoom.panTarget.y, -slack, slack),
          };
    const k = followRate(delta, chosen);
    const now = zoom.now + (zoom.target - zoom.now) * k;
    const panNow = {
      x: zoom.panNow.x + (panTarget.x - zoom.panNow.x) * k,
      y: zoom.panNow.y + (panTarget.y - zoom.panNow.y) * k,
    };

    const tiltTarget = tiltToward(cursorRef.current, chosen);
    const tiltK =
      1 - Math.exp(-Math.min(delta, LONGEST_FRAME) / chosen.tiltTime);
    const tilt = {
      x: tiltRef.current.x + (tiltTarget.x - tiltRef.current.x) * tiltK,
      y: tiltRef.current.y + (tiltTarget.y - tiltRef.current.y) * tiltK,
    };

    tiltRef.current = tilt;
    zoomRef.current = { ...zoom, now, panTarget, panNow };
    readoutRef.current = now;
    aimCamera(
      camera,
      zoomedView(tilted(base, tilt), {
        zoom: now,
        pan: panNow,
        method: chosen.method,
      }),
    );
  });

  return null;
}

interface WalkZoom {
  readonly raw: number;
  readonly target: number;
  readonly lastWheel: number;
}

export interface WalkZoomProps {
  readonly settingsRef: RefObject<ZoomSettings>;
  readonly distanceRef: RefObject<number>;
}

/** 3인칭 시점에서 휠로 카메라 거리를 바꿉니다. 휠을 아래로 굴리면 멀어집니다. */
export function WalkZoom({ settingsRef, distanceRef }: WalkZoomProps) {
  const surface = useThree((three) => three.gl.domElement);
  const walkRef = useRef<WalkZoom>({
    raw: WALK_DISTANCE,
    target: WALK_DISTANCE,
    lastWheel: 0,
  });

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();

      const chosen = settingsRef.current;
      const range = walkRange(chosen);
      const raw = windUp(
        walkRef.current.raw * (1 + chosen.step) ** wheelNotches(event),
        range,
        chosen.edge,
      );

      walkRef.current = {
        raw,
        target: bounded(raw, range, chosen.edge),
        lastWheel: performance.now(),
      };
    };

    surface.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      surface.removeEventListener("wheel", onWheel);
    };
  }, [surface, settingsRef]);

  useFrame((_three, delta) => {
    const chosen = settingsRef.current;
    const range = walkRange(chosen);
    const walk = walkRef.current;
    const resting =
      chosen.edge === "stop" ||
      performance.now() - walk.lastWheel > SPRING_WAIT_MS;
    const raw = resting
      ? MathUtils.clamp(walk.raw, range.low, range.high)
      : walk.raw;
    const target = resting ? raw : walk.target;

    walkRef.current = { ...walk, raw, target };
    distanceRef.current +=
      (target - distanceRef.current) * followRate(delta, chosen);
  });

  return null;
}

/** 휠을 멈춘 뒤에는 끝을 넘었던 배율을 범위 안으로 되돌립니다. */
function settle(zoom: DioramaZoom, chosen: ZoomSettings): DioramaZoom {
  if (
    chosen.edge === "spring" &&
    performance.now() - zoom.lastWheel <= SPRING_WAIT_MS
  ) {
    return zoom;
  }

  const raw = MathUtils.clamp(zoom.raw, chosen.minZoom, chosen.maxZoom);

  return { ...zoom, raw, target: raw };
}

function followRate(delta: number, chosen: ZoomSettings): number {
  return 1 - Math.exp(-Math.min(delta, LONGEST_FRAME) / chosen.follow);
}

function walkRange(chosen: ZoomSettings): Range {
  return {
    low: WALK_DISTANCE * (1 - chosen.walkRange),
    high: WALK_DISTANCE * (1 + chosen.walkRange),
  };
}

interface CursorShift {
  readonly event: WheelEvent;
  readonly surface: HTMLElement;
  readonly shrink: number;
}

/** 커서가 가리키던 곳이 확대한 뒤에도 커서 아래에 남도록 보는 점을 옮깁니다. */
function panTowardCursor(pan: Pan, { event, surface, shrink }: CursorShift) {
  const rect = surface.getBoundingClientRect();
  const cursorX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const cursorY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

  return {
    x: pan.x + cursorX * (rect.width / rect.height) * shrink,
    y: pan.y + cursorY * shrink,
  };
}

/** 캔버스 위의 커서 자리입니다. 가운데가 0, 오른쪽과 위쪽 끝이 1 입니다. */
interface Cursor {
  readonly x: number;
  readonly y: number;
}

function cursorOn(surface: HTMLElement, event: PointerEvent): Cursor {
  const rect = surface.getBoundingClientRect();

  return {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
  };
}

/** 기울 각도(도)입니다. x 는 좌우, y 는 위아래이고, 커서가 캔버스 밖에 있으면 0 입니다. */
function tiltToward(cursor: Cursor | null, chosen: ZoomSettings): Pan {
  if (!cursor || chosen.tilt === "off") {
    return { x: 0, y: 0 };
  }

  const sign = chosen.tiltWay === "toward" ? -1 : 1;

  return {
    x: sign * cursor.x * chosen.tiltYaw,
    y: sign * cursor.y * chosen.tiltPitch,
  };
}

/**
 * 카메라를 보는 점 둘레로 tilt(도)만큼 옮깁니다. 카메라가 커서의 반대쪽으로 가면 가까운 모서리가 커서 쪽으로 오므로,
 * 방이 커서를 바라보듯 기웁니다.
 */
function tilted(view: CameraView, tilt: Pan): CameraView {
  const position = new Vector3(...view.position);
  const target = new Vector3(...view.target);
  const offset = position.clone().sub(target);
  const distance = offset.length();
  const forward = offset.clone().negate().normalize();
  const right = forward.clone().cross(UP).normalize();
  const up = right.clone().cross(forward);
  const moved = offset
    .addScaledVector(right, Math.tan(MathUtils.degToRad(tilt.x)) * distance)
    .addScaledVector(up, Math.tan(MathUtils.degToRad(tilt.y)) * distance)
    .setLength(distance);

  return { ...view, position: target.clone().add(moved).toArray() };
}

/** 휠을 굴린 양을 마우스 휠 칸 수로 바꿉니다. 위로 굴리면 음수입니다. */
function wheelNotches(event: WheelEvent): number {
  let unit = 1;

  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    unit = 16;
  } else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    unit = window.innerHeight;
  }

  return (
    (event.deltaY * unit * (event.ctrlKey ? PINCH_BOOST : 1)) / PIXELS_PER_NOTCH
  );
}

/** 끝을 넘어 계속 굴린 양이 쌓여, 되돌릴 때 한참 굴려야 하는 일이 없게 합니다. */
function windUp(
  raw: number,
  { low, high }: Range,
  edge: ZoomSettings["edge"],
): number {
  return edge === "stop"
    ? MathUtils.clamp(raw, low, high)
    : MathUtils.clamp(
        raw,
        low * (1 - SPRING_ROOM * 3),
        high * (1 + SPRING_ROOM * 3),
      );
}

function bounded(
  raw: number,
  { low, high }: Range,
  edge: ZoomSettings["edge"],
): number {
  if (edge === "stop") {
    return MathUtils.clamp(raw, low, high);
  }

  if (raw > high) {
    return Math.min(
      high + (raw - high) * SPRING_GIVE,
      high * (1 + SPRING_ROOM),
    );
  }

  if (raw < low) {
    return Math.max(low - (low - raw) * SPRING_GIVE, low * (1 - SPRING_ROOM));
  }

  return raw;
}

/** 보는 점이 있는 평면에서 화면에 담기는 높이의 절반(미터)입니다. */
function halfHeight(view: CameraView): number {
  const [px, py, pz] = view.position;
  const [tx, ty, tz] = view.target;

  return (
    Math.hypot(px - tx, py - ty, pz - tz) *
    Math.tan(MathUtils.degToRad(view.fov) / 2)
  );
}

interface Framing {
  readonly zoom: number;
  readonly pan: Pan;
  readonly method: ZoomSettings["method"];
}

/**
 * 화각만 바꾸는 방식과 다가가는 방식 모두, 보는 점의 평면에서 화면에 담기는 높이가 1/zoom 이 됩니다.
 * pan 은 그 평면 위에서 화면의 오른쪽과 위쪽으로 옮긴 거리(미터)입니다.
 */
function zoomedView(
  base: CameraView,
  { zoom, pan, method }: Framing,
): CameraView {
  const position = new Vector3(...base.position);
  const target = new Vector3(...base.target);
  const forward = target.clone().sub(position).normalize();
  const right = forward.clone().cross(UP).normalize();
  const up = right.clone().cross(forward);
  const shifted = target
    .clone()
    .addScaledVector(right, pan.x)
    .addScaledVector(up, pan.y);
  const distance =
    position.distanceTo(target) / (method === "dolly" ? zoom : 1);
  const fov =
    method === "fov"
      ? MathUtils.radToDeg(
          2 * Math.atan(Math.tan(MathUtils.degToRad(base.fov) / 2) / zoom),
        )
      : base.fov;

  return {
    position: shifted.clone().addScaledVector(forward, -distance).toArray(),
    target: shifted.toArray(),
    fov,
  };
}

// 패널 -----------------------------------------------------------------

const PANEL: CSSProperties = {
  position: "fixed",
  left: 12,
  bottom: 12,
  width: 360,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  padding: "10px 12px",
  background: "rgba(255, 255, 255, 0.9)",
  color: "#222",
  fontSize: 13,
};

const ROW: CSSProperties = { display: "flex", gap: 6, alignItems: "center" };

interface ZoomPanelProps {
  readonly variant: Variant;
  readonly values: ZoomSettings;
  readonly onVariant: (variant: Variant) => void;
  readonly onChange: (values: ZoomSettings) => void;
  readonly onReset: () => void;
  readonly dioramaZoomRef: RefObject<number>;
  readonly walkDistanceRef: RefObject<number>;
}

function ZoomPanel({
  variant,
  values,
  onVariant,
  onChange,
  onReset,
  dioramaZoomRef,
  walkDistanceRef,
}: ZoomPanelProps) {
  const zoom = useReadout(dioramaZoomRef);
  const distance = useReadout(walkDistanceRef);
  const change = (part: Partial<ZoomSettings>) => {
    onChange({ ...values, ...part });
  };

  return (
    <div style={PANEL}>
      <strong>줌 프로토타입 (캔버스 위에서 휠, 트랙패드 스크롤, 핀치)</strong>
      <div style={ROW}>
        변형
        {VARIANT_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            disabled={name === variant}
            onClick={() => {
              onVariant(name);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <Choice
        label="디오라마 방식"
        value={values.method}
        options={[
          ["fov", "화각만"],
          ["dolly", "다가가기"],
        ]}
        onPick={(method) => {
          change({ method });
        }}
      />
      <Choice
        label="디오라마 중심"
        value={values.center}
        options={[
          ["room", "방 가운데"],
          ["cursor", "커서 쪽"],
        ]}
        onPick={(center) => {
          change({ center });
        }}
      />
      <Slider
        label="디오라마 최소 배율"
        value={values.minZoom}
        range={{ low: 0.8, high: 1 }}
        step={0.01}
        show={(value) => `${value.toFixed(2)}배`}
        onSlide={(minZoom) => {
          change({ minZoom });
        }}
      />
      <Slider
        label="디오라마 최대 배율"
        value={values.maxZoom}
        range={{ low: 1, high: 1.6 }}
        step={0.01}
        show={(value) => `${value.toFixed(2)}배`}
        onSlide={(maxZoom) => {
          change({ maxZoom });
        }}
      />
      <Slider
        label="3인칭 거리 범위"
        value={values.walkRange}
        range={{ low: 0.05, high: 0.5 }}
        step={0.05}
        show={(value) =>
          `±${Math.round(value * 100)}% (${(WALK_DISTANCE * (1 - value)).toFixed(1)}~${(WALK_DISTANCE * (1 + value)).toFixed(1)}m)`
        }
        onSlide={(walkRange) => {
          change({ walkRange });
        }}
      />
      <Choice
        label="끝에 닿으면"
        value={values.edge}
        options={[
          ["stop", "딱 멈춤"],
          ["spring", "살짝 넘었다 돌아옴"],
        ]}
        onPick={(edge) => {
          change({ edge });
        }}
      />
      <Slider
        label="휠 한 칸"
        value={values.step}
        range={{ low: 0.02, high: 0.2 }}
        step={0.01}
        show={(value) => `${Math.round(value * 100)}%`}
        onSlide={(step) => {
          change({ step });
        }}
      />
      <Slider
        label="따라가는 시간"
        value={values.follow}
        range={{ low: 0.03, high: 0.4 }}
        step={0.01}
        show={(value) => `${value.toFixed(2)}초`}
        onSlide={(follow) => {
          change({ follow });
        }}
      />
      <strong>커서 따라 기울기 (디오라마 시점)</strong>
      <Choice
        label="기울기"
        value={values.tilt}
        options={[
          ["on", "켜기"],
          ["off", "끄기"],
        ]}
        onPick={(tilt) => {
          change({ tilt });
        }}
      />
      <Choice
        label="방향"
        value={values.tiltWay}
        options={[
          ["toward", "방이 커서 쪽으로"],
          ["away", "반대로"],
        ]}
        onPick={(tiltWay) => {
          change({ tiltWay });
        }}
      />
      <Slider
        label="좌우 크기"
        value={values.tiltYaw}
        range={{ low: 0, high: 8 }}
        step={0.5}
        show={(value) => `${value.toFixed(1)}°`}
        onSlide={(tiltYaw) => {
          change({ tiltYaw });
        }}
      />
      <Slider
        label="위아래 크기"
        value={values.tiltPitch}
        range={{ low: 0, high: 5 }}
        step={0.5}
        show={(value) => `${value.toFixed(1)}°`}
        onSlide={(tiltPitch) => {
          change({ tiltPitch });
        }}
      />
      <Slider
        label="기울기 따라가는 시간"
        value={values.tiltTime}
        range={{ low: 0.05, high: 1.5 }}
        step={0.05}
        show={(value) => `${value.toFixed(2)}초`}
        onSlide={(tiltTime) => {
          change({ tiltTime });
        }}
      />
      <div style={ROW}>
        지금: 디오라마 {zoom.toFixed(2)}배 · 3인칭 {distance.toFixed(2)}m
        <button type="button" onClick={onReset}>
          기본으로
        </button>
      </div>
    </div>
  );
}

interface ChoiceProps<T extends string> {
  readonly label: string;
  readonly value: T;
  readonly options: readonly (readonly [T, string])[];
  readonly onPick: (value: T) => void;
}

function Choice<T extends string>({
  label,
  value,
  options,
  onPick,
}: ChoiceProps<T>) {
  return (
    <div style={ROW}>
      {label}
      {options.map(([option, name]) => (
        <button
          key={option}
          type="button"
          disabled={option === value}
          onClick={() => {
            onPick(option);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

interface SliderProps {
  readonly label: string;
  readonly value: number;
  readonly range: Range;
  readonly step: number;
  readonly show: (value: number) => string;
  readonly onSlide: (value: number) => void;
}

function Slider({ label, value, range, step, show, onSlide }: SliderProps) {
  return (
    <label style={ROW}>
      {label}
      <input
        type="range"
        min={range.low}
        max={range.high}
        step={step}
        value={value}
        onChange={(event) => {
          onSlide(Number(event.target.value));
        }}
      />
      {show(value)}
    </label>
  );
}

function useReadout(sourceRef: RefObject<number>): number {
  const [value, setValue] = useState(1);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setValue(sourceRef.current);
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, [sourceRef]);

  return value;
}
