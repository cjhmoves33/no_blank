import type { Preview } from "./decorating";
import { FurnitureInPlace, WallFurnitureInPlace } from "./room";
import { type Tint, TintContext } from "./tint";

const FITS: Tint = { color: "#ffffff", amount: 0.3, opacity: 0.7 };
const BLOCKED: Tint = { color: "#e03131", amount: 0.75, opacity: 0.7 };

export interface FurniturePreviewProps {
  readonly preview: Preview;
}

export function FurniturePreview({ preview }: FurniturePreviewProps) {
  return (
    <group name="preview">
      <TintContext value={preview.problems.length === 0 ? FITS : BLOCKED}>
        {preview.on === "floor" ? (
          <FurnitureInPlace furniture={preview.furniture} />
        ) : (
          <WallFurnitureInPlace furniture={preview.furniture} />
        )}
      </TintContext>
    </group>
  );
}
