"""no_blank 의 풍경을 앱이 불러올 GLB 로 내보내는 Blender 스크립트입니다.

풍경의 원본은 `blender/scenery.blend` 이고, 모양과 색은 Blender 에서 직접 고칩니다(docs/adr/0009-art-style-low-poly.md).
Blender 에서 저장한 뒤 저장소 루트에서 내보냅니다: `blender -b blender/scenery.blend -P blender/scenery.py`

좌표: Blender 의 (x, y, z) 는 three 의 (x, z, -y) 가 됩니다. 원점은 앱의 방처럼 뒤쪽 두 벽이 만나는 모서리입니다.
"""

from pathlib import Path

import bpy

# 이 컬렉션에 든 것만 내보냅니다. Scenery_Room 의 방과 사람 표지는 크기를 가늠하는 용도이고, 앱에는 따로 있습니다.
COLLECTIONS = ("Scenery_Field", "Scenery_Trees")
OUTPUT = Path(__file__).resolve().parents[1] / "packages/room-scene/src/models/field.glb"


def export_scenery(path):
    # 열린 Blender 5.3 에서 내보냈더니 장면을 계산하다가 Blender 가 꺼졌습니다(2026-12-06).
    if not bpy.app.background:
        raise RuntimeError("열린 Blender 에서 내보내면 Blender 가 꺼질 수 있습니다. 창 없는 Blender(-b)로 내보내세요.")
    # Edit Mode 인 채로 저장한 파일은 Edit Mode 로 열리고, 그 상태에서는 오브젝트를 고를 수 없습니다.
    if bpy.context.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    for name in COLLECTIONS:
        for obj in bpy.data.collections[name].all_objects:
            obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_extras=False,
    )


if __name__ == "__main__":
    export_scenery(OUTPUT)
