"""
Скульптор музейной дореволюционной лошадки-качалки конца XIX века (F. H. Ayres / русская усадьба)
в Blender 5.3 Python -> экспорт в assets/rocking-horse.glb + запечённая 1024px роспись «серая в яблоках»,
шелковистая текстура волнистого конского волоса и стёганой коньячной кожи седла!

Запуск:
    ~/.local/bin/blender -b --python tools/sculpt-rocking-horse.py
"""
import json
import math
import struct
import os
import bpy
import bmesh
from mathutils.geometry import barycentric_transform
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


# Поперечные сечения общей контрольной сетки. Размеры каркаса в мм.
# По спине к затылку и далее вдоль переносицы. Нижняя кривая задаёт
# живот, грудь, горло и челюсть независимо от наклона верхней.
print("[1/6] Каркас, ответвления и Catmull–Clark")
Y_SOLE_F = 0.072 + 0.20 * 0.415 ** 2
Y_SOLE_R = 0.072 + 0.20 * 0.418 ** 2
# z верх, y верх, z низ, y низ, полуширина
sections = [
    (-318,594,-318,545,25),
    (-307,626,-306,505,55),
    (-285,649,-282,478,76),
    (-250,665,-248,463,91),
    (-207,669,-204,458,95),
    (-166,662,-166,461,92),
    (-132,651,-131,466,88),
    ( -91,640, -92,461,89),
    ( -31,633, -30,446,95),
    (  23,637,  23,440,100),
    (  61,650,  71,439,101),
    (  92,669, 111,441,103),
    ( 115,696, 152,447,106),
    ( 134,733, 193,461,101),
    ( 151,774, 233,491,90),
    ( 167,817, 262,533,78),
    ( 189,859, 281,592,67),
    ( 217,895, 291,661,58),
    ( 251,920, 297,714,51),
    ( 282,932, 304,754,46),
    ( 310,937, 313,787,43),
    ( 329,938, 326,807,44),
    ( 345,937, 333,811,48),
    ( 364,934, 337,802,54),
    ( 385,925, 341,787,56),
    ( 405,906, 350,773,56),
    ( 418,884, 364,766,52),
    ( 429,859, 378,761,49),
    ( 439,835, 389,750,43),
    ( 449,804, 402,729,36),
    ( 461,768, 414,706,30),
    ( 476,729, 425,682,29),
    ( 488,706, 431,664,33),
    ( 494,684, 437,646,32),
    ( 492,667, 448,634,26),
    ( 481,654, 463,633,19),
    ( 474,646, 470,638,8),
]
bm_body = bmesh.new()


def vertex_mm(x, y, z):
    return bm_body.verts.new(p3(x*.001, y*.001, z*.001))


def bridge(bm, a, b):
    for j in range(len(a)):
        bm.faces.new((a[j-1], a[j], b[j], b[j-1]))


def branch(i, j, ni, nj, side):
    """Граница окна, начиная с наружной задней вершины."""
    return [spine[row][col * side] for row, col in (
        [(i+k, j) for k in range(ni)] +
        [(i+ni, j+k) for k in range(nj)] +
        [(i+ni-k, j+nj) for k in range(ni)] +
        [(i, j+nj-k) for k in range(nj)])]


spine = []
windows = [(1, 4, 5, 3), (10, 4, 5, 3), (22, 1, 2, 2)]
for i, (zt, yt, zb, yb, width) in enumerate(sections):
    row = []
    for j in range(16):
        a = j * TAU / 16
        t = .5 + .5 * math.cos(a)
        row.append(vertex_mm(width * math.sin(a), lerp(yb, yt, t), lerp(zb, zt, t)))
    spine.append(row)
    if i:
        for j in range(16):
            if not any(r < i <= r+nr and c <= min((j-1)%16, (-j)%16) < c+nc for r,c,nr,nc in windows):
                bm_body.faces.new((row[j-1], row[j], spine[i-1][j], spine[i-1][j-1]))
bm_body.faces.new(spine[0])
bm_body.faces.new(spine[-1])

# Горизонтальные срезы ног от плеча и бедра до венчика.
# y, x, z, полуширина, полуразмер вдоль z, подъём внешней стороны
fore = [
    (456, 52, 166, 50, 83, 38), (428, 58, 193, 44, 70, 14),
    (406, 64, 230, 36, 60, 5), (376, 69, 273, 28, 48, 0),
    (350, 72, 306, 24, 37, 0), (335, 73, 320, 24, 33, 0),
    (320, 74, 329, 23, 29, 0), (303, 75, 337, 19, 23, 0),
    (277, 76, 347, 17, 20, 0), (226, 77, 365, 16, 19, 0),
    (203, 78, 373, 17, 21, 0), (187, 78, 378, 20, 23, 0),
    (175, 78, 384, 19, 21, 0), (162, 78, 394, 16, 19, 0),
    (150, 78, 402, 17, 20, 0),
]
hind = [
    (473, 46,-223, 50, 85, 39), (440, 51,-229, 46, 76, 14),
    (413, 58,-255, 38, 68, 4), (383, 64,-294, 30, 54, 0),
    (360, 68,-325, 24, 43, 0), (346, 70,-344, 22, 39, 0),
    (335, 71,-357, 22, 36, 0), (321, 72,-369, 22, 30, 0),
    (303, 73,-377, 19, 24, 0), (277, 75,-388, 17, 21, 0),
    (229, 77,-408, 16, 19, 0), (204, 78,-418, 17, 20, 0),
    (187, 78,-425, 20, 23, 0), (175, 78,-425, 19, 22, 0),
    (162, 78,-419, 16, 19, 0), (150, 78,-413, 17, 20, 0),
]


def leg(side, start, stations, sole, center):
    last = branch(start, 4, 5, 3, side)
    # Венчик, роговая стенка и скругление кромки подошвы. Продольная
    # ось всех четырёх копыт фиксирована в +Z, даже на задних ногах.
    rows = list(stations)
    for h, width, heel in [(37,19,-24), (34,21,-25), (31,21,-25),
                           (28,20.6,-25), (16,22.4,-26), (3,24,-27),
                           (0,24,-27), (0,22,-25), (0,15,-18)]:
        toe = 39 - h / math.tan(math.radians(50))
        if h == 0:
            toe -= (24-width)
        rows.append((sole*1000+h, 78, center+(toe+heel)/2, width, (toe-heel)/2, 0))
    for y, x, z, w, depth, lift in rows:
        ring = []
        for j in range(16):
            a = TAU * (j-2.5) / 16
            ca, sa = math.cos(a), math.sin(a)
            ring.append(vertex_mm(side*(x+w*ca), y+lift*ca, z+depth*sa))
        bridge(bm_body, last, ring)
        last = ring
    bm_body.faces.new(last)


for s in (-1, 1):
    leg(s, 1, hind, Y_SOLE_R, -407)
    leg(s, 10, fore, Y_SOLE_F, 408)
    last = branch(22, 1, 2, 2, s)
    for y, x, z, w, d in [(924,34,362,16,15), (940,39,365,16,13),
                           (960,41,372,13,10), (981,40,381,7,6), (993,36,387,2,2)]:
        # j=0 у средней линии со стороны затылка, j=3 снаружи
        ring = [vertex_mm(s*(x-w*math.cos((j-1)*PI/4)), y, z+d*math.sin((j-1)*PI/4))
                for j in range(8)]
        bridge(bm_body, last, ring)
        last = ring
    bm_body.faces.new(last)

bmesh.ops.delete(bm_body, geom=[v for v in bm_body.verts if not v.link_faces], context='VERTS')
bmesh.ops.recalc_face_normals(bm_body, faces=list(bm_body.faces))
assert all(e.is_manifold for e in bm_body.edges)
horse_body = new_mesh_obj("Horse_Body", bm_body)
bpy.context.view_layer.objects.active = horse_body
horse_body.select_set(True)
sub = horse_body.modifiers.new("CarvedForm", 'SUBSURF')
sub.levels = 2
bpy.ops.object.modifier_apply(modifier=sub.name)
me_b = horse_body.data
bm_s = bmesh.new()
bm_s.from_mesh(me_b)
# Дополнительное разрешение вокруг ноздрей и губ до резьбы.
detail = [e for e in bm_s.edges if all(v.co.y < -.421 and v.co.z < .727 for v in e.verts)]
bmesh.ops.subdivide_edges(bm_s, edges=detail, cuts=2, use_grid_fill=True, smooth=.45)

# Чистая поверхность и черновой рельеф для распределения бюджета
# Decimate. Финальный портрет наносится на сохранённую форму ниже.
guide = BVHTree.FromBMesh(bm_s)
rest = [v.co.copy() for v in bm_s.verts]
for v in bm_s.verts:
    tx, ty, tz = to_t3(v.co)
    ax = abs(tx)
    sx = 1.0 if tx >= 0 else -1.0
    if ty > .928:
        u = clamp((ty-.928)/.060)
        cup = math.exp(-((ax-.040)/.010)**2) * math.sin(PI*u)
        tz -= .009 * cup * smooth(.365+.015*u, .374+.013*u, tz)

    # Деликатная мягкая глазница под надбровной дугой
    d_eye = math.hypot((ty - 0.831) / 0.016, (tz - 0.413) / 0.016)
    if d_eye < 1.55 and ax > 0.028:
        ax -= 0.0064 * math.exp(-d_eye * d_eye * 1.6)
        tx = sx * ax

    # Ноздря с округлым крылом и углублением в сторону переносицы.
    if .66 < ty < .72 and tz > .45:
        d = math.hypot((ty-.691)/.010, (tz-.475-.23*(ty-.691))/.008)
        roll = .0026 * math.exp(-((d-1.18)/.41)**2)
        cut = .008 * math.exp(-1.7*d*d)
        ax += (roll-cut)*smooth(.003,.021,ax)
        tx = sx*ax

    # Линия губ приподнята в уголках.
    if .635 < ty < .681 and tz > .430:
        line = .650+.010*math.exp(-((tz-.445)/.016)**2)
        groove = math.exp(-((ty-line)/.0028)**2)*smooth(.436,.451,tz)
        tx = sx*(ax-.0035*groove*smooth(.002,.017,ax))
        tz -= .0035*groove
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
# Переносим координаты с чернового рельефа обратно на гладкую форму
# по треугольникам. Прямая проекция могла попасть на оборот уха.
bm_s.verts.ensure_lookup_table()
draft_points = [v.co.copy() for v in bm_s.verts]
me_b.calc_loop_triangles()
draft_triangles = [tuple(f.vertices) for f in me_b.loop_triangles]
draft = BVHTree.FromPolygons(draft_points, draft_triangles, all_triangles=True)

