"""no_blank 의 캐릭터를 만드는 Blender 스크립트입니다.

열린 Blender 에서 단계 함수를 하나씩 불러 과정을 지켜보며 만듭니다.
처음부터 다시 만들 때는 `blender -P blender/character.py` 로 모든 단계를 한 번에 실행합니다.

좌표: Blender 는 +Z 가 위이고, glTF 로 내보내면 three 의 (x, y, z) 가 Blender 의 (x, -z, y) 가 됩니다.
그래서 앱에서 +z 를 보는 캐릭터는 Blender 에서 -Y 를 봅니다.
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector

REPO = Path(__file__).resolve().parent.parent

# 앱과 같아야 하는 값입니다. 출처: packages/room-rules/src/measurements.ts, default-room.ts,
# packages/room-scene/src/measurements.ts
APP = {
    "character_height": 0.8,
    "cell_size": 0.5,
    "room_cells": 12,
    "start_cell": (6, 9),
    "wall_height": 2.6,
    "walk_speed": 1.3,
    "floor_thickness": 0.12,
    "wall_thickness": 0.12,
    "diorama": {"elevation": 30, "azimuth": 45, "fov": 14, "fill": 0.92},
    # 디오라마 시점의 거리는 화면 비율에 따라 달라집니다. 흔한 브라우저 창에 가까운 16:9 로 봅니다.
    "aspect": 16 / 9,
    "rogue": "packages/room-scene/src/models/rogue.glb",
}

STAGE = {
    "collection": "Stage",
    "floor_color": (0.82, 0.80, 0.77),
    "wall_color": (0.93, 0.91, 0.88),
    "rogue_offset_x": -0.5,
    "camera": "Stage_DioramaCamera",
    "camera_clip": (0.05, 500.0),
}


# 캐릭터의 키와 비율입니다. 길이는 미터입니다.
# 사람마다 키를 shortest~tallest 에서 고르고, 기본 모습은 default 입니다.
# 머리는 실제 사람보다 조금 크게 두고, 키가 클수록 조금 커집니다(1.0m 약 4.5등신, 1.6m 6등신, 1.9m 약 6.8등신).
HEIGHT = {
    "shortest": 1.0,
    "tallest": 1.9,
    "default": 1.6,
    "head_at_shortest": 0.22,
    "head_at_tallest": 0.28,
}

# 더미의 치수입니다. 몸의 굵기와 팔다리 길이는 키에 대한 비율입니다.
DUMMY = {
    "color": (0.85, 0.80, 0.74),
    "eye_color": (0.06, 0.05, 0.05),
    # 이어지는 덩어리끼리 겹쳐서 틈이 보이지 않게 하는 길이(미터)입니다.
    "overlap": 0.02,
    # 머리를 뺀 키에서 다리가 차지하는 몫은 등신이 클수록 커집니다: base + per_head × 등신.
    "leg_share": {"base": 0.40, "per_head": 0.025},
    # 눈의 크기와 자리는 머리 반지름에 대한 비율이라, 머리가 작아지면 함께 작아집니다.
    "eye": {"radius": 0.1375, "flatten": 0.45, "gap": 0.344, "drop": 0.094},
    "neck": {"radius": 0.035, "length": 0.03},
    # 몸통의 단면입니다. (아래 끝에서 위 끝까지의 몫, 반폭, 반깊이)이고, 반폭과 반깊이는 키에 대한 비율입니다.
    # 골반에서 허리로 좁아졌다가 가슴과 어깨에서 넓어지고, 두 끝은 한 점으로 모읍니다.
    "torso_profile": [
        (0.00, 0.0, 0.0),
        (0.04, 0.07, 0.05),
        (0.12, 0.098, 0.066),
        (0.22, 0.105, 0.07),
        (0.47, 0.09, 0.062),
        (0.75, 0.113, 0.072),
        (0.90, 0.12, 0.068),
        (0.97, 0.095, 0.055),
        (1.00, 0.0, 0.0),
    ],
    # 손과 발은 멀리서도 읽히도록 실제 사람의 약 1.2배로 둡니다.
    "arm": {"top_radius": 0.034, "bottom_radius": 0.024, "length": 0.33, "below_shoulder": 0.03, "tilt": 4},
    "hand": {"length": 0.13, "width": 0.06, "thickness": 0.045},
    "leg": {"top_radius": 0.05, "bottom_radius": 0.028, "gap": 0.05},
    # heel 은 발 길이 가운데 발목 뒤로 나온 몫입니다.
    "foot": {"length": 0.18, "width": 0.07, "height": 0.045, "heel": 0.3},
    "subdivisions": 2,
    # 굽힐 수 있도록 팔다리와 목의 곧은 부분에 마디선을 두는 간격(미터)입니다.
    "ring_spacing": 0.02,
    # 몸통의 단면 사이마다 더 넣는 마디선 수입니다.
    "torso_rings_between": 3,
    "label_size": 0.1,
}

# 뼈대의 관절 자리입니다. 몸통은 아래 끝에서 위 끝까지의 몫, 팔꿈치는 어깨에서 손목까지의 몫,
# 무릎은 엉덩이에서 발목까지의 몫입니다. blend 는 관절 앞뒤로 두 뼈를 섞어 따라가는 길이로, 키에 대한 비율입니다.
# 엉덩이 관절(hip)도 몸통 아래 끝에서의 몫이며, 다리 기둥의 위 끝보다 높은 골반 안에 둡니다.
JOINT = {"pelvis": 0.15, "hip": 0.12, "waist": 0.47, "chest": 0.75, "elbow": 0.53, "knee": 0.5, "blend": 0.035}

# 키를 비교할 때 세우는 자리입니다. 시작 칸 가운데에서 x 로 잰 미터입니다.
LINEUP = {1.0: 0.0, 1.3: 0.8, 1.6: 1.6, 1.9: 2.4}


def three_to_blender(x, y, z):
    return (x, -z, y)


def start_point():
    """시작 칸 가운데의 바닥 위치(three 좌표)입니다. 비교할 캐릭터들을 이 근처에 세웁니다."""
    cell = APP["cell_size"]
    cx, cz = APP["start_cell"]
    return ((cx + 0.5) * cell, 0.0, (cz + 0.5) * cell)


def collection(name):
    found = bpy.data.collections.get(name)
    if found is None:
        found = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(found)
    return found


def replace_object(name, data, into):
    """같은 이름의 오브젝트가 있으면 지우고 새로 만듭니다. 단계를 다시 실행해도 하나만 남게 합니다."""
    old = bpy.data.objects.get(name)
    if old is not None:
        bpy.data.objects.remove(old, do_unlink=True)
    obj = bpy.data.objects.new(name, data)
    into.objects.link(obj)
    return obj


def flat_material(name, rgb):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1.0)
    return mat


def box_mesh(name, size):
    """바닥 가운데가 원점인 상자 메시입니다."""
    sx, sy, sz = (s / 2 for s in size)
    verts = [
        (x, y, z)
        for z in (0.0, size[2])
        for y in (-sy, sy)
        for x in (-sx, sx)
    ]
    faces = [
        (0, 2, 3, 1),
        (4, 5, 7, 6),
        (0, 1, 5, 4),
        (2, 6, 7, 3),
        (0, 4, 6, 2),
        (1, 3, 7, 5),
    ]
    mesh = bpy.data.meshes.get(name) or bpy.data.meshes.new(name)
    mesh.clear_geometry()
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    return mesh


def checkpoint(message):
    """열린 Blender 의 되돌리기 기록에 단계 이름을 남깁니다. 창이 없는 실행에서는 건너뜁니다."""
    if bpy.app.background:
        return
    window = bpy.context.window_manager.windows[0]
    with bpy.context.temp_override(window=window, area=window.screen.areas[0]):
        bpy.ops.ed.undo_push(message=message)
    # 창이 앞에 있지 않으면 Blender 가 화면을 바로 다시 그리지 않으므로, 바뀐 모습이 곧바로 보이게 한 번 그립니다.
    with bpy.context.temp_override(window=window, screen=window.screen):
        bpy.ops.wm.redraw_timer(type="DRAW_WIN_SWAP", iterations=1)


def smooth_mesh(name, bm):
    mesh = bpy.data.meshes.get(name) or bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    return mesh


def sphere_mesh(name, radii):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.0)
    for vertex in bm.verts:
        vertex.co.x *= radii[0]
        vertex.co.y *= radii[1]
        vertex.co.z *= radii[2]
    return smooth_mesh(name, bm)


def loft_mesh(name, rings, segments=32):
    """높이마다 타원 단면(z, 반폭, 반깊이)을 이어 붙인 메시입니다. 반폭과 반깊이가 0 인 단면은 한 점으로 닫습니다."""
    bm = bmesh.new()
    layers = []
    for z, half_width, half_depth in rings:
        if half_width == 0 and half_depth == 0:
            layers.append([bm.verts.new((0.0, 0.0, z))])
            continue
        layers.append(
            [
                bm.verts.new(
                    (
                        half_width * math.cos(2 * math.pi * i / segments),
                        half_depth * math.sin(2 * math.pi * i / segments),
                        z,
                    )
                )
                for i in range(segments)
            ]
        )
    for lower, upper in zip(layers, layers[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            if len(lower) == 1:
                bm.faces.new((lower[0], upper[j], upper[i]))
            elif len(upper) == 1:
                bm.faces.new((lower[i], lower[j], upper[0]))
            else:
                bm.faces.new((lower[i], lower[j], upper[j], upper[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return smooth_mesh(name, bm)


def densify(rings, between):
    """단면 사이마다 between 개의 단면을 곧게 이어 넣습니다. 한 점으로 닫는 단면과의 사이는 그대로 둡니다."""
    out = [rings[0]]
    for (z0, w0, d0), (z1, w1, d1) in zip(rings, rings[1:]):
        if (w0 or d0) and (w1 or d1):
            for k in range(1, between + 1):
                share = k / (between + 1)
                out.append((z0 + (z1 - z0) * share, w0 + (w1 - w0) * share, d0 + (d1 - d0) * share))
        out.append((z1, w1, d1))
    return out


def taper_mesh(name, top_radius, bottom_radius, length, steps=8):
    """위 끝에서 아래로 늘어지는, 위는 굵고 아래는 가는 둥근 기둥입니다. 원점이 위 끝입니다.
    굽힐 수 있도록 곧은 부분에도 ring_spacing 마다 마디선을 둡니다."""
    rings = []
    for k in range(steps, -1, -1):
        angle = math.pi / 2 * k / steps
        r = 0.0 if k == steps else bottom_radius * math.cos(angle)
        rings.append((-length + bottom_radius - bottom_radius * math.sin(angle), r, r))
    low, high = -length + bottom_radius, -top_radius
    count = max(1, math.ceil((high - low) / DUMMY["ring_spacing"]))
    for i in range(1, count):
        share = i / count
        r = bottom_radius + (top_radius - bottom_radius) * share
        rings.append((low + (high - low) * share, r, r))
    for k in range(steps + 1):
        angle = math.pi / 2 * k / steps
        r = 0.0 if k == steps else top_radius * math.cos(angle)
        rings.append((-top_radius + top_radius * math.sin(angle), r, r))
    return loft_mesh(name, rings)


# --- 보는 틀 ---------------------------------------------------------------


def stage_floor():
    """앱의 기본 방과 같은 크기의 바닥판입니다. 원점은 앱처럼 뒤쪽 두 벽이 만나는 모서리입니다."""
    size = APP["room_cells"] * APP["cell_size"]
    thickness = APP["floor_thickness"]
    mesh = box_mesh("Stage_Floor", (size, size, thickness))
    mesh.materials.clear()
    mesh.materials.append(flat_material("Stage_Floor", STAGE["floor_color"]))
    floor = replace_object("Stage_Floor", mesh, collection(STAGE["collection"]))
    floor.location = three_to_blender(size / 2, -thickness, size / 2)
    checkpoint("보는 틀: 바닥판")
    return floor.name


def stage_walls():
    """앱처럼 뒤쪽 벽과 왼쪽 벽 두 면을 세웁니다. 벽은 방 바깥쪽으로 두꺼워집니다."""
    size = APP["room_cells"] * APP["cell_size"]
    height = APP["wall_height"]
    thick = APP["wall_thickness"]
    mat = flat_material("Stage_Wall", STAGE["wall_color"])
    into = collection(STAGE["collection"])
    walls = {
        "Stage_WallBack": ((size + thick, thick, height), (size / 2 - thick / 2, 0.0, -thick / 2)),
        "Stage_WallLeft": ((thick, size, height), (-thick / 2, 0.0, size / 2)),
    }
    names = []
    for name, (dims, (x, y, z)) in walls.items():
        mesh = box_mesh(name, dims)
        mesh.materials.clear()
        mesh.materials.append(mat)
        obj = replace_object(name, mesh, into)
        obj.location = three_to_blender(x, y, z)
        names.append(obj.name)
    checkpoint("보는 틀: 벽")
    return names


def remove_tree(name):
    root = bpy.data.objects.get(name)
    if root is None:
        return
    for child in root.children_recursive:
        bpy.data.objects.remove(child, do_unlink=True)
    bpy.data.objects.remove(root, do_unlink=True)


def world_bounds(objects):
    """뼈대의 자세까지 적용한 메시 정점들의 월드 좌표 범위입니다. 앱의 Box3.setFromObject(model, true) 와 같습니다."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    low = [math.inf] * 3
    high = [-math.inf] * 3
    for obj in objects:
        # glTF 가져오기는 뼈 모양을 그리는 숨은 메시(Icosphere)를 함께 만들므로, 보이는 메시만 잽니다.
        if obj.type != "MESH" or not obj.visible_get():
            continue
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        for vertex in mesh.vertices:
            point = evaluated.matrix_world @ vertex.co
            for i in range(3):
                low[i] = min(low[i], point[i])
                high[i] = max(high[i], point[i])
        evaluated.to_mesh_clear()
    return low, high


