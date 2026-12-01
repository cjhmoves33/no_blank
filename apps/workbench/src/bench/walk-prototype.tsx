"use client";

/* eslint-disable @stylistic/padding-line-between-statements, @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-condition, @typescript-eslint/no-unnecessary-type-assertion, complexity, react-hooks/immutability, react-hooks/refs, react-hooks/set-state-in-effect -- PROTOTYPE: 3인칭 시점의 값을 정하려고 만든 버리는 코드라 다듬지 않습니다. 이 파일은 prototype/third-person 브랜치에만 있고 main 에 들이지 않습니다. */

// PROTOTYPE: 3인칭 시점의 느낌을 정하려고 만든 버리는 코드입니다. main 에 들이지 않습니다.
// 질문: 카메라 거리·높이·따라오는 정도·회전, 걷는 속도와 걷기 클립 속도, 키, 파스텔 색을 얼마로 할까?
//       걷기 조작은 세 방식(?variant=A|B|C) 가운데 무엇이 좋을까?
// 작업대의 /room 화면에서 "캐릭터로 걷기 (프로토타입)"를 누르거나 /room?variant=A 로 엽니다.

import {
  type FloorPoint,
  moveCharacter,
  type Room as BuiltRoom,
  startPosition,
} from "@no-blank/room-rules";
import { CellOverlay, Room, RoomCanvas } from "@no-blank/room-scene";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  type CSSProperties,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AnimationAction,
  AnimationMixer,
  Box3,
  type Group,
  MathUtils,
  type Mesh,
  type MeshStandardMaterial,
  PerspectiveCamera,
  type Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URL = "/prototype/rogue.glb";

const VARIANTS = {
  A: "카메라 기준으로 걷기",
  B: "카메라 기준 + 걸으면 등 뒤로 돌아감",
  C: "캐릭터 기준으로 걷기 (A/D로 몸을 돌림)",
} as const;
type Variant = keyof typeof VARIANTS;
const VARIANT_KEYS = Object.keys(VARIANTS) as Variant[];

interface Tuning {
  height: number;
  pastel: number;
  walkSpeed: number;
  clipSpeed: number;
  turnSpeed: number;
  distance: number;
  pitch: number;
  pitchMin: number;
  pitchMax: number;
  lookHeight: number;
  fov: number;
  followLag: number;
  rotateSpeed: number;
  alignSpeed: number;
  cameraCollision: boolean;
  showCells: boolean;
  walkBasis: "keys" | "movement";
}

const DEFAULT_TUNING: Tuning = {
  height: 0.8,
  pastel: 0.4,
  walkSpeed: 1.3,
  clipSpeed: 1,
  turnSpeed: 720,
  distance: 2.6,
  pitch: 18,
  pitchMin: -5,
  pitchMax: 60,
  lookHeight: 0.75,
  fov: 45,
  followLag: 0.12,
  rotateSpeed: 0.3,
  alignSpeed: 120,
  cameraCollision: true,
  showCells: false,
  walkBasis: "keys",
};

type NumberKey = {
  [K in keyof Tuning]: Tuning[K] extends number ? K : never;
}[keyof Tuning];

