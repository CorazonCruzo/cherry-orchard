"""
Сборка чистой сцены осмотра детской комнаты «Вишнёвого сада» в Blender 5.x.
Использование (фоновая сборка .blend):
    /home/anastasiiachestnykh/.local/bin/blender --background --python tools/open-nursery-blender.py
"""
import json
import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OBJ_DIR = "/tmp/nursery-blender"
OBJ_PATH = os.path.join(OBJ_DIR, "nursery.obj")
MANIFEST_PATH = os.path.join(OBJ_DIR, "manifest.json")
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
BLEND_OUT = os.path.join(SCRIPT_DIR, "nursery-inspect.blend")

if not os.path.exists(OBJ_PATH):
    print(f"ОШИБКА: не найден {OBJ_PATH}. Сначала запустите node tools/export-nursery-blender.mjs", file=sys.stderr)
    sys.exit(1)

# 1. Чистая пустая сцена
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

# Цветовое управление и аккуратный предпросмотр
scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
scene.view_settings.exposure = 0.0

# 2. Создаём коллекции Nursery и Studio
nursery_col = bpy.data.collections.new("Nursery")
studio_col = bpy.data.collections.new("Studio")
scene.collection.children.link(nursery_col)
scene.collection.children.link(studio_col)

# 3. Импортируем nursery.obj (уже в осях Blender Z-up -> forward_axis='Y', up_axis='Z' для переноса 1:1!)
bpy.ops.wm.obj_import(
    filepath=OBJ_PATH,
    forward_axis='Y',
    up_axis='Z',
    use_split_objects=True,
    use_split_groups=False,
)

imported = [o for o in bpy.context.selected_objects if o.type == 'MESH']
if not imported:
    imported = [o for o in scene.objects if o.type == 'MESH']

# Переносим все модели детской в коллекцию Nursery и выставляем удобный Origin
def set_origin_world(obj, world_pt):
    """Переносит origin объекта в world_pt без сдвига вершин в мировых координатах."""
    inv = obj.matrix_world.inverted()
    local_delta = inv @ world_pt
    for v in obj.data.vertices:
        v.co -= local_delta
    obj.data.update()
    obj.matrix_world.translation += (obj.matrix_world.to_3x3() @ local_delta)

CENTER_ORIGIN_NAMES = {"Nursery_Ceiling", "Wall_Pictures", "Curtains", "Nursery_Walls"}

for obj in imported:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    nursery_col.objects.link(obj)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    # Вычисляем мировой габаритный прямоугольник
    corners = [obj.matrix_world @ Vector(b) for b in obj.bound_box]
    xs = [p.x for p in corners]
    ys = [p.y for p in corners]
    zs = [p.z for p in corners]
    cx, cy, cz = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, (min(zs) + max(zs)) * 0.5
    if obj.name in CENTER_ORIGIN_NAMES:
        set_origin_world(obj, Vector((cx, cy, cz)))
    else:
        # Центр основания (minZ) — мебель и игрушки вращаются и двигаются прямо по полу!
        set_origin_world(obj, Vector((cx, cy, min(zs))))

# Для потолка включаем backface culling, чтобы сверху можно было свободно заглядывать внутрь комнаты
if "Nursery_Ceiling" in bpy.data.objects:
    ceil_obj = bpy.data.objects["Nursery_Ceiling"]
    for slot in ceil_obj.material_slots:
        if slot.material:
            slot.material.use_backface_culling = True

# 4. Улучшаем материалы Principled BSDF (текстуры из assets/, шероховатость, металличность, бархат, яблоки лошадки!)
img_cache = {}
def load_image(rel_name):
    full = os.path.join(ASSETS_DIR, rel_name)
    if not os.path.exists(full):
        return None
    if rel_name not in img_cache:
        img = bpy.data.images.load(full, check_existing=True)
        img_cache[rel_name] = img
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
        set_input(bsdf, 'Alpha', 0.48 if bin_name != 'pillowLace' else 0.72)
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
        # Нежный антикварный окрас «серая в яблоках» прямо в нодах Blender (жемчужные яблоки на крупе и плечах!)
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
    elif bin_name in ('wood', 'oak'):
        set_input(bsdf, 'Roughness', 0.42)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.22)
        img = load_image('walnut-albedo.jpg' if bin_name == 'wood' else 'oak-albedo.jpg')
        if img:
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = img
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 0.55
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