def stage_rogue():
    """앱에서 쓰는 Rogue 를 서 있기 자세로 불러와, 앱처럼 키를 0.8m 로 맞추고 시작 칸 옆에 세웁니다."""
    into = collection(STAGE["collection"])
    remove_tree("Stage_Rogue")
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection.children[into.name]

    before = set(bpy.data.objects)
    actions_before = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=str(REPO / APP["rogue"]))
    imported = [obj for obj in bpy.data.objects if obj not in before]

    root = bpy.data.objects.new("Stage_Rogue", None)
    root.empty_display_size = 0.1
    into.objects.link(root)
    for obj in imported:
        if obj.parent is None:
            obj.parent = root

    # 더미의 동작이 앱이 찾는 이름(Idle, Walking_A)을 써야 하므로, Rogue 의 동작에는 앞에 Rogue_ 를 붙입니다.
    for action in [a for a in bpy.data.actions if a not in actions_before]:
        base = action.name.split(".")[0]
        stale = bpy.data.actions.get(f"Rogue_{base}")
        # glTF 가져오기는 동작에 가짜 사용자(fake user)를 붙이므로, 그것 말고 쓰는 곳이 없으면 지난번 것으로 봅니다.
        if stale is not None and stale.users <= int(stale.use_fake_user):
            bpy.data.actions.remove(stale)
        action.name = f"Rogue_{base}"
    idle = bpy.data.actions.get("Rogue_Idle")
    for obj in imported:
        if obj.type == "ARMATURE" and idle is not None:
            obj.animation_data_create().action = idle
    if idle is not None:
        bpy.context.scene.frame_set(int(idle.frame_range[0]))

    sx, _, sz = start_point()
    root.location = three_to_blender(sx + STAGE["rogue_offset_x"], 0.0, sz)
    bpy.context.view_layer.update()
    low, high = world_bounds(imported)
    root.scale = (APP["character_height"] / (high[2] - low[2]),) * 3
    bpy.context.view_layer.update()
    low, _ = world_bounds(imported)
    root.location.z -= low[2]
    # 뼈대는 자세만 잡아 주면 되므로, 뼈 모양이 화면을 가리지 않게 숨깁니다.
    for obj in imported:
        if obj.type == "ARMATURE":
            obj.hide_set(True)

    checkpoint("보는 틀: Rogue")
    return root.name


