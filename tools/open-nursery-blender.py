"""
Осмотр детской комнаты «Вишнёвого сада» в Blender 5.3, Workbench Solid + Texture.
Сохранённая камера смотрит на кровать. Панель nursery-viewer-panel.py
применяет этот же ракурс к вьюпорту после запуска графического интерфейса.

Использование:
    node tools/export-nursery-blender.mjs
    ~/.local/bin/blender --background --python tools/open-nursery-blender.py
"""
import os
import sys
import json
import bpy
import bmesh
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OBJ_DIR = "/tmp/nursery-blender"
OBJ_PATH = os.path.join(OBJ_DIR, "nursery.obj")
BAKED_TEX_DIR = os.path.join(SCRIPT_DIR, "nursery-textures")
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
BLEND_OUT = os.path.join(SCRIPT_DIR, "nursery-inspect.blend")

ROOM_CENTER = Vector((-4.43, -4.58, 0.0))

if not os.path.exists(OBJ_PATH):
    print(f"ОШИБКА: не найден {OBJ_PATH}. Сначала запустите node tools/export-nursery-blender.mjs", file=sys.stderr)
    sys.exit(1)

# 1. Штатный интерфейс Blender (Layout, Outliner, Properties), очищаем стартовые куб/камеру/свет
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
scene.view_settings.view_transform = 'Standard'
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.display.shading.show_cavity = False
scene.display.shading.studio_light = 'studio.sl'
scene.display.shading.show_specular_highlight = True
scene.display.render_aa = '16'
scene.render.resolution_x, scene.render.resolution_y = 1920, 1200
scene.render.resolution_percentage = 100

# Лёгкий пул теней EEVEE — защита от переполнения vk_texture_pool на Vulkan Asahi
if hasattr(scene.eevee, 'shadow_pool_size'):
    scene.eevee.shadow_pool_size = '128'
if hasattr(scene.eevee, 'use_shadows'):
    scene.eevee.use_shadows = False

# 2. Коллекции в Outliner
objects_col = bpy.data.collections.new("01_Furniture_and_Toys")
shell_col = bpy.data.collections.new("02_Room_Shell")
studio_col = bpy.data.collections.new("03_Studio_Lights")
scene.collection.children.link(objects_col)
scene.collection.children.link(shell_col)
scene.collection.children.link(studio_col)

# 3. Импортируем nursery.obj (Z-up)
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
        # За изголовьем в рабочем ракурсе нужна южная стена. В общем
        # виде панель снова убирает обе стены со стороны наблюдателя.
        if side_name == "Wall_East_Cutaway":
            new_obj.hide_viewport = True
            new_obj.hide_render = True
        created.append(new_obj)

    bpy.data.objects.remove(walls_obj, do_unlink=True)
    return created


CENTER_ORIGIN_NAMES = {"Nursery_Ceiling", "Wall_Pictures", "Curtains", "Nursery_Walls", "Bed_Quilt"}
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