const SLIDERS: readonly {
  readonly group: string;
  readonly key: NumberKey;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit: string;
}[] = [
  {
    group: "캐릭터",
    key: "height",
    label: "키",
    min: 0.5,
    max: 1.1,
    step: 0.01,
    unit: "m",
  },
  {
    group: "캐릭터",
    key: "pastel",
    label: "파스텔 정도",
    min: 0,
    max: 1,
    step: 0.05,
    unit: "",
  },
  {
    group: "걷기",
    key: "walkSpeed",
    label: "걷는 속도",
    min: 0.5,
    max: 3,
    step: 0.05,
    unit: "m/s",
  },
  {
    group: "걷기",
    key: "clipSpeed",
    label: "걷기 클립 재생 배율",
    min: 0.3,
    max: 2.5,
    step: 0.05,
    unit: "×",
  },
  {
    group: "걷기",
    key: "turnSpeed",
    label: "캐릭터가 도는 속도",
    min: 90,
    max: 1440,
    step: 30,
    unit: "°/s",
  },
  {
    group: "카메라",
    key: "distance",
    label: "거리",
    min: 1,
    max: 6,
    step: 0.05,
    unit: "m",
  },
  {
    group: "카메라",
    key: "pitch",
    label: "처음 내려다보는 각도",
    min: -10,
    max: 70,
    step: 1,
    unit: "°",
  },
  {
    group: "카메라",
    key: "pitchMin",
    label: "위아래 범위: 가장 낮게",
    min: -30,
    max: 30,
    step: 1,
    unit: "°",
  },
  {
    group: "카메라",
    key: "pitchMax",
    label: "위아래 범위: 가장 높게",
    min: 20,
    max: 85,
    step: 1,
    unit: "°",
  },
  {
    group: "카메라",
    key: "lookHeight",
    label: "보는 점의 높이 (키에 대한 비율)",
    min: 0,
    max: 1.5,
    step: 0.05,
    unit: "×",
  },
  {
    group: "카메라",
    key: "fov",
    label: "화각",
    min: 25,
    max: 80,
    step: 1,
    unit: "°",
  },
  {
    group: "카메라",
    key: "followLag",
    label: "따라오는 늦음 (0이면 바로)",
    min: 0,
    max: 0.6,
    step: 0.01,
    unit: "s",
  },
  {
    group: "카메라",
    key: "rotateSpeed",
    label: "오른쪽 버튼 회전 속도",
    min: 0.05,
    max: 1,
    step: 0.01,
    unit: "°/px",
  },
  {
    group: "카메라",
    key: "alignSpeed",
    label: "등 뒤로 돌아가는 속도 (B, C)",
    min: 20,
    max: 720,
    step: 10,
    unit: "°/s",
  },
];

interface Readout {
  readonly x: number;
  readonly z: number;
  readonly facing: number;
  readonly cameraYaw: number;
  readonly pitch: number;
  readonly cameraDistance: number;
  readonly moving: boolean;
  readonly pressing: boolean;
  readonly locked: boolean;
  readonly lockRefused: boolean;
}

export interface WalkPrototypeBenchProps {
  readonly room: BuiltRoom;
  readonly onExit: () => void;
}

export function WalkPrototypeBench({ room, onExit }: WalkPrototypeBenchProps) {
  const [tuning, setTuning] = useState(DEFAULT_TUNING);
  const [variant, setVariant] = useVariant();
  const [readout, setReadout] = useState<Readout | null>(null);
  const [resetCount, setResetCount] = useState(0);

  return (
    <div style={SCREEN}>
      <div style={CANVAS_AREA}>
        <RoomCanvas room={room}>
          <Room room={room} />
          {tuning.showCells ? <CellOverlay room={room} /> : null}
          <Suspense fallback={null}>
            <WalkingRogue
              key={resetCount}
              room={room}
              tuning={tuning}
              variant={variant}
              onReadout={setReadout}
            />
          </Suspense>
        </RoomCanvas>
      </div>
      <Panel
        tuning={tuning}
        setTuning={setTuning}
        variant={variant}
        readout={readout}
        onReset={() => {
          setResetCount((count) => count + 1);
        }}
        onExit={onExit}
      />
      <VariantBar variant={variant} setVariant={setVariant} />
    </div>
  );
}

