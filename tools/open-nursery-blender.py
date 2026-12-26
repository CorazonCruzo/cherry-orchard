"""
Сборка удобной сцены осмотра детской комнаты «Вишнёвого сада» в Blender 5.x.
Комната центрирована в (0, 0, 0), передние стены и потолок скрыты (формат кукольного домика,
включаются одним кликом в Outliner), пол/стены защищены от случайного выделения,
а все предметы мебели и игрушки готовы к свободному перемещению и вращению (включён гизмо стрелок).

Использование (фоновая сборка .blend):
    /home/anastasiiachestnykh/.local/bin/blender --background --python tools/open-nursery-blender.py
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OBJ_DIR = "/tmp/nursery-blender"
OBJ_PATH = os.path.join(OBJ_DIR, "nursery.obj")
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
BLEND_OUT = os.path.join(SCRIPT_DIR, "nursery-inspect.blend")

# Центр пола детской в координатах OBJ (Z-up) — сдвигаем всю комнату в (0, 0, 0)!
ROOM_CENTER = Vector((-4.43, -4.58, 0.0))

if not os.path.exists(OBJ_PATH):
    print(f"ОШИБКА: не найден {OBJ_PATH}. Сначала запустите node tools/export-nursery-blender.mjs", file=sys.stderr)
    sys.exit(1)

# 1. Загружаем штатный интерфейс Blender (Layout, Outliner, Properties), очищаем стартовые объекты
bpy.ops.wm.read_factory_settings(use_empty=False)
scene = bpy.context.scene
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for col in list(scene.collection.children):
    scene.collection.children.unlink(col)
for col in list(bpy.data.collections):
    if col.users == 0:
        bpy.data.collections.remove(col)

scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene.view_settings.view_transform = (
    'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items]
    else 'Filmic'
)
scene.view_settings.exposure = -0.35

# 2. Создаём понятные коллекции в Outliner
objects_col = bpy.data.collections.new("01_Furniture_and_Toys")
shell_col = bpy.data.collections.new("02_Room_Shell")
studio_col = bpy.data.collections.new("03_Studio_Lights")
scene.collection.children.link(objects_col)
scene.collection.children.link(shell_col)
scene.collection.children.link(studio_col)

# 3. Импортируем nursery.obj (оси Blender Z-up -> перенос 1:1)
bpy.ops.wm.obj_import(
    filepath=OBJ_PATH,
    forward_axis='Y',
    up_axis='Z',
    use_split_objects=True,
    use_split_groups=False,
)

imported = [o for o in scene.objects if o.type == 'MESH']


def recenter_and_set_origin(obj, offset_vec, center_z=False):
    """Смещает вершины на -offset_vec (чтобы комната была в 0,0,0) и ставит origin в низ/центр объекта."""
    me = obj.data
    for v in me.vertices:
        v.co = (obj.matrix_world @ v.co) - offset_vec
    obj.matrix_world.identity()
    me.update()

    if not me.vertices:
        return
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx = (min(xs) + max(xs)) * 0.5
    cy = (min(ys) + max(ys)) * 0.5
    cz = (min(zs) + max(zs)) * 0.5 if center_z else min(zs)
    origin = Vector((cx, cy, cz))
    for v in me.vertices:
        v.co -= origin
    me.update()
    obj.location = origin
    obj.matrix_world.translation = origin


def split_walls_into_sides(walls_obj):
    """Делит Nursery_Walls на 4 стены (North/West — видимы; South/East — скрыты для вида «кукольный домик»)."""
    bpy.context.view_layer.update()
    me = walls_obj.data
    mats = list(me.materials)
    mw = walls_obj.matrix_world.copy()
    bm_src = bmesh.new()
    bm_src.from_mesh(me)
    bm_src.verts.ensure_lookup_table()
    bm_src.faces.ensure_lookup_table()

    # Считаем границы комнаты по вершинам стен в мировых координатах
    xs = [(mw @ v.co).x for v in bm_src.verts]
    ys = [(mw @ v.co).y for v in bm_src.verts]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)

    buckets = {
        "Wall_North_Windows": [],
        "Wall_West_Bed": [],
        "Wall_South_Cutaway": [],
        "Wall_East_Cutaway": [],
    }
    for f in bm_src.faces:
        c = mw @ f.calc_center_median()
        dists = {
            "Wall_North_Windows": abs(max_y - c.y),
            "Wall_West_Bed": abs(c.x - min_x),
            "Wall_South_Cutaway": abs(c.y - min_y),
            "Wall_East_Cutaway": abs(max_x - c.x),
        }
        side = min(dists, key=dists.get)
        buckets[side].append(f.index)
    bm_src.free()

    created = []
    for side_name, face_indices in buckets.items():
        if not face_indices:
            continue
        keep = set(face_indices)
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        to_del = [f for f in bm.faces if f.index not in keep]
        bmesh.ops.delete(bm, geom=to_del, context='FACES')
        # Переводим вершины сразу в мировые координаты (Z от 0.0 до 3.28)
        bmesh.ops.transform(bm, matrix=mw, verts=bm.verts)
        new_me = bpy.data.meshes.new(side_name)
        bm.to_mesh(new_me)
        bm.free()
        for m in mats:
            new_me.materials.append(m)
        new_obj = bpy.data.objects.new(side_name, new_me)
        shell_col.objects.link(new_obj)
        recenter_and_set_origin(new_obj, Vector((0, 0, 0)), center_z=False)
        new_obj.hide_select = True
        if "Cutaway" in side_name:
            new_obj.hide_viewport = True
            new_obj.hide_render = True
        created.append(new_obj)

    bpy.data.objects.remove(walls_obj, do_unlink=True)
    return created


CENTER_ORIGIN_NAMES = {"Nursery_Ceiling", "Wall_Pictures", "Curtains", "Nursery_Walls"}
SHELL_NAMES = {"Nursery_Floor", "Nursery_Ceiling", "Nursery_Walls"}

walls_to_split = None
for obj in imported:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    recenter_and_set_origin(obj, ROOM_CENTER, center_z=(obj.name in CENTER_ORIGIN_NAMES))
    if obj.name == "Nursery_Walls":
        walls_to_split = obj
        shell_col.objects.link(obj)
    elif obj.name in SHELL_NAMES:
        shell_col.objects.link(obj)
        obj.hide_select = True
        if obj.name == "Nursery_Ceiling":
            obj.hide_viewport = True
            obj.hide_render = True
    else:
        objects_col.objects.link(obj)

if walls_to_split is not None:
    split_walls_into_sides(walls_to_split)

# 4. Настраиваем материалы Principled BSDF (текстуры из assets/, шероховатость, металл, бархат, яблоки лошадки)
img_cache = {}


def load_image(rel_name):
    full = os.path.join(ASSETS_DIR, rel_name)
    if not os.path.exists(full):
        return None
    if rel_name not in img_cache:
        img_cache[rel_name] = bpy.data.images.load(full, check_existing=True)
    return img_cache[rel_name]


def get_bsdf(mat):
    if not mat.node_tree:
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not bsdf:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    if not out:
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return nt, bsdf


def set_input(bsdf, names, value):
    for n in (names if isinstance(names, (list, tuple)) else [names]):
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


for mat in bpy.data.materials:
    nt, bsdf = get_bsdf(mat)
    name = mat.name
    bin_name = name.split('_')[0] if '_' in name else name
    base_col = tuple(bsdf.inputs['Base Color'].default_value)

    if bin_name == 'metal':
        set_input(bsdf, 'Metallic', 0.92)
        set_input(bsdf, 'Roughness', 0.30)
    elif bin_name == 'iron':
        set_input(bsdf, 'Metallic', 0.65)
        set_input(bsdf, 'Roughness', 0.52)
    elif bin_name == 'glass':
        set_input(bsdf, 'Roughness', 0.05)
        set_input(bsdf, ['Transmission Weight', 'Transmission'], 0.85)
        set_input(bsdf, 'Alpha', 0.25)
    elif bin_name in ('sheer', 'gauze', 'pillowLace'):
        set_input(bsdf, 'Roughness', 0.92)
        set_input(bsdf, 'Alpha', 0.45 if bin_name != 'pillowLace' else 0.72)
    elif bin_name == 'china':
        set_input(bsdf, 'Roughness', 0.20)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.35)
    elif bin_name == 'enamel':
        set_input(bsdf, 'Roughness', 0.34)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.28)
    elif bin_name == 'saddleVelvet':
        set_input(bsdf, 'Roughness', 0.88)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.85)
        set_input(bsdf, 'Sheen Roughness', 0.45)
    elif bin_name == 'saddleTrim':
        set_input(bsdf, 'Metallic', 0.50)
        set_input(bsdf, 'Roughness', 0.40)
    elif bin_name in ('saddleLeather', 'hide'):
        set_input(bsdf, 'Roughness', 0.44)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.18)
    elif bin_name == 'horseHoof':
        set_input(bsdf, 'Roughness', 0.40)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.22)
    elif bin_name == 'horseHair':
        set_input(bsdf, 'Roughness', 0.64)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.35)
    elif bin_name == 'horseCoat':
        set_input(bsdf, 'Roughness', 0.46)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.24)
        set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.34)
        texcoord = nt.nodes.new('ShaderNodeTexCoord')
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'F1'
        vor.inputs['Scale'].default_value = 18.0
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.20
        ramp.color_ramp.elements[0].color = (base_col[0] * 1.02, base_col[1] * 1.02, base_col[2] * 1.00, 1.0)
        ramp.color_ramp.elements[1].position = 0.68
        ramp.color_ramp.elements[1].color = (base_col[0] * 0.80, base_col[1] * 0.81, base_col[2] * 0.84, 1.0)
        nt.links.new(texcoord.outputs['Object'], vor.inputs['Vector'])
        nt.links.new(vor.outputs['Distance'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    elif bin_name in ('wood', 'oak', 'boards'):
        set_input(bsdf, 'Roughness', 0.44 if bin_name != 'boards' else 0.56)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.20 if bin_name != 'boards' else 0.12)
        img = load_image('walnut-albedo.jpg' if bin_name == 'wood' else 'oak-albedo.jpg')
        if img:
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = img
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 0.52 if bin_name != 'boards' else 0.38
            mix.inputs['A'].default_value = base_col
            nt.links.new(tex.outputs['Color'], mix.inputs['B'])
            nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    elif bin_name == 'rugNursery':
        set_input(bsdf, 'Roughness', 0.94)
        img = load_image('rug-nursery.webp')
        if img:
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = img
            nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
    elif bin_name == 'estateArt':
        set_input(bsdf, 'Roughness', 0.78)
        img = load_image('estate-watercolor.webp')
        if img:
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = img
            nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    elif bin_name == 'floral':
        set_input(bsdf, 'Roughness', 0.92)
        img = load_image('wallpaper-nursery.webp')
        if img:
            tc = nt.nodes.new('ShaderNodeTexCoord')
            mp = nt.nodes.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = (1.45, 1.45, 1.0)
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = img
            nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
            nt.links.new(mp.outputs['Vector'], tex.inputs['Vector'])
            nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])

# 5. Студийный свет (в центрированных координатах, не мешает кликать по объектам)
world = bpy.data.worlds.new("NurseryStudioWorld")
scene.world = world
if not world.node_tree:
    world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs['Color'].default_value = (0.62, 0.60, 0.56, 1.0)
    bg.inputs['Strength'].default_value = 0.35


def add_area_light(name, loc, target, energy, size, size_y, color):
    ldata = bpy.data.lights.new(name=name, type='AREA')
    ldata.energy = energy
    ldata.shape = 'RECTANGLE'
    ldata.size = size
    ldata.size_y = size_y
    ldata.color = color
    lobj = bpy.data.objects.new(name, ldata)
    studio_col.objects.link(lobj)
    lobj.location = Vector(loc) - ROOM_CENTER
    direction = (Vector(target) - ROOM_CENTER) - lobj.location
    lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    lobj.hide_select = True
    return lobj


add_area_light("Sun_Window_East", (-2.55, -2.20, 2.05), (-4.20, -4.60, 0.55), 95.0, 1.2, 1.5, (1.00, 0.94, 0.84))
add_area_light("Sun_Window_West", (-6.20, -2.20, 2.05), (-5.20, -4.80, 0.55), 80.0, 1.0, 1.5, (1.00, 0.95, 0.86))
add_area_light("Studio_Fill_Top", (-4.35, -4.65, 3.60), (-4.35, -4.65, 0.30), 55.0, 3.8, 2.6, (0.96, 0.97, 1.00))
add_area_light("Studio_Rim_Front", (-1.80, -7.20, 2.40), (-4.60, -4.20, 0.80), 40.0, 2.4, 1.6, (0.94, 0.96, 1.00))

# 6. Камера и точная настройка 3D-вьюпорта прямо на комнату!
view_eye = Vector((3.35, -3.55, 2.65))
view_tgt = Vector((-0.55, 0.35, 0.90))
view_dir = view_tgt - view_eye
view_quat = view_dir.to_track_quat('-Z', 'Y')
view_dist = view_dir.length

cam_data = bpy.data.cameras.new("Nursery_Camera")
cam_data.lens = 35.0
cam_data.clip_start = 0.05
cam_data.clip_end = 100.0
cam_obj = bpy.data.objects.new("Nursery_Camera", cam_data)
studio_col.objects.link(cam_obj)
cam_obj.location = view_eye
cam_obj.rotation_euler = view_quat.to_euler()
cam_obj.hide_select = True
scene.camera = cam_obj

# Настраиваем все VIEW_3D во всех рабочих столах (прежде всего Layout!)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.shading.type = 'MATERIAL'
                    space.shading.use_scene_lights = False
                    space.shading.use_scene_world = False
                    space.shading.studiolight_intensity = 0.95
                    space.lens = 38.0
                    space.clip_start = 0.05
                    space.clip_end = 100.0
                    # Гизмо стрелок перемещения включаем сразу — клик по предмету и тяни мышкой!
                    space.show_gizmo = True
                    space.show_gizmo_object_translate = True
                    space.show_gizmo_object_rotate = False
                    space.show_gizmo_object_scale = False
                    # Убираем лишнюю сетку и жёлтые рамки источников света, чтобы не мешали обзору
                    space.overlay.show_floor = False
                    space.overlay.show_axis_x = False
                    space.overlay.show_axis_y = False
                    space.overlay.show_extras = False
                    space.overlay.show_relationship_lines = False
                    r3d = space.region_3d
                    if r3d:
                        r3d.view_perspective = 'PERSP'
                        r3d.view_location = view_tgt
                        r3d.view_distance = view_dist
                        r3d.view_rotation = view_quat

# Выделяем лошадку-качалку, чтобы сразу были видны стрелки перемещения
bpy.ops.object.select_all(action='DESELECT')
if "Rocking_Horse" in bpy.data.objects:
    bpy.data.objects["Rocking_Horse"].select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects["Rocking_Horse"]

# 7. Сохраняем nursery-inspect.blend
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

print(f"\n=== Сцена Blender пересобрана (dollhouse-режим): {BLEND_OUT} ===")
print(f"Мебель и игрушки ({len(objects_col.objects)}): {[o.name for o in sorted(objects_col.objects, key=lambda x: x.name)]}")
print(f"Оболочка комнаты ({len(shell_col.objects)}): {[(o.name, 'hidden' if o.hide_viewport else 'visible') for o in shell_col.objects]}")