def diorama_view():
    """packages/room-scene/src/diorama-view.ts 의 dioramaView 와 같은 계산입니다. three 좌표의 (카메라 위치, 보는 점)입니다."""
    size = APP["room_cells"] * APP["cell_size"]
    height = APP["wall_height"]
    target = Vector((size / 2, height / 2, size / 2))
    corners = [Vector((x, y, z)) for y in (0, height) for x in (0, size) for z in (0, size)]
    diorama = APP["diorama"]
    elevation = math.radians(diorama["elevation"])
    azimuth = math.radians(diorama["azimuth"])
    to_camera = Vector(
        (
            math.cos(elevation) * math.sin(azimuth),
            math.sin(elevation),
            math.cos(elevation) * math.cos(azimuth),
        )
    )
    half = math.tan(math.radians(diorama["fov"]) / 2)
    forward = -to_camera
    right = forward.cross(Vector((0, 1, 0))).normalized()
    up = right.cross(forward)

    def fill_at(distance):
        position = target + to_camera * distance
        largest = 0.0
        for corner in corners:
            offset = corner - position
            depth = offset.dot(forward)
            largest = max(
                largest,
                abs(offset.dot(right) / (depth * half * APP["aspect"])),
                abs(offset.dot(up) / (depth * half)),
            )
        return largest

    near, far = 1.0, 1000.0
    for _ in range(50):
        middle = (near + far) / 2
        if fill_at(middle) > diorama["fill"]:
            near = middle
        else:
            far = middle
    return target + to_camera * far, target


def stage_camera():
    """앱의 디오라마 시점과 같은 자리, 방향, 세로 화각의 카메라입니다."""
    position, target = diorama_view()
    data = bpy.data.cameras.get(STAGE["camera"]) or bpy.data.cameras.new(STAGE["camera"])
    data.lens_unit = "FOV"
    data.sensor_fit = "VERTICAL"
    data.angle_y = math.radians(APP["diorama"]["fov"])
    data.clip_start, data.clip_end = STAGE["camera_clip"]
    camera = replace_object(STAGE["camera"], data, collection(STAGE["collection"]))
    camera.location = three_to_blender(*position)
    look = Vector(three_to_blender(*target)) - camera.location
    camera.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
    render = bpy.context.scene.render
    render.resolution_x, render.resolution_y = 1920, round(1920 / APP["aspect"])
    return camera


def stage_views():
    """뷰포트를 둘로 나눠, 왼쪽은 작업용으로 두고 오른쪽은 앱의 디오라마 시점 카메라로 봅니다."""
    camera = stage_camera()
    if bpy.app.background:
        return camera.name
    window = bpy.context.window_manager.windows[0]
    screen = window.screen
    views = [area for area in screen.areas if area.type == "VIEW_3D"]
    if len(views) == 1:
        with bpy.context.temp_override(window=window, screen=screen, area=views[0]):
            bpy.ops.screen.area_split(direction="VERTICAL", factor=0.5)
        views = [area for area in screen.areas if area.type == "VIEW_3D"]
    right = max(views, key=lambda area: area.x)
    space = right.spaces.active
    space.use_local_camera = True
    space.camera = camera
    space.region_3d.view_perspective = "CAMERA"
    space.shading.color_type = "TEXTURE"
    overlay = space.overlay
    for flag in (
        "show_floor",
        "show_axis_x",
        "show_axis_y",
        "show_cursor",
        "show_object_origins",
        "show_relationship_lines",
        "show_extras",
        "show_bones",
    ):
        setattr(overlay, flag, False)
    region = next(r for r in right.regions if r.type == "WINDOW")
    with bpy.context.temp_override(window=window, screen=screen, area=right, region=region):
        bpy.ops.view3d.view_center_camera()
    checkpoint("보는 틀: 앱 각도 화면")
    return camera.name


# --- 더미 ---------------------------------------------------------------