function useVariant(): [Variant, (variant: Variant) => void] {
  const [variant, setVariant] = useState<Variant>("A");

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("variant");

    if (fromUrl && fromUrl in VARIANTS) {
      setVariant(fromUrl as Variant);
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

// 캐릭터 ------------------------------------------------------------------

interface Rig {
  readonly mixer: AnimationMixer;
  readonly idle: AnimationAction;
  readonly walk: AnimationAction;
  readonly box: Box3;
  readonly textures: readonly Texture[];
}

const originals = new WeakMap<Texture, ImageData>();

function useRig(model: Group, clips: GLTFLoaderClips): Rig {
  return useMemo(() => {
    const textures = new Set<Texture>();

    model.traverse((object) => {
      if (!(object as Mesh).isMesh) {
        return;
      }

      const mesh = object as Mesh;

      mesh.castShadow = true;

      // 손에 든 무기는 손의 뼈(handslot) 아래에 붙은, 뼈가 없는 메시입니다. 망토도 숨깁니다.
      const isWeapon =
        !("isSkinnedMesh" in mesh) && /handslot/i.test(mesh.parent?.name ?? "");

      if (isWeapon || mesh.name === "Rogue_Cape") {
        mesh.visible = false;
      }

      const map = (mesh.material as MeshStandardMaterial).map;

      if (map) {
        textures.add(map);
      }
    });

    const mixer = new AnimationMixer(model);
    const idle = mixer.clipAction(clipNamed(clips, "Idle"));
    const walk = mixer.clipAction(clipNamed(clips, "Walking_A"));

    idle.play();
    mixer.update(0);
    model.updateMatrixWorld(true);

    const box = new Box3();

    model.traverse((object) => {
      if ((object as Mesh).isMesh && object.visible) {
        box.expandByObject(object, true);
      }
    });

    return { mixer, idle, walk, box, textures: [...textures] };
  }, [model, clips]);
}

type GLTFLoaderClips = Awaited<
  ReturnType<GLTFLoader["loadAsync"]>
>["animations"];

function clipNamed(clips: GLTFLoaderClips, name: string) {
  const clip = clips.find((candidate) => candidate.name === name);

  if (!clip) {
    throw new Error(`no clip named ${name}`);
  }

  return clip;
}

function paintPastel(texture: Texture, amount: number): void {
  const image = texture.image as CanvasImageSource & {
    width: number;
    height: number;
  };
  let original = originals.get(texture);
  let canvas: HTMLCanvasElement;

  if (original) {
    canvas = texture.image as HTMLCanvasElement;
  } else {
    canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });

    context?.drawImage(image, 0, 0);
    original = context?.getImageData(0, 0, canvas.width, canvas.height);

    if (!original) {
      return;
    }

    originals.set(texture, original);
    texture.image = canvas;
  }

  const context = canvas.getContext("2d");

  if (!context) {
    return;
  }

  const painted = context.createImageData(original.width, original.height);
  const from = original.data;
  const to = painted.data;
  const desaturate = 0.3 * amount;
  const lighten = 0.5 * amount;

  for (let i = 0; i < from.length; i += 4) {
    const r = (from[i] ?? 0) / 255;
    const g = (from[i + 1] ?? 0) / 255;
    const b = (from[i + 2] ?? 0) / 255;
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

    [r, g, b].forEach((value, channel) => {
      const flat = value + (luminance - value) * desaturate;

      to[i + channel] = Math.round((flat + (1 - flat) * lighten) * 255);
    });
    to[i + 3] = from[i + 3] ?? 255;
  }

  context.putImageData(painted, 0, 0);
  texture.needsUpdate = true;
}

interface WalkingRogueProps {
  readonly room: BuiltRoom;
  readonly tuning: Tuning;
  readonly variant: Variant;
  readonly onReadout: (readout: Readout) => void;
}

// 디오라마 카메라가 보는 방향(방의 앞 모서리에서 뒤쪽 모서리로)으로 시작합니다.
const START_YAW = Math.atan2(-1, -1);