# 3B. Подменяем OBJ-лошадку на скульптурный музейный GLB-ассет assets/rocking-horse.glb
#     (со всеми 12 упакованными материалами и запечённой 1024px росписью «серая в яблоках»,
#      натуральной волнистой гривой, стёганым седлом и резными волютами полозьев!)
HORSE_GLB_PATH = os.path.join(ASSETS_DIR, "rocking-horse.glb")
GLB_HORSE_MATS = set()
if os.path.exists(HORSE_GLB_PATH):
    if "Rocking_Horse" in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects["Rocking_Horse"], do_unlink=True)
    before_objs = set(bpy.data.objects)
    before_mats = set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=HORSE_GLB_PATH)
    new_objs = [o for o in bpy.data.objects if o not in before_objs]
    GLB_HORSE_MATS = {m.name for m in bpy.data.materials if m not in before_mats}
    mesh_parts = [o for o in new_objs if o.type == 'MESH']
    non_meshes = [o for o in new_objs if o.type != 'MESH']

    bpy.ops.object.select_all(action='DESELECT')
    for o in mesh_parts:
        o.select_set(True)
    if mesh_parts:
        bpy.context.view_layer.objects.active = mesh_parts[0]
        bpy.ops.object.join()
        horse_obj = bpy.context.view_layer.objects.active
        horse_obj.name = "Rocking_Horse"
        # Удаляем лишние пустые корневые узлы glTF, если были
        for em in non_meshes:
            if em.name in bpy.data.objects:
                bpy.data.objects.remove(em, do_unlink=True)
        # Точная мировая позиция и поворот HORSE_AT = (-3.08, 0, 3.88), HORSE_RY = -0.78, floorY = 0.0015!
        horse_obj.parent = None
        horse_obj.rotation_mode = 'XYZ'
        horse_obj.rotation_euler = (0.0, 0.0, -0.78)
        horse_obj.location = Vector((-3.08, -3.88, -0.0105))
        bpy.context.view_layer.update()
        # Переводим в систему координат комнаты (вычитаем ROOM_CENTER) с пивотом ровно по низу полозьев!
        recenter_and_set_origin(horse_obj, ROOM_CENTER, center_z=False)
        for c in list(horse_obj.users_collection):
            c.objects.unlink(horse_obj)
        objects_col.objects.link(horse_obj)
        # Убеждаемся, что для Workbench (Solid + Texture) активна текстурная нода на всех текстурных материалах GLB
        # и корректный diffuse_color на однотонных материалах (бархат, кожа, латунь, полозья, глаза)!
        for m in horse_obj.data.materials:
            if not m or not m.node_tree:
                continue
            nt = m.node_tree
            bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image is not None), None)
            if tex is not None:
                nt.nodes.active = tex
            if bsdf is not None:
                c = tuple(bsdf.inputs['Base Color'].default_value)
                m.diffuse_color = (c[0], c[1], c[2], 1.0)
                m.roughness = float(bsdf.inputs['Roughness'].default_value)
                m.metallic = float(bsdf.inputs['Metallic'].default_value)
        print(f"=== Скульптурная лошадка GLB встроена в сцену ({len(horse_obj.data.polygons)} полигонов, {len(GLB_HORSE_MATS)} материалов) ===")

# 4. Материалы. Масштаб и поворот цветных текстур кровати уже в UV файла OBJ.
with open(os.path.join(OBJ_DIR, 'manifest.json'), encoding='utf-8') as f:
    manifest = json.load(f)
    BED_MAPS = manifest['bedMaps']

img_cache = {}


def load_image(rel_name, baked=False):
    key = (rel_name, baked)
    if key in img_cache:
        return img_cache[key]
    full = os.path.join(BAKED_TEX_DIR if baked else ASSETS_DIR, rel_name)
    if not os.path.exists(full):
        return None
    img = bpy.data.images.load(full, check_existing=True)
    img_cache[key] = img
    return img


def get_bsdf(mat):
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None) or nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return nt, bsdf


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


def mul_tex_with_color(nt, tex_sock, base_col, factor=1.0, gain=1.0):
    src = tex_sock
    if abs(gain - 1.0) > 1e-3:
        vm = nt.nodes.new('ShaderNodeVectorMath')
        vm.operation = 'SCALE'
        vm.inputs['Scale'].default_value = gain
        nt.links.new(src, vm.inputs[0])
        src = vm.outputs['Vector']
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = factor
    mix.inputs[6].default_value = base_col
    nt.links.new(src, mix.inputs[7])
    return mix.outputs[2]


# Байтовые изображения в Image.pixels хранят sRGB. Умножение
# в шейдере Three выполняется в линейных значениях.
def decode(v):
    return np.where(v > .04045, ((v + .055) / 1.055)**2.4, v / 12.92)


def linear_rgb(hex_color):
    return decode(np.array(list(bytes.fromhex(hex_color.lstrip('#')))) / 255)


def pixels(img):
    w, h = img.size
    data = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(data)
    return data.reshape(h, w, 4)


