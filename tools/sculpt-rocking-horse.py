"""
Скульптор музейной дореволюционной лошадки-качалки конца XIX века (F. H. Ayres / русская усадьба)
в Blender 5.3 Python -> экспорт в assets/rocking-horse.glb + запечённая 1024px роспись «серая в яблоках»,
шелковистая текстура волнистого конского волоса и стёганой коньячной кожи седла!

Запуск:
    ~/.local/bin/blender -b --python tools/sculpt-rocking-horse.py
"""
import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
TEX_DIR = os.path.join(SCRIPT_DIR, "nursery-textures")
os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)

GLB_OUT = os.path.join(ASSETS_DIR, "rocking-horse.glb")
COAT_PNG = os.path.join(TEX_DIR, "horse-coat-albedo.png")
HAIR_PNG = os.path.join(TEX_DIR, "horse-hair-strands.png")
SADDLE_PNG = os.path.join(TEX_DIR, "horse-saddle-leather.png")

PI = math.pi
TAU = 2.0 * PI


# Мост координат: Three.js (x, y_up, z_fwd) <-> Blender (x, -z_fwd, y_up)
# При export_scene.gltf(export_yup=True) Blender (x, -z, y) -> Three.js (x, y, z) 1-в-1!
def p3(x, y, z):
    return Vector((x, -z, y))


def to_t3(v):
    return (v.x, v.z, -v.y)


def lerp(a, b, t):
    return a + (b - a) * t


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def smooth(e0, e1, x):
    t = clamp((x - e0) / ((e1 - e0) or 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def catmull_rom(pts, steps):
    arr = [Vector(p) for p in pts]
    n = len(arr)
    if n < 2:
        return arr
    ext = [arr[0] * 2 - arr[1]] + arr + [arr[-1] * 2 - arr[-2]]
    out = []
    for k in range(steps + 1):
        u = (k / steps) * (n - 1)
        i = min(n - 2, int(u))
        t = u - i
        p0, p1, p2, p3_ = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        t2, t3 = t * t, t * t * t
        v = 0.5 * (
            (2.0 * p1)
            + (-p0 + p2) * t
            + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3_) * t2
            + (-p0 + 3.0 * p1 - 3.0 * p2 + p3_) * t3
        )
        out.append(v)
    return out


# =============================================================================
# 0. ОЧИСТКА СЦЕНЫ И ВСПОМОГАТЕЛЬНАЯ ГЕОМЕТРИЯ
# =============================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def new_mesh_obj(name, bm, mat=None):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    scene.collection.objects.link(obj)
    for poly in me.polygons:
        poly.use_smooth = True
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def add_ellipsoid(bm, center_t3, radii_t3, rot_euler_t3=(0, 0, 0), segs=20, rings=12):
    ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    verts = ret['verts']
    rx, ry, rz = radii_t3
    e = Euler(rot_euler_t3, 'XYZ').to_matrix()
    cx, cy, cz = center_t3
    for v in verts:
        lp = Vector((v.co.x * rx, v.co.z * ry, -v.co.y * rz))
        rp = e @ lp
        v.co = p3(cx + rp.x, cy + rp.y, cz + rp.z)
    return verts


def add_mirror_ellipsoid(bm, x_abs, y, z, rx, ry, rz, rot_t3=(0, 0, 0), segs=18, rings=10):
    for s in (-1, 1):
        add_ellipsoid(bm, (s * x_abs, y, z), (rx, ry, rz), (rot_t3[0], s * rot_t3[1], s * rot_t3[2]), segs, rings)


def add_loft_tube(bm, stations_t3, radial=18, steps=28, cap_ends=True):
    centers = catmull_rom([Vector((s[0], s[1], s[2])) for s in stations_t3], steps)
    n_st = len(stations_t3)
    radii = []
    for k in range(steps + 1):
        u = (k / steps) * (n_st - 1)
        i = min(n_st - 2, int(u))
        f = u - i
        a, b = stations_t3[i], stations_t3[i + 1]
        radii.append((lerp(a[3], b[3], f), lerp(a[4], b[4], f), lerp(a[5], b[5], f)))

    tangents = [(centers[min(steps, k + 1)] - centers[max(0, k - 1)]).normalized() for k in range(steps + 1)]
    T0 = tangents[0]
    hint = Vector((0, 1, 0)) if abs(T0.y) < 0.85 else Vector((0, 0, 1))
    N = (hint - T0 * hint.dot(T0)).normalized()
    Ns, Bs = [], []
    for k in range(steps + 1):
        T = tangents[k]
        if k > 0:
            N = (N - T * N.dot(T))
            if N.length < 1e-5:
                N = Vector((1, 0, 0))
            N.normalize()
        side = Vector((1, 0, 0)) - T * T.x
        if side.length > 0.15:
            B = side.normalized()
            N = B.cross(T).normalized()
        else:
            B = T.cross(N).normalized()
        Ns.append(N)
        Bs.append(B)

    rings_v = []
    for k in range(steps + 1):
        c = centers[k]
        rx, r_pos, r_neg = radii[k]
        ring = []
        for j in range(radial):
            a = (j / radial) * TAU
            sa, ca = math.sin(a), math.cos(a)
            rn = r_pos if ca >= 0 else r_neg
            pt = c + Bs[k] * (sa * rx) + Ns[k] * (ca * rn)
            ring.append(bm.verts.new(p3(pt.x, pt.y, pt.z)))
        rings_v.append(ring)

    for k in range(steps):
        r0, r1 = rings_v[k], rings_v[k + 1]
        for j in range(radial):
            jn = (j + 1) % radial
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))

    if cap_ends:
        c_start = centers[0] - tangents[0] * (min(radii[0]) * 0.45)
        v_s = bm.verts.new(p3(c_start.x, c_start.y, c_start.z))
        for j in range(radial):
            bm.faces.new((rings_v[0][(j + 1) % radial], rings_v[0][j], v_s))
        c_end = centers[-1] + tangents[-1] * (min(radii[-1]) * 0.45)
        v_e = bm.verts.new(p3(c_end.x, c_end.y, c_end.z))
        for j in range(radial):
            bm.faces.new((rings_v[-1][j], rings_v[-1][(j + 1) % radial], v_e))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return rings_v


# =============================================================================
# 1. ЕДИНАЯ АНАТОМИЧНАЯ СКУЛЬПТУРА КОРПУСА, ГОЛОВЫ, УШЕК, НОГ И КОПЫТ
#    (гладкие благородные переходы мышц, без бугров и без резких складок!)
# =============================================================================
print("[1/6] Лепка анатомического каркаса и воксельное слияние...")
bm_body = bmesh.new()

# 1A. КОРПУС И МОЩНАЯ ЛЕБЕДИНАЯ ШЕЯ В СБОРЕ (ровный округлый скат крупа БЕЗ вмятины над хвостом!)
torso_neck_stations = [
    # (x,   y,     z,     rx,    rUp,   rDn)
    (0.0, 0.588, -0.266, 0.056, 0.052, 0.064),  # гладкий покатый купол крупа к репице (0 ступеньки и вмятины!)
    (0.0, 0.598, -0.200, 0.082, 0.072, 0.082),  # стройный породный круп
    (0.0, 0.570, -0.120, 0.085, 0.070, 0.095),  # гибкая поясница и плавный переход живота в пах
    (0.0, 0.552, -0.020, 0.092, 0.080, 0.104),  # мягкая седельная спина и округлая грудная клетка
    (0.0, 0.560,  0.084, 0.098, 0.106, 0.114),  # глубокая подпруга, подъём к холке
    (0.0, 0.594,  0.168, 0.094, 0.112, 0.110),  # гордая холка и широкое основание шеи
    (0.0, 0.666,  0.226, 0.072, 0.096, 0.080),  # статная мощная нижняя треть шеи
    (0.0, 0.752,  0.276, 0.055, 0.082, 0.056),  # выпуклый аристократичный гребень шеи
    (0.0, 0.835,  0.314, 0.045, 0.068, 0.044),  # высокая дуга гребня к затылку
    (0.0, 0.888,  0.350, 0.038, 0.048, 0.035),  # плавный изгиб затылка вперёд «в сборе»
]
add_loft_tube(bm_body, torso_neck_stations, radial=24, steps=44, cap_ends=True)

# 1B. АНАТОМИЧНЫЕ МЫШЕЧНЫЕ ПЕРЕХОДЫ (идеально выпуклая гладкая дуга крупа БЕЗ вмятины над хвостом!)
add_mirror_ellipsoid(bm_body, 0.035, 0.536, 0.204, 0.052, 0.066, 0.064, (0.28, 0.08, 0.0))
add_mirror_ellipsoid(bm_body, 0.050, 0.602, 0.146, 0.042, 0.070, 0.086, (0.54, -0.08, 0.08))
# Плавный выпуклый купол крупа + центральный крестцовый переход к репице (100% убирает любую вмятину над хвостом!)
add_ellipsoid(bm_body, (0.0, 0.602, -0.226), (0.066, 0.058, 0.058), (-0.30, 0.0, 0.0))
add_ellipsoid(bm_body, (0.0, 0.578, -0.264), (0.056, 0.062, 0.048), (-0.20, 0.0, 0.0))
add_mirror_ellipsoid(bm_body, 0.038, 0.562, -0.214, 0.046, 0.074, 0.072, (-0.12, 0.04, -0.04))
add_ellipsoid(bm_body, (0.0, 0.514, -0.224), (0.054, 0.052, 0.056), (0.18, 0.0, 0.0))
add_mirror_ellipsoid(bm_body, 0.046, 0.518, -0.188, 0.034, 0.044, 0.048, (0.24, -0.06, 0.0))
add_ellipsoid(bm_body, (0.0, 0.676, 0.128), (0.033, 0.038, 0.080), (-0.26, 0.0, 0.0))

# 1C. ТОЧЁНАЯ БЛАГОРОДНАЯ ГОЛОВА С ВЫРАЖЕННОЙ НИЖНЕЙ ЧЕЛЮСТЬЮ, ГАНАШОМ И ПОДБОРОДКОМ!
head_axis = [
    # (x,   y,     z,     rx,    rFwd,  rBack)
    (0.0, 0.904, 0.356, 0.039, 0.044, 0.042),  # затылок между ушками
    (0.0, 0.864, 0.376, 0.049, 0.052, 0.059),  # широкий умный лоб
    (0.0, 0.818, 0.398, 0.045, 0.045, 0.062),  # область глаз, скулы и благородный ганаш
    (0.0, 0.768, 0.422, 0.032, 0.034, 0.044),  # лицевой гребень + выраженная линия нижней челюсти!
    (0.0, 0.720, 0.445, 0.027, 0.029, 0.035),  # изящный храп + прочная ветвь нижней челюсти
    (0.0, 0.684, 0.460, 0.030, 0.031, 0.032),  # бархатная мордочка + рот
    (0.0, 0.660, 0.463, 0.022, 0.022, 0.022),  # мягкая верхняя и нижняя губа
]
add_loft_tube(bm_body, head_axis, radial=24, steps=30, cap_ends=True)

# Отдельная анатомичная дуга нижней челюсти (mandible) от ганаша до округлого подбородка и нижней губы!
jaw_stations = [
    (0.0, 0.812, 0.360, 0.040, 0.024, 0.026),  # широкие ганаши у основания нижней челюсти
    (0.0, 0.762, 0.388, 0.031, 0.022, 0.024),  # чёткая прямая линия нижней челюсти
    (0.0, 0.712, 0.418, 0.024, 0.019, 0.020),  # сужение ветви к подбородочной ямке
    (0.0, 0.670, 0.440, 0.019, 0.017, 0.017),  # подбородочная выемка под ремешком
    (0.0, 0.646, 0.453, 0.020, 0.017, 0.018),  # полноценный округлый подбородок и нижняя губа!
]
add_loft_tube(bm_body, jaw_stations, radial=18, steps=20, cap_ends=True)

# Породная пластика головы: ганаши, скулы, надбровья, крылья ноздрей, мягкие губы и округлый подбородок!
add_mirror_ellipsoid(bm_body, 0.027, 0.808, 0.362, 0.028, 0.044, 0.040, (-0.36, 0.0, 0.0))  # ганаш
add_mirror_ellipsoid(bm_body, 0.030, 0.788, 0.402, 0.013, 0.038, 0.015, (-0.42, 0.14, 0.0))  # скуловой гребень
add_mirror_ellipsoid(bm_body, 0.034, 0.848, 0.410, 0.013, 0.015, 0.022, (0.25, 0.14, -0.16))  # надбровье
add_mirror_ellipsoid(bm_body, 0.020, 0.690, 0.459, 0.013, 0.016, 0.016, (-0.35, 0.20, 0.0))  # крылья ноздрей
add_ellipsoid(bm_body, (0.0, 0.668, 0.468), (0.022, 0.014, 0.018), (-0.25, 0.0, 0.0))       # мягкая верхняя губа
add_ellipsoid(bm_body, (0.0, 0.649, 0.457), (0.019, 0.013, 0.017), (-0.32, 0.0, 0.0))       # выразительная нижняя губа и подбородок!

# 1D. НАСТОРОЖЕННЫЕ ТОЧЁНЫЕ УШКИ-ТЮЛЬПАНЫ
for s in (-1, 1):
    ear_st = [
        (s * 0.029, 0.902, 0.360, 0.013, 0.015, 0.013),
        (s * 0.038, 0.935, 0.366, 0.013, 0.014, 0.010),
        (s * 0.039, 0.966, 0.375, 0.009, 0.010, 0.007),
        (s * 0.033, 0.990, 0.384, 0.0038, 0.0045, 0.0038),
    ]
    add_loft_tube(bm_body, ear_st, radial=14, steps=12, cap_ends=True)

