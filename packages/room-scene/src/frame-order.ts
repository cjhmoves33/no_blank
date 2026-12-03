/** 이름표는 그 프레임의 카메라로 자리를 정하므로, 카메라를 옮기는 컴포넌트가 먼저 돌게 합니다. useFrame 의 기본 priority 는 0 이고, 작은 값이 먼저 돕니다. */
export const MOVES_CAMERA = -1;