def linen_preview(linen, tint, sprig=None, spec=None):
    """Workbench видит только одну активную карту, без цвета вершин.
    Сводим слои в той же развёртке, с началом в центре думочки."""

    def sample(axis):
        n = linen.size[axis]
        uv = (np.arange(n) + .5) / n
        coord = spec['offset'][axis] + (uv - np.round(uv)) * spec['scale'][axis]
        size = sprig.size[axis]
        return np.clip(coord * size, 0, size - 1).astype(int)

    name = linen.name + ' + ' + (sprig.name if sprig else ' '.join(f'{v:.2f}' for v in tint))
    if name in bpy.data.images:
        return bpy.data.images[name]
    base = pixels(linen)
    if not sprig:
        # Для мелких акцентов сохраняем период, уменьшая только разрешение.
        h, w, _ = base.shape
        base = base.reshape(h // 2, 2, w // 2, 2, 4).mean(axis=(1, 3))
    rgb = decode(base[:, :, :3]) * tint
    if sprig:
        thread = pixels(sprig)[np.ix_(sample(1), sample(0))]
        alpha = thread[:, :, 3:]
        rgb *= 1 - alpha + alpha * decode(thread[:, :, :3]) / linear_rgb(spec['ground'])
    base[:, :, :3] = np.where(rgb <= .0031308, 12.92 * rgb, 1.055 * rgb**(1 / 2.4) - .055)
    img = bpy.data.images.new(name, base.shape[1], base.shape[0], alpha=False)
    img.pixels.foreach_set(base.ravel())
    img.pack()
    return img


def bed_fabric(mat, nt, bsdf, bin_name):
    spec = BED_MAPS[bin_name]

    def image_node(filename, y, data=False):
        img = load_image(filename + '.webp')
        if not img:
            raise FileNotFoundError(filename + '.webp')
        if data:
            img.colorspace_settings.name = 'Non-Color'
        node = nt.nodes.new('ShaderNodeTexImage')
        node.image = img
        node.location = (-760, y)
        return node

    tex_node = image_node(spec['file'], 380)
    color = tex_node.outputs['Color']
    if bin_name == 'book_bed':
        tex_node.extension = 'EXTEND'
    else:
        relief = image_node(spec['file'] + '-n', -10, data=True)
        normal = nt.nodes.new('ShaderNodeNormalMap')
        normal.location = (-380, -10)
        normal.inputs['Strength'].default_value = {
            'wood_bed': .34, 'toy_mohair': .65, 'toy_linen': .65, 'cloth_quilt': .93,
        }.get(bin_name, .88)
        nt.links.new(relief.outputs['Color'], normal.inputs['Color'])
        nt.links.new(normal.outputs['Normal'], bsdf.inputs['Normal'])
    if bin_name == 'wood_bed':
        rough = image_node(spec['file'] + '-r', -400, data=True)
        nt.links.new(rough.outputs['Color'], bsdf.inputs['Roughness'])
        set_input(bsdf, 'Coat Weight', .22)
    combined = None
    if bin_name == 'cloth_sprig':
        sprig = image_node(spec['sprig'], 810)
        sprig.extension = 'EXTEND'
        coords = make_uv(nt, (*spec['scale'], 1.0))
        coords.node.inputs['Location'].default_value = (*spec['offset'], 0.0)
        coords.node.location = (-1070, 810)
        nt.links.new(coords, sprig.inputs['Vector'])
        combined = linen_preview(tex_node.image, linear_rgb(spec['tint']) * 1.24, sprig.image, spec)
    elif mat.name in manifest['bedTints']:
        tint = np.array(manifest['bedTints'][mat.name])
        # Сохраняем исходный файл у светлой простыни и неокрашенного льна.
        if max(tint) < .42 or min(tint) < .65 * max(tint):
            gain = 1.24 if bin_name == 'cloth_bed' else 1.16
            combined = linen_preview(tex_node.image, tint * gain)
    if combined:
        tex_node = nt.nodes.new('ShaderNodeTexImage')
        tex_node.location = (-400, 430)
        tex_node.image = combined
        color = tex_node.outputs['Color']
    mat.roughness = {'cloth_quilt': .53, 'wood_bed': .43, 'book_bed': .81}.get(bin_name, .9)
    set_input(bsdf, 'Roughness', mat.roughness)
    nt.links.new(color, bsdf.inputs['Base Color'])
    nt.nodes.active = tex_node


quilt_trim = {m.name for m in bpy.data.objects['Bed_Quilt'].data.materials}


IMG_SHEET       = load_image('sheet.png', baked=True)
IMG_WEAVE       = load_image('weave.png', baked=True)
IMG_BED_THROW   = load_image('bed-throw.png', baked=True)
IMG_LACE_EDGE   = load_image('lace-edge.png', baked=True)
IMG_CURTAIN     = load_image('curtain-lace.png', baked=True)
IMG_LINEN       = load_image('linen-albedo.png', baked=True)
IMG_HAIR        = load_image('horse-hair-albedo.png', baked=True)
IMG_WALNUT      = load_image('walnut-albedo.jpg', baked=False)
IMG_OAK         = load_image('oak-albedo.jpg', baked=False)
IMG_RUG_NURSERY = load_image('rug-nursery.webp', baked=False)
IMG_ESTATE_ART  = load_image('estate-watercolor.webp', baked=False)
IMG_WALLPAPER   = load_image('wallpaper-nursery.webp', baked=False)

for mat in bpy.data.materials:
    if not mat.node_tree or mat.name in GLB_HORSE_MATS:
        continue
    nt, bsdf = get_bsdf(mat)
    name = mat.name
    bin_name = name.rsplit('_', 1)[0]
    base_col = tuple(bsdf.inputs['Base Color'].default_value)
    # Цвет для стабильного режима Workbench (Solid + Texture) — чтобы все цветные детали
    # (попона, седло, барабан, кукла, полозья, латунь) выглядели ярко без EEVEE!
    mat.diffuse_color = (base_col[0], base_col[1], base_col[2], 1.0)
    mat.roughness = 0.45

    if bin_name in BED_MAPS:
        bed_fabric(mat, nt, bsdf, bin_name)

    elif bin_name == 'print':
        set_input(bsdf, 'Roughness', 0.62)
        if IMG_SHEET:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_SHEET
            nt.nodes.active = t
            nt.links.new(mul_tex_with_color(nt, t.outputs['Color'], base_col), bsdf.inputs['Base Color'])

    elif bin_name == 'weave':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_WEAVE:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_WEAVE
            nt.nodes.active = t
            nt.links.new(mul_tex_with_color(nt, t.outputs['Color'], base_col), bsdf.inputs['Base Color'])

    elif bin_name == 'bedThrow':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_BED_THROW:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_BED_THROW
            nt.nodes.active = t
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'cloth':
        set_input(bsdf, 'Roughness', 0.90)
        # OBJ передаёт Kd в sRGB, а Workbench ждёт линейные значения.
        if mat.name in quilt_trim:
            mat.diffuse_color = (*linear_rgb(name.rsplit('_', 1)[1]), 1.0)
            set_input(bsdf, 'Base Color', mat.diffuse_color)
        # Для светлого натурального льна (простыня, одеяло, белая подушка) показываем фактуру льна,
        # а для цветных тканей (мишка, селадоновая подушка, жилетка зайца, бант) не вешаем серый Image-нод,
        # чтобы Workbench (Solid + Texture) показывал их настоящий живой цвет!
        is_light_linen = (base_col[0] > 0.72 and base_col[1] > 0.70 and base_col[2] > 0.62
                          and (max(base_col[:3]) - min(base_col[:3])) < 0.14)
        if IMG_LINEN and is_light_linen:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_LINEN
            nt.links.new(make_uv(nt, (4.0, 4.0, 1.0)), t.inputs['Vector'])
            nt.links.new(mul_tex_with_color(nt, t.outputs['Color'], base_col, factor=0.55), bsdf.inputs['Base Color'])
            nt.nodes.active = t

    elif bin_name == 'pillowLace':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_LACE_EDGE:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_LACE_EDGE
            nt.nodes.active = t
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])

    elif bin_name == 'sheer':
        set_input(bsdf, 'Roughness', 0.92)
        mat.diffuse_color = (0.96, 0.95, 0.91, 0.45)
        if IMG_CURTAIN:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_CURTAIN
            nt.nodes.active = t
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])

    elif bin_name == 'gauze':
        set_input(bsdf, 'Roughness', 0.92)
        set_input(bsdf, 'Alpha', 0.44)
        mat.diffuse_color = (0.95, 0.93, 0.89, 0.42)

    elif bin_name == 'metal':
        set_input(bsdf, 'Metallic', 0.90)
        set_input(bsdf, 'Roughness', 0.28)
        mat.metallic = 0.85
        mat.roughness = 0.28

    elif bin_name == 'iron':
        set_input(bsdf, 'Metallic', 0.65)
        set_input(bsdf, 'Roughness', 0.50)
        mat.metallic = 0.55

    elif bin_name == 'glass':
        set_input(bsdf, 'Roughness', 0.05)
        set_input(bsdf, ['Transmission Weight', 'Transmission'], 0.85)
        set_input(bsdf, 'Alpha', 0.22)
        mat.diffuse_color = (0.85, 0.92, 0.95, 0.22)

    elif bin_name in ('china', 'enamel'):
        set_input(bsdf, 'Roughness', 0.24 if bin_name == 'china' else 0.32)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.35)
        mat.roughness = 0.24

    elif bin_name == 'saddleVelvet':
        set_input(bsdf, 'Roughness', 0.88)
        set_input(bsdf, ['Sheen Weight', 'Sheen'], 0.90)
        mat.roughness = 0.88

    elif bin_name == 'saddleTrim':
        set_input(bsdf, 'Metallic', 0.58)
        set_input(bsdf, 'Roughness', 0.34)
        mat.metallic = 0.55

    elif bin_name in ('saddleLeather', 'hide', 'horseHoof', 'rockerWood'):
        set_input(bsdf, 'Roughness', 0.42)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.22)

    elif bin_name == 'horseHair':
        set_input(bsdf, 'Roughness', 0.58)
        if IMG_HAIR:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_HAIR
            nt.nodes.active = t
            nt.links.new(mul_tex_with_color(nt, t.outputs['Color'], base_col), bsdf.inputs['Base Color'])

    elif bin_name == 'horseCoat':
        set_input(bsdf, 'Roughness', 0.44)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.26)
        mat.diffuse_color = (0.91, 0.89, 0.86, 1.0)
        tc = nt.nodes.new('ShaderNodeTexCoord')
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'F1'
        vor.inputs['Scale'].default_value = 17.0
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.20
        ramp.color_ramp.elements[0].color = (0.95, 0.93, 0.89, 1.0)
        ramp.color_ramp.elements[1].position = 0.72
        ramp.color_ramp.elements[1].color = (0.72, 0.73, 0.76, 1.0)
        nt.links.new(tc.outputs['Object'], vor.inputs['Vector'])
        nt.links.new(vor.outputs['Distance'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'wood':
        set_input(bsdf, 'Roughness', 0.42)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.25)
        if IMG_WALNUT:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_WALNUT
            nt.nodes.active = t
            nt.links.new(mul_tex_with_color(nt, t.outputs['Color'], base_col, gain=2.35), bsdf.inputs['Base Color'])

    elif bin_name in ('oak', 'boards'):
        set_input(bsdf, 'Roughness', 0.46 if bin_name == 'oak' else 0.56)
        set_input(bsdf, ['Coat Weight', 'Clearcoat'], 0.18)
        if IMG_OAK:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_OAK
            nt.nodes.active = t
            if bin_name == 'boards':
                nt.links.new(make_uv(nt, (1.35, 1.35, 1.0)), t.inputs['Vector'])
            tint = base_col if bin_name == 'oak' else (0.78, 0.71, 0.60, 1.0)
            nt.links.new(mul_tex_with_color(nt, t.outputs['Color'], tint, gain=1.55), bsdf.inputs['Base Color'])

    elif bin_name == 'rugNursery':
        set_input(bsdf, 'Roughness', 0.94)
        if IMG_RUG_NURSERY:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_RUG_NURSERY
            nt.nodes.active = t
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
            nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])

    elif bin_name == 'estateArt':
        set_input(bsdf, 'Roughness', 0.78)
        if IMG_ESTATE_ART:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_ESTATE_ART
            nt.nodes.active = t
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])

    elif bin_name == 'floral':
        set_input(bsdf, 'Roughness', 0.92)
        if IMG_WALLPAPER:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = IMG_WALLPAPER
            nt.nodes.active = t
            nt.links.new(make_uv(nt, (1.45, 1.45, 1.0)), t.inputs['Vector'])
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])

