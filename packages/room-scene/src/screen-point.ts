/** 화면 위의 자리입니다. 가운데가 0 이고, 오른쪽과 위쪽 끝이 1, 왼쪽과 아래쪽 끝이 -1 입니다. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** surface 위에서 event 가 일어난 자리입니다. */
export function screenPointOf(
  surface: Element,
  { clientX, clientY }: { readonly clientX: number; readonly clientY: number },
): ScreenPoint {
  const rect = surface.getBoundingClientRect();

  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  };
}