# 1E. ПОРОДНЫЕ АНАТОМИЧНЫЕ ГАЛОПИРУЮЩИЕ НОГИ!
# — Передние: широкое наклонное предплечье -> чёткое согнутое запястье -> сухая пясть -> путо -> бабка -> копыто
# — Задние: глубокое мускулистое бедро (плавная единая линия от ската крупа БЕЗ уступа!) -> коленная складка ->
#           сужающаяся голень + ахиллово сухожилие -> резкий угловатый скакательный сустав -> сухая плюсна -> путо -> копыто!
Z_FRONT_R, Z_FRONT_L = 0.428, 0.398
Z_REAR_R,  Z_REAR_L  = -0.432, -0.402
Y_SOLE_F = 0.072 + 0.20 * 0.415 * 0.415  # 0.10645 м
Y_SOLE_R = 0.072 + 0.20 * 0.418 * 0.418  # 0.10694 м

for s in (-1, 1):
    is_r = (s < 0)
    zf = Z_FRONT_R if is_r else Z_FRONT_L
    zr = Z_REAR_R  if is_r else Z_REAR_L
    # Деликатная живая асимметрия шага (аккуратные, крепкие, соразмерные суставы БЕЗ мелких шишек и «бородавок»!)
    k_fwd = 0.008 if is_r else -0.006
    k_up  = 0.000 if is_r else  0.005

    # Передняя нога: мощное наклонное предплечье -> крепкое гладкое плоское запястье (колено) ->
    # ровная статная пясть -> выразительный путовый сустав -> наклонная бабка -> роговое копыто!
    front_leg = [
        (s * 0.038, 0.576, 0.158, 0.052, 0.060, 0.060),
        (s * 0.058, 0.474, 0.168, 0.043, 0.052, 0.052),
        (s * 0.069, 0.402 + k_up, 0.248 + k_fwd * .6, 0.030, 0.036, 0.036),
        (s * 0.073, 0.338 + k_up, 0.318 + k_fwd,      0.0235, 0.0275, 0.0255),  # цельное аккуратное запястье (колено)
        (s * 0.074, 0.310 + k_up, 0.332 + k_fwd,      0.0205, 0.0230, 0.0225),  # плавный переход под запястьем (0 «бородавки»!)
        (s * 0.075, 0.244,        zf - 0.050,         0.0162, 0.0188, 0.0205),  # крепкая изящная пясть
        (s * 0.076, 0.184,        zf - 0.032,         0.0195, 0.0205, 0.0235),  # аккуратный путовый сустав
        (s * 0.077, 0.146,        zf - 0.014,         0.0152, 0.0162, 0.0162),  # бабка
        (s * 0.078, Y_SOLE_F + 0.026, zf - 0.005,     0.0176, 0.0195, 0.0176),  # венчик
        (s * 0.078, Y_SOLE_F + 0.001, zf + 0.005,     0.0235, 0.0265, 0.0222),  # копыто ровно на опоре
    ]
    add_loft_tube(bm_body, front_leg, radial=18, steps=38, cap_ends=True)
    add_ellipsoid(bm_body, (s * 0.058, 0.464, 0.154), (0.026, 0.034, 0.032))

    h_sh = -0.008 if is_r else 0.008
    # Задняя нога: широкое бедро -> мускулистая голень -> широкий благородный скакательный сустав (без острых шишек!) ->
    # стройная ровная плюсна -> путо -> бабка -> копыто!
    rear_leg = [
        (s * 0.038, 0.564, -0.218, 0.052, 0.078, 0.076),
        (s * 0.052, 0.480, -0.228, 0.044, 0.064, 0.068),
        (s * 0.063, 0.404, -0.280 + h_sh * .4, 0.029, 0.044, 0.046),
        (s * 0.069, 0.336, -0.342 + h_sh,      0.0215, 0.0275, 0.0365),  # крепкий плавный скакательный сустав
        (s * 0.072, 0.294, -0.365 + h_sh,      0.0185, 0.0220, 0.0265),  # плавный переход в плюсну
        (s * 0.075, 0.240, zr + 0.022,         0.0160, 0.0185, 0.0210),  # ровная крепкая плюсна
        (s * 0.076, 0.184, zr + 0.002,         0.0192, 0.0202, 0.0235),  # путовый сустав
        (s * 0.077, 0.146, zr + 0.002,         0.0152, 0.0162, 0.0162),  # бабка
        (s * 0.078, Y_SOLE_R + 0.026, zr - 0.002, 0.0176, 0.0195, 0.0176),  # венчик
        (s * 0.078, Y_SOLE_R + 0.001, zr + 0.006, 0.0235, 0.0265, 0.0222),  # копыто ровно на опоре
    ]
    add_loft_tube(bm_body, rear_leg, radial=18, steps=38, cap_ends=True)
    # Плавная задняя линия бедра и ахиллова сухожилия, мягко сливающаяся со скакательным суставом (0 выемки и бугра!)
    hamstring = [
        (s * 0.036, 0.584, -0.264, 0.038, 0.038, 0.038),
        (s * 0.048, 0.500, -0.282, 0.032, 0.032, 0.032),
        (s * 0.060, 0.414, -0.314 + h_sh * .4, 0.024, 0.025, 0.025),
        (s * 0.069, 0.340, -0.354 + h_sh,      0.0180, 0.022, 0.022),
    ]
    add_loft_tube(bm_body, hamstring, radial=14, steps=20, cap_ends=True)

horse_body = new_mesh_obj("Horse_Body", bm_body)

# 1F. ВОКСЕЛЬНОЕ СЛИЯНИЕ + БАРХАТИСТОЕ СГЛАЖИВАНИЕ МЫШЦ + РЕЗЬБА ГЛАЗНИЦ, НОЗДРЕЙ, РТА И УШЕК!
bpy.context.view_layer.objects.active = horse_body
horse_body.select_set(True)

rem = horse_body.modifiers.new("VoxelFuse", 'REMESH')
rem.mode = 'VOXEL'
rem.voxel_size = 0.0040
rem.use_smooth_shade = True
bpy.ops.object.modifier_apply(modifier="VoxelFuse")

# 28 итераций Corrective Smooth дают абсолютно гладкую музейную скульптуру левкаса без единой ямки на бедре!
sm = horse_body.modifiers.new("SculptSmooth", 'CORRECTIVE_SMOOTH')
sm.factor = 0.85
sm.iterations = 28
sm.smooth_type = 'LENGTH_WEIGHTED'
bpy.ops.object.modifier_apply(modifier="SculptSmooth")

me_b = horse_body.data
bm_s = bmesh.new()
bm_s.from_mesh(me_b)
bm_s.normal_update()

for v in bm_s.verts:
    tx, ty, tz = to_t3(v.co)
    ax = abs(tx)
    sx = 1.0 if tx >= 0 else -1.0

    # Плоские подошвы копыт строго на опорах
    if tz > 0.25 and ty < Y_SOLE_F:
        ty = Y_SOLE_F
    elif tz < -0.25 and ty < Y_SOLE_R:
        ty = Y_SOLE_R

    # Вогнутая чаша внутри ушек
    if ty > 0.905 and ty < 0.986 and tz > 0.354 and ax > 0.019:
        u_f = clamp((ty - 0.908) / 0.074)
        ec_x = lerp(0.031, 0.035, u_f)
        ec_z = lerp(0.370, 0.386, u_f)
        d_ear = math.hypot((ax - ec_x) / 0.011, (tz - ec_z) / 0.010)
        if d_ear < 1.3 and tz > ec_z - 0.006:
            tz -= 0.0085 * math.exp(-d_ear * d_ear * 1.4) * math.sin(u_f * PI)

    # Деликатная мягкая глазница под надбровной дугой
    d_eye = math.hypot((ty - 0.831) / 0.016, (tz - 0.413) / 0.016)
    if d_eye < 1.55 and ax > 0.028:
        ax -= 0.0064 * math.exp(-d_eye * d_eye * 1.6)
        tx = sx * ax

    # Глубокая резная запятая-ноздря строго на БОКОВОМ крыле носа (tz=0.456 — чисто в стороне от кончика носа!)
    d_nos = math.hypot((ty - 0.690) / 0.010, (tz - 0.456) / 0.009)
    if d_nos < 1.5 and ax > 0.013:
        nc = 0.0092 * math.exp(-d_nos * d_nos * 2.5)
        ax -= nc * 0.82
        tz -= nc * 0.50
        tx = sx * ax

    # Деликатная кроткая линия губ и чёткая подбородочная ямка (подчёркивает нижнюю челюсть!)
    if ty > 0.642 and ty < 0.684 and tz > 0.424 and tz < 0.480:
        mouth_y = 0.661 + 0.42 * (tz - 0.450)
        dy_m = (ty - mouth_y) / 0.0054
        if abs(dy_m) < 2.0:
            depth = 0.0082 * math.exp(-dy_m * dy_m * 1.9) * smooth(0.432, 0.452, tz)
            tz -= depth * 0.78
            ax -= depth * 0.32 * smooth(0.008, 0.022, ax)
            tx = sx * ax
    # Мягкая подбородочная выемка позади нижней губы
    d_chin = math.hypot((ty - 0.658) / 0.010, (tz - 0.434) / 0.010)
    if d_chin < 1.6 and tz < 0.448 and ax < 0.022:
        tz += 0.0038 * math.exp(-d_chin * d_chin * 1.6) * math.exp(-(ax / 0.018) ** 2)

    # Благородная тонкая вогнутость переносицы («щучка»)
    if ty > 0.708 and ty < 0.822 and tz > 0.414 and ax < 0.026:
        df = math.exp(-((ty - 0.758) / 0.042) ** 2) * math.exp(-(ax / 0.021) ** 2)
        tz -= 0.0044 * df

    v.co = p3(tx, ty, tz)

bm_s.normal_update()
bm_s.to_mesh(me_b)
bm_s.free()

sm2 = horse_body.modifiers.new("FineSmooth", 'SMOOTH')
sm2.factor = 0.48
sm2.iterations = 3
bpy.ops.object.modifier_apply(modifier="FineSmooth")

dec = horse_body.modifiers.new("CleanDecimate", 'DECIMATE')
dec.ratio = min(1.0, 20000.0 / max(1, len(horse_body.data.polygons) * 2))
bpy.ops.object.modifier_apply(modifier="CleanDecimate")

bm_uv = bmesh.new()
bm_uv.from_mesh(horse_body.data)
bmesh.ops.triangulate(bm_uv, faces=bm_uv.faces)
uv_layer = bm_uv.loops.layers.uv.verify()

Z_MIN, Z_MAX = -0.49, 0.52
Y_MIN, Y_MAX =  0.08, 1.02
for f in bm_uv.faces:
    cx = sum(to_t3(v.co)[0] for v in f.verts) / len(f.verts)
    right_side = (cx < 0.0)
    for loop in f.loops:
        tx, ty, tz = to_t3(loop.vert.co)
        uz = clamp((tz - Z_MIN) / (Z_MAX - Z_MIN), 0.0, 1.0)
        vy = clamp((ty - Y_MIN) / (Y_MAX - Y_MIN), 0.0, 1.0)
        mid_spread = (1.0 - smooth(0.0, 0.045, abs(tx))) * 0.018
        if tz > 0.440 and ty < 0.720 and abs(tx) < 0.015:
            uz = clamp((0.495 - Z_MIN) / (Z_MAX - Z_MIN), 0.0, 1.0)
            mid_spread = 0.0
        if right_side:
            u = 0.025 + uz * 0.440 + mid_spread * (0.5 - uz)
        else:
            u = 0.535 + uz * 0.440 + mid_spread * (0.5 - uz)
        v = 0.025 + vy * 0.950
        loop[uv_layer].uv = (u, v)

bm_uv.normal_update()
bm_uv.to_mesh(horse_body.data)
bm_uv.free()
for p in horse_body.data.polygons:
    p.use_smooth = True

print(f"    Horse_Body готов: {len(horse_body.data.polygons)} треугольников")

bm_bvh = bmesh.new()
bm_bvh.from_mesh(horse_body.data)
bvh_body = BVHTree.FromBMesh(bm_bvh)
bm_bvh.free()


def project_to_body(pt_t3, dir_t3, offset=0.0):
    orig = p3(*pt_t3)
    d = (p3(pt_t3[0] + dir_t3[0], pt_t3[1] + dir_t3[1], pt_t3[2] + dir_t3[2]) - orig).normalized()
    loc, norm, _idx, _dist = bvh_body.ray_cast(orig, d)
    if loc is None:
        loc, norm, _idx, _dist = bvh_body.find_nearest(orig)
    return loc + norm * offset, norm


def nearest_on_body(pt_t3, offset=0.0):
    loc, norm, _idx, _dist = bvh_body.find_nearest(p3(*pt_t3))
    return loc + norm * offset, norm


# =============================================================================
# 2. 1024x1024 МУЗЕЙНАЯ СВЕТЛАЯ РОСПИСЬ «СЕРАЯ В ЯБЛОКАХ» + ШЁЛКОВЫЕ ВОЛОСЫ + СТЁГАНАЯ КОЖА
# =============================================================================
print("[2/6] Запекание музейной росписи «серая в яблоках», конского волоса и стёганой кожи...")


def hash2(ix, iy):
    h = np.sin(ix * 127.1 + iy * 311.7) * 43758.5453123
    return h - np.floor(h)