def dummy_name(height):
    return f"Dummy_{height:.1f}m"


def head_of(height):
    """키에 따른 머리 높이입니다. shortest 에서 tallest 까지 곧게 커집니다."""
    t = (height - HEIGHT["shortest"]) / (HEIGHT["tallest"] - HEIGHT["shortest"])
    return HEIGHT["head_at_shortest"] + t * (HEIGHT["head_at_tallest"] - HEIGHT["head_at_shortest"])


def build_of(height):
    """키에 대한 비율로 적은 몸의 치수를 미터로 바꿉니다."""
    scaled = {}
    for part in ("neck", "arm", "hand", "leg", "foot"):
        scaled[part] = {
            key: value if key in ("tilt", "heel") else value * height for key, value in DUMMY[part].items()
        }
    return scaled


def dummy_sizes(height):
    """키에서 머리, 몸통, 다리의 길이를 구합니다."""
    head = head_of(height)
    share = DUMMY["leg_share"]
    legs = (height - head) * (share["base"] + share["per_head"] * height / head)
    return {"height": height, "head": head, "legs": legs}


def dummy_root(height):
    name = dummy_name(height)
    root = bpy.data.objects.get(name)
    if root is None:
        root = bpy.data.objects.new(name, None)
        root.empty_display_size = 0.1
        collection("Character").objects.link(root)
    sx, _, sz = start_point()
    root.location = three_to_blender(sx + LINEUP[height], 0.0, sz)
    return root


def dummy_part(height, part, mesh, location, rotation=(0.0, 0.0, 0.0), color=None):
    root = dummy_root(height)
    name = f"{root.name}_{part}"
    mesh.materials.clear()
    mesh.materials.append(flat_material(f"Dummy_{'Eye' if color else 'Body'}", color or DUMMY["color"]))
    obj = replace_object(name, mesh, collection("Character"))
    obj.parent = root
    obj.location = location
    obj.rotation_euler = rotation
    return obj.name


def dummy_label(height):
    """비교할 때 알아보도록 더미 앞 바닥에 키를 눕혀 적어 둡니다."""
    root = dummy_root(height)
    name = f"{root.name}_Label"
    data = bpy.data.curves.get(name) or bpy.data.curves.new(name, "FONT")
    data.body = f"{height:.1f}m"
    data.size = DUMMY["label_size"]
    data.align_x = "CENTER"
    obj = replace_object(name, data, collection(STAGE["collection"]))
    obj.parent = root
    obj.location = (0.0, -0.4, 0.001)
    return obj.name


def dummy_head(height=HEIGHT["default"]):
    """머리는 공 하나이고, 머리끝이 키에 닿습니다."""
    sizes = dummy_sizes(height)
    radius = sizes["head"] / 2
    name = dummy_part(
        height,
        "Head",
        sphere_mesh(f"{dummy_name(height)}_Head", (radius, radius, radius)),
        (0.0, 0.0, sizes["height"] - radius),
    )
    dummy_label(height)
    checkpoint(f"더미 {height:.1f}m: 머리")
    return name


def dummy_eyes(height=HEIGHT["default"]):
    """눈 두 개는 머리 앞면(-Y)에 붙인 납작한 검은 점이고, 머리 표면의 방향을 따라 눕힙니다."""
    sizes = dummy_sizes(height)
    radius = sizes["head"] / 2
    center = Vector((0.0, 0.0, sizes["height"] - radius))
    eye = {key: value * radius for key, value in DUMMY["eye"].items() if key != "flatten"}
    names = []
    for side, sign in (("EyeR", -1), ("EyeL", 1)):
        x = sign * eye["gap"]
        z = -eye["drop"]
        y = -math.sqrt(radius**2 - x**2 - z**2)
        normal = Vector((x, y, z)).normalized()
        mesh = sphere_mesh(
            f"{dummy_name(height)}_{side}",
            (eye["radius"], eye["radius"] * DUMMY["eye"]["flatten"], eye["radius"]),
        )
        names.append(
            dummy_part(
                height,
                side,
                mesh,
                center + Vector((x, y, z)),
                normal.to_track_quat("-Y", "Z").to_euler(),
                DUMMY["eye_color"],
            )
        )
    checkpoint(f"더미 {height:.1f}m: 눈")
    return names


def torso_span(height):
    """몸통의 아래 끝과 위 끝 높이입니다. 위 끝과 머리 사이에는 목이 보이고, 아래로는 다리에 조금 겹칩니다."""
    sizes = dummy_sizes(height)
    neck = build_of(height)["neck"]
    return sizes["legs"] - DUMMY["overlap"], height - sizes["head"] - neck["length"]


def with_subdivision(name):
    """단면 사이가 각지지 않도록 부드럽게 나눕니다."""
    obj = bpy.data.objects[name]
    modifier = obj.modifiers.get("Smooth") or obj.modifiers.new("Smooth", "SUBSURF")
    modifier.levels = DUMMY["subdivisions"]
    modifier.render_levels = DUMMY["subdivisions"]
    return name


def dummy_neck(height=HEIGHT["default"]):
    """목은 몸통 위 끝에서 머리 안까지 이어지는 짧은 기둥입니다."""
    sizes = dummy_sizes(height)
    _, top = torso_span(height)
    neck = build_of(height)["neck"]
    head_center = height - sizes["head"] / 2
    reach = head_center - top + DUMMY["overlap"]
    mesh = taper_mesh(f"{dummy_name(height)}_Neck", neck["radius"], neck["radius"], reach)
    name = dummy_part(height, "Neck", mesh, (0.0, 0.0, head_center))
    checkpoint(f"더미 {height:.1f}m: 목")
    return name


def dummy_body(height=HEIGHT["default"]):
    """몸통은 골반에서 허리로 좁아졌다가 가슴과 어깨에서 넓어지는 모양입니다."""
    bottom, top = torso_span(height)
    rings = [
        (bottom + (top - bottom) * share, half_width * height, half_depth * height)
        for share, half_width, half_depth in DUMMY["torso_profile"]
    ]
    mesh = loft_mesh(f"{dummy_name(height)}_Body", densify(rings, DUMMY["torso_rings_between"]))
    name = with_subdivision(dummy_part(height, "Body", mesh, (0.0, 0.0, 0.0)))
    checkpoint(f"더미 {height:.1f}m: 몸통")
    return name


def shoulder_widths(height):
    """어깨 높이의 몸통 반폭입니다. 팔을 이 바깥에 붙입니다."""
    return max(half_width for _, half_width, _ in DUMMY["torso_profile"]) * height