bm_s.free()

dec = horse_body.modifiers.new("CleanDecimate", 'DECIMATE')
dec.ratio = min(1.0, 23300.0 / max(1, len(horse_body.data.polygons) * 2))
bpy.ops.object.modifier_apply(modifier="CleanDecimate")

bm_uv = bmesh.new()
bm_uv.from_mesh(horse_body.data)
# После упрощения сетки возвращаем плоскую часть подошвы на опору.
# Скругление стенки выше первой десятой миллиметра остаётся нетронутым.
for v in bm_uv.verts:
    sole = Y_SOLE_F if v.co.y < 0 else Y_SOLE_R
    if v.co.z < sole + .0001:
        v.co.z = sole

# Резьба головы после глобального упрощения. За затылком сетка и
# распределение треугольников должны оставаться в точности прежними.
def face_region(v):
    x,y,z = to_t3(v.co * 1000)
    return z > 328 and y > 620


def resolution(v):
    x,y,z = to_t3(v.co * 1000)
    if y > 926 and z > 343:
        return 4.3
    if 792 < y < 863 and 384 < z < 440:
        return 4.1
    if 656 < y < 711 and z > 463:
        return 2.08
    return 10


edges = [e for e in bm_uv.edges if all(face_region(v) for v in e.verts)]
edges.sort(key=lambda e: e.calc_length()/max(map(resolution,e.verts)), reverse=True)
bmesh.ops.subdivide_edges(bm_uv, edges=edges[:770], cuts=1, use_grid_fill=True)

# Расправляем сетку на чистой поверхности Catmull–Clark до резьбы.
facial = [v for v in bm_uv.verts if face_region(v) and -v.co.y > .337]
for v in facial:
    p,_,idx,_ = draft.find_nearest(v.co)
    tri = draft_triangles[idx]
    v.co = barycentric_transform(p, *[draft_points[j] for j in tri], *[rest[j] for j in tri])
for _ in range(5):
    bmesh.ops.smooth_vert(bm_uv, verts=facial, factor=.43,
                          use_axis_x=True,use_axis_y=True,use_axis_z=True)
for v in facial:
    v.co = guide.find_nearest(v.co)[0]


def bell(a, b):
    return math.exp(-a*a-b*b)


def carve_face(v):
    # Размеры в миллиметрах, обе стороны лепятся в одной системе.
    tx,y,z = to_t3(v.co*1000)
    x = abs(tx)
    weight = smooth(329,361,z)
    if not weight or y < 620:
        return 0,0
    dx = dy = dz = 0
    shade = blush = 0
    if y > 915 and z < 400:
        # Раковина раскрыта вперёд, наружный край завёрнут к вершине.
        t = clamp((y-921)/72)
        cx = 34 + 7*math.sin(t*PI*.85)
        cz = 361 + 25*t**1.35
        radius = 15 - 12*t**2.2
        a = (x-cx)/radius
        b = (z-cz)/radius
        rim = smooth(-.54,.67,b)
        leaf = smooth(921,943,y)*smooth(993,970,y)
        cup = math.exp(-3.35*(a+.05)**2)*rim*leaf
        dx = (x-cx)*.39*smooth(916,940,y) + 5*t - 6*t**4
        dz = (z-cz)*.37*leaf - 18.7*cup + 5.2*leaf*rim
        dz += 3*math.sin(t*PI*.89) + 6*t**3
        shade = .90*smooth(.55,.99,t) + .67*cup
        blush = .46*cup
    elif y > 700:
        # Висок, надглазничный край и ямка под стеклянным глазом.
        lateral = smooth(10,34,x)
        brow = bell((z-412)/21,(y-850+.22*(z-411))/8)
        hollow = bell((z-382)/16,(y-845)/21)
        orbit = bell((z-414)/16,(y-831)/12)
        forehead = bell((z-415)/27,(y-859)/34)
        dx = 5.6*forehead - 4.8*hollow + 8.7*brow - 6.8*orbit
        dz = 3.5*forehead + 4.3*brow - 2.9*orbit
        # Ганаш и диагональная грань скулы сходят на нет к капсюлю.
        jaw = bell((z-366)/26,(y-798)/28)
        ridge = 414 + .51*(806-y)
        crest = bell((z-ridge)/6.4,(y-790)/29)
        cheek = bell((z-ridge+13)/12,(y-790)/25)
        dx += 9.8*jaw + 6.1*crest - 3.8*cheek
        dx += 3.9*bell((z-413)/20,(y-815)/6)
        dy -= 10.8*jaw
        dz -= 3.5*jaw
        dx *= lateral
        # Вогнутость спинки носа и парные носовые кости.
        dz -= 4.5*bell(x/25,(y-763)/39)*smooth(419,447,z)
        dx -= 3.2*bell((z-449)/11,(y-764)/36)*smooth(4,19,x)
        shade = .60*orbit + .21*hollow + .13*cheek
    if y < 726:
        # Косое сечение через крыло носа. В глубине отверстие сужается
        # к верхнему углу. Пигмент привязан к тому же параметру, что и резьба.
        p = .69*(x-21)-.72*(z-482)
        h = (y-688)/13.2
        q = (p-2.8*h)/(9.6-2.8*clamp(h,-1,1))
        r = math.hypot(q,h)
        mask = smooth(446,472,z)*smooth(0,12,x)
        roll = 4.3*math.exp(-((r-1.22)/.45)**2)*mask*(1+.22*h)
        roll += 1.6*bell((p-11)/4,(h-.56)/.67)*mask
        inside = (1-smooth(.30,1.03,r))*mask
        d = roll - 12.8*inside
        dx += .74*d + 2.6*bell((z-472)/16,(y-689)/19)*mask
        dz += .67*d
        shade += .43*bell((z-474)/41,(y-675)/34)
        shade += .028*roll+inside*(.50+.23*h)
        blush = inside*(.71-.60*h)
        # Линия рта восходит к углам губ вокруг трензеля.
        lip = 652 + 25*smooth(489,441,z)
        gap = (y-lip)/3.45
        corner = smooth(430,448,z)
        cut = math.exp(-gap*gap)*corner
        upper = bell((y-lip-6)/6,(z-480)/24)
        lower = bell((y-lip+6)/7,(z-466)/20)
        dx += (1.5*upper-5.5*cut-2.1*lower)*smooth(1,18,x)
        dz += 2.4*upper-4*cut*smooth(457,481,z)-5*lower
        dz -= 2.2*bell((y-674)/20,(z-494)/11)
        dy += 5.2*bell((z-462)/24,(y-638)/12)
        dz += 4.7*bell((y-665)/10,(z-436)/11)
        shade += .54*cut
        blush += .67*cut
    v.co = p3(math.copysign(x+dx*weight,tx)*.001,(y+dy*weight)*.001,(z+dz*weight)*.001)
    return clamp(shade),clamp(blush)


pigment = {v:carve_face(v) for v in bm_uv.verts if face_region(v)}
for _ in range(3):
    bmesh.ops.smooth_vert(bm_uv, verts=facial, factor=.39,
                          use_axis_x=True,use_axis_y=True,use_axis_z=True)

muzzle = [v for v in facial if v.co.z < .715]
for _ in range(3):
    bmesh.ops.smooth_vert(bm_uv, verts=muzzle, factor=.41,
                          use_axis_x=True,use_axis_y=True,use_axis_z=True)
bmesh.ops.triangulate(bm_uv, faces=bm_uv.faces)
# Выровнять короткие диагонали только в пределах морды. Парные проходы
# Таубина сглаживают неровности, сохраняя объём крыльев носа и подбородка.
detail = {v for v in facial if v.co.z < .722}
faces = [f for f in bm_uv.faces if all(v in detail for v in f.verts)]
inner = [e for e in bm_uv.edges if all(v in detail for v in e.verts)]
bmesh.ops.beautify_fill(bm_uv, faces=faces, edges=inner, method='AREA')
neighbors = {v:[e.other_vert(v) for e in v.link_edges] for v in detail}
for factor in [.53,-.44]*7:
    shifts = {}
    for v,ring in neighbors.items():
        offsets = [p.co-v.co for p in ring]
        weights = [1/max(d.length,.0002) for d in offsets]
        shifts[v] = sum((w*d for w,d in zip(weights,offsets)),Vector())/sum(weights)
    for v,d in shifts.items():
        v.co += d * (factor*smooth(.722,.705,v.co.z))

# Неглубокая щель на стыке губ вдоль дуги к грызлу.
for v in detail:
    x,y,z = to_t3(v.co*1000)
    if y > 679 or z < 436:
        continue
    line = 653.4 + 22.5*smooth(489,441,z)
    depth = math.exp(-((y-line)/2.55)**2)*smooth(436,451,z)
    v.co.x -= math.copysign(.00165*depth*smooth(1,18,abs(x)),x)
    v.co.y += .00185*depth*smooth(460,482,z)
    dark,red = pigment[v]
    pigment[v] = (clamp(dark+.17*depth),clamp(red+.09*depth))

uv_layer = bm_uv.loops.layers.uv.verify()