def value_noise_2d(x, y):
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    ux, uy = fx * fx * (3.0 - 2.0 * fx), fy * fy * (3.0 - 2.0 * fy)
    a = hash2(ix, iy)
    b = hash2(ix + 1.0, iy)
    c = hash2(ix, iy + 1.0)
    d = hash2(ix + 1.0, iy + 1.0)
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy


def fbm_2d(x, y):
    return (
        0.55 * value_noise_2d(x, y)
        + 0.30 * value_noise_2d(x * 2.1 + 13.7, y * 2.1 + 5.3)
        + 0.15 * value_noise_2d(x * 4.3 + 27.1, y * 4.3 + 19.4)
    )


def voronoi_dapples(u, v, scale_u, scale_v, seed=0.0):
    px = u * scale_u + seed * 11.3
    py = v * scale_v + seed * 7.1
    nx, ny = np.floor(px), np.floor(py)
    fx, fy = px - nx, py - ny
    d1 = np.full_like(px, 9.0)
    for dy in (-1.0, 0.0, 1.0):
        for dx in (-1.0, 0.0, 1.0):
            gx, gy = nx + dx, ny + dy
            ox = 0.18 + 0.64 * hash2(gx, gy)
            oy = 0.18 + 0.64 * hash2(gx + 37.2, gy + 19.8)
            rx, ry = dx + ox - fx, dy + oy - fy
            d1 = np.minimum(d1, np.sqrt(rx * rx + ry * ry))
    return d1


def save_rgba_png(rgba_hw4, path_png, alpha=False):
    H, W = rgba_hw4.shape[:2]
    img = bpy.data.images.new(os.path.basename(path_png), width=W, height=H, alpha=alpha)
    img.pixels.foreach_set(np.ascontiguousarray(rgba_hw4[::-1], dtype=np.float32).ravel())
    img.filepath_raw = path_png
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def bake_coat_texture():
    S = 1024
    jj, ii = np.mgrid[0:S, 0:S]
    u = (ii + 0.5) / S
    v = 1.0 - (jj + 0.5) / S

    is_left = (u >= 0.5)
    u_local = np.where(is_left, (u - 0.535) / 0.440, (u - 0.025) / 0.440)
    v_local = (v - 0.025) / 0.950
    tz = Z_MIN + np.clip(u_local, 0.0, 1.0) * (Z_MAX - Z_MIN)
    ty = Y_MIN + np.clip(v_local, 0.0, 1.0) * (Y_MAX - Y_MIN)
    side_off = np.where(is_left, 0.031, -0.027)

    wx = (fbm_2d(tz * 11.0 + 3.1, ty * 11.0 + 1.7) - 0.5) * 0.022
    wy = (fbm_2d(tz * 11.0 + 8.4, ty * 11.0 + 6.2) - 0.5) * 0.022
    pz, py = tz + side_off + wx, ty + wy

    # Изящные многочисленные антикварные «яблоки» (точно масштаб референса F. H. Ayres!)
    d_big = voronoi_dapples(pz, py, 24.0, 26.0, seed=1.0)
    d_mid = voronoi_dapples(pz, py, 34.0, 36.0, seed=2.4)
    is_front = np.clip((tz - 0.00) / 0.20, 0.0, 1.0)
    d_eff = d_big * (1.0 - 0.52 * is_front) + d_mid * (0.52 * is_front)

    pearl = np.clip((0.48 - d_eff) / 0.34, 0.0, 1.0)
    pearl = pearl * pearl * (3.0 - 2.0 * pearl)
    ring = np.clip((d_eff - 0.22) / 0.32, 0.0, 1.0) * (1.0 - np.clip((d_eff - 0.62) / 0.28, 0.0, 1.0))

    def gauss2(z0, y0, sz, sy):
        return np.exp(-(((tz - z0) / sz) ** 2 + ((ty - y0) / sy) ** 2))

    env_croup  = gauss2(-0.205, 0.585, 0.132, 0.125)
    env_thigh  = gauss2(-0.225, 0.470, 0.112, 0.108) * 0.92
    env_flank  = gauss2(-0.020, 0.530, 0.175, 0.095) * 0.66
    env_shldr  = gauss2( 0.165, 0.545, 0.115, 0.125) * 0.92
    env_necklo = gauss2( 0.245, 0.680, 0.082, 0.105) * 0.44
    dapple_env = np.clip(np.maximum.reduce([env_croup, env_thigh, env_flank, env_shldr, env_necklo]), 0.0, 1.0)

    not_head = 1.0 - np.clip((tz - 0.31) / 0.09, 0.0, 1.0) * np.clip((ty - 0.63) / 0.12, 0.0, 1.0)
    not_hoof = np.clip((ty - (Y_SOLE_F + 0.036)) / 0.025, 0.0, 1.0)
    dapple_mask = dapple_env * not_head * not_hoof

    # Светлая, сияющая, тёплая слоново-пергаментная основа антикварного левкаса (как на референсе!)
    brush = fbm_2d(tz * 16.0 + 4.0, ty * 16.0 + 9.0)
    fine_grain = fbm_2d(tz * 42.0, ty * 42.0)
    R = 0.962 + 0.036 * (brush - 0.5) + 0.016 * (fine_grain - 0.5)
    G = 0.950 + 0.034 * (brush - 0.5) + 0.015 * (fine_grain - 0.5)
    B = 0.916 + 0.030 * (brush - 0.5) + 0.014 * (fine_grain - 0.5)

    # Мягкая серебристо-грифельная паутинка яблок и светящиеся перламутровые центры
    smoke_amt = dapple_mask * (0.28 + 0.46 * ring + 0.14 * (1.0 - brush))
    R = R * (1.0 - smoke_amt) + 0.520 * smoke_amt
    G = G * (1.0 - smoke_amt) + 0.528 * smoke_amt
    B = B * (1.0 - smoke_amt) + 0.540 * smoke_amt

    glow_amt = dapple_mask * pearl * 0.78
    R = R * (1.0 - glow_amt) + 0.985 * glow_amt
    G = G * (1.0 - glow_amt) + 0.975 * glow_amt
    B = B * (1.0 - glow_amt) + 0.946 * glow_amt

    # Дымчато-угольные колени, скакательные суставы и мягкие серые чулочки (точно по референсу!)
    knee_smk = gauss2(0.326, 0.330, 0.058, 0.068) * 0.72
    hock_smk = gauss2(-0.356, 0.326, 0.058, 0.068) * 0.72
    low_leg  = (1.0 - np.clip((ty - 0.16) / 0.22, 0.0, 1.0)) * np.clip((np.abs(tz) - 0.16) / 0.14, 0.0, 1.0) * 0.22
    stocking = np.clip(np.maximum.reduce([knee_smk, hock_smk, low_leg]), 0.0, 0.74) * not_hoof
    R = R * (1.0 - stocking) + 0.31 * stocking
    G = G * (1.0 - stocking) + 0.32 * stocking
    B = B * (1.0 - stocking) + 0.335 * stocking

    # Бархатная нежно-дымчатая серая мордочка (как на портрете: деликатный графитовый бархат, БЕЗ розового пятна снаружи!)
    muz = gauss2(0.462, 0.674, 0.034, 0.038) * 0.50
    R = R * (1.0 - muz) + 0.44 * muz
    G = G * (1.0 - muz) + 0.448 * muz
    B = B * (1.0 - muz) + 0.468 * muz

    # Тёплая приглушённая терракота ТОЛЬКО в глубине вырезанной ямки боковой ноздри и в узенькой щели рта!
    nos_in = gauss2(0.456, 0.690, 0.0044, 0.0050)
    mouth_in = np.exp(-(((ty - (0.660 + 0.45 * (tz - 0.448))) / 0.0020) ** 2)) * np.clip((tz - 0.436) / 0.012, 0.0, 1.0) * (1.0 - np.clip((tz - 0.460) / 0.006, 0.0, 1.0))
    rose_mask = np.clip(nos_in * 0.88 + mouth_in * 0.65, 0.0, 1.0)
    R = R * (1.0 - rose_mask) + 0.48 * rose_mask
    G = G * (1.0 - rose_mask) + 0.23 * rose_mask
    B = B * (1.0 - rose_mask) + 0.22 * rose_mask

    # Затемнённые кончики ушек и деликатный румянец внутри чаши ушка
    ear_tip = gauss2(0.384, 0.980, 0.020, 0.020) * 0.60
    R = R * (1.0 - ear_tip) + 0.30 * ear_tip
    G = G * (1.0 - ear_tip) + 0.28 * ear_tip
    B = B * (1.0 - ear_tip) + 0.27 * ear_tip

    ear_cup = gauss2(0.376, 0.942, 0.010, 0.022) * 0.40
    R = R * (1.0 - ear_cup) + 0.72 * ear_cup
    G = G * (1.0 - ear_cup) + 0.52 * ear_cup
    B = B * (1.0 - ear_cup) + 0.48 * ear_cup

    # Мягкая тёплая тень вокруг глазниц
    eye_sh = gauss2(0.412, 0.830, 0.017, 0.016) * 0.30
    R = R * (1.0 - eye_sh) + 0.42 * eye_sh
    G = G * (1.0 - eye_sh) + 0.38 * eye_sh
    B = B * (1.0 - eye_sh) + 0.35 * eye_sh

    # Деликатная мягкая тень под животом
    belly_sh = gauss2(0.02, 0.425, 0.24, 0.052) * 0.16
    R *= (1.0 - belly_sh)
    G *= (1.0 - belly_sh)
    B *= (1.0 - belly_sh)

    # Тёмно-роговые резные копыта в самом низу ног
    hoof_h = Y_SOLE_F + 0.032 + 0.003 * np.sin(tz * 25.0)
    hoof_m = 1.0 - np.clip((ty - (hoof_h - 0.004)) / 0.008, 0.0, 1.0)
    hoof_grain = 0.88 + 0.22 * fbm_2d(tz * 85.0, ty * 18.0)
    R = R * (1.0 - hoof_m) + 0.22 * hoof_grain * hoof_m
    G = G * (1.0 - hoof_m) + 0.20 * hoof_grain * hoof_m
    B = B * (1.0 - hoof_m) + 0.185 * hoof_grain * hoof_m

    rgba = np.stack([np.clip(R, 0, 1), np.clip(G, 0, 1), np.clip(B, 0, 1), np.ones_like(R)], axis=-1).astype(np.float32)
    save_rgba_png(rgba, COAT_PNG, alpha=False)


def bake_hair_strand_texture():
    """Бесшовная по U (периодическая!) шелковистая текстура тонких волнистых прядей натурального конского волоса."""
    W, H = 512, 1024
    jj, ii = np.mgrid[0:H, 0:W]
    u = ii / W
    v = jj / H  # 0 = корень, 1 = кончик

    # 100% периодические по U синусоидальные волокна — ZERO швов при обёртывании сплошной гривы и хвоста!
    ang = u * TAU
    wave = 0.028 * np.sin(v * TAU * 2.3 + ang * 2.0) + 0.012 * np.sin(v * TAU * 4.8 - ang * 3.0)
    uw = ang + wave * TAU * (0.20 + 0.80 * v)

    # Многоуровневая расчёсанная волокнистость (крупные пряди -> средние -> тончайшие волоски!)
    lock_broad = 0.5 + 0.5 * np.sin(uw * 6.0 + 0.65 * np.sin(v * TAU * 1.6 + ang))
    lock_mid   = 0.5 + 0.5 * np.sin(uw * 15.0 - 0.55 * np.sin(v * TAU * 2.8 - ang * 2.0))
    lock_fine  = 0.5 + 0.5 * np.sin(uw * 37.0 + 0.85 * np.sin(v * TAU * 2.1 + uw * 3.0))
    micro_silk = 0.5 + 0.5 * np.sin(uw * 79.0 + 0.40 * np.cos(v * TAU * 3.5))
    # Периодический 2D-шум (свёрнут по cos/sin угла U — гарантированно бесшовный!)
    p_noise = fbm_2d(np.cos(ang) * 2.6 + 5.1, np.sin(ang) * 2.6 + v * 4.2)
    t = 0.24 * lock_broad + 0.24 * lock_mid + 0.22 * lock_fine + 0.14 * micro_silk + 0.16 * p_noise

    # Тёплый шелковистый переход: слегка медовый корень (v -> 0), светлый кремово-льняной шёлк к кончикам!
    root_grad = 0.86 + 0.18 * np.clip(v / 0.35, 0.0, 1.0)
    lum = (0.78 + 0.26 * t) * root_grad

    R = np.clip(0.985 * lum, 0.0, 1.0)
    G = np.clip(0.945 * lum, 0.0, 1.0)
    B = np.clip(0.840 * lum, 0.0, 1.0)
    rgba = np.stack([R, G, B, np.ones_like(R)], axis=-1).astype(np.float32)
    save_rgba_png(rgba, HAIR_PNG, alpha=False)


def bake_saddle_leather_texture():
    S = 512
    jj, ii = np.mgrid[0:S, 0:S]
    u = ii / S
    v = 1.0 - jj / S
    pat = fbm_2d(u * 9.0 + 1.2, v * 9.0 + 3.4)
    q = (u + v) * 8.0
    r = (u - v) * 8.0
    dq = np.abs(q - np.floor(q) - 0.5)
    dr = np.abs(r - np.floor(r) - 0.5)
    seam = np.maximum(np.exp(-((0.5 - dq) / 0.032) ** 2), np.exp(-((0.5 - dr) / 0.032) ** 2))
    puff = np.clip((0.46 - np.maximum(dq, dr)) / 0.35, 0.0, 1.0)
    mul = (0.86 + 0.26 * pat) * (1.0 - 0.34 * seam + 0.08 * puff)
    R = np.clip(0.52 * mul, 0.0, 1.0)
    G = np.clip(0.28 * mul, 0.0, 1.0)
    B = np.clip(0.15 * mul, 0.0, 1.0)
    rgba = np.stack([R, G, B, np.ones_like(R)], axis=-1).astype(np.float32)
    save_rgba_png(rgba, SADDLE_PNG, alpha=False)