function WalkingRogue({ room, tuning, variant, onReadout }: WalkingRogueProps) {
  const gltf = useLoader(GLTFLoader, MODEL_URL);
  const rig = useRig(gltf.scene, gltf.animations);
  const camera = useThree((state) => state.camera);
  const surface = useThree((state) => state.gl.domElement);
  const body = useRef<Group>(null);
  const keys = useKeys();
  const latest = useRef(tuning);

  latest.current = tuning;

  const sim = useRef({
    at: startPosition(room, []) as FloorPoint,
    facing: START_YAW,
    cameraYaw: START_YAW,
    pitch: MathUtils.degToRad(tuning.pitch),
    focus: null as Vector3 | null,
    moving: false,
    pressing: false,
    current: rig.idle,
    sinceReadout: 0,
    cameraDistance: tuning.distance,
  });

  useEffect(() => {
    for (const texture of rig.textures) {
      paintPastel(texture, tuning.pastel);
    }
  }, [rig, tuning.pastel]);

  useEffect(() => {
    sim.current.pitch = MathUtils.degToRad(tuning.pitch);
  }, [tuning.pitch]);

  const lockRefusedAt = useMouseLook(surface, (dx, dy) => {
    const { rotateSpeed, pitchMin, pitchMax } = latest.current;
    const state = sim.current;

    state.cameraYaw -= MathUtils.degToRad(dx * rotateSpeed);
    state.pitch = MathUtils.clamp(
      state.pitch + MathUtils.degToRad(dy * rotateSpeed),
      MathUtils.degToRad(pitchMin),
      MathUtils.degToRad(pitchMax),
    );
  });

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const t = latest.current;
    const state = sim.current;
    const pressed = keys.current;
    const forwardInput =
      (pressed.has("KeyW") ? 1 : 0) - (pressed.has("KeyS") ? 1 : 0);
    const sideInput =
      (pressed.has("KeyD") ? 1 : 0) - (pressed.has("KeyA") ? 1 : 0);
    let step = { x: 0, z: 0 };
    let turning = false;
    let pressing = false;

    if (variant === "C") {
      // A/D 는 몸을 돌리고 W/S 는 바라보는 쪽으로 앞뒤로 걷습니다.
      if (sideInput !== 0) {
        state.facing -= sideInput * MathUtils.degToRad(t.turnSpeed) * delta;
        turning = true;
      }

      const distance = forwardInput * t.walkSpeed * delta;

      step = {
        x: Math.sin(state.facing) * distance,
        z: Math.cos(state.facing) * distance,
      };
      pressing = forwardInput !== 0;
    } else {
      // W 는 카메라가 보는 쪽, D 는 카메라의 오른쪽입니다.
      const forward = {
        x: Math.sin(state.cameraYaw),
        z: Math.cos(state.cameraYaw),
      };
      const right = {
        x: -Math.cos(state.cameraYaw),
        z: Math.sin(state.cameraYaw),
      };
      const x = forward.x * forwardInput + right.x * sideInput;
      const z = forward.z * forwardInput + right.z * sideInput;
      const length = Math.hypot(x, z);

      pressing = length > 0;

      if (pressing) {
        step = {
          x: (x / length) * t.walkSpeed * delta,
          z: (z / length) * t.walkSpeed * delta,
        };
        state.facing = turnToward(
          state.facing,
          Math.atan2(x, z),
          MathUtils.degToRad(t.turnSpeed) * delta,
        );
      }
    }

    const before = state.at;

    state.at = moveCharacter(room, state.at, step);

    // 걷기 동작의 기준: 키를 누르는 동안, 또는 실제로 움직인 거리가 걸으려던 거리의 20%를 넘는 동안.
    const moved = Math.hypot(state.at.x - before.x, state.at.z - before.z);
    const intended = Math.hypot(step.x, step.z);

    state.pressing = pressing;
    state.moving =
      t.walkBasis === "keys"
        ? pressing
        : intended > 0 && moved > intended * 0.2;

    if (
      (variant === "B" && pressing) ||
      (variant === "C" && (pressing || turning))
    ) {
      state.cameraYaw = turnToward(
        state.cameraYaw,
        state.facing,
        MathUtils.degToRad(t.alignSpeed) * delta,
      );
    }

    // 서 있기와 걷기를 0.2초에 걸쳐 섞어 바꿉니다.
    const wanted = state.moving ? rig.walk : rig.idle;

    if (wanted !== state.current) {
      wanted.reset().play();
      state.current.crossFadeTo(wanted, 0.2, false);
      state.current = wanted;
    }

    rig.walk.timeScale = t.clipSpeed;
    rig.mixer.update(delta);

    // 캐릭터를 키에 맞춰 줄이고 발을 바닥에 붙입니다.
    const holder = body.current;
    const size = rig.box.getSize(new Vector3());
    const scale = t.height / size.y;

    if (holder) {
      holder.position.set(state.at.x, 0, state.at.z);
      holder.rotation.y = state.facing;
      gltf.scene.scale.setScalar(scale);
      gltf.scene.position.y = -rig.box.min.y * scale;
    }

    // 카메라: 보는 점을 늦게 따라가고, 그 점에서 거리와 각도만큼 뒤에 둡니다.
    const wantedFocus = new Vector3(
      state.at.x,
      t.height * t.lookHeight,
      state.at.z,
    );

    if (!state.focus) {
      state.focus = wantedFocus.clone();
    } else {
      const follow = t.followLag > 0 ? 1 - Math.exp(-delta / t.followLag) : 1;

      state.focus.lerp(wantedFocus, follow);
    }

    const back = new Vector3(
      -Math.sin(state.cameraYaw) * Math.cos(state.pitch),
      Math.sin(state.pitch),
      -Math.cos(state.cameraYaw) * Math.cos(state.pitch),
    );
    let reach = t.distance;

    if (t.cameraCollision) {
      reach = Math.min(reach, reachBeforeWalls(state.focus, back, t.distance));
    }

    state.cameraDistance = reach;

    if (camera instanceof PerspectiveCamera) {
      camera.position.copy(state.focus).addScaledVector(back, reach);
      camera.lookAt(state.focus);

      if (camera.fov !== t.fov) {
        camera.fov = t.fov;
        camera.updateProjectionMatrix();
      }
    }

    state.sinceReadout += delta;

    if (state.sinceReadout > 0.1) {
      state.sinceReadout = 0;
      onReadout({
        x: state.at.x,
        z: state.at.z,
        facing: state.facing,
        cameraYaw: state.cameraYaw,
        pitch: state.pitch,
        cameraDistance: state.cameraDistance,
        moving: state.moving,
        pressing: state.pressing,
        locked: document.pointerLockElement === surface,
        lockRefused: performance.now() - lockRefusedAt.current < 2000,
      });
    }
  });

  return (
    <group ref={body}>
      <primitive object={gltf.scene} />
    </group>
  );
}

