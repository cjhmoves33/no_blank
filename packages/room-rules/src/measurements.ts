/** 칸 한 변의 길이입니다. 미터입니다. */
export const CELL_SIZE = 0.5;

/** 캐릭터의 키입니다. 미터입니다. 3D 모델은 이 키에 맞춰 줄입니다. */
export const CHARACTER_HEIGHT = 0.8;

/**
 * 부딪힘을 계산할 때 캐릭터를 바닥 위의 원으로 봅니다. 그 원의 반지름(미터)입니다. 칸의 절반보다 작아서 한 칸 너비의 틈을 지나갈 수 있습니다.
 * CHARACTER_HEIGHT 의 키에서 캐릭터 모델의 팔을 뺀 몸이 서 있기와 걷기 동안 이 원 안에 들어오도록 정했습니다(docs/research/character-asset.md).
 * 키나 모델을 바꾸면 이 값도 다시 정합니다.
 */
export const CHARACTER_RADIUS = 0.24;

/** 캐릭터가 걷는 속도입니다. 미터/초입니다. */
export const WALK_SPEED = 1.3;

/** 캐릭터가 걷는 방향으로 몸을 돌리는 가장 빠른 속도입니다. 도/초입니다. */
export const TURN_SPEED = 720;