bake_coat_texture()
bake_hair_strand_texture()
bake_saddle_leather_texture()


# =============================================================================
# МАТЕРИАЛЫ BLENDER + GLTF (11 чистых материалов, 100% одинаковы в Workbench и WebGL!)
# =============================================================================
def make_pbr_mat(name, color=(0.8, 0.8, 0.8, 1.0), rough=0.5, metal=0.0, img_path=None, double_sided=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = color
    mat.roughness = rough
    mat.metallic = metal
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if img_path and os.path.exists(img_path):
        img = bpy.data.images.load(img_path, check_existing=True)
        img.pack()
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = img
        nt.nodes.active = tex
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


mat_coat     = make_pbr_mat("Horse_Coat",      (0.95, 0.94, 0.90, 1.0), rough=0.42, img_path=COAT_PNG)
mat_hair     = make_pbr_mat("Horse_Hair",      (0.96, 0.92, 0.82, 1.0), rough=0.62, img_path=HAIR_PNG, double_sided=True)
mat_eye_iris = make_pbr_mat("Horse_Eye_Iris",  (0.18, 0.075, 0.025, 1.0), rough=0.04)
mat_eye_pup  = make_pbr_mat("Horse_Eye_Pupil", (0.012, 0.008, 0.008, 1.0), rough=0.02)
mat_eye_gl   = make_pbr_mat("Horse_Eye_Glint", (1.00, 0.99, 0.96, 1.0), rough=0.02)
mat_eyelid   = make_pbr_mat("Horse_Eyelid",    (0.32, 0.27, 0.25, 1.0), rough=0.52)
mat_velvet   = make_pbr_mat("Saddle_Velvet",   (0.38, 0.04, 0.07, 1.0), rough=0.90, double_sided=True)
mat_gold     = make_pbr_mat("Saddle_Trim",     (0.80, 0.63, 0.26, 1.0), rough=0.32, metal=0.60)
mat_saddle   = make_pbr_mat("Saddle_Leather",  (0.50, 0.25, 0.12, 1.0), rough=0.42, img_path=SADDLE_PNG, double_sided=True)
mat_tack     = make_pbr_mat("Tack_Leather",    (0.30, 0.14, 0.07, 1.0), rough=0.44)
mat_brass    = make_pbr_mat("Tack_Brass",      (0.84, 0.68, 0.28, 1.0), rough=0.22, metal=0.90)
mat_rocker   = make_pbr_mat("Rocker_Wood",     (0.16, 0.27, 0.21, 1.0), rough=0.50)

horse_body.data.materials.append(mat_coat)


# =============================================================================
# 3. ЖИВЫЕ АНТИКВАРНЫЕ ЯНТАРНО-КАРИЕ СТЕКЛЯННЫЕ ГЛАЗА И НЕЖНЫЕ ВЕКИ!
# =============================================================================
print("[3/6] Стеклянные глаза и живые миндалевидные веки...")
bm_iris, bm_pup, bm_glint, bm_lid = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()


def add_round_tube_bmesh(bm, pts_b, radius=0.003, rad=7, closed=False):
    pts = list(pts_b) + ([pts_b[0]] if closed else [])
    m = len(pts)
    rings = []
    N = Vector((0, 0, 1))
    for i in range(m):
        p_prev = pts[m - 2 if (closed and i == 0) else max(0, i - 1)]
        p_next = pts[1 if (closed and i == m - 1) else min(m - 1, i + 1)]
        T = (p_next - p_prev).normalized()
        N = N - T * N.dot(T)
        if N.length < 1e-4:
            N = Vector((1, 0, 0))
            N = N - T * N.dot(T)
        N.normalize()
        B = T.cross(N).normalized()
        ring = [bm.verts.new(pts[i] + (B * math.sin(j / rad * TAU) + N * math.cos(j / rad * TAU)) * radius) for j in range(rad)]
        rings.append(ring)
    for i in range(m - 1):
        for j in range(rad):
            jn = (j + 1) % rad
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


for s in (-1, 1):
    # Кроткий, добрый, глубокий тёмно-каштановый стеклянный глаз, мягко утопленный в резную глазницу (как на портрете!)
    eye_surf, eye_n = project_to_body((s * 0.12, 0.831, 0.413), (-s, 0.0, 0.0), offset=-0.0012)
    en_t3 = Vector(to_t3(eye_n)).normalized()
    gaze = (en_t3 + Vector((0.0, 0.01, 0.24))).normalized()
    ec_t3 = Vector(to_t3(eye_surf))
    add_ellipsoid(bm_iris, ec_t3, (0.0112, 0.0112, 0.0112), segs=20, rings=14)
    add_ellipsoid(bm_pup, ec_t3 + gaze * 0.0046, (0.0074, 0.0074, 0.0074), segs=18, rings=12)
    add_ellipsoid(bm_glint, ec_t3 + gaze * 0.0108 + Vector((0.0, 0.0030, 0.0022)), (0.0020, 0.0020, 0.0020), segs=10, rings=6)

    # Миндалевидное спокойное верхнее веко (мягко прикрывает верхнюю четверть радужки — сразу добрый, а не испуганный взгляд!)
    up_lid, lo_lid = [], []
    for k in range(15):
        t = k / 14.0
        a = lerp(0.0, PI, t)
        # Миндалевидный изгиб: сужен к уголкам и чуть прикрывает верхний край глаза
        dy_u = (math.sin(a) ** 0.85) * 0.0086 + 0.0014
        dz_u = math.cos(a) * 0.0128
        # Слегка выдвигаем верхнее веко над глазным яблоком, чтобы оно мягко «козырьком» прикрывало верх глаза
        off_u = 0.0048 * math.sin(a) + 0.0012
        pu, _ = project_to_body((s * 0.12, 0.831 + dy_u, 0.413 + dz_u), (-s, 0.0, 0.0), offset=off_u)
        up_lid.append(pu)
        dy_l = -(math.sin(a) ** 0.90) * 0.0082 - 0.0005
        off_l = 0.0026 * math.sin(a) + 0.0008
        pl, _ = project_to_body((s * 0.12, 0.831 + dy_l, 0.413 + dz_u), (-s, 0.0, 0.0), offset=off_l)
        lo_lid.append(pl)
    add_round_tube_bmesh(bm_lid, up_lid, radius=0.0030, rad=7)
    add_round_tube_bmesh(bm_lid, lo_lid, radius=0.0018, rad=6)

new_mesh_obj("Horse_Eye_Iris", bm_iris, mat_eye_iris)
new_mesh_obj("Horse_Eye_Pupil", bm_pup, mat_eye_pup)
new_mesh_obj("Horse_Eye_Glint", bm_glint, mat_eye_gl)
new_mesh_obj("Horse_Eyelid", bm_lid, mat_eyelid)


# =============================================================================
# 4. ГУСТАЯ СПЛОШНАЯ СКУЛЬПТУРНАЯ ГРИВА БЕЗ «ЁЛОЧКИ» И РЕДКИХ ПРЯДЕЙ, НЕЖНАЯ ЧЁЛКА И ПЫШНЫЙ ХВОСТ!
#    Сначала — единый волнистый шелковистый массив, плавно перетекающий через гребень шеи
#    (0 «колбасы» посередине, 0 редкого пробора, 0 торчащих острых зубьев!),
#    а поверх нижней трети — мягкие летящие кончики!
# =============================================================================
print("[4/6] Создание густой сплошной волнистой гривы, чёлки и скульптурного хвоста...")


def add_tapered_lock(bm, ctrl_t3, norm_t3, width_max=0.036, thick_max=0.0085, steps=20, rad=8, wave_amp=0.004, wave_freq=2.6, phase=0.0, root_min=0.08):
    """Объёмный плавно заострённый S-волнистый локон с текстурой тонких волосков."""
    uv_layer = bm.loops.layers.uv.verify()
    pts = catmull_rom(ctrl_t3, steps)
    norms = catmull_rom(norm_t3, steps)
    T = [(pts[min(steps, i + 1)] - pts[max(0, i - 1)]).normalized() for i in range(steps + 1)]

    rings = []
    for i in range(steps + 1):
        v = i / steps
        t = T[i]
        n = norms[i] - t * norms[i].dot(t)
        if n.length < 1e-5:
            n = Vector((0, 1, 0))
        n.normalize()
        b = t.cross(n).normalized()

        root_env = root_min + (1.0 - root_min) * smooth(0.0, 0.22, v)
        tip_env  = (max(0.018, 1.0 - (v ** 1.55))) ** 0.95
        w = width_max * 0.5 * root_env * tip_env
        th = thick_max * 0.5 * (max(0.12, root_min) + (1.0 - max(0.12, root_min)) * smooth(0.0, 0.22, v)) * ((max(0.018, 1.0 - (v ** 1.40))) ** 0.90)

        sway = wave_amp * math.sin(v * TAU * wave_freq + phase) * smooth(0.12, 0.85, v)
        c_pos = pts[i] + b * sway

        ring = []
        for j in range(rad):
            a = (j / rad) * TAU
            ca, sa = math.cos(a), math.sin(a)
            out_s = ca * (1.0 + 0.14 * math.sin(sa * PI * 2.0)) if ca >= 0 else ca * 0.45
            vp = c_pos + b * (sa * w) + n * (out_s * th)
            ring.append(bm.verts.new(p3(vp.x, vp.y, vp.z)))
        rings.append(ring)

    for i in range(steps):
        v0, v1 = 1.0 - i / steps, 1.0 - (i + 1) / steps
        for j in range(rad):
            jn = (j + 1) % rad
            u0, u1 = j / rad, (j + 1) / rad
            f = bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u0, v1)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u1, v0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


bm_hair = bmesh.new()
uv_hair = bm_hair.loops.layers.uv.verify()

# Находим точную линию верхнего гребня шеи от холки z = 0.160 вплоть до макушки между ушками z = 0.362!
crest_pts = []
for k in range(30):
    f = k / 29.0
    z_q = lerp(0.160, 0.362, f)
    y_q = lerp(0.71, 0.930, f)
    loc, norm = project_to_body((0.0, y_q + 0.22, z_q - 0.12), (0.0, -0.82, 0.57), offset=0.0)
    crest_pts.append((Vector(to_t3(loc)), Vector(to_t3(norm)).normalized()))


def eval_crest(u):
    idx_f = clamp(u, 0.0, 1.0) * (len(crest_pts) - 1)
    i0 = min(len(crest_pts) - 2, int(idx_f))
    frac = idx_f - i0
    p = crest_pts[i0][0].lerp(crest_pts[i0 + 1][0], frac)
    n = crest_pts[i0][1].lerp(crest_pts[i0 + 1][1], frac).normalized()
    return p, n


# 4A. ГУСТАЯ ПЫШНАЯ ШЕЛКОВИСТАЯ ГРИВА НА ВИДИМУЮ ИЗ КОМНАТЫ ЛЕВУЮ (+X) СТОРОНУ!
# Начинается мягко утопленной с правого края гребня (−X), поднимается высокой густой расчёсанной дугой
# и струится пышным многослойным волнистым каскадом по всей левой (+X) стороне шеи (100% на виду в детской!).
MANE_S = 1.0  # +1.0 = левая (обращённая к зрителю в детской!) сторона шеи
mane_nu, mane_nv = 56, 24
mane_out_pos = [[None] * (mane_nu + 1) for _ in range(mane_nv + 1)]
mane_in_pos  = [[None] * (mane_nu + 1) for _ in range(mane_nv + 1)]