// 뒤쪽 두 벽(x = 0, z = 0)과 바닥을 넘지 않도록 카메라를 캐릭터 쪽으로 당깁니다. 앞쪽과 오른쪽은 벽이 없습니다.
const WALL_MARGIN = 0.12;

function reachBeforeWalls(
  focus: Vector3,
  back: Vector3,
  distance: number,
): number {
  let reach = distance;

  if (back.x < 0) {
    reach = Math.min(reach, (focus.x - WALL_MARGIN) / -back.x);
  }

  if (back.z < 0) {
    reach = Math.min(reach, (focus.z - WALL_MARGIN) / -back.z);
  }

  if (back.y < 0) {
    reach = Math.min(reach, (focus.y - WALL_MARGIN) / -back.y);
  }

  return Math.max(0.2, reach);
}

function turnToward(from: number, to: number, maxStep: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));

  return from + MathUtils.clamp(difference, -maxStep, maxStep);
}

function useKeys() {
  const keys = useRef(new Set<string>());

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      keys.current.add(event.code);
    };
    const up = (event: KeyboardEvent) => {
      keys.current.delete(event.code);
    };
    const clear = () => {
      keys.current.clear();
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);

    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  return keys;
}

// 시점 돌리기: 평소에는 오른쪽 버튼으로 끌고, C 로 마우스 잠금을 켜면 버튼 없이 마우스를 따라갑니다.
// 마우스 잠금은 C 를 다시 누르거나 Esc 로 풉니다(Esc 는 브라우저가 처리합니다).
// Shift 같은 보조 키는 사용자 활성화를 만들지 않아서, 한참 가만히 있다가 누르면 브라우저가 잠금을 거절합니다.
// 브라우저가 잠금을 거절한 시각을 돌려줍니다.
function useMouseLook(
  surface: HTMLElement,
  onTurn: (dx: number, dy: number) => void,
) {
  const latest = useRef(onTurn);
  const refusedAt = useRef(-Infinity);

  latest.current = onTurn;

  useEffect(() => {
    let dragging = false;
    const locked = () => document.pointerLockElement === surface;
    const down = (event: PointerEvent) => {
      if (event.button === 2 && !locked()) {
        dragging = true;
        surface.setPointerCapture(event.pointerId);
      }
    };
    const move = (event: PointerEvent) => {
      if (dragging) {
        latest.current(event.movementX, event.movementY);
      }
    };
    const up = (event: PointerEvent) => {
      if (event.button === 2) {
        dragging = false;
      }
    };
    const lockedMove = (event: MouseEvent) => {
      if (locked()) {
        latest.current(event.movementX, event.movementY);
      }
    };
    const toggle = (event: KeyboardEvent) => {
      if (event.code !== "KeyC" || event.repeat) {
        return;
      }

      if (locked()) {
        document.exitPointerLock();
      } else {
        Promise.resolve(surface.requestPointerLock()).catch(() => {
          refusedAt.current = performance.now();
        });
      }
    };
    const refused = () => {
      refusedAt.current = performance.now();
    };
    const noMenu = (event: Event) => {
      event.preventDefault();
    };

    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("contextmenu", noMenu);
    document.addEventListener("mousemove", lockedMove);
    document.addEventListener("pointerlockerror", refused);
    window.addEventListener("keydown", toggle);

    return () => {
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("contextmenu", noMenu);
      document.removeEventListener("mousemove", lockedMove);
      document.removeEventListener("pointerlockerror", refused);
      window.removeEventListener("keydown", toggle);

      if (locked()) {
        document.exitPointerLock();
      }
    };
  }, [surface]);

  return refusedAt;
}