# 5. Студийный свет без тяжёлых теневых атласов
world = bpy.data.worlds.new("NurseryStudioWorld")
scene.world = world
if world.node_tree:
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs['Color'].default_value = (0.72, 0.70, 0.66, 1.0)
        bg.inputs['Strength'].default_value = 0.45


def add_area_light(name, loc, target, energy, size, size_y, color):
    ldata = bpy.data.lights.new(name=name, type='AREA')
    ldata.energy = energy
    ldata.shape = 'RECTANGLE'
    ldata.size = size
    ldata.size_y = size_y
    ldata.color = color
    ldata.use_shadow = False
    lobj = bpy.data.objects.new(name, ldata)
    studio_col.objects.link(lobj)
    lobj.location = Vector(loc) - ROOM_CENTER
    direction = (Vector(target) - ROOM_CENTER) - lobj.location
    lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    lobj.hide_select = True
    return lobj


add_area_light("Sun_Window_East", (-2.55, -2.20, 2.05), (-4.20, -4.60, 0.55), 110.0, 1.2, 1.5, (1.00, 0.94, 0.84))
add_area_light("Sun_Window_West", (-6.20, -2.20, 2.05), (-5.20, -4.80, 0.55), 95.0, 1.0, 1.5, (1.00, 0.95, 0.86))
add_area_light("Studio_Fill_Top", (-4.35, -4.65, 3.60), (-4.35, -4.65, 0.30), 65.0, 3.8, 2.6, (0.96, 0.97, 1.00))