Z_MIN, Z_MAX = -0.49, 0.52
Y_MIN, Y_MAX =  0.08, 1.02
for f in bm_uv.faces:
    cx = sum(to_t3(v.co)[0] for v in f.verts) / len(f.verts)
    right_side = (cx < 0.0)
    portrait = all(v in pigment for v in f.verts)
    cheek_zone = portrait and all(.725 < v.co.z < .913 for v in f.verts)
    for loop in f.loops:
        if cheek_zone:
            tx,ty,tz = to_t3(loop.vert.co)
            loop[uv_layer].uv = (.636 + (tz-.40)*.90,.85 + (ty-.82)*1.14)
            continue
        if portrait:
            shade,blush = pigment[loop.vert]
            loop[uv_layer].uv = (.044+.122*shade,.766+.104*blush)
            continue
        tx, ty, tz = to_t3(loop.vert.co)
        # Поворачиваем проекцию вокруг репицы, чтобы яблоки не растягивались
        # в полосы на тыльной стороне крупа.
        if tz < -.20:
            turn = smooth(-.20,-.30,tz)
            tz -= .059*turn*(1-smooth(-.02,.093,abs(tx)))
        if -.42 < tz < -.06 and ty > .57:
            ty += .047*smooth(.57,.65,ty)*smooth(-.06,-.15,tz)*(1-smooth(-.02,.084,abs(tx)))
        uz = clamp((tz - Z_MIN) / (Z_MAX - Z_MIN), 0.0, 1.0)
        vy = clamp((ty - Y_MIN) / (Y_MAX - Y_MIN), 0.0, 1.0)
        u = (.025 if right_side else .535) + uz*.440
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
    side_off = 0.012

    wx = (fbm_2d(tz * 11.0 + 3.1, ty * 11.0 + 1.7) - 0.5) * 0.022
    wy = (fbm_2d(tz * 11.0 + 8.4, ty * 11.0 + 6.2) - 0.5) * 0.022
    pz, py = tz + side_off + wx, ty + wy

    # Два масштаба яблок на крупе и плече.
    d_big = voronoi_dapples(pz, py, 29.0, 32.0, seed=1.0)
    d_mid = voronoi_dapples(pz, py, 34.0, 36.0, seed=2.4)
    is_front = np.clip((tz - 0.00) / 0.20, 0.0, 1.0)
    d_eff = d_big * (1.0 - 0.52 * is_front) + d_mid * (0.52 * is_front)

    pearl = np.clip((0.48 - d_eff) / 0.34, 0.0, 1.0)
    pearl = pearl * pearl * (3.0 - 2.0 * pearl)
    ring = np.clip((d_eff - 0.22) / 0.32, 0.0, 1.0) * (1.0 - np.clip((d_eff - 0.62) / 0.28, 0.0, 1.0))

    def gauss2(z0, y0, sz, sy):
        return np.exp(-(((tz - z0) / sz) ** 2 + ((ty - y0) / sy) ** 2))

    env_croup  = gauss2(-0.205, 0.565, 0.151, 0.122)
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
    R = 0.96 + 0.067 * (brush - 0.5) + 0.034 * (fine_grain - 0.5)
    G = 0.936 + 0.075 * (brush - 0.5) + 0.033 * (fine_grain - 0.5)
    B = 0.886 + 0.083 * (brush - 0.5) + 0.033 * (fine_grain - 0.5)

    # Мягкая серебристо-грифельная паутинка яблок и светящиеся перламутровые центры
    smoke_amt = dapple_mask * (0.20 + 0.45 * ring + 0.14 * (1.0 - brush))
    R = R * (1.0 - smoke_amt) + 0.535 * smoke_amt
    G = G * (1.0 - smoke_amt) + 0.528 * smoke_amt
    B = B * (1.0 - smoke_amt) + 0.505 * smoke_amt

    glow_amt = dapple_mask * pearl * 0.78
    R = R * (1.0 - glow_amt) + 0.985 * glow_amt
    G = G * (1.0 - glow_amt) + 0.975 * glow_amt
    B = B * (1.0 - glow_amt) + 0.946 * glow_amt

    # Дымчато-угольные колени, скакательные суставы и мягкие серые чулочки (точно по референсу!)
    knee_smk = gauss2(0.326, 0.330, 0.058, 0.068) * 0.72
    hock_smk = gauss2(-0.356, 0.326, 0.058, 0.068) * 0.72
    low_leg  = (1.0 - np.clip((ty - 0.16) / 0.22, 0.0, 1.0)) * np.clip((np.abs(tz) - 0.16) / 0.14, 0.0, 1.0) * 0.22
    stocking = np.clip(np.maximum.reduce([knee_smk, hock_smk, low_leg]), 0.0, 0.74) * not_hoof
    R = R * (1.0 - stocking) + 0.25 * stocking
    G = G * (1.0 - stocking) + 0.255 * stocking
    B = B * (1.0 - stocking) + 0.275 * stocking

    # Область над крупом в атласе свободна. Две оси палитры задают
    # глубину резьбы и долю тёплой лазури внутри ноздрей, губ и уха.
    region = (u < .21) & (v > .735)
    dark = np.clip((u-.044)/.122,0,1)
    rose = np.clip((v-.766)/.104,0,1)
    r = .961-.777*dark+.43*rose
    g = .937-.785*dark+.105*rose
    b = .891-.747*dark+.067*rose
    # Верхняя полоска — цвет стекла с медовым нижним полумесяцем.
    iris_x,iris_y = (u-.12)/.077,(v-.955)/.034
    rho = np.hypot(iris_x,iris_y)
    rays = np.arctan2(iris_y,iris_x) * 39
    amber = np.clip(1-(v-.931)/.054,0,1)**1.5
    stripe = np.exp(-((rho-.723)/.194)**2)*(.31+amber)
    stripe *= 1+.087*np.sin(rays)+.051*np.sin(1.87*rays+rho)
    R = np.where(region,np.where(v>.91,.139+.523*stripe,r),R)
    G = np.where(region,np.where(v>.91,.069+.255*stripe,g),G)
    B = np.where(region,np.where(v>.91,.045+.085*stripe,b),B)

    # Локальная развёртка лба и ганаша над неиспользуемой частью атласа.
    z = (u-.636)/.90+.40
    y = (v-.85)/1.14+.82
    face_area = (u>.552) & (u<.727) & (v>.73)
    edge = np.clip(np.minimum(.91-y,y-.727)/.022,0,1)*np.clip((z-.333)/.020,0,1)
    def dab(cz,cy,w,h):
        return np.exp(-((z-cz)/w)**2-((y-cy)/h)**2)
    web = voronoi_dapples(z+.5*wx,y+.48*wy,61,64,seed=1.8)
    patina = fbm_2d(z*91,y*91)-.5
    dapple = np.clip((web-.21)/.34,0,1)*(.137*dab(.359,.793,.052,.05)+.059*dab(.394,.87,.058,.041))
    shade = dapple + .10*dab(.383,.843,.014,.018) + .48*dab(.414,.83,.020,.016)
    shade += .10*np.exp(-((z-.398-.56*(.806-y))/.009)**2-((y-.789)/.027)**2)
    shade = (shade+.09*patina)*edge
    R = np.where(face_area,.964-.84*shade,R)
    G = np.where(face_area,.938-.885*shade,G)
    B = np.where(face_area,.893-.83*shade,B)

    # Деликатная мягкая тень под животом
    belly_sh = gauss2(0.02, 0.425, 0.24, 0.052) * 0.16
    R *= (1.0 - belly_sh)
    G *= (1.0 - belly_sh)
    B *= (1.0 - belly_sh)

    # Тёмно-роговые резные копыта в самом низу ног
    hoof_h = Y_SOLE_F + 0.031 + .0005 * (tz<0)
    hoof_m = 1.0 - np.clip((ty - (hoof_h - 0.0015)) / 0.003, 0.0, 1.0)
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

    # Периодические по U волокна.
    ang = u * TAU
    wave = 0.010 * np.sin(v * TAU * 2.3 + ang * 2.0) + 0.005 * np.sin(v * TAU * 4.8 - ang * 3.0)
    uw = ang + wave * TAU * (0.20 + 0.80 * v)

    # Многоуровневая расчёсанная волокнистость (крупные пряди -> средние -> тончайшие волоски!)
    lock_broad = 0.5 + 0.5 * np.sin(uw * 6.0 + 0.65 * np.sin(v * TAU * 1.6 + ang))
    lock_mid   = 0.5 + 0.5 * np.sin(uw * 15.0 - 0.55 * np.sin(v * TAU * 2.8 - ang * 2.0))
    lock_fine  = 0.5 + 0.5 * np.sin(uw * 37.0 + 0.85 * np.sin(v * TAU * 2.1 + uw * 3.0))
    micro_silk = 0.5 + 0.5 * np.sin(uw * 79.0 + 0.40 * np.cos(v * TAU * 3.5))
    # Периодический 2D-шум (свёрнут по cos/sin угла U — гарантированно бесшовный!)
    p_noise = fbm_2d(np.cos(ang) * 2.6 + 5.1, np.sin(ang) * 2.6 + v * 4.2)
    t = 0.27 * lock_broad + 0.20 * lock_mid + 0.19 * lock_fine + 0.14 * micro_silk + 0.20 * p_noise

    # Тёплый шелковистый переход: слегка медовый корень (v -> 0), светлый кремово-льняной шёлк к кончикам!
    root_grad = 0.86 + 0.18 * np.clip(v / 0.35, 0.0, 1.0)
    lum = (0.662 + 0.468 * t) * root_grad

    R = np.clip(0.997 * lum, 0.0, 1.0)
    G = np.clip(0.925 * lum, 0.0, 1.0)
    B = np.clip(0.80 * lum, 0.0, 1.0)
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
    # На крыльях та же кожа простёгана, на сиденье оставлена гладкой.
    quilting = np.clip((np.abs(u-.5)-.193)*30,0,1)
    grain = value_noise_2d(u*210,v*210)
    mul = (.86+.26*pat+.07*(grain-.5))*(1+quilting*(.14*puff-.30*seam))
    mul += .075*(1-quilting)
    R = np.clip(0.615 * mul, 0.0, 1.0)
    G = np.clip(0.341 * mul, 0.0, 1.0)
    B = np.clip(0.194 * mul, 0.0, 1.0)
    rgba = np.stack([R, G, B, np.ones_like(R)], axis=-1).astype(np.float32)
    save_rgba_png(rgba, SADDLE_PNG, alpha=False)