# 5. Приятный студийный свет и мягкое мировое окружение (осмотр со всех сторон без тёмных провалов)
world = bpy.data.worlds.new("NurseryStudioWorld")
scene.world = world
if not world.node_tree:
    world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs['Color'].default_value = (0.76, 0.74, 0.70, 1.0)
    bg.inputs['Strength'].default_value = 0.55

def add_area_light(name, loc, target, energy, size, size_y, color):
    ldata = bpy.data.lights.new(name=name, type='AREA')
    ldata.energy = energy
    ldata.shape = 'RECTANGLE'
    ldata.size = size
    ldata.size_y = size_y
    ldata.color = color
    lobj = bpy.data.objects.new(name, ldata)
    studio_col.objects.link(lobj)
    lobj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return lobj

# Ключевой солнечный свет из двух окон детской (y = -2.60 в Z-up) + мягкий заполняющий и контровой студийный свет
add_area_light("Sun_Window_East",  (-2.55, -2.20, 2.05), (-4.20, -4.60, 0.55), 320.0, 1.2, 1.5, (1.00, 0.95, 0.86))
add_area_light("Sun_Window_West",  (-6.20, -2.20, 2.05), (-5.20, -4.80, 0.55), 260.0, 1.0, 1.5, (1.00, 0.96, 0.88))
add_area_light("Studio_Fill_Top",  (-4.35, -4.65, 2.95), (-4.35, -4.65, 0.30), 180.0, 3.6, 2.4, (0.96, 0.97, 1.00))
add_area_light("Studio_Rim_Back",  (-2.10, -6.10, 1.95), (-4.40, -4.10, 0.70), 110.0, 1.8, 1.2, (0.90, 0.94, 1.00))

# 6. Камера с тем же ракурсом входа в детскую (Three (-1.95, 1.50, 6.12) -> look (-5.2, 1.08, 2.9))
cam_data = bpy.data.cameras.new("Nursery_Camera")
cam_data.lens = 36.0
cam_data.clip_start = 0.05
cam_data.clip_end = 100.0
cam_obj = bpy.data.objects.new("Nursery_Camera", cam_data)
studio_col.objects.link(cam_obj)
cam_loc = Vector((-1.95, -6.12, 1.50))
cam_tgt = Vector((-5.20, -2.90, 1.08))
cam_obj.location = cam_loc
cam_obj.rotation_euler = (cam_tgt - cam_loc).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam_obj

# Настраиваем 3D Viewport (если доступен в шаблоне UI) в режим Material Preview
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.shading.type = 'MATERIAL'
                    space.shading.use_scene_lights = True
                    space.shading.use_scene_world = False

# Выделяем лошадку-качалку как главный объект при открытии
bpy.ops.object.select_all(action='DESELECT')
if "Rocking_Horse" in bpy.data.objects:
    bpy.data.objects["Rocking_Horse"].select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects["Rocking_Horse"]

# 7. Сохраняем nursery-inspect.blend (без лишнего резервного .blend1)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

print(f"\n=== Сцена Blender собрана: {BLEND_OUT} ===")
print(f"Коллекция Nursery: {len(nursery_col.objects)} объектов")
for o in sorted(nursery_col.objects, key=lambda x: x.name):
    corners = [o.matrix_world @ Vector(b) for b in o.bound_box]
    min_z = min(p.z for p in corners)
    max_z = max(p.z for p in corners)
    print(f"  {o.name:<24} verts={len(o.data.vertices):>6}  origin=({o.location.x:+.2f},{o.location.y:+.2f},{o.location.z:+.2f})  Z=[{min_z:+.3f}, {max_z:+.3f}]")