for iu in range(mane_nu + 1):
    u = iu / mane_nu
    root_p, root_n = eval_crest(u)
    # Плавный сход у холки (0 прямого обруба!), а на затылке (u -> 1) оставляем полную густоту для плавного перехода в чёлку!
    wither_fade = smooth(0.0, 0.15, u)
    poll_fade   = 0.55 + 0.45 * smooth(1.0, 0.96, u)
    end_env = math.sin(u * PI * 0.90 + 0.10) ** 0.62
    hem_scallop = 1.0 + 0.09 * math.sin(u * TAU * 4.5 + 0.4) + 0.05 * math.cos(u * TAU * 8.0 + 1.5)
    drop_len = lerp(0.045, 0.258, wither_fade * end_env) * hem_scallop
    u_taper = wither_fade * poll_fade

    for iv in range(mane_nv + 1):
        v = iv / mane_nv
        wave_mid = math.sin(v * PI)
        crest_wave = (
            0.0034 * math.sin(u * TAU * 4.5 + 0.9 * math.sin(v * PI * 1.8))
            + 0.0018 * math.sin(u * TAU * 9.0 - v * 3.0 + 0.7)
        ) * wave_mid * u_taper

        if v <= 0.24:
            t_arc = v / 0.24
            # Пышный перекат через весь гребень: от x = -0.012 (слегка справа) -> высоко вверх -> на левую (+X) сторону!
            probe_x = MANE_S * lerp(-0.012 * wither_fade, 0.026 * (0.35 + 0.65 * wither_fade), t_arc ** 1.12)
            probe_y = root_p.y + lerp(-0.006, -0.014 * wither_fade, t_arc)
            probe_z = root_p.z - 0.006 * t_arc * wither_fade
            sb, nb = nearest_on_body((probe_x, probe_y, probe_z), offset=0.0)
            sp = Vector(to_t3(sb))
            sn = Vector(to_t3(nb)).normalized()
            lift_out = (lerp(0.000, 0.020, smooth(0.0, 0.52, t_arc)) + 0.007 * math.sin(t_arc * PI)) * u_taper
            po = sp + Vector((MANE_S * 0.007 * t_arc * u_taper, 0.013 * math.sin(t_arc * PI) * u_taper, 0.0)) + sn * (lift_out + crest_wave * 0.55)
            pi = sp - sn * (0.004 * (1.0 - t_arc)) + sn * (0.001 * t_arc)
        else:
            t_drape = (v - 0.24) / 0.76
            raw_y = root_p.y - 0.014 * wither_fade - drop_len * (t_drape ** 1.04)
            z_sway = 0.006 * math.sin(t_drape * PI * 2.0 + u * 6.5) * smooth(0.0, 0.6, t_drape)
            raw_z = max(0.146, root_p.z - 0.006 - 0.044 * (t_drape ** 1.12) * wither_fade + z_sway)
            raw_x = MANE_S * lerp(0.026 * (0.35 + 0.65 * wither_fade), 0.114, t_drape ** 0.70)
            sb, nb = nearest_on_body((raw_x, raw_y, raw_z), offset=0.0)
            sp = Vector(to_t3(sb))
            sn = Vector(to_t3(nb)).normalized()
            if sn.x * MANE_S < 0.25:
                sn = Vector((MANE_S * 0.90, 0.34, -0.18)).normalized()
            # Богатый пышный объём (до 24 мм толщины!) с нежным истончением к воздушным кончикам
            thick_env = (1.0 - (t_drape ** 1.60)) * u_taper
            float_off = 0.004 + 0.012 * (t_drape ** 1.55) * wither_fade
            po = sp + sn * (float_off + 0.023 * thick_env + crest_wave)
            pi = sp + sn * (float_off + 0.0015 * thick_env)

        mane_out_pos[iv][iu] = p3(po.x, po.y, po.z)
        mane_in_pos[iv][iu]  = p3(pi.x, pi.y, pi.z)

# 4 прохода мягкого сглаживания сетки гривы -> идеально шёлковые текучие волны!
for grid in (mane_out_pos, mane_in_pos):
    for _ in range(4):
        nxt = [[grid[iv][iu].copy() for iu in range(mane_nu + 1)] for iv in range(mane_nv + 1)]
        for iv in range(1, mane_nv):
            for iu in range(1, mane_nu):
                nxt[iv][iu] = (
                    grid[iv][iu] * 4.0
                    + grid[iv - 1][iu] + grid[iv + 1][iu]
                    + grid[iv][iu - 1] + grid[iv][iu + 1]
                ) / 8.0
        for iv in range(1, mane_nv):
            for iu in range(1, mane_nu):
                grid[iv][iu] = nxt[iv][iu]

mane_vo = [[bm_hair.verts.new(mane_out_pos[iv][iu]) for iu in range(mane_nu + 1)] for iv in range(mane_nv + 1)]
mane_vi = [[bm_hair.verts.new(mane_in_pos[iv][iu])  for iu in range(mane_nu + 1)] for iv in range(mane_nv + 1)]

for iv in range(mane_nv):
    v0, v1 = 1.0 - iv / mane_nv, 1.0 - (iv + 1) / mane_nv
    for iu in range(mane_nu):
        u0, u1 = (iu / mane_nu) * 3.8, ((iu + 1) / mane_nu) * 3.8
        fo = bm_hair.faces.new((mane_vo[iv][iu], mane_vo[iv][iu + 1], mane_vo[iv + 1][iu + 1], mane_vo[iv + 1][iu]))
        fo.loops[0][uv_hair].uv = (u0, v0)
        fo.loops[1][uv_hair].uv = (u1, v0)
        fo.loops[2][uv_hair].uv = (u1, v1)
        fo.loops[3][uv_hair].uv = (u0, v1)
        fi = bm_hair.faces.new((mane_vi[iv][iu], mane_vi[iv + 1][iu], mane_vi[iv + 1][iu + 1], mane_vi[iv][iu + 1]))
        fi.loops[0][uv_hair].uv = (u0, v0)
        fi.loops[1][uv_hair].uv = (u0, v1)
        fi.loops[2][uv_hair].uv = (u1, v1)
        fi.loops[3][uv_hair].uv = (u1, v0)
for iu in range(mane_nu):
    bm_hair.faces.new((mane_vo[0][iu], mane_vi[0][iu], mane_vi[0][iu + 1], mane_vo[0][iu + 1]))
    bm_hair.faces.new((mane_vo[-1][iu], mane_vo[-1][iu + 1], mane_vi[-1][iu + 1], mane_vi[-1][iu]))
for iv in range(mane_nv):
    bm_hair.faces.new((mane_vo[iv][0], mane_vo[iv + 1][0], mane_vi[iv + 1][0], mane_vi[iv][0]))
    bm_hair.faces.new((mane_vo[iv][-1], mane_vi[iv][-1], mane_vi[iv + 1][-1], mane_vo[iv + 1][-1]))

# 4A-bis. 20 пышных шёлковых S-волнистых прядей в 2 яруса поверх нижней половины левой (+X) гривы!
# (корни утоплены глубоко внутри сплошного массива -> сверху идеально густой гладкий поток, снизу роскошная живая бахрома!)
for tier in range(2):
    n_ov = 12 if tier == 0 else 8
    for i in range(n_ov):
        u = lerp(0.10, 0.94, i / (n_ov - 1))
        iu_f = u * mane_nu
        iu0 = min(mane_nu - 1, int(iu_f))
        du = iu_f - iu0
        ctrl, norms = [], []
        extra_drop = lerp(0.014, 0.040, ((i * 5 + tier * 2 + 1) % 4) / 3.0)
        v_start = 0.36 if tier == 0 else 0.48
        for k in range(9):
            t = k / 8.0
            v_s = lerp(v_start, 1.0, min(1.0, t * 1.05))
            iv_f = v_s * mane_nv
            iv0 = min(mane_nv - 1, int(iv_f))
            dv = iv_f - iv0
            p00, p10 = mane_out_pos[iv0][iu0], mane_out_pos[iv0][iu0 + 1]
            p01, p11 = mane_out_pos[iv0 + 1][iu0], mane_out_pos[iv0 + 1][iu0 + 1]
            pb = p00.lerp(p10, du).lerp(p01.lerp(p11, du), dv)
            pt = Vector(to_t3(pb))
            sn = Vector((MANE_S * 0.88, 0.36, -0.22)).normalized()
            lift = lerp(-0.008, 0.0055 + 0.004 * tier, smooth(0.0, 0.62, t)) + 0.003 * (t ** 2.0)
            pt = pt + sn * lift + Vector((0.0, -extra_drop * (t ** 2.1), -0.007 * (t ** 2.0)))
            ctrl.append(pt)
            norms.append(sn)
        add_tapered_lock(
            bm_hair, ctrl, norms,
            width_max=0.036 if tier == 0 else 0.028,
            thick_max=0.0095 if tier == 0 else 0.0075,
            steps=18, rad=8,
            wave_amp=0.0055 if tier == 1 else 0.0042,
            wave_freq=2.0, phase=i * 1.1 + tier * 1.7,
        )

# 4B. СПЛОШНАЯ ПЫШНАЯ ЧЁЛКА ОТ САМОГО ЗАТЫЛКА МЕЖДУ УШКАМИ (0 ЛЫСИНЫ НА ЛБУ!)
# Начинается прямо в макушке между ушками (z=0.348, y=0.916 — бесшовно перетекает из верхнего края гривы!),
# плотно накрывает лоб, перешагивает ПОВЕРХ затылочного ремня и налобника, и струится между глазами (глаза 100% открыты!)
fl_nu, fl_nv = 14, 16
fl_out = [[None] * (fl_nu + 1) for _ in range(fl_nv + 1)]
fl_in  = [[None] * (fl_nu + 1) for _ in range(fl_nv + 1)]
for iu in range(fl_nu + 1):
    fu = (iu / fl_nu) * 2.0 - 1.0  # -1..+1 поперёк лба между ушек
    edge_t = math.cos(fu * PI * 0.5)  # 0 на боковых краях, 1 в центре
    fl_len = lerp(0.088, 0.145, edge_t ** 0.75) * (1.0 + 0.07 * math.sin(fu * PI * 3.0))
    for iv in range(fl_nv + 1):
        fv = iv / fl_nv
        # От самой макушки между ушками (z=0.346, y=0.916) -> вперёд через лоб -> вниз между глазами!
        # Мягкий наклон чёлки чуть в сторону основной гривы (+X), НЕ касаясь ни одного глаза (|x| <= 0.024)!
        w_half = lerp(0.024, 0.019, fv ** 0.8) * (1.0 - 0.75 * (fv ** 2.4))
        rx = fu * w_half + 0.006 * (fv ** 1.3)
        if fv <= 0.28:
            # Верхняя дуга прямо на макушке между ушками (перекрывает весь затылок и верх лба -> 0 лысины!)
            t_top = fv / 0.28
            ry_p = lerp(0.918, 0.890, t_top)
            rz_p = lerp(0.348, 0.398, t_top)
            sb, nb = project_to_body((rx, ry_p + 0.09, rz_p + 0.09), (0.0, -0.70, -0.71), offset=0.0)
        else:
            t_dn = (fv - 0.28) / 0.72
            ry_p = lerp(0.890, 0.890 - fl_len * 0.82, t_dn)
            sb, nb = project_to_body((rx, ry_p + 0.045, 0.56), (0.0, -0.34, -0.94), offset=0.0)
        sp = Vector(to_t3(sb))
        sn = Vector(to_t3(nb)).normalized()
        # Деликатно облегаем лоб, мягко перешагивая поверх затылочного ремня и налобника (0 «козырька» в профиль и 0 лысины!)
        strap_clear = 0.0058 * math.exp(-((sp.y - 0.864) / 0.024) ** 2) + 0.0046 * math.exp(-((sp.y - 0.896) / 0.022) ** 2)
        fl_wave = 0.0018 * math.sin(fu * PI * 3.5 + fv * 4.0) * math.sin(fv * PI) * edge_t
        thick_fl = (0.0085 * edge_t + 0.0025) * (1.0 - 0.82 * (fv ** 1.7)) * smooth(0.0, 0.14, fv)
        base_lift = 0.0022 + strap_clear + 0.0015 * (fv ** 1.8)
        po = sp + sn * (base_lift + thick_fl + fl_wave)
        pi = sp + sn * (base_lift * 0.55)
        fl_out[iv][iu] = p3(po.x, po.y, po.z)
        fl_in[iv][iu]  = p3(pi.x, pi.y, pi.z)

fl_vo = [[bm_hair.verts.new(fl_out[iv][iu]) for iu in range(fl_nu + 1)] for iv in range(fl_nv + 1)]
fl_vi = [[bm_hair.verts.new(fl_in[iv][iu])  for iu in range(fl_nu + 1)] for iv in range(fl_nv + 1)]
for iv in range(fl_nv):
    v0, v1 = 1.0 - iv / fl_nv, 1.0 - (iv + 1) / fl_nv
    for iu in range(fl_nu):
        u0, u1 = (iu / fl_nu) * 1.4, ((iu + 1) / fl_nu) * 1.4
        fo = bm_hair.faces.new((fl_vo[iv][iu], fl_vo[iv + 1][iu], fl_vo[iv + 1][iu + 1], fl_vo[iv][iu + 1]))
        fo.loops[0][uv_hair].uv = (u0, v0)
        fo.loops[1][uv_hair].uv = (u0, v1)
        fo.loops[2][uv_hair].uv = (u1, v1)
        fo.loops[3][uv_hair].uv = (u1, v0)
        fi = bm_hair.faces.new((fl_vi[iv][iu], fl_vi[iv][iu + 1], fl_vi[iv + 1][iu + 1], fl_vi[iv + 1][iu]))
        fi.loops[0][uv_hair].uv = (u0, v0)
        fi.loops[1][uv_hair].uv = (u1, v0)
        fi.loops[2][uv_hair].uv = (u1, v1)
        fi.loops[3][uv_hair].uv = (u0, v1)
for iu in range(fl_nu):
    bm_hair.faces.new((fl_vo[0][iu], fl_vo[0][iu + 1], fl_vi[0][iu + 1], fl_vi[0][iu]))
    bm_hair.faces.new((fl_vo[-1][iu], fl_vi[-1][iu], fl_vi[-1][iu + 1], fl_vo[-1][iu + 1]))
for iv in range(fl_nv):
    bm_hair.faces.new((fl_vo[iv][0], fl_vi[iv][0], fl_vi[iv + 1][0], fl_vo[iv + 1][0]))
    bm_hair.faces.new((fl_vo[iv][-1], fl_vo[iv + 1][-1], fl_vi[iv + 1][-1], fl_vi[iv][-1]))