def arm_pose(height, sign):
    """팔의 위 끝 자리와 회전입니다. 손 쪽을 조금 벌립니다."""
    _, top = torso_span(height)
    arm = build_of(height)["arm"]
    shoulder = Vector((sign * (shoulder_widths(height) + arm["top_radius"] * 0.4), 0.0, top - arm["below_shoulder"]))
    rotation = (0.0, -sign * math.radians(arm["tilt"]), 0.0)
    return shoulder, rotation


def dummy_arms(height=HEIGHT["default"]):
    """팔은 어깨에서 늘어뜨린, 아래로 갈수록 가늘어지는 둥근 기둥입니다."""
    arm = build_of(height)["arm"]
    names = []
    for side, sign in (("ArmR", -1), ("ArmL", 1)):
        shoulder, rotation = arm_pose(height, sign)
        mesh = taper_mesh(f"{dummy_name(height)}_{side}", arm["top_radius"], arm["bottom_radius"], arm["length"])
        names.append(dummy_part(height, side, mesh, shoulder, rotation))
    checkpoint(f"더미 {height:.1f}m: 팔")
    return names


def dummy_hands(height=HEIGHT["default"]):
    """손은 손가락 없는 벙어리장갑 모양의 덩어리로, 팔 끝에 이어 붙입니다. 손바닥은 몸 쪽을 봅니다."""
    sizes = build_of(height)
    arm, hand = sizes["arm"], sizes["hand"]
    names = []
    for side, sign in (("HandR", -1), ("HandL", 1)):
        shoulder, rotation = arm_pose(height, sign)
        down = Vector((0.0, 0.0, -1.0))
        down.rotate(Euler(rotation))
        center = shoulder + down * (arm["length"] - arm["bottom_radius"] + hand["length"] / 2 - DUMMY["overlap"])
        mesh = sphere_mesh(
            f"{dummy_name(height)}_{side}",
            (hand["thickness"] / 2, hand["width"] / 2, hand["length"] / 2),
        )
        names.append(dummy_part(height, side, mesh, center, rotation))
    checkpoint(f"더미 {height:.1f}m: 손")
    return names


def leg_span(height):
    """다리의 위 끝(몸통 안)과 아래 끝(발 안) 높이입니다."""
    bottom, _ = torso_span(height)
    foot = build_of(height)["foot"]
    return bottom + 2 * DUMMY["overlap"], foot["height"] * 0.6


def dummy_legs(height=HEIGHT["default"]):
    """다리는 몸통 안쪽에서 발목까지 내려오는, 아래로 갈수록 가늘어지는 둥근 기둥입니다."""
    leg = build_of(height)["leg"]
    top, bottom = leg_span(height)
    names = []
    for side, sign in (("LegR", -1), ("LegL", 1)):
        mesh = taper_mesh(f"{dummy_name(height)}_{side}", leg["top_radius"], leg["bottom_radius"], top - bottom)
        names.append(dummy_part(height, side, mesh, (sign * leg["gap"], 0.0, top)))
    checkpoint(f"더미 {height:.1f}m: 다리")
    return names


def dummy_feet(height=HEIGHT["default"]):
    """발은 앞(-Y)으로 길쭉한 신발 덩어리입니다. 발목 뒤로는 heel 만큼만 나오고 나머지는 앞으로 나옵니다."""
    sizes = build_of(height)
    leg, foot = sizes["leg"], sizes["foot"]
    names = []
    for side, sign in (("FootR", -1), ("FootL", 1)):
        forward = foot["length"] * (0.5 - foot["heel"])
        mesh = sphere_mesh(
            f"{dummy_name(height)}_{side}",
            (foot["width"] / 2, foot["length"] / 2, foot["height"] / 2),
        )
        obj_name = dummy_part(height, side, mesh, (sign * leg["gap"], -forward, foot["height"] / 2))
        names.append(obj_name)
    checkpoint(f"더미 {height:.1f}m: 발")
    return names


# --- 뼈대 ---------------------------------------------------------------


def rig_name(height):
    return f"{dummy_name(height)}_Rig"


def joints_of(height):
    """뼈의 양 끝이 될 관절 자리입니다. 더미 뿌리(바닥 가운데)를 원점으로 한 좌표입니다."""
    sizes = dummy_sizes(height)
    scaled = build_of(height)
    arm, hand, leg, foot = scaled["arm"], scaled["hand"], scaled["leg"], scaled["foot"]
    bottom, top = torso_span(height)
    span = top - bottom
    joints = {
        "pelvis": Vector((0.0, 0.0, bottom + JOINT["pelvis"] * span)),
        "waist": Vector((0.0, 0.0, bottom + JOINT["waist"] * span)),
        "chest": Vector((0.0, 0.0, bottom + JOINT["chest"] * span)),
        "neck": Vector((0.0, 0.0, top)),
        "head": Vector((0.0, 0.0, height - sizes["head"])),
        "crown": Vector((0.0, 0.0, height)),
    }
    leg_top, leg_bottom = leg_span(height)
    for side, sign in (("R", -1), ("L", 1)):
        arm_top, rotation = arm_pose(height, sign)
        down = Vector((0.0, 0.0, -1.0))
        down.rotate(Euler(rotation))
        shoulder = arm_top + down * arm["top_radius"]
        wrist = arm_top + down * (arm["length"] - arm["bottom_radius"])
        hip = Vector((sign * leg["gap"], 0.0, bottom + JOINT["hip"] * span))
        ankle = Vector((sign * leg["gap"], 0.0, leg_bottom + leg["bottom_radius"]))
        joints[f"shoulder.{side}"] = shoulder
        joints[f"elbow.{side}"] = shoulder + (wrist - shoulder) * JOINT["elbow"]
        joints[f"wrist.{side}"] = wrist
        joints[f"fingertip.{side}"] = wrist + down * (hand["length"] - DUMMY["overlap"])
        joints[f"hip.{side}"] = hip
        joints[f"knee.{side}"] = hip + (ankle - hip) * JOINT["knee"]
        joints[f"ankle.{side}"] = ankle
        joints[f"toe.{side}"] = Vector((sign * leg["gap"], -foot["length"] * (1 - foot["heel"]) * 0.8, foot["height"] / 2))
    return joints


def bones_of():
    """(뼈 이름, 시작 관절, 끝 관절, 부모 뼈) 목록입니다. 엉덩이 뼈가 뿌리입니다."""
    bones = [
        ("Hips", "pelvis", "waist", None),
        ("Spine", "waist", "chest", "Hips"),
        ("Chest", "chest", "neck", "Spine"),
        ("Neck", "neck", "head", "Chest"),
        ("Head", "head", "crown", "Neck"),
    ]
    for side in ("L", "R"):
        bones += [
            (f"UpperArm.{side}", f"shoulder.{side}", f"elbow.{side}", "Chest"),
            (f"LowerArm.{side}", f"elbow.{side}", f"wrist.{side}", f"UpperArm.{side}"),
            (f"Hand.{side}", f"wrist.{side}", f"fingertip.{side}", f"LowerArm.{side}"),
            (f"UpperLeg.{side}", f"hip.{side}", f"knee.{side}", "Hips"),
            (f"LowerLeg.{side}", f"knee.{side}", f"ankle.{side}", f"UpperLeg.{side}"),
            (f"Foot.{side}", f"ankle.{side}", f"toe.{side}", f"LowerLeg.{side}"),
        ]
    return bones