bake_coat_texture()
bake_hair_strand_texture()
bake_saddle_leather_texture()


# =============================================================================
# Материалы Blender и glTF
# =============================================================================
def make_pbr_mat(name, color=(0.8, 0.8, 0.8, 1.0), rough=0.5, metal=0.0, img_path=None, double_sided=False):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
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
        if not img.packed_file:
            img.pack()
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = img
        nt.nodes.active = tex
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


mat_coat     = make_pbr_mat("Horse_Coat",      (0.95, 0.94, 0.90, 1.0), rough=0.42, img_path=COAT_PNG)
mat_hair     = make_pbr_mat("Horse_Hair",      (0.96, 0.92, 0.82, 1.0), rough=0.62, img_path=HAIR_PNG, double_sided=True)
mat_eye_iris = make_pbr_mat("Horse_Eye_Iris",  (1, 1, 1, 1), rough=0.04, img_path=COAT_PNG)
mat_eye_pup  = make_pbr_mat("Horse_Eye_Pupil", (0.005, 0.002, 0.002, 1.0), rough=0.02)
mat_eye_gl   = make_pbr_mat("Horse_Eye_Glint", (1.00, 0.99, 0.96, 1.0), rough=0.02)
mat_eyelid   = make_pbr_mat("Horse_Eyelid",    (1, 1, 1, 1), rough=0.52, img_path=COAT_PNG)
mat_velvet   = make_pbr_mat("Saddle_Velvet",   (0.28, 0.013, 0.035, 1.0), rough=0.90, double_sided=True)
mat_gold     = make_pbr_mat("Saddle_Trim",     (0.84, 0.55, 0.17, 1.0), rough=0.32, metal=0.60)
mat_saddle   = make_pbr_mat("Saddle_Leather",  (0.50, 0.25, 0.12, 1.0), rough=0.42, img_path=SADDLE_PNG, double_sided=True)
mat_tack     = make_pbr_mat("Tack_Leather",    (0.245, 0.095, 0.042, 1.0), rough=0.44)
mat_brass    = make_pbr_mat("Tack_Brass",      (0.87, 0.59, 0.21, 1.0), rough=0.22, metal=0.90)
mat_rocker   = make_pbr_mat("Rocker_Wood",     (0.056, 0.136, 0.104, 1.0), rough=0.50)

horse_body.data.materials.append(mat_coat)


# =============================================================================
# 3. ЖИВЫЕ АНТИКВАРНЫЕ ЯНТАРНО-КАРИЕ СТЕКЛЯННЫЕ ГЛАЗА И НЕЖНЫЕ ВЕКИ!
# =============================================================================
print("[3/6] Стеклянные глаза и живые миндалевидные веки...")
bm_iris, bm_pup, bm_glint, bm_lid = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()


def close_sweep(bm, rings, closed):
    for a,b in zip(rings,rings[1:]):
        bridge(bm,a,b)
    if closed:
        bridge(bm,rings[-1],rings[0])
    else:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))


def tangents(path, closed):
    m = len(path)
    for i in range(m):
        prev = path[(i-1)%m] if closed else path[max(i-1,0)]
        nxt = path[(i+1)%m] if closed else path[min(i+1,m-1)]
        yield (nxt-prev).normalized()


def add_round_tube_bmesh(bm, pts_b, radius=.003, rad=7, closed=False):
    axes = list(tangents(pts_b,closed))
    normals = [axes[0].orthogonal().normalized()]
    for a,b in zip(axes,axes[1:]+axes[:1]):
        normals.append(a.rotation_difference(b) @ normals[-1])
    # Разнести поворот репера по длине, замкнуть шов общими вершинами.
    twist = math.atan2(axes[0].dot(normals[-1].cross(normals[0])),
                       normals[0].dot(normals[-1])) if closed else 0
    rings = []
    for i,(pt,t,n) in enumerate(zip(pts_b,axes,normals)):
        b = t.cross(n)
        ring = []
        for j in range(rad):
            a = TAU*j/rad + twist*i/len(axes)
            ring.append(bm.verts.new(pt+radius*(n*math.cos(a)+b*math.sin(a))))
        rings.append(ring)
    close_sweep(bm,rings,closed)


