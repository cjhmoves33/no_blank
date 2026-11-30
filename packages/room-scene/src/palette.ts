/** 방의 파스텔 색입니다. 화풍을 바꿀 때 이곳만 고칩니다. */
export const PALETTE = {
  background: "#fbf7f2",
  floor: "#f2dfc6",
  backWall: "#f7d5dd",
  leftWall: "#dce7f6",
  windowFrame: "#ffffff",
  windowGlass: "#bfe3f7",
  bedFrame: "#b9d4f3",
  mattress: "#eef5fd",
  pillow: "#ffffff",
  desk: "#c7e5c4",
  chair: "#f5c1c8",
  rug: "#e6d6f6",
  pot: "#eab48a",
  leaves: "#9fd4a9",
  shelf: "#f6d7a7",
  shelfBoard: "#ecc78f",
} as const;

/** 방을 비추는 빛입니다. 하늘빛은 위에서 오는 색과 바닥에서 되비치는 색을 섞습니다. */
export const LIGHT = {
  sky: "#ffffff",
  ground: "#f1dcc8",
  skyIntensity: 2.2,
  sun: "#fff4e6",
  sunIntensity: 2,
  /** 방 가운데에서 햇빛이 오는 쪽으로의 거리(미터)입니다. */
  sunFrom: [6, 14, 4],
} as const;