def set_mode(obj, mode):
    """obj 를 활성 오브젝트로 두고 모드를 바꿉니다. 열린 Blender 에서는 3D 화면을 맥락으로 씁니다."""
    bpy.context.view_layer.objects.active = obj
    if bpy.app.background:
        bpy.ops.object.mode_set(mode=mode)
        return
    window = bpy.context.window_manager.windows[0]
    area = next(a for a in window.screen.areas if a.type == "VIEW_3D")
    region = next(r for r in area.regions if r.type == "WINDOW")
    with bpy.context.temp_override(window=window, screen=window.screen, area=area, region=region, active_object=obj):
        bpy.ops.object.mode_set(mode=mode)


def dummy_rig(height=HEIGHT["default"]):
    """같은 치수 목록에서 뼈대를 세웁니다. 키가 바뀌면 관절 자리도 함께 바뀝니다."""
    root = dummy_root(height)
    name = rig_name(height)
    old = bpy.data.objects.get(name)
    if old is not None:
        # 옛 뼈대를 지우면 거기 묶인 조각의 부모가 풀려 자리가 바뀌므로, 먼저 더미 뿌리로 옮겨 둡니다.
        for child in list(old.children):
            child.parent = root
    data = bpy.data.armatures.get(name) or bpy.data.armatures.new(name)
    rig = replace_object(name, data, collection("Character"))
    rig.parent = root
    rig.show_in_front = True
    joints = joints_of(height)
    set_mode(rig, "EDIT")
    for bone in list(data.edit_bones):
        data.edit_bones.remove(bone)
    made = {}
    for bone_name, start, end, parent in bones_of():
        bone = data.edit_bones.new(bone_name)
        bone.head = joints[start]
        bone.tail = joints[end]
        # 굽히는 축이 앞뒤로 일정하도록, 발은 위를, 나머지는 앞(-Y)을 뼈의 Z 축으로 맞춥니다.
        bone.align_roll(Vector((0.0, 0.0, 1.0)) if bone_name.startswith("Foot") else Vector((0.0, -1.0, 0.0)))
        if parent is not None:
            bone.parent = made[parent]
        made[bone_name] = bone
    set_mode(rig, "OBJECT")
    checkpoint(f"더미 {height:.1f}m: 뼈대")
    return name