# Стеклянная вставка и радужка лежат в общей касательной плоскости
# бокового ската лба. Контур линзы следует рельефу глазницы.
bm_skin = bmesh.new()
skin_uv = bm_skin.loops.layers.uv.verify()
lash_uv = bm_lid.loops.layers.uv.verify()
iris_uv = bm_iris.loops.layers.uv.verify()
for s in (-1,1):
    axis = p3(s*.74,.12,.67).normalized()
    across = p3(-s*.67,0,.74).normalized()
    up = across.cross(axis)*s
    center = p3(s*.042,.830,.414)
    center = bvh_body.ray_cast(center+axis*.04,-axis)[0]
    count = 32
    rim, coords = [], []
    for k in range(count):
        a = TAU*k/count
        u = 15.7*math.cos(a)
        v = (11.7 if math.sin(a)>0 else 10.8)*math.sin(a)*(1-.235*math.cos(a)**2)-.097*u
        coords.append((u,v))
        start = center + .001*(across*u+up*v)
        rim.append(bvh_body.ray_cast(start+axis*.04,-axis)[0])
    # Непрерывная выпуклая линза, слегка выступающая из-под век.
    def glass(k,r):
        u,v = coords[k]
        z = (rim[k]-center).dot(axis)
        depth = .0096 - .000020*(u*u+v*v)*r*r
        depth = lerp(depth,z+.00038,r**3.55)
        return center + .001*r*(across*u+up*v) + axis*depth

    for bm, size, steps in [(bm_iris,1,3),(bm_pup,.686,3)]:
        pole = bm.verts.new(glass(0,0)+axis*(.00024 if bm==bm_pup else 0))
        uvmap = {pole:(.12,.955)}
        for j in range(1,steps+1):
            ring = []
            for k,(u,v) in enumerate(coords):
                r = size*j/steps
                if bm==bm_pup:
                    r *= 1.075-.22*(u/15)**2-.077*(u/15)
                vert = bm.verts.new(glass(k,r)+axis*(.00024 if bm==bm_pup else 0))
                ring.append(vert)
                uvmap[vert] = (.12+.077*u*r/15.7,.955+.034*v*r/11.8)
            for k in range(count):
                vs = [pole,ring[k-1],ring[k]] if j==1 else [last[k-1],ring[k-1],ring[k],last[k]]
                f = bm.faces.new(vs if s<0 else vs[::-1])
                if bm==bm_iris:
                    for lp in f.loops:
                        lp[iris_uv].uv = uvmap[lp.vert]
            last = ring
    # Тонкая складка века плавно переходит в резную глазницу.
    for j,(width,raise_mm) in enumerate([(0,.42),(.85,1.42),(1.9,1.82),(3.4,1.24),(5.2,-.18)]):
        loop = []
        for k,(u,v) in enumerate(coords):
            amount = (1 if k<count//2 else .69)*(.55+.45*abs(math.sin(k*TAU/count)))
            exterior = (across*u+up*v).normalized()
            ray = rim[k] + exterior*width*.001*amount+axis*.025
            loc,n,_,_ = bvh_body.ray_cast(ray,-axis)
            loop.append(bm_skin.verts.new(loc+n*raise_mm*amount*.001))
        if j:
            for i in range(count):
                vertices = [prev[i-1],loop[i-1],loop[i],prev[i]]
                f = bm_skin.faces.new(vertices if s<0 else vertices[::-1])
                for lp in f.loops:
                    section = j if lp.vert in loop else j-1
                    lp[skin_uv].uv = (.044+.122*[.74,.56,.34,.29,.32][section],.77)
        prev = loop
    # Один замкнутый ресничный край, чуть полнее над глазом.
    lashes = []
    for k,pt in enumerate(rim):
        lift = .00040*smooth(-.07,.15,math.sin(k*TAU/count))
        side = (rim[(k+1)%count]-rim[k-1]).cross(axis).normalized()
        lash_center = pt+axis*.00036+up*lift
        lashes.append([bm_lid.verts.new(lash_center+side*((.00097+lift)*math.cos(a))
                                        +axis*(.001*math.sin(a)))
                       for a in np.linspace(0,TAU,4,endpoint=False)])
    close_sweep(bm_lid,lashes,True)
    for k,r,rad in [(8,.49,.00215),(6,.67,.00088)]:
        i, frac = divmod(k*count/48,1)
        sparkle = glass(int(i),r).lerp(glass(int(i)+1,r),frac)+axis*.00025
        add_ellipsoid(bm_glint,to_t3(sparkle),(rad,)*3,segs=10 if k==8 else 6,rings=5 if k==8 else 4)

for f in bm_lid.faces:
    for lp in f.loops:
        lp[lash_uv].uv = (.154,.77)
lid_mesh = bpy.data.meshes.new("LidSurface")
bm_skin.to_mesh(lid_mesh)
bm_skin.free()
bm_lid.from_mesh(lid_mesh)
bpy.data.meshes.remove(lid_mesh)
new_mesh_obj("Horse_Eye_Iris", bm_iris, mat_eye_iris)
new_mesh_obj("Horse_Eye_Pupil", bm_pup, mat_eye_pup)
new_mesh_obj("Horse_Eye_Glint", bm_glint, mat_eye_gl)
new_mesh_obj("Horse_Eyelid", bm_lid, mat_eyelid)


# =============================================================================
# 4. Рельеф волос идёт вдоль одной сетки с каждой стороны пряди.
# Оба края и концы замкнуты, отдельных наложенных клиньев нет.
print("[4/6] Грива, чёлка и хвост")
bm_hair = bmesh.new()
uv_hair = bm_hair.loops.layers.uv.verify()


def hair_face(verts, coords):
    f = bm_hair.faces.new(verts)
    for lp, (u,v) in zip(f.loops, coords):
        lp[uv_hair].uv = (u, .995 - .99*v)


def drape(rows, nu, nv, locks, spread, relief, fringe=False):
    # Контрольные линии от холки к ушам или поперёк лба.
    across = [catmull_rom(row, nu) for row in rows]
    grid = [catmull_rom([r[i] for r in across], nv) for i in range(nu+1)]
    layers = []
    for face in (1, -1):
        sheet = []
        for i, column in enumerate(grid):
            u = i/nu
            line = []
            for k, pt in enumerate(column):
                t = k/nv
                du = grid[min(i+1,nu)][k] - grid[max(i-1,0)][k]
                dv = column[min(k+1,nv)] - column[max(k-1,0)]
                normal = dv.cross(du).normalized()
                if not fringe:
                    normal.negate()
                phase = TAU*(locks*u + .105*math.sin(10*u+3*t) + .05*math.sin(t*9+u*19))
                curl = math.cos(phase)
                wave = math.sin(14*t+5*u) + .46*math.sin(22*t-7*u)
                flow = smooth(.14,.58,t)
                end = smooth(.66,1,t)
                rim = (max(0,math.sin(PI*u))*max(0,math.sin(PI*t)))**.34
                fluting = .79*curl - .15*math.cos(2*phase) + .21*math.sin(phase*2.6)
                loft = (1+.45*fluting)*rim
                if face < 0:
                    loft = -.48*rim
                p = pt + normal*(relief*loft + flow*wave*relief*.27)
                p += du.normalized()*(wave*spread*flow*1.28*(1-.72*smooth(.8,1,u)))
                if not fringe:
                    p.z += 2.5*math.sin(13*t+u*11)*flow*(1-end)
                    p.x += 3*flow*smooth(.68,.96,t)*(1-smooth(.2,.46,u))
                p += dv.normalized()*(end*spread*(.65*curl+.94*math.sin(15*u)))
                if face < 0 and (i in (0,nu) or k in (0,nv)):
                    v = layers[0][i][k]
                else:
                    v = bm_hair.verts.new(p3(*(p*.001)))
                line.append(v)
                if i and k:
                    hair_face([sheet[i-1][k-1],sheet[i-1][k],line[k],line[k-1]],
                              [(a/nu,b/nv) for a,b in [(i-1,k-1),(i-1,k),(i,k),(i,k-1)]])
            sheet.append(line)
        layers.append(sheet)


drape([
    [(-19,701,131),(-24,822,182),(-22,895,236),(-20,923,289),(-13,925,353)],
    [(-15,729,127),(-20,842,173),(-18,913,231),(-15,940,284),(-10,938,356)],
    [(  9,731,126),(  9,846,171),( 10,927,230),( 12,952,285),( 10,946,357)],
    [( 47,709,129),( 44,830,173),( 43,909,229),( 43,940,286),( 34,933,350)],
    [( 74,680,130),( 69,784,177),( 62,863,231),( 60,904,289),( 52,911,352)],
    [( 96,640,133),( 83,730,183),( 71,804,239),( 68,850,296),( 62,865,351)],
    [(119,602,154),(101,666,189),( 83,738,246),( 72,795,296),( 64,825,352)],
    [(120,575,164),(114,613,199),( 99,670,251),( 79,722,298),( 68,777,346)],
    [(118,558,176),(117,549,210),(113,589,253),( 86,629,302),( 68,723,341)],
], 88, 48, 6.45, 8.2, 12.6)

drape([
    [(-18,929,337),(0,932,338),(17,930,340)],
    [(-19,936,364),(0,941,362),(20,937,365)],
    [(-27,923,387),(0,931,391),(24,926,387)],
    [(-31,904,403),(-4,908,412),(23,904,407)],
    [(-34,884,418),(-12,886,430),(14,882,427)],
    [(-32,862,424),(-18,862,434),(2,860,431)],
    [(-25,851,432),(-12,834,441),(-6,848,437)],
], 40, 34, 3.15, 2.6, 5.9, True)

# Сечение хвоста разворачивается из почти вертикального в горизонтальное.
tail = catmull_rom([(600,-287,15),(604,-316,22),(598,-351,29),
                    (569,-382,35),(520,-400,40),(457,-406,43),
                    (389,-418,40),(329,-439,32),(282,-449,22),
                    (255,-442,10),(245,-435,1)], 52)
last = []
for k, (y,z,w) in enumerate(tail):
    t = k/(len(tail)-1)
    dy, dz, _ = tail[min(k+1,len(tail)-1)] - tail[max(0,k-1)]
    length = math.hypot(dy,dz)
    ring = []
    for i in range(48):
        u = i/48
        a = TAU*u + .18*math.sin(15*t) + .16*math.sin(19*t+u*TAU)
        ripple = 1 + .067*math.cos(8*a+1.9*t) + .026*math.cos(13*a-5*t)
        h = w*1.09*math.cos(a)*ripple
        x = w*math.sin(a)*ripple + 5*math.sin(14*t)*t
        ring.append(bm_hair.verts.new(p3(x*.001,(y-h*dz/length)*.001,(z+h*dy/length)*.001)))
    if k:
        for i in range(48):
            hair_face([last[i-1],last[i],ring[i],ring[i-1]],
                      [(j/48 if i else 1+j/48,l/52) for j,l in [(i-1,k-1),(i,k-1),(i,k),(i-1,k)]])
    if k in (0,52):
        bm_hair.faces.new(ring)
    last = ring
bmesh.ops.smooth_vert(bm_hair, verts=list(bm_hair.verts), factor=.75,
                      use_axis_x=True, use_axis_y=True, use_axis_z=True)
bmesh.ops.recalc_face_normals(bm_hair, faces=list(bm_hair.faces))
hair = new_mesh_obj("Horse_Hair", bm_hair, mat_hair)
bpy.context.view_layer.objects.active = hair
sm = hair.modifiers.new("Comb", 'SMOOTH')
sm.factor = .67
sm.iterations = 5
bpy.ops.object.modifier_apply(modifier=sm.name)


def simplify_surface(obj, budget):
    """Убираем вершины на пологих участках после моделирования и расчёта UV."""
    bpy.context.view_layer.objects.active = obj
    original = obj.data.copy()
    mod = obj.modifiers.new("Surface", 'DECIMATE')
    mod.ratio = budget / len(obj.data.loop_triangles)
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)

    # Вернуть плавный свет исходной поверхности, особенно в ложбинках гривы.
    src = original.vertices
    triangles = [tuple(t.vertices) for t in original.loop_triangles]
    tree = BVHTree.FromPolygons([v.co for v in src], triangles, all_triangles=True)
    normals = []
    for v in obj.data.vertices:
        point, _, index, _ = tree.find_nearest(v.co)
        a, b, c = (src[i] for i in triangles[index])
        normal = barycentric_transform(point, a.co, b.co, c.co, a.normal, b.normal, c.normal)
        normals.append(normal.normalized())
    obj.data.normals_split_custom_set_from_vertices(normals)
    bpy.data.meshes.remove(original)


simplify_surface(hair, 7050)


# 5. Сбруя
print("[5/6] Попона, седло и ремни")


def simplify_path(points, tolerance, closed=False):
    """Оставляем изгибы, ограничивая отклонение от хорды в метрах."""
    path = points + points[:1] if closed else points

    def section(lo, hi):
        a = path[lo]
        line = path[hi] - a
        length_sq = max(line.length_squared, 1e-16)
        worst, split = tolerance, None
        for i in range(lo+1,hi):
            d = path[i]-a
            t = min(1, max(0, line.dot(d)/length_sq))
            distance = (d-line*t).length
            if distance > worst:
                worst, split = distance, i
        if split is None:
            return [lo]
        return section(lo, split) + section(split, hi)

    keep = section(0,len(path)-1)
    return keep if closed else keep+[len(path)-1]


def add_flat_strap_bmesh(bm, pts_b, norms_b, width=0.010, thick=0.003, closed=False):
    hw, ht = width * 0.5, thick * 0.5
    prof = [(.82*hw, ht), (hw, 0), (.82*hw, -ht),
            (-.82*hw, -ht), (-hw, 0), (-.82*hw, ht)]
    keep = simplify_path(pts_b, .00036 if closed else .00062, closed)
    axes = list(tangents(pts_b,closed))
    rings = []
    for i in keep:
        pt, n, T = pts_b[i], norms_b[i], axes[i]
        N = n-T*n.dot(T)
        if N.length < 1e-5:
            N = Vector((0, 0, 1))
        N.normalize()
        B = T.cross(N).normalized()
        rings.append([bm.verts.new(pt+B*bw+N*nt) for bw,nt in prof])
    close_sweep(bm,rings,closed)


def add_brass_ring(bm, center_b, normal_b, major_r, minor_r=0.0024, segs=18, rad=4):
    n = normal_b.normalized()
    ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    u = n.cross(ref).normalized()
    v = n.cross(u).normalized()
    rings = []
    for a in np.linspace(0,TAU,segs,endpoint=False):
        radial = u*math.cos(a)+v*math.sin(a)
        center = center_b+radial*major_r
        rings.append([bm.verts.new(center+(radial*math.cos(b)+n*math.sin(b))*minor_r)
                      for b in np.linspace(0,TAU,rad,endpoint=False)])
    close_sweep(bm,rings,True)


# Все слои опираются на одну карту радиусов корпуса в полярных
# координатах (угол от спины, z). Сглаживаем саму карту до раскроя.
angles = np.linspace(0,PI,81)
longitudes = np.linspace(-.205,.135,69)
radii = np.empty((len(angles),len(longitudes)))
for i, a in enumerate(angles):
    for j, z in enumerate(longitudes):
        origin = p3(0,.552,z)
        d = p3(math.sin(a), math.cos(a), 0)
        radii[i,j] = bvh_body.ray_cast(origin, d)[3]
for _ in range(4):
    for axis in (0,1):
        pad = np.pad(radii, 1, mode='reflect')
        radii = (.25*np.roll(pad,1,axis)+.50*pad+.25*np.roll(pad,-1,axis))[1:-1,1:-1]


