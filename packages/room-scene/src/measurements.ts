/** 방의 뒤쪽 벽 두 면의 높이입니다. 미터입니다. */
export const WALL_HEIGHT = 2.6;

/**
 * 디오라마 시점입니다. 방의 앞 모서리 쪽 먼 곳에서 화각을 좁혀 내려다봅니다.
 * - elevation 은 내려다보는 각도, azimuth 는 z 축에서 x 축 쪽으로 돈 방위(도)입니다.
 * - fill 은 방의 가장 바깥 모서리가 화면 가운데에서 가장자리까지의 몇 할에 오는지입니다.
 */
export const DIORAMA = {
  elevation: 30,
  azimuth: 45,
  fov: 14,
  fill: 0.92,
} as const;

/** 바닥판과 벽의 두께입니다. 바닥판은 바닥 아래로, 벽은 방 바깥쪽으로 두꺼워집니다. */
export const FLOOR_THICKNESS = 0.12;
export const WALL_THICKNESS = 0.12;

/** 창의 아래 끝 높이와 창의 높이입니다. 창의 너비는 벽을 따라 차지한 칸 수로 정해집니다. */
export const WINDOW = { sill: 0.9, height: 1.2 } as const;

/** 탭이 가려졌다 돌아오면 프레임 사이의 시간이 몇 초가 되므로, 한 프레임에서 그보다 긴 시간은 건너뜁니다. */
export const LONGEST_FRAME = 0.1;

/**
 * 3인칭 시점입니다. 각도는 도입니다.
 * - distance 는 카메라에서 보는 점까지의 거리(미터), lookHeight 는 보는 점의 높이를 캐릭터 키에 대한 비율로 적은 것입니다.
 * - startPitch 는 처음 내려다보는 각도이고, lowest 와 highest 는 위아래로 돌릴 수 있는 범위입니다.
 * - turnPerPixel 은 오른쪽 버튼으로 끌거나 마우스 잠금 중에 마우스를 1px 움직일 때 도는 각도입니다.
 * - trailTime 은 보는 점이 캐릭터를 늦게 따라가는 정도로, 남은 거리가 1/e 로 줄어드는 시간(초)입니다.
 * - wallGap 은 카메라가 뒤쪽 벽 밖으로 나가지 않도록 당길 때 벽과 남겨 두는 거리(미터)입니다.
 * - 카메라가 캐릭터의 보는 점에서 fadeWithin 미터 안으로 들어오면 캐릭터가 흐려지기 시작하고, hideWithin 미터 안에서는 보이지 않습니다.
 */
export const THIRD_PERSON = {
  distance: 2.6,
  lookHeight: 0.75,
  fov: 45,
  startPitch: 18,
  lowest: -5,
  highest: 60,
  turnPerPixel: 0.3,
  trailTime: 0.12,
  wallGap: 0.12,
  fadeWithin: 1,
  hideWithin: 0.5,
} as const;

/**
 * 휠로 하는 줌입니다.
 * - 디오라마 시점은 배율을 dioramaLowest~dioramaHighest 배 안에서, 3인칭 시점은 캐릭터와의 거리를 THIRD_PERSON.distance 의
 *   ±thirdPersonRange 안에서 바꿉니다.
 * - 휠 한 칸에 perNotch 만큼 바뀝니다. 마우스 휠 한 칸은 notchPixels px 이고, 줄 단위로 오는 휠은 notchLines 줄입니다.
 *   핀치는 브라우저가 Ctrl+휠로 보내는데 한 번에 오는 양이 작아서 pinchBoost 배로 셉니다. Ctrl 을 누른 마우스 휠과
 *   구별할 수 없으므로, 그 한 칸이 범위 끝까지 가지 않게 Ctrl+휠은 한 번에 한 칸까지만 셉니다.
 * - followTime 은 화면이 줌을 따라가는 정도로, 남은 차이가 1/e 로 줄어드는 시간(초)입니다.
 */
export const ZOOM = {
  dioramaLowest: 0.95,
  dioramaHighest: 1.15,
  thirdPersonRange: 0.2,
  perNotch: 0.08,
  notchPixels: 100,
  notchLines: 3,
  pinchBoost: 4,
  followTime: 0.25,
} as const;

/** time 은 이슈 #64 의 "약 0.1초에 걸쳐 보간"을, 초당 20번 받으며 걷는 캐릭터가 약 0.1초 늦게 따라오는 것으로 읽은 값입니다. */
export const GLIDE = { time: 0.1, settle: 0.01 } as const;

export const NAME_TAG_LIFT = 0.12;

/**
 * 입장 연출과 나가기 연출에서 카메라가 나는 시간(초)과, 화각을 정할 때 섞는 비율입니다.
 * blend 가 0.7 이면 디오라마 시점에서 들어갈 때 진행 6분의 1쯤에서 방이 시작의 약 96%까지 작아졌다가 커집니다(flight-view.ts).
 */
export const FLIGHT = { seconds: 1, blend: 0.7 } as const;
