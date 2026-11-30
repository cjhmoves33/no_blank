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