# 6. Камера и 3D-вьюпорт
view_eye = Vector((-5.20, -5.31, 1.535)) - ROOM_CENTER
view_tgt = Vector((-6.62, -5.411, .572)) - ROOM_CENTER
view_dir = view_tgt - view_eye
view_quat = view_dir.to_track_quat('-Z', 'Y')
view_dist = view_dir.length

cam_data = bpy.data.cameras.new("Nursery_Camera")
cam_data.lens = 34.0
cam_data.dof.focus_distance = view_dist
cam_data.clip_start = 0.05
cam_data.clip_end = 100.0
cam_obj = bpy.data.objects.new("Nursery_Camera", cam_data)
studio_col.objects.link(cam_obj)
cam_obj.location = view_eye
cam_obj.rotation_euler = view_quat.to_euler()
cam_obj.hide_select = True
scene.camera = cam_obj

# Не трогаем bpy.data.screens в --background режиме: в Blender 5.3 под Vulkan Asahi
# изменённые в headless-режиме параметры VIEW_3D способны вызывать vk_texture_pool.cc:445 при открытии.
bpy.ops.object.select_all(action='DESELECT')
quilt = bpy.data.objects["Bed_Quilt"]
quilt.active_material_index = next(i for i, m in enumerate(quilt.data.materials)
                                   if m.name.startswith("cloth_quilt_"))
quilt.select_set(True)
bpy.context.view_layer.objects.active = quilt

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"=== Стабильная сцена собрана: {BLEND_OUT} (текстур: {len(img_cache)}) ===")