def wrap(a, z, off):
    u = abs(a) / PI * (len(angles)-1)
    v = (z-longitudes[0]) / (longitudes[-1]-longitudes[0]) * (len(longitudes)-1)
    i, j = min(int(u),len(angles)-2), min(int(v),len(longitudes)-2)
    r0, r1 = lerp(radii[i,j:j+2], radii[i+1,j:j+2], u-i)
    n = p3(math.sin(a), math.cos(a), 0)
    return p3(0,.552,z) + n * (lerp(r0,r1,v-j)+off)


bm_gold, bm_velvet, bm_saddle = bmesh.new(), bmesh.new(), bmesh.new()
bm_tack, bm_brass = bmesh.new(), bmesh.new()
uv_sad = bm_saddle.loops.layers.uv.verify()


def panel(bm, shape, nu, nv, uv=False):
    """Замкнутая выкройка с общей кромкой лицевой стороны и подкладки."""
    edges = []
    for top in (False,True):
        grid = []
        for i in range(nu+1):
            row = []
            for j in range(nv+1):
                a,z,h = shape(2*i/nu-1,2*j/nv-1,top)
                row.append(bm.verts.new(wrap(a,z,h)))
                if i and j:
                    f = bm.faces.new((grid[i-1][j-1],grid[i-1][j],row[j],row[j-1]))
                    if uv:
                        for lp, (x,y) in zip(f.loops, [(i-1,j-1),(i-1,j),(i,j),(i,j-1)]):
                            angle, pos, _ = shape(2*x/nu-1,2*y/nv-1,top)
                            lp[uv_sad].uv = (.5+angle*.32, .5+(pos+.01)*3.0)
            grid.append(row)
        edges.append([r[0] for r in grid[:-1]] + grid[-1][:-1] +
                     [r[-1] for r in grid[:0:-1]] + grid[0][:0:-1])
    bridge(bm,*edges)
    return [p.co.lerp(q.co,.9) for p,q in zip(*edges)]


def blanket(u,v,top):
    # Оттянутый задний угол и закруглённый передний.
    rear = -.137-.035*u**4
    front = .106-.006*u*u-.021*u**6
    z = lerp(rear,front,(v+1)*.5)
    a = u*(1.908+.048*v*v-.226*max(0,v)**6)
    return a,z,.007 if top else .003


panel(bm_velvet,blanket,48,32)
bmesh.ops.recalc_face_normals(bm_velvet,faces=list(bm_velvet.faces))
simplify_surface(new_mesh_obj("Saddle_Velvet", bm_velvet, mat_velvet), 1500)
# Для каждого края делаем отступ в двух координатах выкройки.
# У переднего угла нужен дополнительный запас на закругление.
for inset, radius in [(.004,.0022),(.011,.0014)]:
    path = []
    for edge in range(4):
        for k in range(48):
            t = 2*k/48-1
            u,v = ((t,-1),(1,t),(-t,1),(-1,-t))[edge]
            a,z,_ = blanket(u,v,True)
            a -= u*inset*(1+.43*max(v,0)**4)/.100
            z -= v*inset*(1+.36*u**4)
            path.append(Vector((a,z)))
    for _ in range(3):
        path = [(path[i-1]+p*2+path[(i+1)%len(path)])*.25 for i,p in enumerate(path)]
    cord = [wrap(a,z,.0077) for a,z in path]
    cord = [cord[i] for i in simplify_path(cord,.00056,True)]
    add_round_tube_bmesh(bm_gold,cord,radius=radius,rad=4,closed=True)


def flap(u,v,top):
    # Широкие крылья сходятся к хребту, чуть поданные вперёд внизу.
    a = 1.53*u*(1-.15*v**4)
    z = -.013+.016*u*u + .091*v*(1-.16*u**4)
    roll = .005*math.exp(-((abs(a)-.94)/.35)**2-((v-.68)/.23)**2)
    pad = .011*(1-smooth(.61,.90,abs(a)))
    return a,z,.025+roll if top else .019-pad


def seat(u,v,top):
    a = u*(.602-.102*v**4)
    z = -.012+.095*v*(1-.16*u**4)
    lift = (.023 if v<0 else .012)*v*v
    return a,z,.040+lift-.003*u*u if top else .028


# На луках и по краю крыла шаг меньше, чтобы сохранить силуэт, свет
# на сгибах и регулярность стёжки вплоть до самого канта.
def edge_spacing(t):
    return .24*t+.76*math.sin(t*PI/2)


for pattern, nu, nv, r in [(flap,20,10,.0034),(seat,12,12,.003)]:
    def cut(u,v,top):
        return pattern(edge_spacing(u),edge_spacing(v),top)

    rim = panel(bm_saddle,cut,nu,nv,True)
    rim = [p.lerp(rim[(i+1)%len(rim)],t) for i,p in enumerate(rim) for t in (.16,.84)]
    rim = [rim[i] for i in simplify_path(rim,.00045,True)]
    add_round_tube_bmesh(bm_tack,rim,radius=r,rad=4,closed=True)
bmesh.ops.recalc_face_normals(bm_saddle, faces=list(bm_saddle.faces))
new_mesh_obj("Saddle_Leather", bm_saddle, mat_saddle)


def stud(location, normal, radius):
    # Выпуклая латунная шляпка. Основание скрыто в коже.
    n = normal.normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    top = bm_brass.verts.new(location+n*radius)
    for k, angle in enumerate((.82,1.84)):
        center = location+n*(radius*math.cos(angle))
        ring = [bm_brass.verts.new(center+(u*math.cos(a)+v*math.sin(a))*radius*math.sin(angle))
                for a in np.linspace(0,TAU,9,endpoint=False)]
        if k:
            bridge(bm_brass,ring,prev)
        else:
            for i in range(len(ring)):
                bm_brass.faces.new((top,ring[i-1],ring[i]))
        prev = ring


for i in range(-4,5):
    a,z,h = seat(i/4.6,-.93,True)
    stud(wrap(a,z,h),p3(math.sin(a),math.cos(a),.47),.0026)


# Сгущение сетки только по скруглённым углам кожаных накладок.
def tab(shape, nu, nv):
    def clustered(u,v,top):
        return shape(math.sin(u*PI/2), math.sin(v*PI/2), top)
    panel(bm_tack,clustered,nu,nv)


# Подпруга заканчивается под крыльями. Дополнительный припуск
# над галуном постепенно уходит к нижней части грудной клетки.
def girth(a):
    return wrap(a,.033,.0035+.0105*(1-smooth(2.00,2.42,abs(a))))


arc = list(np.linspace(1.01,TAU-1.01,85))
arc = [a if a<=PI else a-TAU for a in arc]
add_flat_strap_bmesh(bm_tack,[girth(a) for a in arc],
                     [p3(math.sin(a),math.cos(a),0) for a in arc],.022,.004)
for s in (-1,1):
    # Пряжка на верхнем конце короткого приструга.
    a = 1.215*s
    n = p3(math.sin(a),math.cos(a),0)
    add_brass_ring(bm_brass,girth(a)+n*.002,n,.0115,.0016,8,3)
    # Откидная кожаная накладка над шнеллером.
    def skirt(u,v,top):
        return s*(.88+.218*u*(1-.194*v**4)), -.007+.036*v*(1-.16*u**4), .037 if top else .032

    tab(skirt,7,7)
    for v in (-.68,.68):
        stud(wrap(*skirt(-.45,v,True)),p3(s,.65,0),.0028)

    # Шнеллер закрыт накладкой и связан с крылом парой заклёпок.
    for z in (-.031,.017):
        pin = wrap(s*.80,z,.029)
        add_ellipsoid(bm_brass,to_t3(pin),(.0048,.0048,.0021),segs=6,rings=3)
    strap = [wrap(s*a,-.007,.029) for a in np.linspace(.83,1.40,13)]
    strap.extend([p3(s*.128,y,-.007) for y in (.557,.536,.501,.45,.397,.382)])
    normals = [p3(s*math.sin(a),math.cos(a),0) for a in np.linspace(.83,1.40,13)]
    normals.extend([p3(s,0,0)]*6)
    add_flat_strap_bmesh(bm_tack,strap,normals,.015,.0035)
    # Хлястик оборачивается вокруг верхней дуги стремени.
    curve = [p3(s*(.123+.005*math.cos(a)),.382-.005*math.sin(a),-.007)
             for a in np.linspace(0,PI,10)]
    add_flat_strap_bmesh(bm_tack,curve+[p3(s*.124,.396,-.007),p3(s*.124,.424,-.007)],
                         [p3(s*math.cos(a),-math.sin(a),0) for a in np.linspace(0,PI,10)]+[p3(-s,0,0)]*2,.015,.003)
    add_ellipsoid(bm_brass,(s*.129,.403,-.007),(.0018,.0021,.0021),segs=6,rings=3)
    arch = [p3(s*.123,.329,-.034)]
    arch += [p3(s*.123,.346+.036*math.sin(a),-.007-.027*math.cos(a)) for a in np.linspace(0,PI,14)]
    arch.append(p3(s*.123,.329,.020))
    add_round_tube_bmesh(bm_brass,arch,.0028,4)
    tread = bmesh.ops.create_cube(bm_brass,size=1.)
    for v in tread['verts']:
        v.co = p3(s*.123+v.co.x*.017,.329+v.co.z*.006,-.007-v.co.y*.059)

