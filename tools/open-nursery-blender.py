"""
Сборка высокодетализированной сцены осмотра детской комнаты «Вишнёвого сада» в Blender 5.x:
- все фото-PBR текстуры из assets/ (albedo + normal + roughness),
- все запечённые процедурные текстуры из игры (sheet.png, weave.png, lace-edge.png, curtain-lace.png,
  linen, wood, brass, horse-hair),
- точные повершинные цвета (Vertex Color) из Three.js,
- анатомический окрас «серая в яблоках» на лошадке,
- упаковка всех текстур прямо в nursery-inspect.blend (полная автономность!).

Использование:
    node tools/bake-nursery-textures.mjs
    node tools/export-nursery-blender.mjs
    ~/.local/bin/blender --background --python tools/open-nursery-blender.py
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
BAKED_TEX_DIR = os.path.join(OBJ_DIR, "textures")
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
BLEND_OUT = os.path.join(SCRIPT_DIR, "nursery-inspect.blend")

ROOM_CENTER = Vector((-4.43, -4.58, 0.0))

if not os.path.exists(OBJ_PATH):
    print(f"ОШИБКА: не найден {OBJ_PATH}. Сначала запустите node tools/export-nursery-blender.mjs", file=sys.stderr)
    sys.exit(1)

# 1. Загружаем штатный интерфейс Blender и очищаем стартовые объекты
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
scene.view_settings.exposure = -0.25

# 2. Коллекции в Outliner
objects_col = bpy.data.collections.new("01_Furniture_and_Toys")
shell_col = bpy.data.collections.new("02_Room_Shell")
studio_col = bpy.data.collections.new("03_Studio_Lights")
scene.collection.children.link(objects_col)
scene.collection.children.link(shell_col)
scene.collection.children.link(studio_col)

# 3. Импортируем nursery.obj с повершинными цветами и UV
bpy.ops.wm.obj_import(
    filepath=OBJ_PATH,
    forward_axis='Y',
    up_axis='Z',
    use_split_objects=True,
    use_split_groups=False,
)

imported = [o for o in scene.objects if o.type == 'MESH']


def recenter_and_set_origin(obj, offset_vec, center_z=False):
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
    bpy.context.view_layer.update()
    me = walls_obj.data
    mats = list(me.materials)
    mw = walls_obj.matrix_world.copy()
    bm_src = bmesh.new()
    bm_src.from_mesh(me)
    bm_src.verts.ensure_lookup_table()
    bm_src.faces.ensure_lookup_table()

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

# 4. Подключаем ПОЛНЫЕ PBR-материалы (фото-карты из assets/ + запечённые процедурные PNG + Vertex Color)
img_cache = {}


def load_image(rel_name, colorspace='sRGB', baked=False):
    key = (rel_name, colorspace, baked)
    if key in img_cache:
        return img_cache[key]
    base_dir = BAKED_TEX_DIR if baked else ASSETS_DIR
    full = os.path.join(base_dir, rel_name)
    if not os.path.exists(full):
        return None
    img = bpy.data.images.load(full, check_existing=False)
    img.name = f"{rel_name}_{colorspace}"
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img_cache[key] = img
    return img


def reset_bsdf(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    # Читаем базовый цвет до очистки
    prev_bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    base_col = tuple(prev_bsdf.inputs['Base Color'].default_value) if prev_bsdf else (0.8, 0.8, 0.8, 1.0)
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (500, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (180, 0)
    bsdf.inputs['Base Color'].default_value = base_col
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return nt, bsdf, base_col


def set_input(bsdf, names, value):
    for n in (names if isinstance(names, (list, tuple)) else [names]):
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def make_uv(nt, scale=(1.0, 1.0, 1.0)):
    tc = nt.nodes.new('ShaderNodeTexCoord')
    if scale == (1.0, 1.0, 1.0):
        return tc.outputs['UV']
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = scale
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    return mp.outputs['Vector']


def add_tex(nt, img, uv_sock=None):
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    if uv_sock is not None:
        nt.links.new(uv_sock, tex.inputs['Vector'])
    return tex


def add_vcol(nt):
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    return vc


def mul_rgba(nt, sock_a, sock_b, factor=1.0):
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = factor
    if isinstance(sock_a, tuple):
        mix.inputs['A'].default_value = sock_a
    else:
        nt.links.new(sock_a, mix.inputs['A'])
    if isinstance(sock_b, tuple):
        mix.inputs['B'].default_value = sock_b
    else:
        nt.links.new(sock_b, mix.inputs['B'])
    return mix.outputs['Result']


def scale_rgb(nt, sock, gain):
    vm = nt.nodes.new('ShaderNodeVectorMath')
    vm.operation = 'SCALE'
    vm.inputs['Scale'].default_value = gain
    nt.links.new(sock, vm.inputs[0])
    return vm.outputs['Vector']


def connect_normal(nt, bsdf, img, strength=0.35, uv_sock=None):
    if not img:
        return
    tex = add_tex(nt, img, uv_sock)
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = strength
    nt.links.new(tex.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])


def connect_rough(nt, bsdf, img, mult=1.0, uv_sock=None):
    if not img:
        return
    tex = add_tex(nt, img, uv_sock)
    if abs(mult - 1.0) > 1e-3:
        m = nt.nodes.new('ShaderNodeMath')
        m.operation = 'MULTIPLY'
        m.use_clamp = True
        m.inputs[1].default_value = mult
        nt.links.new(tex.outputs['Color'], m.inputs[0])
        nt.links.new(m.outputs['Value'], bsdf.inputs['Roughness'])
    else:
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Roughness'])


# Предзагружаем общие карты
IMG_SHEET       = load_image('sheet.png', 'sRGB', baked=True)
IMG_WEAVE       = load_image('weave.png', 'sRGB', baked=True)
IMG_LACE_EDGE   = load_image('lace-edge.png', 'sRGB', baked=True)
IMG_CURTAIN     = load_image('curtain-lace.png', 'sRGB', baked=True)
IMG_LINEN_C     = load_image('linen-albedo.png', 'sRGB', baked=True)
IMG_LINEN_N     = load_image('linen-normal.png', 'Non-Color', baked=True)
IMG_WOOD_C      = load_image('wood-albedo.png', 'sRGB', baked=True)
IMG_WOOD_N      = load_image('wood-normal.png', 'Non-Color', baked=True)
IMG_BRASS_C     = load_image('brass-albedo.png', 'sRGB', baked=True)
IMG_BRASS_N     = load_image('brass-normal.png', 'Non-Color', baked=True)
IMG_BRASS_R     = load_image('brass-rough.png', 'Non-Color', baked=True)
IMG_HAIR_C      = load_image('horse-hair-albedo.png', 'sRGB', baked=True)
IMG_HAIR_N      = load_image('horse-hair-normal.png', 'Non-Color', baked=True)

IMG_WALNUT_C    = load_image('walnut-albedo.jpg', 'sRGB', baked=False)
IMG_WALNUT_N    = load_image('walnut-normal.jpg', 'Non-Color', baked=False)
IMG_WALNUT_R    = load_image('walnut-rough.jpg', 'Non-Color', baked=False)
IMG_OAK_C       = load_image('oak-albedo.jpg', 'sRGB', baked=False)
IMG_OAK_N       = load_image('oak-normal.jpg', 'Non-Color', baked=False)
IMG_OAK_R       = load_image('oak-rough.jpg', 'Non-Color', baked=False)
IMG_RUG_NURSERY = load_image('rug-nursery.webp', 'sRGB', baked=False)
IMG_ESTATE_ART  = load_image('estate-watercolor.webp', 'sRGB', baked=False)
IMG_WALLPAPER   = load_image('wallpaper-nursery.webp', 'sRGB', baked=False)

for mat in bpy.data.materials:
    nt, bsdf, base_col = reset_bsdf(mat)
    name = mat.name
    bin_name = name.split('_')[0] if '_' in name else name

    if bin_name == 'print':
        # Книги с золотым тиснением, шляпные коробки, кубики с буквами, акварель, эскиз
        set_input(bsdf, 'Roughness', 0.62)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.08)
        vc = add_vcol(nt)
        if IMG_SHEET:
            t = add_tex(nt, IMG_SHEET)
            nt.links.new(mul_rgba(nt, t.outputs['Color'], vc.outputs['Color']), bsdf.inputs['Base Color'])
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'weave':
        # Лоскутное одеяло, вышивка вишен на пяльцах, подзор кровати
        set_input(bsdf, 'Roughness', 0.92)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.28)
        vc = add_vcol(nt)
        if IMG_WEAVE:
            t = add_tex(nt, IMG_WEAVE)
            nt.links.new(mul_rgba(nt, t.outputs['Color'], vc.outputs['Color']), bsdf.inputs['Base Color'])
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
        connect_normal(nt, bsdf, IMG_LINEN_N, strength=0.35, uv_sock=make_uv(nt, (6.0, 6.0, 1.0)))

    elif bin_name == 'cloth':
        # Льняное одеяло, наволочки, платье куклы, ткани
        set_input(bsdf, 'Roughness', 0.90)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.25)
        vc = add_vcol(nt)
        uv4 = make_uv(nt, (4.0, 4.0, 1.0))
        if IMG_LINEN_C:
            t = add_tex(nt, IMG_LINEN_C, uv4)
            nt.links.new(mul_rgba(nt, t.outputs['Color'], vc.outputs['Color'], factor=0.72), bsdf.inputs['Base Color'])
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
        connect_normal(nt, bsdf, IMG_LINEN_N, strength=0.34, uv_sock=uv4)

    elif bin_name == 'pillowLace':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_LACE_EDGE:
            t = add_tex(nt, IMG_LACE_EDGE)
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])
        else:
            set_input(bsdf, 'Alpha', 0.72)

    elif bin_name == 'sheer':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_CURTAIN:
            t = add_tex(nt, IMG_CURTAIN)
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])
        else:
            set_input(bsdf, 'Alpha', 0.48)

    elif bin_name == 'gauze':
        set_input(bsdf, 'Roughness', 0.92)
        set_input(bsdf, 'Alpha', 0.44)
        uv6 = make_uv(nt, (6.0, 6.0, 1.0))
        if IMG_LINEN_C:
            t = add_tex(nt, IMG_LINEN_C, uv6)
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
        connect_normal(nt, bsdf, IMG_LINEN_N, strength=0.25, uv_sock=uv6)

    elif bin_name == 'wood':
        # Антикварный вощёный орех (шкаф, комод, рамы, сачок, серсо) — полный фото-PBR!
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.28)
        set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.34)
        vc = add_vcol(nt)
        if IMG_WALNUT_C:
            t = add_tex(nt, IMG_WALNUT_C)
            # Нормируем тёмный фото-орех (как в Three.js antiqueWood), затем умножаем на Vertex Color детали
            norm_w = scale_rgb(nt, t.outputs['Color'], 2.45)
            nt.links.new(mul_rgba(nt, norm_w, vc.outputs['Color']), bsdf.inputs['Base Color'])
            connect_normal(nt, bsdf, IMG_WALNUT_N, strength=0.45)
            connect_rough(nt, bsdf, IMG_WALNUT_R, mult=0.88)
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
            set_input(bsdf, 'Roughness', 0.42)

    elif bin_name in ('oak', 'boards'):
        # Четвертной дуб и половые доски детской
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.22 if bin_name == 'oak' else 0.14)
        set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.38)
        vc = add_vcol(nt)
        uv_s = make_uv(nt, (1.0, 1.0, 1.0) if bin_name == 'oak' else (1.35, 1.35, 1.0))
        if IMG_OAK_C:
            t = add_tex(nt, IMG_OAK_C, uv_s)
            norm_o = scale_rgb(nt, t.outputs['Color'], 1.45 if bin_name == 'oak' else 1.75)
            tint_sock = vc.outputs['Color'] if bin_name == 'oak' else (0.72, 0.65, 0.54, 1.0)
            nt.links.new(mul_rgba(nt, norm_o, tint_sock), bsdf.inputs['Base Color'])
            connect_normal(nt, bsdf, IMG_OAK_N, strength=0.42 if bin_name == 'oak' else 0.32, uv_sock=uv_s)
            connect_rough(nt, bsdf, IMG_OAK_R, mult=0.92, uv_sock=uv_s)
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
            set_input(bsdf, 'Roughness', 0.48)

    elif bin_name == 'raw':
        set_input(bsdf, 'Roughness', 0.84)
        vc = add_vcol(nt)
        if IMG_WOOD_C:
            t = add_tex(nt, IMG_WOOD_C)
            nt.links.new(mul_rgba(nt, scale_rgb(nt, t.outputs['Color'], 1.8), vc.outputs['Color']), bsdf.inputs['Base Color'])
            connect_normal(nt, bsdf, IMG_WOOD_N, strength=0.42)
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'paint':
        # Крашеное дерево и мебель (кровать, стол, стульчик, барабан, игрушки)
        set_input(bsdf, 'Roughness', 0.50)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.14)
        vc = add_vcol(nt)
        if IMG_WOOD_C:
            t = add_tex(nt, IMG_WOOD_C)
            nt.links.new(mul_rgba(nt, vc.outputs['Color'], scale_rgb(nt, t.outputs['Color'], 2.2), factor=0.18), bsdf.inputs['Base Color'])
            connect_normal(nt, bsdf, IMG_WOOD_N, strength=0.14)
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name in ('china', 'enamel'):
        # Бисквитный фарфор, пастушка, плафон, расписные волчок и юла
        set_input(bsdf, 'Roughness', 0.22 if bin_name == 'china' else 0.30)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.42)
        set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.18)
        vc = add_vcol(nt)
        nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'metal':
        set_input(bsdf, 'Metallic', 0.92)
        vc = add_vcol(nt)
        if IMG_BRASS_C:
            t = add_tex(nt, IMG_BRASS_C)
            nt.links.new(mul_rgba(nt, t.outputs['Color'], vc.outputs['Color'], factor=0.85), bsdf.inputs['Base Color'])
            connect_normal(nt, bsdf, IMG_BRASS_N, strength=0.30)
            connect_rough(nt, bsdf, IMG_BRASS_R, mult=0.85)
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
            set_input(bsdf, 'Roughness', 0.28)

    elif bin_name == 'iron':
        set_input(bsdf, 'Metallic', 0.65)
        set_input(bsdf, 'Roughness', 0.48)
        nt.links.new(add_vcol(nt).outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'glass':
        set_input(bsdf, 'Roughness', 0.04)
        set_input(bsdf, ['Transmission Weight', 'Transmission'], 0.85)
        set_input(bsdf, 'Alpha', 0.22)

    elif bin_name == 'horseHair':
        # Шелковистая расчёсанная льняная грива и хвост (настоящая карта прядей + нормаль!)
        set_input(bsdf, 'Roughness', 0.56)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.42)
        vc = add_vcol(nt)
        if IMG_HAIR_C:
            t = add_tex(nt, IMG_HAIR_C)
            nt.links.new(mul_rgba(nt, t.outputs['Color'], vc.outputs['Color']), bsdf.inputs['Base Color'])
            connect_normal(nt, bsdf, IMG_HAIR_N, strength=0.52)
        else:
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'horseCoat':
        # Музейный окрас «серая в яблоках»: воздушные жемчужно-серебристые яблоки на крупе и плечах,
        # плавно растворяющиеся в тёплой слоновой кости на шее, голове и нижних ногах!
        set_input(bsdf, 'Roughness', 0.44)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.28)
        set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.30)

        vc = add_vcol(nt)
        tc = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])

        # Зона яблок по высоте корпуса (Z в [0.42..0.76] — круп, бока, плечи; шея и ноги чистые!)
        z_low = nt.nodes.new('ShaderNodeMapRange')
        z_low.inputs['From Min'].default_value = 0.38
        z_low.inputs['From Max'].default_value = 0.50
        nt.links.new(sep.outputs['Z'], z_low.inputs['Value'])

        z_hi = nt.nodes.new('ShaderNodeMapRange')
        z_hi.inputs['From Min'].default_value = 0.68
        z_hi.inputs['From Max'].default_value = 0.78
        z_hi.inputs['To Min'].default_value = 1.0
        z_hi.inputs['To Max'].default_value = 0.0
        nt.links.new(sep.outputs['Z'], z_hi.inputs['Value'])

        z_mask = nt.nodes.new('ShaderNodeMath')
        z_mask.operation = 'MULTIPLY'
        nt.links.new(z_low.outputs['Result'], z_mask.inputs[0])
        nt.links.new(z_hi.outputs['Result'], z_mask.inputs[1])

        # Органическая жемчужная сетка яблок (мягко искажённый Voronoi F1)
        warp = nt.nodes.new('ShaderNodeTexNoise')
        warp.inputs['Scale'].default_value = 6.5
        warp.inputs['Detail'].default_value = 3.0
        nt.links.new(tc.outputs['Object'], warp.inputs['Vector'])

        mix_coord = nt.nodes.new('ShaderNodeMix')
        mix_coord.data_type = 'VECTOR'
        mix_coord.inputs['Factor'].default_value = 0.06
        nt.links.new(tc.outputs['Object'], mix_coord.inputs['A'])
        nt.links.new(warp.outputs['Color'], mix_coord.inputs['B'])

        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'F1'
        vor.inputs['Scale'].default_value = 17.5
        nt.links.new(mix_coord.outputs['Result'], vor.inputs['Vector'])

        # Кольцевой ореол (в центре — светлое жемчужное яблоко, по краю — нежная сизо-серебристая дымка)
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.interpolation = 'B_SPLINE'
        ramp.color_ramp.elements[0].position = 0.16
        ramp.color_ramp.elements[0].color = (0.98, 0.96, 0.92, 1.0)
        e_mid = ramp.color_ramp.elements.new(0.56)
        e_mid.color = (0.58, 0.60, 0.65, 1.0)
        ramp.color_ramp.elements[-1].position = 0.85
        ramp.color_ramp.elements[-1].color = (0.78, 0.78, 0.80, 1.0)
        nt.links.new(vor.outputs['Distance'], ramp.inputs['Fac'])

        # Смешиваем яблоки с чистой тёплой слоновой костью по маске корпуса
        mix_coat = nt.nodes.new('ShaderNodeMix')
        mix_coat.data_type = 'RGBA'
        nt.links.new(z_mask.outputs['Value'], mix_coat.inputs['Factor'])
        mix_coat.inputs['A'].default_value = (0.92, 0.89, 0.84, 1.0)
        nt.links.new(ramp.outputs['Color'], mix_coat.inputs['B'])

        nt.links.new(mul_rgba(nt, mix_coat.outputs['Result'], vc.outputs['Color']), bsdf.inputs['Base Color'])

        # Едва заметная тактильная фактура ручного левкаса
        gesso = nt.nodes.new('ShaderNodeTexNoise')
        gesso.inputs['Scale'].default_value = 48.0
        gesso.inputs['Detail'].default_value = 4.0
        nt.links.new(tc.outputs['Object'], gesso.inputs['Vector'])
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.045
        nt.links.new(gesso.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    elif bin_name == 'saddleVelvet':
        set_input(bsdf, 'Roughness', 0.88)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.95)
        set_input(bsdf, 'Sheen Roughness', 0.40)
        vc = add_vcol(nt)
        nt.links.new(mul_rgba(nt, vc.outputs['Color'], (0.85, 0.78, 0.80, 1.0)), bsdf.inputs['Base Color'])
        connect_normal(nt, bsdf, IMG_LINEN_N, strength=0.32, uv_sock=make_uv(nt, (10.0, 10.0, 1.0)))

    elif bin_name == 'saddleTrim':
        set_input(bsdf, 'Metallic', 0.62)
        set_input(bsdf, 'Roughness', 0.32)
        nt.links.new(add_vcol(nt).outputs['Color'], bsdf.inputs['Base Color'])
        connect_normal(nt, bsdf, IMG_LINEN_N, strength=0.40, uv_sock=make_uv(nt, (14.0, 14.0, 1.0)))

    elif bin_name in ('saddleLeather', 'hide'):
        set_input(bsdf, 'Roughness', 0.42)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.24)
        set_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.30)
        nt.links.new(add_vcol(nt).outputs['Color'], bsdf.inputs['Base Color'])
        tc = nt.nodes.new('ShaderNodeTexCoord')
        ns = nt.nodes.new('ShaderNodeTexNoise')
        ns.inputs['Scale'].default_value = 72.0
        ns.inputs['Detail'].default_value = 5.0
        nt.links.new(tc.outputs['Object'], ns.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.08
        nt.links.new(ns.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], bsdf.inputs['Normal'])

    elif bin_name == 'horseHoof':
        set_input(bsdf, 'Roughness', 0.36)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.28)
        nt.links.new(add_vcol(nt).outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'rockerWood':
        set_input(bsdf, 'Roughness', 0.44)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.22)
        nt.links.new(add_vcol(nt).outputs['Color'], bsdf.inputs['Base Color'])
        connect_normal(nt, bsdf, IMG_WOOD_N, strength=0.22)

    elif bin_name == 'rugNursery':
        set_input(bsdf, 'Roughness', 0.94)
        if IMG_RUG_NURSERY:
            t = add_tex(nt, IMG_RUG_NURSERY)
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])
        connect_normal(nt, bsdf, IMG_LINEN_N, strength=0.45, uv_sock=make_uv(nt, (10.0, 10.0, 1.0)))

    elif bin_name == 'estateArt':
        set_input(bsdf, 'Roughness', 0.78)
        if IMG_ESTATE_ART:
            t = add_tex(nt, IMG_ESTATE_ART)
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'floral':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_WALLPAPER:
            t = add_tex(nt, IMG_WALLPAPER, make_uv(nt, (1.45, 1.45, 1.0)))
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])

    else:
        nt.links.new(add_vcol(nt).outputs['Color'], bsdf.inputs['Base Color'])

# 5. Студийный свет для Rendered-режима (мягкий и сбалансированный)
world = bpy.data.worlds.new("NurseryStudioWorld")
scene.world = world
if not world.node_tree:
    world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs['Color'].default_value = (0.62, 0.60, 0.56, 1.0)
    bg.inputs['Strength'].default_value = 0.38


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

# 6. Камера и 3D-вьюпорт с богатой HDRI-студией 'interior.exr' (подчёркивает фактуры, нормали и блеск!)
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

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.show_region_ui = True
                    space.shading.type = 'MATERIAL'
                    space.shading.use_scene_lights = False
                    space.shading.use_scene_world = False
                    try:
                        space.shading.studio_light = 'interior.exr'
                    except Exception:
                        pass
                    space.shading.studiolight_intensity = 1.15
                    space.shading.studiolight_rotate_z = 0.55
                    space.shading.studiolight_background_alpha = 0.0
                    space.lens = 38.0
                    space.clip_start = 0.05
                    space.clip_end = 100.0
                    space.show_gizmo = True
                    space.show_gizmo_object_translate = True
                    space.show_gizmo_object_rotate = False
                    space.show_gizmo_object_scale = False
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

bpy.ops.object.select_all(action='DESELECT')
if "Rocking_Horse" in bpy.data.objects:
    bpy.data.objects["Rocking_Horse"].select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects["Rocking_Horse"]

# 7. Упаковываем ВСЕ текстуры внутрь nursery-inspect.blend (чтобы не зависеть от /tmp!)
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

print(f"\n=== Сцена Blender собрана с ПОЛНЫМИ PBR-текстурами: {BLEND_OUT} ===")
print(f"Упаковано изображений: {len(bpy.data.images)}")
for img in sorted(bpy.data.images, key=lambda x: x.name):
    print(f"  {img.name:<34} {img.size[0]}x{img.size[1]}  {img.colorspace_settings.name}")