def smoothstep(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def chain_weights(t, joints, bones, width):
    """t 가 관절을 지날 때마다 다음 뼈로 width 의 두 배 길이에 걸쳐 넘어가는 무게입니다."""
    passed = [1.0] + [smoothstep((t - (joint - width)) / (2 * width)) for joint in joints] + [0.0]
    return {bone: passed[i] * (1 - passed[i + 1]) for i, bone in enumerate(bones)}


def part_weights(height):
    """조각마다 정점의 무게를 정하는 함수입니다. 정점의 조각 안 좌표를 받아 {뼈: 무게}를 돌려줍니다."""
    sizes = dummy_sizes(height)
    bottom, top = torso_span(height)
    span = top - bottom
    width = JOINT["blend"] * height
    head_center = height - sizes["head"] / 2
    head_bottom = height - sizes["head"]
    leg_top, _ = leg_span(height)
    joints = joints_of(height)
    # 팔과 다리의 메시는 위 끝이 원점이고 아래(-Z)로 늘어지므로, 위 끝에서 관절까지의 거리로 무게를 나눕니다.
    arm_top, _ = arm_pose(height, 1)
    elbow_t = (joints["elbow.L"] - arm_top).length
    knee_t = leg_top - joints["knee.L"].z
    rules = {
        "Head": lambda co: {"Head": 1.0},
        "EyeL": lambda co: {"Head": 1.0},
        "EyeR": lambda co: {"Head": 1.0},
        "Neck": lambda co: chain_weights(head_center + co.z, [head_bottom], ["Neck", "Head"], width / 2),
        "Body": lambda co: chain_weights(
            co.z,
            [bottom + JOINT["waist"] * span, bottom + JOINT["chest"] * span],
            ["Hips", "Spine", "Chest"],
            width,
        ),
    }
    for side in ("L", "R"):
        rules[f"Arm{side}"] = lambda co, side=side: chain_weights(
            -co.z, [elbow_t], [f"UpperArm.{side}", f"LowerArm.{side}"], width
        )
        rules[f"Hand{side}"] = lambda co, side=side: {f"Hand.{side}": 1.0}
        rules[f"Leg{side}"] = lambda co, side=side: chain_weights(
            -co.z, [knee_t], [f"UpperLeg.{side}", f"LowerLeg.{side}"], width
        )
        rules[f"Foot{side}"] = lambda co, side=side: {f"Foot.{side}": 1.0}
    return rules


def dummy_bind(height=HEIGHT["default"]):
    """조각들을 뼈대에 묶습니다. 정점마다 따라갈 뼈와 무게를 정하고, 뼈대가 먼저 움직인 뒤 표면을 부드럽게 나눕니다."""
    rig = bpy.data.objects[rig_name(height)]
    root = dummy_root(height)
    rules = part_weights(height)
    bound = []
    for obj in [o for o in bpy.data.objects if o.name.startswith(f"{root.name}_")]:
        part = obj.name.removeprefix(f"{root.name}_")
        if obj.type != "MESH" or part not in rules:
            continue
        obj.vertex_groups.clear()
        groups = {}
        for vertex in obj.data.vertices:
            for bone, weight in rules[part](vertex.co).items():
                if weight <= 1e-4:
                    continue
                if bone not in groups:
                    groups[bone] = obj.vertex_groups.new(name=bone)
                groups[bone].add([vertex.index], weight, "REPLACE")
        modifier = obj.modifiers.get("Rig") or obj.modifiers.new("Rig", "ARMATURE")
        modifier.object = rig
        obj.modifiers.move(obj.modifiers.find("Rig"), 0)
        obj.parent = rig
        bound.append(part)
    checkpoint(f"더미 {height:.1f}m: 뼈대에 묶기")
    return sorted(bound)


# 동작입니다. 각도는 뼈의 X 축을 따라 도는 도이고, 앞으로 굽거나 드는 쪽이 +입니다(무릎은 뒤로 굽어 -).
# 걷기의 보폭은 걷는 속도와 한 주기(두 걸음)의 길이에서 정해집니다: 보폭 = 속도 × 주기 ÷ 2.
ANIMATION = {
    "idle": {"seconds": 2.0, "breath": 1.5, "lift": 0.004, "arm_sway": 2.0, "elbow": 8},
    "walk": {
        "seconds": 1.07,
        "stance_knee": -5,
        "swing_thigh": 12,
        "swing_knee": -55,
        "arm_swing": 18,
        "elbow": 15,
    },
}


# 내보내기입니다. 작업대에서 시험할 때는 앱이 모델을 찾는 폴더에 둡니다.
EXPORT = {"path": "packages/room-scene/src/models/dummy.glb"}


# 시험 자세입니다. 뼈의 X 축을 따라 도는 각도(도)입니다.
TEST_POSE = {
    "LowerArm.L": 90,
    "LowerArm.R": 90,
    "UpperArm.L": 40,
    "UpperLeg.R": 45,
    "LowerLeg.R": -90,
    "LowerLeg.L": -90,
    "Spine": 10,
}


def rig_test_pose(height=HEIGHT["default"], on=True):
    """팔꿈치와 무릎을 굽힌 시험 자세를 잡거나(on), 처음 자세로 되돌립니다."""
    rig = bpy.data.objects[rig_name(height)]
    for bone in rig.pose.bones:
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (math.radians(TEST_POSE.get(bone.name, 0)) if on else 0.0, 0.0, 0.0)
    bpy.context.view_layer.update()
    checkpoint(f"더미 {height:.1f}m: 시험 자세 {'잡기' if on else '풀기'}")
    return rig.name


# --- 동작 ---------------------------------------------------------------


def channel_curves(rig):
    """뼈대에 걸린 동작의 F-Curve 들입니다. Blender 4.4 부터 동작은 슬롯마다 채널 묶음을 가집니다."""
    from bpy_extras import anim_utils

    data = rig.animation_data
    bag = anim_utils.action_get_channelbag_for_slot(data.action, data.action_slot)
    return list(bag.fcurves) if bag else []


def start_action(rig, name):
    """이름이 name 인 새 동작을 만들어 뼈대에 겁니다. 같은 이름의 더미 동작이 있으면 지우고 새로 만듭니다."""
    old = bpy.data.actions.get(name)
    if old is not None:
        bpy.data.actions.remove(old)
    action = bpy.data.actions.new(name)
    rig.animation_data_create().action = action
    return action


def pose_key(rig, frame, angles, ground=True):
    """angles({뼈: 도})로 자세를 잡고, 낮은 발목이 처음 자세의 발목 높이에 오도록 엉덩이를 올리거나 내린 뒤 키프레임으로 남깁니다."""
    # 동작이 걸린 채로 장면을 갱신하면 Blender 가 동작의 값을 뼈에 다시 써서 방금 잡은 자세를 덮으므로, 자세를 재는 동안 동작을 떼어 둡니다.
    data = rig.animation_data
    held, slot = (data.action, data.action_slot) if data else (None, None)
    if held is not None:
        data.action = None
    for bone in rig.pose.bones:
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (math.radians(angles.get(bone.name, 0.0)), 0.0, 0.0)
        bone.location = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()
    if ground:
        rest = min(rig.data.bones[f"LowerLeg.{side}"].tail_local.z for side in ("L", "R"))
        posed = min(rig.pose.bones[f"LowerLeg.{side}"].tail.z for side in ("L", "R"))
        # 엉덩이 뼈는 위(+Z)를 향하므로, 뼈의 Y 축으로 옮기면 위아래로 움직입니다.
        rig.pose.bones["Hips"].location = (0.0, rest - posed, 0.0)
        bpy.context.view_layer.update()
    if held is not None:
        data.action = held
        data.action_slot = slot
    for bone in rig.pose.bones:
        bone.keyframe_insert("rotation_euler", frame=frame, group=bone.name)
    rig.pose.bones["Hips"].keyframe_insert("location", frame=frame, group="Hips")


def finish_action(rig, action, frames):
    """반복 재생되도록 동작의 길이를 정하고 NLA 트랙에 넣어 둡니다. glTF 내보내기는 넣어 둔 동작도 내보냅니다."""
    action.use_frame_range = True
    action.frame_start, action.frame_end = 0, frames
    for curve in channel_curves(rig):
        if not any(modifier.type == "CYCLES" for modifier in curve.modifiers):
            curve.modifiers.new("CYCLES")
    tracks = rig.animation_data.nla_tracks
    old = tracks.get(action.name)
    if old is not None:
        tracks.remove(old)
    track = tracks.new()
    track.name = action.name
    track.strips.new(action.name, 0, action)
    track.mute = True


def frames_of(seconds):
    scene = bpy.context.scene
    return round(seconds * scene.render.fps / scene.render.fps_base)


def show_action(rig, action, frame=0):
    """뼈대에 동작을 걸고, 장면의 재생 범위를 그 동작에 맞춘 뒤 frame 으로 갑니다."""
    rig.animation_data.action = action
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 0, int(action.frame_end) - 1
    scene.frame_set(frame)


def dummy_idle(height=HEIGHT["default"]):
    """서 있기: 숨 쉬듯 가슴이 조금 젖혀졌다 돌아오고, 팔이 아주 조금 흔들리는 반복 동작입니다."""
    rig = bpy.data.objects[rig_name(height)]
    idle = ANIMATION["idle"]
    frames = frames_of(idle["seconds"])
    action = start_action(rig, "Idle")
    arms = {f"LowerArm.{side}": idle["elbow"] for side in ("L", "R")}
    for frame, breath, sway in ((0, 0.0, 0.0), (frames // 2, 1.0, 1.0), (frames, 0.0, 0.0)):
        angles = dict(arms)
        angles["Chest"] = -idle["breath"] * breath
        angles["UpperArm.L"] = idle["arm_sway"] * sway
        angles["UpperArm.R"] = -idle["arm_sway"] * sway
        pose_key(rig, frame, angles)
        rig.pose.bones["Hips"].location.y += idle["lift"] * breath
        rig.pose.bones["Hips"].keyframe_insert("location", frame=frame, group="Hips")
    finish_action(rig, action, frames)
    show_action(rig, action)
    checkpoint(f"더미 {height:.1f}m: 서 있기 동작")
    return action.name


def walk_angles(rig, phase):
    """걷기의 핵심 자세입니다. phase 0 은 왼발 디딤, 1 은 지남(왼발이 받치고 오른발이 지나감), 2 와 3 은 좌우를 바꾼 것입니다."""
    walk = ANIMATION["walk"]
    leg = rig.data.bones["UpperLeg.L"].length + rig.data.bones["LowerLeg.L"].length
    cycle = frames_of(walk["seconds"]) / (bpy.context.scene.render.fps / bpy.context.scene.render.fps_base)
    step = APP["walk_speed"] * cycle / 2
    reach = math.degrees(math.asin(min(1.0, step / 2 / leg)))
    front, back = ("L", "R") if phase in (0, 1) else ("R", "L")
    angles = {}
    if phase in (0, 2):
        legs = {front: (reach, walk["stance_knee"]), back: (-reach, walk["stance_knee"])}
        arm = {front: -walk["arm_swing"], back: walk["arm_swing"]}
    else:
        legs = {front: (0.0, walk["stance_knee"]), back: (walk["swing_thigh"], walk["swing_knee"])}
        arm = {front: 0.0, back: 0.0}
    for side, (thigh, knee) in legs.items():
        angles[f"UpperLeg.{side}"] = thigh
        angles[f"LowerLeg.{side}"] = knee
        angles[f"Foot.{side}"] = -(thigh + knee)
        angles[f"UpperArm.{side}"] = arm[side]
        angles[f"LowerArm.{side}"] = walk["elbow"]
    return angles


def dummy_walk_key(height=HEIGHT["default"], phase=0):
    """걷기의 핵심 자세 하나를 키프레임으로 남기고 그 자세를 보여 줍니다. 0 이면 새 걷기 동작을 시작합니다."""
    rig = bpy.data.objects[rig_name(height)]
    frames = frames_of(ANIMATION["walk"]["seconds"])
    action = start_action(rig, "Walking_A") if phase == 0 else bpy.data.actions["Walking_A"]
    rig.animation_data.action = action
    frame = frames * phase // 4
    pose_key(rig, frame, walk_angles(rig, phase))
    if phase == 0:
        pose_key(rig, frames, walk_angles(rig, 0))
    bpy.context.scene.frame_set(frame)
    names = {0: "왼발 디딤", 1: "지남", 2: "오른발 디딤", 3: "지남"}
    checkpoint(f"더미 {height:.1f}m: 걷기 자세 {names[phase]}")
    return frame


def dummy_walk_finish(height=HEIGHT["default"]):
    """걷기 동작을 반복 재생되게 마무리합니다."""
    rig = bpy.data.objects[rig_name(height)]
    action = bpy.data.actions["Walking_A"]
    finish_action(rig, action, frames_of(ANIMATION["walk"]["seconds"]))
    show_action(rig, action)
    checkpoint(f"더미 {height:.1f}m: 걷기 동작")
    return action.name


def foot_slide(height=HEIGHT["default"]):
    """걷기에서 바닥을 디딘 발이 몸에 대해 얼마나 곧게 뒤로 가는지 잽니다. 앱이 몸을 앞으로 옮기므로, 이 속도가 걷는 속도와 같아야 발이 미끄러지지 않습니다."""
    rig = bpy.data.objects[rig_name(height)]
    show_action(rig, bpy.data.actions["Walking_A"])
    scene = bpy.context.scene
    fps = scene.render.fps / scene.render.fps_base
    frames = frames_of(ANIMATION["walk"]["seconds"])
    samples = []
    for frame in range(0, frames // 2 + 1):
        scene.frame_set(frame)
        ankle = rig.matrix_world @ rig.pose.bones["LowerLeg.L"].tail
        samples.append((frame, ankle.y, ankle.z))
    speed = (samples[-1][1] - samples[0][1]) / ((samples[-1][0] - samples[0][0]) / fps)
    rest = rig.matrix_world @ rig.data.bones["LowerLeg.L"].tail_local
    scene.frame_set(0)
    return {
        "foot_speed": round(speed, 3),
        "walk_speed": APP["walk_speed"],
        "ankle_lift_max": round(max(z for _, _, z in samples) - rest.z, 4),
        "ankle_drop_max": round(rest.z - min(z for _, _, z in samples), 4),
    }


# --- 내보내기 -------------------------------------------------------------


def export_dummy(height=HEIGHT["default"]):
    """더미의 뼈대, 몸, 동작을 GLB 로 내보냅니다.
    파일 안에서 발 가운데가 원점이 되도록 더미 뿌리를 잠시 원점으로 옮기고, 재질은 화면용 색(Viewport)으로 내보냅니다."""
    scene = bpy.context.scene
    root = dummy_root(height)
    rig = bpy.data.objects[rig_name(height)]
    parts = [rig] + [obj for obj in rig.children if obj.type == "MESH"]
    placed = root.location.copy()
    action = rig.animation_data.action
    frame = scene.frame_current
    root.location = (0.0, 0.0, 0.0)
    scene.frame_set(0)
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    path = REPO / EXPORT["path"]
    # "ACTIONS" 방식은 장면의 다른 동작(비교용 Rogue 의 동작)까지 이 뼈대에 붙여 내보내므로,
    # 이 뼈대의 NLA 트랙만 트랙 이름으로 내보냅니다. 트랙은 화면 재생에서만 꺼 두었으므로 내보내는 동안 켭니다.
    tracks = list(rig.animation_data.nla_tracks)
    for track in tracks:
        track.mute = False
    rig.animation_data.action = None
    try:
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_materials="VIEWPORT",
            export_animation_mode="NLA_TRACKS",
        )
    finally:
        for track in tracks:
            track.mute = True
        for obj in parts:
            obj.select_set(False)
        root.location = placed
        rig.animation_data.action = action
        scene.frame_set(frame)
    return str(path)


def dummy_reach(height):
    """더미의 키와, 세로축에서 가장 먼 정점까지의 거리(팔 빼고, 팔까지)입니다. 앱의 부딪힘 원과 견줍니다."""
    root = bpy.data.objects[dummy_name(height)]
    parts = [obj for obj in root.children if obj.type == "MESH"]
    bpy.context.view_layer.update()
    low, high = world_bounds(parts)
    axis = root.matrix_world.translation

    def farthest(objects):
        return max(
            math.hypot(point.x - axis.x, point.y - axis.y)
            for obj in objects
            for point in (obj.matrix_world @ vertex.co for vertex in obj.data.vertices)
        )

    return {
        "height": round(high[2] - low[2], 4),
        "min_z": round(low[2], 4),
        "without_arms": round(
            farthest([obj for obj in parts if "Arm" not in obj.name and "Hand" not in obj.name]), 3
        ),
        "with_arms": round(farthest(parts), 3),
    }


if __name__ == "__main__":
    stage_floor()
    stage_walls()
    stage_rogue()
    stage_views()
    for height in LINEUP:
        dummy_head(height)
        dummy_eyes(height)
        dummy_neck(height)
        dummy_body(height)
        dummy_arms(height)
        dummy_hands(height)
        dummy_legs(height)
        dummy_feet(height)
        dummy_rig(height)
        dummy_bind(height)
    dummy_idle()
    for phase in range(4):
        dummy_walk_key(phase=phase)
    dummy_walk_finish()
    export_dummy()