# 6 мягких воздушных локонов поверх нижней части чёлки (выходят из сплошной шапочки, оживляют кончики между глаз!)
for idx_fl, (fu0, extra_l, wd, th) in enumerate((
    (-0.55, 0.014, 0.020, 0.0062),
    (-0.22, 0.024, 0.024, 0.0072),
    ( 0.05, 0.028, 0.026, 0.0078),
    ( 0.30, 0.022, 0.022, 0.0068),
    ( 0.62, 0.012, 0.018, 0.0056),
    (-0.08, 0.018, 0.020, 0.0064),
)):
    iu_f = ((fu0 + 1.0) * 0.5) * fl_nu
    iu0 = min(fl_nu - 1, max(0, int(iu_f)))
    du = iu_f - iu0
    ctrl, norms = [], []
    for k in range(8):
        t = k / 7.0
        fv_s = lerp(0.18, 1.0, t)
        iv_f = fv_s * fl_nv
        iv0 = min(fl_nv - 1, int(iv_f))
        dv = iv_f - iv0
        p00, p10 = fl_out[iv0][iu0], fl_out[iv0][iu0 + 1]
        p01, p11 = fl_out[iv0 + 1][iu0], fl_out[iv0 + 1][iu0 + 1]
        pt = Vector(to_t3(p00.lerp(p10, du).lerp(p01.lerp(p11, du), dv)))
        sn = Vector((fu0 * 0.25, 0.35, 0.90)).normalized()
        pt = pt + sn * lerp(-0.002, 0.0045, math.sin(t * PI * 0.85)) + Vector((0.003 * (t ** 1.6), -extra_l * (t ** 2.0), extra_l * 0.35 * (t ** 2.0)))
        ctrl.append(pt)
        norms.append(sn)
    add_tapered_lock(bm_hair, ctrl, norms, width_max=wd, thick_max=th, steps=15, rad=8, wave_amp=0.0022, wave_freq=1.8, phase=idx_fl, root_min=0.35)

# 4C. ЕДИНЫЙ СКУЛЬПТУРНЫЙ ВОДОПАД-ХВОСТ (ИЗЯЩНАЯ УЗКАЯ РЕПИЦА ИЗ-ПОД ПЕТЛИ ПОДХВОСТНИКА ->
#     ПЛАВНОЕ РАСКРЫТИЕ ПЫШНОЙ ВОЛНЫ ВНИЗ -> МЯГКИЕ ШЁЛКОВЫЕ КОНЧИКИ БЕЗ «ЛОПАТЫ» НАВЕРХУ!)
tail_axis_t3 = [
    Vector((0.0, 0.586, -0.242)),  # глубоко и чисто в скате крупа
    Vector((0.0, 0.594, -0.285)),  # узкая точёная репица прямо внутри петли подхвостника!
    Vector((0.0, 0.576, -0.340)),  # плавная дуга репицы
    Vector((0.0, 0.495, -0.386)),  # свободное падение и мягкое расширение волны
    Vector((0.0, 0.388, -0.408)),  # пышная шелковистая середина
    Vector((0.0, 0.268, -0.414)),  # изящный заострённый шёлковый кончик НАД скакательным суставом!
]
tail_c = catmull_rom(tail_axis_t3, 30)
tail_T = [(tail_c[min(30, i + 1)] - tail_c[max(0, i - 1)]).normalized() for i in range(31)]

t_rad = 32
t_steps = len(tail_c) - 1
t_rings = []
N_cur = Vector((0.0, 0.0, -1.0))
for i in range(t_steps + 1):
    f = i / t_steps
    T_i = tail_T[i]
    N_cur = N_cur - T_i * N_cur.dot(T_i)
    if N_cur.length < 1e-4:
        N_cur = Vector((0.0, 1.0, 0.0))
    N_cur.normalize()
    B_i = T_i.cross(N_cur).normalized()

    # Узкая круглая репица до f=0.22 (r=0.015..0.023 — 0 широкой «лопаты» сверху!), затем плавное раскрытие к середине!
    dock_to_mid = smooth(0.14, 0.52, f)
    tip_taper   = (max(0.025, 1.0 - (max(0.0, (f - 0.44) / 0.56) ** 1.60))) ** 0.88
    rx_base = lerp(0.015, 0.044, dock_to_mid) * tip_taper
    rz_base = lerp(0.015, 0.036, dock_to_mid) * tip_taper
    sway_x = 0.005 * math.sin(f * TAU * 1.15) * smooth(0.25, 0.85, f)
    c_i = tail_c[i] + Vector((sway_x, 0.0, 0.0))

    ring = []
    for j in range(t_rad):
        ang = (j / t_rad) * TAU
        ca, sa = math.cos(ang), math.sin(ang)
        wave_env = smooth(0.18, 0.50, f) * smooth(1.0, 0.82, f)
        lobe = (
            1.0
            + 0.095 * math.sin(ang * 5.0 + 0.8 * math.sin(f * PI * 2.0)) * wave_env
            + 0.045 * math.sin(ang * 10.0 - f * 3.2 + 0.5) * wave_env
        )
        y_feather = -0.024 * (f ** 2.8) * (0.5 + 0.5 * math.sin(ang * 4.0 + 0.7))
        pt = c_i + B_i * (sa * rx_base * lobe) + N_cur * (ca * rz_base * lobe) + Vector((0.0, y_feather, 0.0))
        ring.append(bm_hair.verts.new(p3(pt.x, pt.y, pt.z)))
    t_rings.append(ring)

for i in range(t_steps):
    v0, v1 = 1.0 - i / t_steps, 1.0 - (i + 1) / t_steps
    for j in range(t_rad):
        jn = (j + 1) % t_rad
        u0, u1 = (j / t_rad) * 2.0, ((j + 1) / t_rad) * 2.0
        f = bm_hair.faces.new((t_rings[i][j], t_rings[i + 1][j], t_rings[i + 1][jn], t_rings[i][jn]))
        f.loops[0][uv_hair].uv = (u0, v0)
        f.loops[1][uv_hair].uv = (u0, v1)
        f.loops[2][uv_hair].uv = (u1, v1)
        f.loops[3][uv_hair].uv = (u1, v0)

# 10 мягких шёлковых прядей ТОЛЬКО в нижней половине (корни глубоко спрятаны внутри массива -> 0 видимых ступенек сзади!)
for i in range(10):
    ang = (i / 10.0) * TAU + 0.25
    ca, sa = math.cos(ang), math.sin(ang)
    ctrl, norms = [], []
    end_drop = lerp(-0.008, 0.024, (i * 3 % 4) / 3.0)
    for k in range(8):
        t = k / 7.0
        f_s = lerp(0.42, 1.0, t)
        ti = min(len(tail_c) - 1, int(f_s * (len(tail_c) - 1)))
        base_p = tail_c[ti]
        rad_dir = Vector((sa, ca * 0.35, -ca * 0.92)).normalized()
        # В корне t=0 утоплена до 0.004 м (глубоко внутри хвоста!) и мягко расходится лишь в самой нижней трети!
        r_hull = lerp(0.004, 0.032, smooth(0.0, 0.55, t)) * (1.0 - 0.58 * (t ** 1.8))
        p = base_p + rad_dir * r_hull + Vector((0.0, -end_drop * (t ** 2.0), -0.004 * (t ** 1.8)))
        ctrl.append(p)
        norms.append(rad_dir)
    add_tapered_lock(
        bm_hair, ctrl, norms,
        width_max=0.026, thick_max=0.0075, steps=16, rad=8,
        wave_amp=0.0032, wave_freq=1.8, phase=i * 0.9,
    )

bmesh.ops.recalc_face_normals(bm_hair, faces=bm_hair.faces)
new_mesh_obj("Horse_Hair", bm_hair, mat_hair)


# =============================================================================
# 5. АНТИКВАРНАЯ УПРЯЖЬ (БЕЗУПРЕЧНАЯ ПОСАДКА БЕЗ ЕДИНОГО КЛИППИНГА И ВЫЛЕТА!)
# =============================================================================
print("[5/6] Создание бархатной попоны, стёганого седла, подпруги, уздечки и сбруи...")


def add_flat_strap_bmesh(bm, pts_b, norms_b, width=0.010, thick=0.003, closed=False):
    pts = list(pts_b) + ([pts_b[0]] if closed else [])
    nrms = list(norms_b) + ([norms_b[0]] if closed else [])
    m = len(pts)
    hw, ht = width * 0.5, thick * 0.5
    prof = [
        ( hw * 0.82,  ht), ( hw,  ht * 0.4), ( hw, -ht * 0.4), ( hw * 0.82, -ht),
        (-hw * 0.82, -ht), (-hw, -ht * 0.4), (-hw,  ht * 0.4), (-hw * 0.82,  ht),
    ]
    rad = len(prof)
    rings = []
    for i in range(m):
        p_prev = pts[m - 2 if (closed and i == 0) else max(0, i - 1)]
        p_next = pts[1 if (closed and i == m - 1) else min(m - 1, i + 1)]
        T = (p_next - p_prev).normalized()
        N = nrms[i] - T * nrms[i].dot(T)
        if N.length < 1e-5:
            N = Vector((0, 0, 1))
        N.normalize()
        B = T.cross(N).normalized()
        rings.append([bm.verts.new(pts[i] + B * bw + N * nt) for (bw, nt) in prof])
    for i in range(m - 1):
        for j in range(rad):
            jn = (j + 1) % rad
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def add_brass_ring(bm, center_b, normal_b, major_r, minor_r=0.0024, segs=18, rad=7):
    n = normal_b.normalized()
    ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    u = n.cross(ref).normalized()
    v = n.cross(u).normalized()
    pts = [center_b + (u * math.cos(i / segs * TAU) + v * math.sin(i / segs * TAU)) * major_r for i in range(segs)]
    add_round_tube_bmesh(bm, pts, radius=minor_r, rad=rad, closed=True)


# 5A. ГРАНАТОВАЯ БАРХАТНАЯ ПОПОНА (безупречный гладкий крой с заострённым задним уголком — 0 ступенек на нижнем крае!)
def shabraque_surface(u_lr, w_fb, extra_off=0.0):
    au = abs(u_lr)
    z_back  = -0.146 - 0.032 * (au ** 1.65)
    z_front =  0.114 - 0.018 * (au ** 2.1)
    zz = lerp(z_back, z_front, (w_fb + 1.0) * 0.5)
    ang = u_lr * 1.84
    c_y = 0.562
    ray_d = (math.sin(ang), math.cos(ang), 0.0)
    outer_o = (ray_d[0] * 0.35, c_y + ray_d[1] * 0.35, zz)
    loc, norm = project_to_body(outer_o, (-ray_d[0], -ray_d[1], 0.0), offset=0.0055 + extra_off)
    hang = smooth(0.60, 1.0, au)
    loc.x += math.copysign(0.005 * hang * hang, u_lr)
    loc.z -= 0.004 * hang * hang
    return loc, norm


bm_velvet = bmesh.new()
blk_nu, blk_nv = 28, 22
# Строим базовую сетку точек и сглаживаем её 2 проходами вдоль сетки, чтобы кант и бархат ложились идеально плавно!
grid_base = [[shabraque_surface((iu / blk_nu) * 2.0 - 1.0, (iv / blk_nv) * 2.0 - 1.0, 0.0) for iu in range(blk_nu + 1)] for iv in range(blk_nv + 1)]
pos_g = [[grid_base[iv][iu][0].copy() for iu in range(blk_nu + 1)] for iv in range(blk_nv + 1)]
nrm_g = [[grid_base[iv][iu][1].copy() for iu in range(blk_nu + 1)] for iv in range(blk_nv + 1)]
for _ in range(3):
    new_p = [[pos_g[iv][iu].copy() for iu in range(blk_nu + 1)] for iv in range(blk_nv + 1)]
    for iv in range(blk_nv + 1):
        for iu in range(blk_nu + 1):
            # Мягкое сглаживание вдоль границы и внутри — мгновенно убирает любую микроступеньку на бедре!
            acc = pos_g[iv][iu] * 2.0
            cnt = 2.0
            if iv > 0: acc += pos_g[iv - 1][iu]; cnt += 1.0
            if iv < blk_nv: acc += pos_g[iv + 1][iu]; cnt += 1.0
            if iu > 0: acc += pos_g[iv][iu - 1]; cnt += 1.0
            if iu < blk_nu: acc += pos_g[iv][iu + 1]; cnt += 1.0
            cand = acc / cnt
            # Гарантируем, что сглаженная точка никогда не утонет внутрь тела!
            loc_n, n_n, _, _ = bvh_body.find_nearest(cand)
            if (cand - loc_n).dot(n_n) < 0.0045:
                cand = loc_n + n_n * 0.0045
            new_p[iv][iu] = cand
    pos_g = new_p


def eval_smooth_shab(u_lr, w_fb, extra_off=0.0):
    fu = clamp((u_lr + 1.0) * 0.5, 0.0, 1.0) * blk_nu
    fv = clamp((w_fb + 1.0) * 0.5, 0.0, 1.0) * blk_nv
    iu0 = min(blk_nu - 1, int(fu))
    iv0 = min(blk_nv - 1, int(fv))
    du, dv = fu - iu0, fv - iv0
    p00, p10 = pos_g[iv0][iu0], pos_g[iv0][iu0 + 1]
    p01, p11 = pos_g[iv0 + 1][iu0], pos_g[iv0 + 1][iu0 + 1]
    p = p00.lerp(p10, du).lerp(p01.lerp(p11, du), dv)
    n00, n10 = nrm_g[iv0][iu0], nrm_g[iv0][iu0 + 1]
    n01, n11 = nrm_g[iv0 + 1][iu0], nrm_g[iv0 + 1][iu0 + 1]
    n = n00.lerp(n10, du).lerp(n01.lerp(n11, du), dv).normalized()
    return p + n * extra_off, n


blk_out, blk_in = [], []
for iv in range(blk_nv + 1):
    row_o, row_i = [], []
    for iu in range(blk_nu + 1):
        po = pos_g[iv][iu] + nrm_g[iv][iu] * 0.0042
        pi = pos_g[iv][iu]
        row_o.append(bm_velvet.verts.new(po))
        row_i.append(bm_velvet.verts.new(pi))
    blk_out.append(row_o)
    blk_in.append(row_i)