// 화면 ------------------------------------------------------------------

const PANEL_WIDTH = 300;

const SCREEN: CSSProperties = { position: "fixed", inset: 0 };
const CANVAS_AREA: CSSProperties = {
  position: "absolute",
  top: 0,
  bottom: 0,
  left: 0,
  right: PANEL_WIDTH,
};
const PANEL: CSSProperties = {
  position: "absolute",
  top: 0,
  bottom: 0,
  right: 0,
  width: PANEL_WIDTH,
  boxSizing: "border-box",
  overflowY: "auto",
  padding: "12px 14px 80px",
  background: "#fff",
  borderLeft: "1px solid #eadfd2",
  color: "#3b3530",
  font: "13px/1.45 -apple-system, 'Apple SD Gothic Neo', sans-serif",
};
const GROUP_TITLE: CSSProperties = { margin: "14px 0 4px", fontWeight: 600 };
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between" };
const VALUE: CSSProperties = {
  color: "#7a6f66",
  fontVariantNumeric: "tabular-nums",
};
const BUTTONS: CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap" };
const READOUT: CSSProperties = {
  marginTop: 6,
  padding: 8,
  background: "#faf6f1",
  borderRadius: 6,
  fontFamily: "ui-monospace, monospace",
  fontSize: 12,
  whiteSpace: "pre",
};
const HINT: CSSProperties = {
  position: "absolute",
  top: 12,
  left: 12,
  padding: "6px 10px",
  background: "rgba(255, 255, 255, 0.85)",
  borderRadius: 6,
  color: "#3b3530",
  font: "13px/1.45 -apple-system, 'Apple SD Gothic Neo', sans-serif",
};

interface PanelProps {
  readonly tuning: Tuning;
  readonly setTuning: (tuning: Tuning) => void;
  readonly variant: Variant;
  readonly readout: Readout | null;
  readonly onReset: () => void;
  readonly onExit: () => void;
}

