export interface NdcPoint {
  readonly x: number;
  readonly y: number;
}

export function ndcOf(
  surface: Element,
  { clientX, clientY }: { readonly clientX: number; readonly clientY: number },
): NdcPoint {
  const rect = surface.getBoundingClientRect();

  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  };
}
