import { type BlockTint, BlockTintContext } from "./block";
import type { Preview } from "./decorating";
import { FurnitureInPlace, WallFurnitureInPlace } from "./room";

const FITS: BlockTint = { color: "#ffffff", amount: 0.3, opacity: 0.7 };
const BLOCKED: BlockTint = { color: "#e03131", amount: 0.75, opacity: 0.7 };

export interface FurniturePreviewProps {
  readonly preview: Preview;
}

/** 든 가구를 내려놓으면 놓일 모습입니다. 반투명하게 그리고, 놓을 수 없는 자리면 빨갛게 그립니다. */
export function FurniturePreview({ preview }: FurniturePreviewProps) {
  return (
    <group name="preview">
      <BlockTintContext value={preview.problems.length === 0 ? FITS : BLOCKED}>
        {preview.on === "floor" ? (
          <FurnitureInPlace furniture={preview.furniture} />
        ) : (
          <WallFurnitureInPlace furniture={preview.furniture} />
        )}
      </BlockTintContext>
    </group>
  );
}