for iv in range(blk_nv):
    for iu in range(blk_nu):
        bm_velvet.faces.new((blk_out[iv][iu], blk_out[iv][iu + 1], blk_out[iv + 1][iu + 1], blk_out[iv + 1][iu]))
        bm_velvet.faces.new((blk_in[iv][iu], blk_in[iv + 1][iu], blk_in[iv + 1][iu + 1], blk_in[iv][iu + 1]))
for iu in range(blk_nu):
    bm_velvet.faces.new((blk_out[0][iu], blk_in[0][iu], blk_in[0][iu + 1], blk_out[0][iu + 1]))
    bm_velvet.faces.new((blk_out[-1][iu + 1], blk_in[-1][iu + 1], blk_in[-1][iu], blk_out[-1][iu]))
for iv in range(blk_nv):
    bm_velvet.faces.new((blk_out[iv + 1][0], blk_in[iv + 1][0], blk_in[iv][0], blk_out[iv][0]))
    bm_velvet.faces.new((blk_out[iv][-1], blk_in[iv][-1], blk_in[iv + 1][-1], blk_out[iv + 1][-1]))
bmesh.ops.recalc_face_normals(bm_velvet, faces=bm_velvet.faces)
new_mesh_obj("Saddle_Velvet", bm_velvet, mat_velvet)

# 5B. ДВОЙНОЙ ЗОЛОТОЙ ГАЛУН ПО ГЛАДКОМУ КРАЮ ПОПОНЫ (идеально ровная линия без единого излома!)
bm_gold = bmesh.new()
for inset, r_cord, off_g in ((0.985, 0.0036, 0.0068), (0.918, 0.0018, 0.0064)):
    pts_g = []
    N_g = 96
    for k in range(N_g):
        seg = (k / N_g) * 4.0
        if seg < 1.0:
            eu, ev = lerp(-inset, inset, seg), -inset
        elif seg < 2.0:
            eu, ev = inset, lerp(-inset, inset, seg - 1.0)
        elif seg < 3.0:
            eu, ev = lerp(inset, -inset, seg - 2.0), inset
        else:
            eu, ev = -inset, lerp(inset, -inset, seg - 3.0)
        pg, _ = eval_smooth_shab(eu, ev, off_g)
        pts_g.append(pg)
    add_round_tube_bmesh(bm_gold, pts_g, radius=r_cord, rad=6, closed=True)

# 5C. СТЁГАНОЕ КОНЬЯЧНОЕ СЕДЛО С ОКРУГЛЫМИ КРЫЛЬЯМИ И РОМБОВИДНОЙ ПРОСТЁЖКОЙ
bm_saddle = bmesh.new()
uv_sad = bm_saddle.loops.layers.uv.verify()


def saddle_edge_uw(ang):
    ca, sa = math.cos(ang), math.sin(ang)
    n = 2.45
    rsq = 1.0 / ((abs(ca) ** n + abs(sa) ** n) ** (1.0 / n))
    u_e = ca * rsq * 0.68
    knee_fwd = 0.14 * (abs(ca) ** 2.0) * (0.45 + 0.55 * max(0.0, sa))
    w_e = sa * rsq * (0.60 if sa >= 0 else 0.64) + knee_fwd
    return u_e, w_e


def saddle_point(ang, rad, top=True):
    u_e, w_e = saddle_edge_uw(ang)
    u, w = u_e * rad, w_e * rad
    p, n = shabraque_surface(u, w, 0.021 if top else 0.016)
    seat = smooth(0.48, 0.12, abs(u))
    wn = clamp(w / 0.64, -1.0, 1.0)
    cantle = 0.032 * (max(0.0, -wn) ** 2.1) * seat * smooth(0.22, 0.92, rad)
    pommel = 0.024 * (max(0.0,  wn) ** 2.1) * seat * smooth(0.22, 0.92, rad)
    if top:
        pad = 0.009 * (1.0 - rad * rad * 0.6) * seat
        knee_roll = 0.0075 * math.exp(-((abs(u) - 0.44) / 0.14) ** 2) * math.exp(-((w - 0.25) / 0.20) ** 2) * smooth(1.0, 0.72, rad)
        p = p + n * (pad + knee_roll + 0.003 * math.sin(rad * PI))
        p.z += cantle + pommel
    else:
        p.z += (cantle + pommel) * (0.60 + 0.40 * smooth(0.50, 1.0, rad))
    return p, n


s_na, s_nr = 44, 10
sad_top, sad_bot = [], []
for ir in range(s_nr + 1):
    rad = ir / s_nr
    rt, rb = [], []
    for ia in range(s_na):
        ang = (ia / s_na) * TAU
        pt, _ = saddle_point(ang, rad, True)
        pb, _ = saddle_point(ang, rad, False)
        rt.append(bm_saddle.verts.new(pt))
        rb.append(bm_saddle.verts.new(pb))
    sad_top.append(rt)
    sad_bot.append(rb)

for ir in range(s_nr):
    r0, r1 = ir / s_nr, (ir + 1) / s_nr
    for ia in range(s_na):
        ian = (ia + 1) % s_na
        a0, a1 = (ia / s_na) * TAU, ((ia + 1) / s_na) * TAU
        ft = bm_saddle.faces.new((sad_top[ir][ia], sad_top[ir + 1][ia], sad_top[ir + 1][ian], sad_top[ir][ian]))
        ft.loops[0][uv_sad].uv = (0.5 + 0.48 * r0 * math.cos(a0), 0.5 + 0.48 * r0 * math.sin(a0))
        ft.loops[1][uv_sad].uv = (0.5 + 0.48 * r1 * math.cos(a0), 0.5 + 0.48 * r1 * math.sin(a0))
        ft.loops[2][uv_sad].uv = (0.5 + 0.48 * r1 * math.cos(a1), 0.5 + 0.48 * r1 * math.sin(a1))
        ft.loops[3][uv_sad].uv = (0.5 + 0.48 * r0 * math.cos(a1), 0.5 + 0.48 * r0 * math.sin(a1))
        fb = bm_saddle.faces.new((sad_bot[ir][ia], sad_bot[ir][ian], sad_bot[ir + 1][ian], sad_bot[ir + 1][ia]))
        for lp in fb.loops:
            lp[uv_sad].uv = (0.1, 0.1)

welt_pts = [saddle_point((ia / s_na) * TAU, 1.0, True)[0].lerp(saddle_point((ia / s_na) * TAU, 1.0, False)[0], 0.45) for ia in range(s_na)]
add_round_tube_bmesh(bm_saddle, welt_pts, radius=0.0052, rad=7, closed=True)
bmesh.ops.recalc_face_normals(bm_saddle, faces=bm_saddle.faces)
new_mesh_obj("Saddle_Leather", bm_saddle, mat_saddle)

# 5D. КОЖАНАЯ СБРУЯ: подпруга, путлища, подхвостник, Y-нагрудник, чистая уздечка с трензелем и поводья!
bm_tack = bmesh.new()
bm_brass = bmesh.new()

for i in range(-4, 5):
    ang = -PI * 0.5 + (i / 4.0) * 0.68
    sp, sn = saddle_point(ang, 0.88, True)
    add_ellipsoid(bm_brass, to_t3(sp + sn * 0.0018), (0.0032, 0.0032, 0.0032), segs=10, rings=6)

# Плоская кожаная подпруга вокруг туловища (проходит строго поверх попоны и под животом!)
girth_pts, girth_n = [], []
for k in range(44):
    a = (k / 44.0) * TAU - PI
    z_g = 0.025
    ray_d = (math.sin(a), math.cos(a), 0.0)
    out_o = (ray_d[0] * 0.35, 0.555 + ray_d[1] * 0.35, z_g)
    on_blk = 1.0 - smooth(1.88, 2.15, abs(a))
    off = lerp(0.005, 0.014, on_blk)
    loc, n = project_to_body(out_o, (-ray_d[0], -ray_d[1], 0.0), offset=off)
    girth_pts.append(loc)
    girth_n.append(n)
add_flat_strap_bmesh(bm_tack, girth_pts, girth_n, width=0.017, thick=0.0034, closed=True)

# Путлища, латунные пряжки подпруги и цельные антикварные D-стремена (без щели у площадки!)
for s in (-1, 1):
    # Аккуратная латунная пряжка на подпруге под крылом седла
    gb_p, gb_n = project_to_body((s * 0.35, 0.505, 0.025), (-s, 0.0, 0.0), offset=0.017)
    add_brass_ring(bm_brass, gb_p, gb_n, major_r=0.0095, minor_r=0.0022, segs=12, rad=5)

    ang_sk = 0.05 if s > 0 else PI - 0.05
    p0, n0 = saddle_point(ang_sk, 0.56, True)
    p1, _ = saddle_point(ang_sk, 0.85, True)
    p2, _ = saddle_point(ang_sk, 1.00, True)
    u_e, w_e = saddle_edge_uw(ang_sk)
    p3_b, _ = eval_smooth_shab(s * 0.86, w_e, 0.015)
    p4_b, _ = eval_smooth_shab(s * 0.99, w_e, 0.013)
    xh, yh = p4_b.x + s * 0.005, p4_b.y
    p5_b = Vector((xh, yh, 0.378))
    crv_st = catmull_rom([p0 + n0 * 0.003, p1 + n0 * 0.004, p2 + n0 * 0.006, p3_b, p4_b, p5_b], 18)
    add_flat_strap_bmesh(bm_tack, crv_st, [Vector((s, 0.0, 0.12)).normalized()] * len(crv_st), width=0.014, thick=0.0032)

    # Цельная замкнутая D-дуга стремени, наглухо впаянная в плоскую подножку!
    st_bot_z = 0.338
    st_arch = [
        Vector((xh, yh + 0.022, st_bot_z)),
        *[Vector((xh, yh + math.cos(a) * 0.022, st_bot_z + 0.008 + math.sin(a) * 0.032)) for a in [lerp(0.0, PI, k / 16) for k in range(17)]],
        Vector((xh, yh - 0.022, st_bot_z)),
    ]
    add_round_tube_bmesh(bm_brass, st_arch, radius=0.0028, rad=6, closed=False)
    ret_f = bmesh.ops.create_cube(bm_brass, size=1.0)
    for v in ret_f['verts']:
        v.co = Vector((xh + v.co.x * 0.014, yh + v.co.y * 0.048, st_bot_z + v.co.z * 0.0050))

# Подхвостник (crupper) + аккуратная кожаная петля ровно вокруг узкой репицы хвоста (радиально огибает весь скат крупа без провала!)
crup_pts, crup_n = [], []
for k in range(12):
    zz = lerp(-0.138, -0.228, k / 11.0)
    loc, n = project_to_body((0.0, 0.85, zz), (0.0, -1.0, 0.0), offset=0.0048)
    crup_pts.append(loc)
    crup_n.append(n)
for k in range(1, 9):
    ang_c = lerp(0.0, 1.12, k / 8.0)  # плавная дуга от верха крупа вниз-назад прямо к петле хвоста!
    dy, dz = math.cos(ang_c), -math.sin(ang_c)
    loc, n = project_to_body((0.0, 0.565 + dy * 0.25, -0.210 + dz * 0.25), (0.0, -dy, -dz), offset=0.0052)
    crup_pts.append(loc)
    crup_n.append(n)
loop_top = p3(0.0, 0.614, -0.285)
crup_pts.append(loop_top)
crup_n.append(Vector((0.0, 0.0, 1.0)))
add_flat_strap_bmesh(bm_tack, crup_pts, crup_n, width=0.0085, thick=0.0026)
# Подхвостная петля (dock loop), мягко обхватывающая стройную репицу хвоста!
loop_c = p3(0.0, 0.594, -0.285)
loop_pts = [loop_c + Vector((math.sin(a) * 0.022, 0.0, math.cos(a) * 0.020)) for a in [(k / 16.0) * TAU for k in range(16)]]
add_round_tube_bmesh(bm_tack, loop_pts, radius=0.0032, rad=6, closed=True)

# Y-образный викторианский нагрудник (строго облегает грудь и живот без единой висящей дуги!)
chest_ring_b, chest_ring_n = project_to_body((0.0, 0.548, 0.42), (0.0, 0.0, -1.0), offset=0.007)
add_brass_ring(bm_brass, chest_ring_b, chest_ring_n, major_r=0.013, minor_r=0.0026)
for s in (-1, 1):
    bp_pts, bp_n = [], []
    for k in range(14):
        f = k / 13.0
        ang = s * lerp(0.0, 1.42, f ** 0.82)
        yy = lerp(0.552, 0.652, f ** 0.90)
        zz = lerp(0.268, 0.102, f ** 0.92)
        ray_d = (math.sin(ang), 0.15, math.cos(ang))
        out_o = (ray_d[0] * 0.35, yy, zz + ray_d[2] * 0.25)
        loc, n = project_to_body(out_o, (-ray_d[0], -0.05, -ray_d[2]), offset=0.005 + 0.009 * smooth(0.7, 1.0, f))
        bp_pts.append(loc)
        bp_n.append(n)
    bp_pts[0] = chest_ring_b
    add_flat_strap_bmesh(bm_tack, bp_pts, bp_n, width=0.0105, thick=0.0028)