# Нагрудник пряжками соединён с передним краем крыльев.
chest, chest_n = project_to_body((0,.550,.38),(0,0,-1),.005)
add_brass_ring(bm_brass,chest,chest_n,.012,.0026,12,4)
for s in (-1,1):
    # Усиленный язычок под кольцом припасован к передней подушке крыла.
    def tongue(u,v,top):
        return (s*(1.01+.088*u*(1-.15*v**4)), .061+.017*v*(1-.17*u**4),
                .033 if top else .029)

    tab(tongue,4,4)
    stud(wrap(*tongue(0,-.62,True)),p3(s,.5,0),.0024)
    anchor = wrap(s*1.01,.074,.034)
    add_brass_ring(bm_brass,anchor,p3(s,.4,0),.009,.002)
    points = [anchor, wrap(s*1.026,.086,.033)]
    normals = [p3(s,.4,0)]*2
    for t in np.linspace(0,1,34):
        a = 1.57*(1-t)
        origin = p3(0,.607-.054*t,.146)
        d = p3(s*math.sin(a),0,math.cos(a))
        hit,n,_,_ = bvh_body.ray_cast(origin,d)
        gap = .0035+.003*(1-smooth(0,.24,t))
        points.append(hit+n*gap)
        normals.append(n)
    points.insert(2,wrap(s*1.07,.109,.019))
    normals.insert(2,p3(s,.4,0))
    points[-1] = chest
    add_flat_strap_bmesh(bm_tack,points,normals,.011,.003)
pts, normals = [chest],[chest_n]
for t in np.linspace(0,1,42):
    origin = p3(0,.54,.16-.127*t*t)
    d = p3(0,-math.sin(t*PI/2),math.cos(t*PI/2))
    pt,n,_,_ = bvh_body.ray_cast(origin,d)
    pts.append(pt+n*.004)
    normals.append(n)
add_flat_strap_bmesh(bm_tack,pts,normals,.012,.003)

# Уздечка
# Проекция с ближней оболочки к оси головы.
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
    orig = p3(c.x + d.x * 0.095, c.y + d.y * 0.095, c.z + d.z * 0.095)
    dir_b = (p3(c.x, c.y, c.z) - orig).normalized()
    loc, norm, _idx, dist = bvh_body.ray_cast(orig, dir_b, 0.11)
    if loc is None or dist > 0.095:
        loc, norm, _idx, _d = bvh_body.find_nearest(p3(c.x + d.x * 0.045, c.y + d.y * 0.045, c.z + d.z * 0.045))
    return loc + norm * offset, norm


# Ремни оголовья. Оба края ленты повторяют выпуклость головы.
def fitted(path, width, gap=.0018, closed=False):
    centers = [p.copy() for p in path]
    for _ in range(6):
        centers = [p if not closed and i in (0,len(path)-1) else
                   (centers[i-1]+2*p+centers[(i+1)%len(path)])*.25
                   for i,p in enumerate(centers)]
    points, normals = [], []
    for i,(c,t) in enumerate(zip(centers,tangents(centers,closed))):
        p,n,_,_ = bvh_body.find_nearest(c)
        side = t.cross(n).normalized()
        # Найти наиболее выступающую точку под всей шириной кожи.
        lift = max((bvh_body.find_nearest(p+side*w)[0]-p).dot(n)
                   for w in (-width/2,0,width/2))
        offset = gap(i/(len(path)-1)) if callable(gap) else gap
        points.append(p+n*(offset+lift))
        normals.append(n)
    for _ in range(2):
        relaxed = []
        for i,p in enumerate(points):
            if not closed and i in (0,len(points)-1):
                relaxed.append(p)
                continue
            d = (points[i-1]+points[(i+1)%len(points)]-2*p)*.32
            n = normals[i]
            relaxed.append(p+d-n*min(d.dot(n),0))
        points = relaxed
    for _ in range(4):
        normals = [n if not closed and i in (0,len(path)-1) else
                   (normals[i-1]+2*n+normals[(i+1)%len(path)]).normalized()
                   for i,n in enumerate(normals)]
    add_flat_strap_bmesh(bm_tack,points,normals,width,.0025,closed)
    return points,normals


nose = [head_wrap(.706+.014*math.cos(a),a)[0] for a in np.linspace(-PI,PI,56,endpoint=False)]
fitted(nose,.010,.00185,True)
brow = [head_wrap(.135+.025*math.cos(a),a)[0] for a in np.linspace(-1.53,1.53,34)]
brow_pts,_ = fitted(brow,.0095,.0021)
crown = catmull_rom([brow_pts[0],p3(-.054,.901,.35),p3(-.037,.922,.336),
                     p3(0,.939,.332),p3(.037,.922,.336),p3(.054,.901,.35),brow_pts[-1]],48)
fitted(crown,.010,.0023)

throat = catmull_rom([brow_pts[0],p3(-.058,.837,.357),p3(-.056,.798,.351),
                      p3(-.032,.779,.354),p3(0,.755,.375),
                      p3(.032,.779,.354),p3(.056,.798,.351),
                      p3(.058,.837,.357),brow_pts[-1]],60)
fitted(throat,.0078,.00205)


bit_rings = []
eyelets = []
for s in (-1,1):
    z_path = [(870,374),(850,379),(823,387),(803,395),
              (775,409),(748,421),(720,432),(699,440),(684,445)]
    cheek = [project_to_body((s*.14,y*.001,z*.001),(-s,0,0))[0]
             for y,z in catmull_rom(z_path,52)]
    cheek[0] = brow_pts[0 if s<0 else -1]
    def cheek_height(t):
        return .00235 + .0027*math.exp(-((t-.73)/.065)**2) + .0042*smooth(.84,1,t)

    pts,ns = fitted(cheek,.009,cheek_height)
    for i in (20,24,28):
        eyelets.append((pts[i]+ns[i]*.00164,ns[i]))
    # Кожаные шлёвки у пряжки и трензельного кольца.
    for i in (10,18,47):
        n = ns[i]
        t = (pts[i+1]-pts[i-1]).normalized()
        b = t.cross(n).normalized()
        keeper = [pts[i]+b*w+n*h for w,h in
                  [(-.005,.0002),(-.0048,.002),(-.003,.0024),(.003,.0024),(.0048,.002),(.005,.0002)]]
        add_flat_strap_bmesh(bm_tack,keeper,[n]*len(keeper),.0031,.0015)
    for i in (0,14):
        n = ns[i]
        pin = pts[i]+n*.0016
        add_brass_ring(bm_brass,pin,n,.006 if i==0 else .0056,.00165,20,4)
        if i==0:
            add_ellipsoid(bm_brass,to_t3(pin),(.0032,)*3,segs=6,rings=4)
    # Точки крепления принятых поводьев в системе Three.js.
    bit_p = (p3(-.0382511653,.679891944,.447869897) if s<0 else
             p3(.0382385143,.679873228,.4478384254))
    bit_rings.append(bit_p)
    add_brass_ring(bm_brass,bit_p,p3(s,0,0),.0132,.00235,20,4)

# Латунное грызло трензеля внутри приоткрытых губ!
add_round_tube_bmesh(bm_brass, [bit_rings[0], p3(0.0, 0.673, 0.448), bit_rings[1]], radius=0.0032, rad=6)

# Поводья огибают гриву и ложатся на холку.
rein_ctrl = [
    bit_rings[0], p3(-.071,.658,.366), p3(-.088,.654,.285),
    p3(-.096,.665,.209), p3(-.083,.687,.147), p3(-.043,.700,.116),
    p3(0,.702,.110), p3(.042,.701,.113), p3(.081,.686,.119),
    p3(.115,.665,.153), p3(.129,.648,.225), p3(.115,.646,.301),
    p3(.084,.657,.372), bit_rings[1],
]
r_pts = catmull_rom(rein_ctrl, 78)
r_nrms = [p3(math.sin(a),math.cos(a),0) for a in
          [PI*(smooth(21,50,i)-.5) for i in range(len(r_pts))]]
# Изолированная проверка всей ширины повода до присоединения к сбруе.
bm_reins = bmesh.new()
add_flat_strap_bmesh(bm_reins,r_pts,r_nrms,.0085,.0025)
reins_tree = BVHTree.FromBMesh(bm_reins)
bpy.context.view_layer.update()
hair_tree = BVHTree.FromObject(hair,bpy.context.evaluated_depsgraph_get())
assert not reins_tree.overlap(hair_tree) and not reins_tree.overlap(bvh_body)
bm_reins.free()
add_flat_strap_bmesh(bm_tack,r_pts,r_nrms,.0085,.0025)

# Односторонние ободки строим после пересчёта нормалей замкнутых колец.
# Обход от наружного края к внутреннему задаёт лицевую сторону люверса.
leather_tree = BVHTree.FromBMesh(bm_tack)
for center,n in eyelets:
    point, normal, _, _ = leather_tree.ray_cast(center+n*.003,-n)
    assert point and normal.dot(n) > .9
    n = normal
    center = point+n*.00010
    u = n.orthogonal().normalized()
    b = n.cross(u)
    rings = [[bm_brass.verts.new(center+(u*math.cos(a)+b*math.sin(a))*radius)
              for a in np.linspace(0,TAU,9,endpoint=False)] for radius in (.00124,.00062)]
    bridge(bm_brass,*rings)

tack = new_mesh_obj("Tack_Leather", bm_tack, mat_tack)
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
    end = smooth(.521,.56,abs(z))
    return .056 + .010*smooth(.36,.54,abs(z)) - .035*end