function Panel({
  tuning,
  setTuning,
  variant,
  readout,
  onReset,
  onExit,
}: PanelProps) {
  const [copied, setCopied] = useState(false);
  const groups = [...new Set(SLIDERS.map((slider) => slider.group))];

  return (
    <>
      <div style={HINT}>
        WASD로 걷기 · 오른쪽 버튼으로 끌어 시점 돌리기 · C로 마우스 잠금 켜고
        끄기(Esc로도 풀림) · 지금 방식: {variant} ({VARIANTS[variant]})
      </div>
      <div style={PANEL}>
        <div style={{ ...ROW, alignItems: "center" }}>
          <strong>3인칭 시점 프로토타입</strong>
          <button type="button" onClick={onExit}>
            방 화면으로
          </button>
        </div>
        {groups.map((group) => (
          <div key={group}>
            <div style={GROUP_TITLE}>{group}</div>
            {SLIDERS.filter((slider) => slider.group === group).map(
              (slider) => (
                <label
                  key={slider.key}
                  style={{ display: "block", marginTop: 6 }}
                >
                  <div style={ROW}>
                    <span>{slider.label}</span>
                    <span style={VALUE}>
                      {tuning[slider.key]}
                      {slider.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={tuning[slider.key]}
                    style={{ width: "100%" }}
                    onChange={(event) => {
                      setTuning({
                        ...tuning,
                        [slider.key]: Number(event.target.value),
                      });
                    }}
                  />
                </label>
              ),
            )}
          </div>
        ))}
        <div style={GROUP_TITLE}>조작</div>
        <Choice
          label="걷기 동작의 기준"
          value={tuning.walkBasis}
          options={[
            ["keys", "키를 누르는 동안"],
            ["movement", "실제로 움직이는 동안"],
          ]}
          onChange={(walkBasis) => {
            setTuning({ ...tuning, walkBasis });
          }}
        />
        <div style={GROUP_TITLE}>그 밖에</div>
        <label style={{ display: "block" }}>
          <input
            type="checkbox"
            checked={tuning.cameraCollision}
            onChange={(event) => {
              setTuning({ ...tuning, cameraCollision: event.target.checked });
            }}
          />{" "}
          벽에 닿으면 카메라를 당기기
        </label>
        <label style={{ display: "block" }}>
          <input
            type="checkbox"
            checked={tuning.showCells}
            onChange={(event) => {
              setTuning({ ...tuning, showCells: event.target.checked });
            }}
          />{" "}
          칸 겹쳐 보기
        </label>
        <div style={{ ...BUTTONS, marginTop: 10 }}>
          <button type="button" onClick={onReset}>
            시작 칸으로
          </button>
          <button
            type="button"
            onClick={() => {
              setTuning(DEFAULT_TUNING);
            }}
          >
            값 처음으로
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                .writeText(JSON.stringify({ variant, ...tuning }, null, 2))
                .then(() => {
                  setCopied(true);
                  setTimeout(() => {
                    setCopied(false);
                  }, 1500);
                });
            }}
          >
            {copied ? "복사했습니다" : "값 복사"}
          </button>
        </div>
        <div style={GROUP_TITLE}>지금 상태</div>
        <div style={READOUT}>
          {readout
            ? [
                `위치      x ${readout.x.toFixed(2)}  z ${readout.z.toFixed(2)} m`,
                `칸        (${Math.floor(readout.x / 0.5)}, ${Math.floor(readout.z / 0.5)})`,
                `바라봄    ${degrees(readout.facing)}°`,
                `카메라    방위 ${degrees(readout.cameraYaw)}°  각도 ${degrees(readout.pitch)}°`,
                `실제 거리 ${readout.cameraDistance.toFixed(2)} m`,
                `키 입력   ${readout.pressing ? "누름" : "없음"}`,
                `마우스 잠금 ${readout.locked ? "켜짐" : "꺼짐"}${readout.lockRefused ? " (브라우저가 거절함)" : ""}`,
                `동작      ${readout.moving ? "걷기" : "서 있기"}`,
              ].join("\n")
            : "불러오는 중"}
        </div>
      </div>
    </>
  );
}

const SELECTED: CSSProperties = {
  background: "#e6d6f6",
  border: "1px solid #b9a3d8",
};

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  readonly label: string;
  readonly value: T;
  readonly options: readonly (readonly [T, string])[];
  readonly onChange: (value: T) => void;
}) {
  return (
    <div style={{ marginTop: 8 }}>
      <div>{label}</div>
      <div style={{ ...BUTTONS, marginTop: 4 }}>
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            style={key === value ? SELECTED : undefined}
            onClick={() => {
              onChange(key);
            }}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function degrees(radians: number): string {
  const wrapped = Math.atan2(Math.sin(radians), Math.cos(radians));

  return MathUtils.radToDeg(wrapped).toFixed(0);
}

const BAR: CSSProperties = {
  position: "absolute",
  bottom: 16,
  left: `calc((100% - ${PANEL_WIDTH}px) / 2)`,
  transform: "translateX(-50%)",
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "6px 10px",
  background: "#222",
  color: "#fff",
  borderRadius: 999,
  boxShadow: "0 4px 14px rgba(0, 0, 0, 0.25)",
  font: "13px/1.4 -apple-system, 'Apple SD Gothic Neo', sans-serif",
};
const BAR_BUTTON: CSSProperties = {
  background: "transparent",
  color: "#fff",
  border: "none",
  fontSize: 16,
  cursor: "pointer",
};

function VariantBar({
  variant,
  setVariant,
}: {
  readonly variant: Variant;
  readonly setVariant: (variant: Variant) => void;
}) {
  const index = VARIANT_KEYS.indexOf(variant);
  const shift = (by: number) => {
    const next =
      VARIANT_KEYS[(index + by + VARIANT_KEYS.length) % VARIANT_KEYS.length];

    if (next) {
      setVariant(next);
    }
  };
  const latest = useRef(shift);

  latest.current = shift;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) {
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

/* eslint-enable @stylistic/padding-line-between-statements, @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unnecessary-condition, @typescript-eslint/no-unnecessary-type-assertion, complexity, react-hooks/immutability, react-hooks/refs, react-hooks/set-state-in-effect -- 위에서 끈 규칙을 파일 끝에서 다시 켭니다. */