# Нижний ремень мартингала: строго плашмя облегает грудину до подпруги (без «ребра» между передних ног!)
mg_pts, mg_n = [chest_ring_b], [chest_ring_n]
for k in range(1, 18):
    f = k / 17.0
    ang_m = lerp(0.18, 1.48, f)
    zz = lerp(0.240, 0.025, f ** 0.92)
    dir_y = math.sin(ang_m)
    dir_z = -math.cos(ang_m)
    orig_t3 = (0.0, 0.54 - dir_y * 0.35, zz - dir_z * 0.20)
    loc, n = project_to_body(orig_t3, (0.0, dir_y, dir_z), offset=0.0040)
    mg_pts.append(loc)
    mg_n.append(Vector((0.0, -dir_z, -dir_y)).normalized())
add_flat_strap_bmesh(bm_tack, mg_pts, mg_n, width=0.011, thick=0.0028)

# 5E. ЧИСТАЯ УЗДЕЧКА С ТОЧНОЙ ГЕОМЕТРИЕЙ ГОЛОВЫ (НИ ОДНОГО ВЫЛЕТА НА ШЕЮ!)
# Вместо дальнобойного луча проецируем с близкой оболочки (r = 0.095 м) строго к оси головы -> 100% попадает ТОЛЬКО в голову!
def head_axis_pt(q):
    """Точка на оси головы (q=0 затылок .. q=1 губы)."""
    return Vector((0.0, lerp(0.900, 0.660, q), lerp(0.358, 0.462, q)))


def head_wrap(q, ang, offset=0.0034):
    """Точка на поверхности головы в сечении q под углом ang (0 = лоб/переносица, ±PI/2 = бок, ±PI = челюсть)."""
    c = head_axis_pt(q)
    # Базис сечения головы: fwd перпендикулярен оси головы вперёд-вверх
    fwd = Vector((0.0, 0.40, 0.916)).normalized()
    side = Vector((1.0, 0.0, 0.0))
    d = side * math.sin(ang) + fwd * math.cos(ang)
    # Ближний луч с дистанции 0.095 м (гарантированно НЕ задевает шею!)
    orig = p3(c.x + d.x * 0.095, c.y + d.y * 0.095, c.z + d.z * 0.095)
    dir_b = (p3(c.x, c.y, c.z) - orig).normalized()
    loc, norm, _idx, dist = bvh_body.ray_cast(orig, dir_b, 0.11)
    if loc is None or dist > 0.095:
        loc, norm, _idx, _d = bvh_body.find_nearest(p3(c.x + d.x * 0.045, c.y + d.y * 0.045, c.z + d.z * 0.045))
    return loc + norm * offset, norm


# Капсюль (noseband, q = 0.72)
nb_pts, nb_n = [], []
for k in range(28):
    a = (k / 28.0) * TAU - PI
    loc, n = head_wrap(0.72 + 0.02 * math.cos(a), a, offset=0.0032)
    nb_pts.append(loc)
    nb_n.append(n)
add_flat_strap_bmesh(bm_tack, nb_pts, nb_n, width=0.0092, thick=0.0026, closed=True)

# Налобник (browband, q = 0.16, от виска до виска)
bb_pts, bb_n = [], []
for k in range(15):
    a = lerp(-1.38, 1.38, k / 14.0)
    loc, n = head_wrap(0.16 + 0.02 * math.cos(a), a, offset=0.0036)
    bb_pts.append(loc)
    bb_n.append(n)
add_flat_strap_bmesh(bm_tack, bb_pts, bb_n, width=0.0088, thick=0.0026)

# Затылочный ремень (crownpiece, q = 0.06..0.16 позади ушек)
cr_pts, cr_n = [], []
for k in range(15):
    a = lerp(-1.38, 1.38, k / 14.0)
    loc, n = head_wrap(lerp(0.05, 0.16, smooth(0.4, 1.38, abs(a))), a, offset=0.0038)
    cr_pts.append(loc)
    cr_n.append(n)
add_flat_strap_bmesh(bm_tack, cr_pts, cr_n, width=0.0092, thick=0.0026)

# Подбородный ремень (throatlatch — непрерывная аккуратная петля ПОД горлом точно снаружи ганашей!)
tl_r0, _ = head_wrap(0.16, -1.38, 0.0042)
tl_l0, _ = head_wrap(0.16,  1.38, 0.0042)
tl_r1, _ = head_wrap(0.24, -1.96, 0.0056)
tl_l1, _ = head_wrap(0.24,  1.96, 0.0056)
tl_r2, _ = head_wrap(0.32, -2.35, 0.0068)
tl_l2, _ = head_wrap(0.32,  2.35, 0.0068)
tl_bot, _ = project_to_body((0.0, 0.720, 0.365), (0.0, 0.85, -0.52), offset=0.0065)
tl_ctrl_b = [tl_r0, tl_r1, tl_r2, tl_bot, tl_l2, tl_l1, tl_l0]
tl_pts = catmull_rom(tl_ctrl_b, 28)
tl_nrms = [Vector(((-0.85 if i < 12 else (0.85 if i > 16 else 0.0)), -0.45, -0.45)).normalized() for i in range(len(tl_pts))]
add_flat_strap_bmesh(bm_tack, tl_pts, tl_nrms, width=0.0072, thick=0.0022)

# Нащёчные ремни (гладкий сплайн по 6 опорным точкам — 0 изломов по контуру новой нижней челюсти!)
bit_rings = []
for s in (-1, 1):
    ch_ctrl, ch_nc = [], []
    for k in range(6):
        f = k / 5.0
        q = lerp(0.16, 0.90, f)
        a = s * lerp(1.38, 1.66, f)
        loc, n = head_wrap(q, a, offset=0.0040)
        ch_ctrl.append(loc)
        ch_nc.append(n)
    ch_pts = catmull_rom(ch_ctrl, 16)
    ch_n = [v.normalized() for v in catmull_rom(ch_nc, 16)]
    add_flat_strap_bmesh(bm_tack, ch_pts, ch_n, width=0.0085, thick=0.0026)

    # Латунная височная розетка и маленькая пряжка нащёчного ремня (как на референсе!)
    add_brass_ring(bm_brass, ch_pts[0] + ch_n[0] * 0.002, ch_n[0], major_r=0.0068, minor_r=0.0024)
    add_brass_ring(bm_brass, ch_pts[5] + ch_n[5] * 0.002, ch_n[5], major_r=0.0055, minor_r=0.0018, segs=12, rad=5)
    # Трензельное латунное кольцо точно в уголке приоткрытых губ!
    bit_p = ch_pts[-1] + Vector((s * 0.005, 0.0, -0.003))
    bit_rings.append(bit_p)
    add_brass_ring(bm_brass, bit_p, Vector((s, 0.0, 0.0)), major_r=0.0135, minor_r=0.0026)

# Латунное грызло трензеля внутри приоткрытых губ!
add_round_tube_bmesh(bm_brass, [bit_rings[0], p3(0.0, 0.664, 0.448), bit_rings[1]], radius=0.0032, rad=6)

# Поводья: одна НЕПРЕРЫВНАЯ грациозная петля строго СНАРУЖИ густой левой (+X) гривы (x=+0.136), мягко перекинутая ПОВЕРХ холки!
wither_top, _ = project_to_body((0.0, 0.88, 0.140), (0.0, -1.0, 0.0), offset=0.014)
rein_ctrl = [
    bit_rings[0],
    p3(-0.078, 0.678, 0.348),
    p3(-0.092, 0.692, 0.242),
    p3(-0.072, 0.714, 0.165),
    wither_top,
    p3( 0.092, 0.718, 0.165),
    p3( 0.136, 0.696, 0.242),
    p3( 0.096, 0.678, 0.348),
    bit_rings[1],
]
r_pts = catmull_rom(rein_ctrl, 44)
r_nrms = [Vector(((-0.85 if i < 19 else (0.85 if i > 25 else 0.0)), 0.15, 0.55)).normalized() for i in range(len(r_pts))]
add_flat_strap_bmesh(bm_tack, r_pts, r_nrms, width=0.0085, thick=0.0025)

new_mesh_obj("Tack_Leather", bm_tack, mat_tack)
new_mesh_obj("Tack_Brass", bm_brass, mat_brass)


# =============================================================================
# 6. ВИКТОРИАНСКИЕ КАРЕТНЫЕ ПОЛОЗЬЯ С РЕЗНЫМИ СПИРАЛЬНЫМИ ВОЛЮТАМИ И РЕЕЧНОЙ ПОДНОЖКОЙ!
#    СТРОГО сохраняют параболу y_bot(z) = 0.012 + 0.20 * z^2 на z ∈ [-0.56, +0.56], |x| <= 0.135!
# =============================================================================
print("[6/6] Создание резных каретных полозьев с волютами и золотой цировкой...")
bm_rocker = bmesh.new()


def y_bot(z):
    return 0.012 + 0.20 * z * z


def rail_h(z):
    return 0.056 + 0.010 * smooth(0.36, 0.54, abs(z))


for s in (-1, 1):
    cx = s * 0.118
    n_seg = 48
    top_l, top_r, bot_l, bot_r = [], [], [], []
    for k in range(n_seg + 1):
        z = lerp(-0.556, 0.556, k / n_seg)
        yb, yt = y_bot(z), y_bot(z) + rail_h(z)
        top_l.append(bm_rocker.verts.new(p3(cx - 0.017, yt, z)))
        top_r.append(bm_rocker.verts.new(p3(cx + 0.017, yt, z)))
        bot_l.append(bm_rocker.verts.new(p3(cx - 0.017, yb, z)))
        bot_r.append(bm_rocker.verts.new(p3(cx + 0.017, yb, z)))
    for k in range(n_seg):
        bm_rocker.faces.new((top_l[k], top_r[k], top_r[k + 1], top_l[k + 1]))
        bm_rocker.faces.new((bot_r[k], bot_l[k], bot_l[k + 1], bot_r[k + 1]))
        bm_rocker.faces.new((bot_r[k], top_r[k], top_r[k + 1], bot_r[k + 1]))
        bm_rocker.faces.new((top_l[k], bot_l[k], bot_l[k + 1], top_l[k + 1]))
    bm_rocker.faces.new((bot_l[0], top_l[0], top_r[0], bot_r[0]))
    bm_rocker.faces.new((bot_r[-1], top_r[-1], top_l[-1], bot_l[-1]))

    for ez in (-1, 1):
        z_tip = ez * 0.548
        y_ctr = y_bot(z_tip) + 0.036
        ret_vol = bmesh.ops.create_cone(
            bm_rocker, cap_ends=True, cap_tris=False, segments=22,
            radius1=0.033, radius2=0.033, depth=0.034,
        )
        rot_y = Matrix.Rotation(PI * 0.5, 4, 'Y')
        for v in ret_vol['verts']:
            v.co = (rot_y @ v.co) + p3(cx, y_ctr, z_tip)
        vol_pts = []
        for k in range(20):
            t = k / 19.0
            a = t * TAU * 1.15
            r = lerp(0.022, 0.005, t)
            vol_pts.append(p3(cx + s * 0.0178, y_ctr + math.sin(a) * r, z_tip - ez * math.cos(a) * r))
        add_round_tube_bmesh(bm_gold, vol_pts, radius=0.0017, rad=5, closed=False)

    stripe_pts = [p3(cx + s * 0.0176, y_bot(z) + rail_h(z) * 0.52, z) for z in [lerp(-0.525, 0.525, k / 38) for k in range(39)]]
    add_round_tube_bmesh(bm_gold, stripe_pts, radius=0.0018, rad=5, closed=False)

for zz in (-0.115, -0.058, 0.000, 0.058, 0.115):
    yt = y_bot(zz) + 0.050
    ret = bmesh.ops.create_cube(bm_rocker, size=1.0)
    for v in ret['verts']:
        v.co = p3(v.co.x * 0.256, yt + v.co.z * 0.016, zz - v.co.y * 0.044)

for zz, y_top_pad in ((0.415, Y_SOLE_F + 0.002), (-0.418, Y_SOLE_R + 0.002)):
    ret = bmesh.ops.create_cube(bm_rocker, size=1.0)
    for v in ret['verts']:
        v.co = p3(v.co.x * 0.268, (y_top_pad - 0.010) + v.co.z * 0.020, zz - v.co.y * 0.096)

for ez in (-1, 1):
    zz = ez * 0.515
    yy = y_bot(zz) + 0.054
    ret = bmesh.ops.create_cone(bm_rocker, cap_ends=True, cap_tris=False, segments=16, radius1=0.016, radius2=0.016, depth=0.256)
    rot_y = Matrix.Rotation(PI * 0.5, 4, 'Y')
    for v in ret['verts']:
        v.co = (rot_y @ v.co) + p3(0.0, yy, zz)

bmesh.ops.recalc_face_normals(bm_rocker, faces=bm_rocker.faces)
rocker_obj = new_mesh_obj("Rocker_Wood", bm_rocker, mat_rocker)
# Чёткие столярные грани на реечной подножке и полозьях (Edge Split 35° убирает диагональные тёмные градиенты на досках!)
es = rocker_obj.modifiers.new("CrispWood", 'EDGE_SPLIT')
es.split_angle = math.radians(35.0)
bpy.context.view_layer.objects.active = rocker_obj
rocker_obj.select_set(True)
bpy.ops.object.modifier_apply(modifier="CrispWood")
new_mesh_obj("Saddle_Trim", bm_gold, mat_gold)

total_polys = sum(len(o.data.polygons) for o in scene.objects if o.type == 'MESH')
print(f"=== Суммарно полигонов в сцене: {total_polys} ===")
for o in scene.objects:
    if o.type == 'MESH':
        print(f"  - {o.name:18s}: {len(o.data.polygons):6d} polys")

bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format='GLB',
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
)
print(f"=== Экспортировано в {GLB_OUT} ({os.path.getsize(GLB_OUT) / 1024:.1f} КБ) ===")