for s in (-1, 1):
    # Внутренняя грань за наружной стенкой копыта. Между полозьями
    # на высоте подошвы поверхность площадки остаётся плоской.
    half_width = .014
    cx = s * .118
    # При шаге 28 мм отклонение хорды от параболы не превышает 0.04 мм.
    n_seg = 40
    top_l, top_r, bot_l, bot_r = [], [], [], []
    for k in range(n_seg + 1):
        z = lerp(-0.560, 0.560, k / n_seg)
        yb, yt = y_bot(z), y_bot(z) + rail_h(z)
        top_l.append(bm_rocker.verts.new(p3(cx - half_width, yt, z)))
        top_r.append(bm_rocker.verts.new(p3(cx + half_width, yt, z)))
        bot_l.append(bm_rocker.verts.new(p3(cx - half_width, yb, z)))
        bot_r.append(bm_rocker.verts.new(p3(cx + half_width, yb, z)))
    for k in range(n_seg):
        bm_rocker.faces.new((top_l[k], top_r[k], top_r[k + 1], top_l[k + 1]))
        bm_rocker.faces.new((bot_r[k], bot_l[k], bot_l[k + 1], bot_r[k + 1]))
        bm_rocker.faces.new((bot_r[k], top_r[k], top_r[k + 1], bot_r[k + 1]))
        bm_rocker.faces.new((top_l[k], bot_l[k], bot_l[k + 1], top_l[k + 1]))
    bm_rocker.faces.new((bot_l[0], top_l[0], top_r[0], bot_r[0]))
    bm_rocker.faces.new((bot_r[-1], top_r[-1], top_l[-1], bot_l[-1]))

    for ez in (-1, 1):
        z_tip = ez * 0.527
        y_ctr = y_bot(z_tip) + 0.036
        ret_vol = bmesh.ops.create_cone(
            bm_rocker, cap_ends=True, cap_tris=False, segments=16,
            radius1=0.033, radius2=0.033, depth=2*half_width+.001,
        )
        rot_y = Matrix.Rotation(PI * 0.5, 4, 'Y')
        for v in ret_vol['verts']:
            v.co = (rot_y @ v.co) + p3(cx, y_ctr, z_tip)
        vol_pts = []
        for k in range(14):
            t = k / 13.0
            a = t * TAU * 1.15
            r = lerp(0.022, 0.005, t)
            vol_pts.append(p3(cx + s * (half_width+.0008), y_ctr + math.sin(a) * r, z_tip - ez * math.cos(a) * r))
        add_round_tube_bmesh(bm_gold, vol_pts, radius=0.0017, rad=3, closed=False)

    stripe_pts = [p3(cx + s * (half_width+.0006), y_bot(z) + rail_h(z) * 0.52, z) for z in [lerp(-0.504, 0.504, k / 20) for k in range(21)]]
    add_round_tube_bmesh(bm_gold, stripe_pts, radius=.0014, rad=3)
    fine_line = [p3(cx+s*(half_width+.0004),y_bot(z)+.010,z) for z in np.linspace(-.492,.492,19)]
    add_round_tube_bmesh(bm_gold,fine_line,radius=.00078,rad=3)
    for ez in (-1,1):
        add_ellipsoid(bm_gold, (cx+s*(half_width+.0006), y_bot(.492)+.010, ez*.492),
                      (.0011,.0023,.0023), segs=5, rings=3)

for zz in (-0.115, -0.058, 0.000, 0.058, 0.115):
    yt = y_bot(zz) + 0.055
    ret = bmesh.ops.create_cube(bm_rocker, size=1.0)
    for v in ret['verts']:
        v.co = p3(v.co.x * 0.254, yt + v.co.z * 0.016, zz - v.co.y * 0.049)
    edges = {e for v in ret['verts'] for e in v.link_edges}
    bmesh.ops.bevel(bm_rocker,geom=list(edges),offset=.0022,segments=1,affect='EDGES')

for zz, y_top_pad in ((0.415, Y_SOLE_F), (-0.418, Y_SOLE_R)):
    ret = bmesh.ops.create_cube(bm_rocker, size=1.0)
    for v in ret['verts']:
        v.co = p3(v.co.x * 0.250, (y_top_pad - 0.010) + v.co.z * 0.020, zz - v.co.y * 0.096)

for ez in (-1, 1):
    zz = ez * 0.515
    yy = y_bot(zz) + 0.054
    ret = bmesh.ops.create_cone(bm_rocker, cap_ends=True, cap_tris=False, segments=10, radius1=0.016, radius2=0.016, depth=0.256)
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

meshes = [o for o in scene.objects if o.type == 'MESH']
total_tris = sum(len(o.data.loop_triangles) for o in meshes)
print(f"=== Суммарно треугольников в сцене: {total_tris} ===")
for o in meshes:
    print(f"  - {o.name:18s}: {len(o.data.loop_triangles):6d} tris")

assert total_tris <= 48000
assert {o.active_material.name for o in meshes} == {
    "Horse_Coat", "Horse_Hair", "Horse_Eye_Iris", "Horse_Eye_Pupil",
    "Horse_Eye_Glint", "Horse_Eyelid", "Saddle_Velvet", "Saddle_Trim",
    "Saddle_Leather", "Tack_Leather", "Tack_Brass", "Rocker_Wood",
}
depsgraph = bpy.context.evaluated_depsgraph_get()
tack_tree = BVHTree.FromObject(tack, depsgraph)
assert not tack_tree.overlap(bvh_body)
for name in ("Saddle_Velvet", "Saddle_Trim"):
    assert not tack_tree.overlap(BVHTree.FromObject(scene.objects[name], depsgraph))

verts = [v.co for o in meshes for v in o.data.vertices]
min_margin_above_parabola = min(v.z - y_bot(-v.y) for v in verts)
max_abs_x = max(abs(v.x) for v in verts)
print(f"{min_margin_above_parabola=:.9f} {max_abs_x=:.9f}")

assert min_margin_above_parabola >= -.0001 and max_abs_x <= .1351
assert max(abs(v.y) for v in verts) <= .560001
assert .98 <= max(v.z for v in verts) <= 1.00
assert 18000 <= len(horse_body.data.polygons) <= 25000
# Проверяем всю границу опоры после применения модификаторов.
rocker_tree = BVHTree.FromObject(rocker_obj, bpy.context.evaluated_depsgraph_get())
contacts = set()
for v in horse_body.data.vertices:
    sole = Y_SOLE_F if v.co.y < 0 else Y_SOLE_R
    if abs(v.co.z-sole) < 1e-7:
        contacts.add((v.co.x > 0, v.co.y < 0))
        hit = rocker_tree.ray_cast(v.co + Vector((0,0,.02)), Vector((0,0,-1)))[0]
        assert hit and abs(hit.z-sole) < 1e-7, "Копыто вне опорной площадки"

assert len(contacts) == 4


def pack_attributes(path):
    """Уплотнить атрибуты GLB без декодера и без округления координат вершин."""
    with open(path, 'rb') as src:
        raw = src.read()
    json_size, = struct.unpack_from('<I', raw, 12)
    gltf = json.loads(raw[20:20+json_size])
    binary = memoryview(raw)[28+json_size:]
    views = gltf['bufferViews']
    blocks = []
    for view in views:
        offset = view.get('byteOffset', 0)
        blocks.append(binary[offset:offset+view['byteLength']])

    # Blender добавляет в WebP профиль sRGB. Для baseColor это уже стандарт
    # glTF. Оставляем непрозрачный VP8 без лишнего ICC и без перекодирования.
    assert len(gltf['images']) == 3
    for image in gltf['images']:
        assert image['mimeType'] == 'image/webp'
        i = image['bufferView']
        webp = blocks[i]
        if webp[12:16] == b'VP8X' and webp[20] == 0x20 and webp[30:34] == b'ICCP':
            size, = struct.unpack_from('<I', webp, 34)
            start = 38 + size + size % 2
            if webp[start:start+4] == b'VP8 ' and 'sRGB'.encode('utf-16-be') in webp[38:start].tobytes():
                blocks[i] = struct.pack('<4sI4s', b'RIFF', len(webp)-start+4, b'WEBP') + webp[start:]

    assert len(gltf['buffers']) == 1
    for mesh in gltf['meshes']:
        for primitive in mesh['primitives']:
            indices = gltf['accessors'][primitive['indices']]
            if indices['componentType'] == 5123:
                i = indices['bufferView']
                assert not indices.get('byteOffset') and views[i]['byteLength'] == 2*indices['count']
                faces = np.frombuffer(blocks[i], dtype='<u2')
                if faces.max() < 255:
                    blocks[i] = faces.astype('u1').tobytes()
                    indices['componentType'] = 5121
            for key, index in primitive['attributes'].items():
                if key not in ('NORMAL', 'TEXCOORD_0'):
                    continue
                acc = gltf['accessors'][index]
                i = acc['bufferView']
                view = views[i]
                # Экспортёр создаёт отдельный плотно упакованный буфер на атрибут.
                assert acc['componentType'] == 5126 and not acc.get('byteOffset')
                assert 'byteStride' not in view
                values = np.frombuffer(blocks[i], dtype='<f4')
                if key == 'NORMAL':
                    # На левкасе сохраняем точность бликов. Шаг VEC3 кратен 4 байтам.
                    fine = mesh['name'] == 'Horse_Body'
                    array = np.zeros((acc['count'], 4), dtype='<i2' if fine else 'i1')
                    array[:, :3] = np.rint(values.reshape(-1,3) * (32767 if fine else 127))
                    acc['componentType'] = 5122 if fine else 5120
                    view['byteStride'] = array.strides[0]
                else:
                    # При схлопывании граничных рёбер прядей возможен
                    # небольшой выход UV за пределы исходной выкройки.
                    if mesh['name'] == 'Horse_Hair':
                        values = np.clip(values,0,1)
                    assert values.min() >= 0 and values.max() <= 1
                    assert values.size == 2*acc['count']
                    array = np.rint(values*65535).astype('<u2')
                    acc['componentType'] = 5123
                acc['normalized'] = True
                blocks[i] = array.tobytes()

    for key in ('extensionsUsed', 'extensionsRequired'):
        gltf.setdefault(key, []).append('KHR_mesh_quantization')
    data = bytearray()
    for view, block in zip(views, blocks):
        view.update(byteOffset=len(data), byteLength=len(block))
        data.extend(block)
        data.extend(bytes(-len(data) % 4))
    gltf['buffers'][0]['byteLength'] = len(data)
    meta = json.dumps(gltf, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    with open(path, 'wb') as out:
        out.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(data), len(meta), b'JSON'))
        out.write(meta)
        out.write(struct.pack('<I4s', len(data), b'BIN\0'))
        out.write(data)


bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format='GLB',
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='WEBP',
    export_image_quality=92,
)
pack_attributes(GLB_OUT)
assert os.path.getsize(GLB_OUT) <= 950_000
print(f"=== Экспортировано в {GLB_OUT} ({os.path.getsize(GLB_OUT) / 1024:.1f} КБ) ===")
