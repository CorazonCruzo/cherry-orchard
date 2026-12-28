"""
Интерактивная панель-каталог моделей детской комнаты для Blender 5.x.
Даёт список моделей комнаты: один клик — на экране остаётся ТОЛЬКО эта модель,
камера сама приближается и выставляет удобный ракурс 3/4, можно покрутить со всех сторон,
подвигать стрелками/кольцами и включить живое движение (качание лошадки, вращение волчка/юлы,
круговой обзор 360°).

Запуск:
    ~/.local/bin/blender tools/nursery-inspect.blend --python tools/nursery-viewer-panel.py
"""
import math
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

# Имя объекта, русская подпись, азимут, движение.
MODEL_CATALOG = [
    ("Rocking_Horse",         "Лошадка-качалка",      -1.25, "horse"),
    ("Cupboard",              "Книжный шкаф",         -1.25, None),
    ("Bed",                   "Кровать",              -0.65, None),
    ("Bed_Quilt",             "Пуховое одеяло",       -0.24, None),
    ("Bed_Toys",              "Мишка, зайчик и сказки", -0.25, None),
    ("Bisque_Doll",           "Кукла бисквитная",     -0.75, None),
    ("Pillows",               "Подушки",              -0.70, None),
    ("Chest_Of_Drawers",      "Комод",                -0.45, None),
    ("Watercolor_Table",      "Столик с акварелью",   -0.95, None),
    ("Nursery_Chair",         "Детский стульчик",     -0.85, None),
    ("Braided_Rug",           "Плетёный коврик",      -0.85, None),
    ("Toy_Drum",              "Барабан",              -0.85, None),
    ("Alphabet_Blocks",       "Кубики с буквами",     -0.95, None),
    ("Spinning_Top",          "Волчок",               -0.85, "top"),
    ("Yula",                  "Юла",                  -0.85, "yula"),
    ("Cerso_Game",            "Серсо",                -1.15, None),
    ("Butterfly_Net",         "Сачок",                -1.15, None),
    ("Toy_Sailboat",          "Парусник",             -0.55, None),
    ("Porcelain_Shepherdess", "Фарфоровая пастушка",  -0.45, None),
    ("Night_Lamp_Shade",      "Плафон ночника",       -0.65, None),
    ("Wall_Pictures",         "Картины и пяльцы",     -0.35, None),
    ("Curtains",              "Занавески",            -1.45, None),
]

CATALOG_MAP = {name: (label, az, motion) for name, label, az, motion in MODEL_CATALOG}

# Скрытые по умолчанию элементы оболочки в режиме «Вся комната»
CUTAWAY_SHELL = {"Nursery_Ceiling", "Wall_South_Cutaway", "Wall_East_Cutaway"}

# Глобальное состояние просмотрщика (живёт внутри сессии Blender)
STATE = {
    "mode": "room",             # "room" | "solo"
    "active_model": "",         # имя изолированной модели
    "rest_poses": {},           # name -> (Vector loc, Euler rot, Vector scale)
    "motion_running": False,    # живая физика (лошадка / волчок / юла)
    "turntable_running": False, # плавное вращение 360°
    "motion_t": 0.0,
    "show_floor_ref": False,    # показывать ли пол в соло-режиме
    "show_wireframe": False,
    "gizmo_mode": "MOVE",       # "MOVE" | "ROTATE" | "NONE"
    "timer_registered": False,
}

# Константы точной кинематики лошадки из src/rooms/nursery.js
HORSE_RY = -0.78
HORSE_Y0 = 0.012
HORSE_K = 0.20
HORSE_FLOOR = 0.0015
HORSE_HALF_W = 0.135


def get_objects_col():
    return bpy.data.collections.get("01_Furniture_and_Toys")


def get_shell_col():
    return bpy.data.collections.get("02_Room_Shell")


def capture_rest_poses():
    """Запоминает точные исходные позиции всех моделей комнаты при старте."""
    col = get_objects_col()
    if not col:
        return
    for obj in col.objects:
        if obj.name not in STATE["rest_poses"]:
            STATE["rest_poses"][obj.name] = (
                obj.location.copy(),
                obj.rotation_euler.copy(),
                obj.scale.copy(),
            )


def restore_object_pose(name):
    """Возвращает конкретную модель в её исходную позу."""
    obj = bpy.data.objects.get(name)
    pose = STATE["rest_poses"].get(name)
    if obj and pose:
        loc, rot, scl = pose
        obj.location = loc.copy()
        obj.rotation_euler = rot.copy()
        obj.scale = scl.copy()


def restore_all_poses():
    for name in list(STATE["rest_poses"].keys()):
        restore_object_pose(name)


def iter_view3d():
    """Возвращает пары (area, space, region_3d) для всех открытых 3D-окон."""
    wm = bpy.context.window_manager
    if not wm:
        return
    for win in wm.windows:
        if not win.screen:
            continue
        for area in win.screen.areas:
            if area.type == 'VIEW_3D':
                sp = area.spaces.active
                if sp and sp.type == 'VIEW_3D' and sp.region_3d:
                    yield area, sp, sp.region_3d


def apply_gizmo_mode():
    mode = STATE["gizmo_mode"]
    for area, sp, _ in iter_view3d():
        sp.show_gizmo = (mode != "NONE")
        sp.show_gizmo_object_translate = (mode == "MOVE")
        sp.show_gizmo_object_rotate = (mode == "ROTATE")
        sp.show_gizmo_object_scale = False
        sp.overlay.show_wireframes = STATE["show_wireframe"]
        sp.overlay.wireframe_opacity = 0.45
        area.tag_redraw()


def object_world_bounds(obj):
    bpy.context.view_layer.update()
    pts = [obj.matrix_world @ Vector(b) for b in obj.bound_box]
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    mn = Vector((min(xs), min(ys), min(zs)))
    mx = Vector((max(xs), max(ys), max(zs)))
    center = (mn + mx) * 0.5
    radius = max((mx - mn).length * 0.5, 0.05)
    return mn, mx, center, radius


def aim_view3d(target, distance, azimuth_rad, elevation_rad):
    """Наводит все 3D-вьюпорты на target с заданной дистанцией и углами."""
    # Камера стоит в direction = (cos(el)*cos(az), cos(el)*sin(az), sin(el)) от target
    ca, sa = math.cos(azimuth_rad), math.sin(azimuth_rad)
    ce, se = math.cos(elevation_rad), math.sin(elevation_rad)
    eye_dir = Vector((ce * ca, ce * sa, se))
    # Направление взгляда — от камеры к цели (-eye_dir)
    look_dir = -eye_dir
    if abs(look_dir.z) > 0.995:
        # Чистый вид сверху / снизу: фиксируем удобный вектор «вверх» по +Y
        up_axis = Vector((0.0, 1.0, 0.0))
        z_axis = (-look_dir).normalized()
        x_axis = up_axis.cross(z_axis).normalized()
        y_axis = z_axis.cross(x_axis).normalized()
        rot_mat = Matrix((x_axis, y_axis, z_axis)).transposed()
        quat = rot_mat.to_quaternion()
    else:
        quat = look_dir.to_track_quat('-Z', 'Y')

    for area, sp, r3d in iter_view3d():
        r3d.view_perspective = 'PERSP'
        r3d.view_location = target.copy()
        r3d.view_distance = max(distance, 0.16)
        r3d.view_rotation = quat
        sp.clip_start = min(0.02, max(0.002, distance * 0.02))
        area.tag_redraw()


def frame_model(name, preset="34"):
    obj = bpy.data.objects.get(name)
    if not obj:
        return
    _, _, center, radius = object_world_bounds(obj)
    _, base_az, _ = CATALOG_MAP.get(name, (name, -0.85, None))
    # Специально подбираем мягкую дистанцию, чтобы модель красиво занимала ~70% кадра
    dist = max(radius * 2.55, 0.24)
    if preset == "34":
        aim_view3d(center, dist, base_az, 0.52 if name == "Bed_Quilt" else 0.30)
    elif preset == "FRONT":
        aim_view3d(center, dist, base_az - 0.55, 0.10)
    elif preset == "SIDE":
        aim_view3d(center, dist, base_az + math.pi * 0.5, 0.10)
    elif preset == "BACK":
        aim_view3d(center, dist, base_az + math.pi, 0.16)
    elif preset == "TOP":
        aim_view3d(center, dist * 1.05, base_az, math.pi * 0.495)
    elif preset == "BOTTOM":
        aim_view3d(center, dist * 1.05, base_az, -math.pi * 0.46)


def frame_whole_room():
    view_eye = Vector((3.35, -3.55, 2.65))
    view_tgt = Vector((-0.55, 0.35, 0.90))
    d = view_eye - view_tgt
    dist = d.length
    az = math.atan2(d.y, d.x)
    el = math.asin(max(-1.0, min(1.0, d.z / dist)))
    aim_view3d(view_tgt, dist, az, el)


def stop_animations(restore_pose=True):
    was_running = STATE["motion_running"] or STATE["turntable_running"]
    STATE["motion_running"] = False
    STATE["turntable_running"] = False
    STATE["motion_t"] = 0.0
    if restore_pose and STATE["active_model"]:
        restore_object_pose(STATE["active_model"])
    if was_running:
        for area, _, _ in iter_view3d():
            area.tag_redraw()


def enter_solo_mode(name):
    """Оставляет на экране ТОЛЬКО выбранную модель, скрывает всё остальное и приближает камеру."""
    capture_rest_poses()
    stop_animations(restore_pose=True)

    target = bpy.data.objects.get(name)
    if not target:
        return

    obj_col = get_objects_col()
    if obj_col:
        for o in obj_col.objects:
            is_this = (o.name == name)
            o.hide_viewport = not is_this
            o.hide_render = not is_this

    shell_col = get_shell_col()
    if shell_col:
        for o in shell_col.objects:
            show_floor = (o.name == "Nursery_Floor" and STATE["show_floor_ref"])
            o.hide_viewport = not show_floor
            o.hide_render = not show_floor

    STATE["mode"] = "solo"
    STATE["active_model"] = name

    bpy.ops.object.select_all(action='DESELECT')
    target.select_set(True)
    bpy.context.view_layer.objects.active = target

    # По умолчанию показываем стрелки перемещения, чтобы модель сразу была готова к проверке движения
    if STATE["gizmo_mode"] == "NONE":
        STATE["gizmo_mode"] = "MOVE"
    apply_gizmo_mode()
    frame_model(name, "34")


def enter_room_mode():
    """Возвращает всю детскую комнату в открытом «кукольном» виде."""
    capture_rest_poses()
    stop_animations(restore_pose=True)

    obj_col = get_objects_col()
    if obj_col:
        for o in obj_col.objects:
            o.hide_viewport = False
            o.hide_render = False

    shell_col = get_shell_col()
    if shell_col:
        for o in shell_col.objects:
            hidden = (o.name in CUTAWAY_SHELL)
            o.hide_viewport = hidden
            o.hide_render = hidden

    STATE["mode"] = "room"
    STATE["active_model"] = ""

    bpy.ops.object.select_all(action='DESELECT')
    horse = bpy.data.objects.get("Rocking_Horse")
    if horse:
        horse.select_set(True)
        bpy.context.view_layer.objects.active = horse

    apply_gizmo_mode()
    frame_whole_room()


def apply_horse_rocking(obj, t):
    """Точное качание лошадки на параболических полозьях из src/rooms/nursery.js (без провала в пол!)."""
    pose = STATE["rest_poses"].get(obj.name)
    if not pose:
        return
    base_loc, _, _ = pose
    th = 0.185 * math.sin(t * 2.55)          # амплитуда ±10.6° (живое плавное качание)
    phi = 0.022 * math.sin(t * 1.275)        # лёгкий боковой наклон
    sy = 0.14 * math.sin(t * 0.85)           # мягкий подрул по полу

    c, s = math.cos(th), math.sin(th)
    cp, sp = math.cos(phi), math.sin(phi)
    z_star = max(-0.56, min(0.56, math.tan(th) / (2.0 * HORSE_K * cp)))
    y_bot = HORSE_Y0 + HORSE_K * z_star * z_star
    y_min = -HORSE_HALF_W * abs(sp) * c + y_bot * cp * c - z_star * s
    z_rot = y_bot * cp * s + z_star * c

    # В осях Blender (x, -z, y): локальная ось качания лошадки повёрнута на HORSE_RY вокруг +Z!
    yaw_total = HORSE_RY + sy
    # Матрица локального наклона вокруг оси полозьев (Three XYZ(th, 0, phi) -> Blender X=th, Y=-phi)
    q_yaw_inv = Quaternion((0, 0, 1), -HORSE_RY)
    q_pitch_roll = Euler((th, -phi, 0.0), 'XYZ').to_quaternion()
    q_yaw = Quaternion((0, 0, 1), yaw_total)
    q_delta = q_yaw @ q_pitch_roll @ q_yaw_inv

    # Сдвиг переката без проскальзывания по направлению полозьев (Three +Z -> Blender -Y, повёрнутый на yaw_total)
    roll_fwd = z_star - z_rot
    fwd_bl = Vector((math.sin(yaw_total), -math.cos(yaw_total), 0.0))
    dz_lift = HORSE_FLOOR - y_min

    obj.rotation_euler = q_delta.to_euler('XYZ')
    obj.location = base_loc + fwd_bl * roll_fwd + Vector((0.0, 0.0, dz_lift))


def apply_top_motion(obj, t):
    """Вращение волчка с лёгкой прецессией вокруг острия."""
    pose = STATE["rest_poses"].get(obj.name)
    if not pose:
        return
    base_loc, _, _ = pose
    spin = t * 14.0
    prec = t * 2.1
    tilt = 0.14
    q_spin = Quaternion((0, 0, 1), spin)
    q_tilt = Quaternion((math.cos(prec), math.sin(prec), 0), tilt)
    obj.rotation_euler = (q_tilt @ q_spin).to_euler('XYZ')
    obj.location = base_loc.copy()


def apply_yula_motion(obj, t):
    """Быстрое плавное вращение юлы на ножке."""
    pose = STATE["rest_poses"].get(obj.name)
    if not pose:
        return
    base_loc, _, _ = pose
    spin = t * 11.5
    wobble = 0.035 * math.sin(t * 3.0)
    obj.rotation_euler = Euler((wobble, wobble * 0.6, spin), 'XYZ')
    obj.location = base_loc.copy()


def animation_timer_step():
    """Плавный цикл ~50 FPS для живой демонстрации движения и кругового осмотра 360°."""
    dt = 0.02
    if not (STATE["motion_running"] or STATE["turntable_running"]):
        STATE["timer_registered"] = False
        return None

    STATE["motion_t"] += dt
    name = STATE["active_model"]
    obj = bpy.data.objects.get(name) if name else None

    if STATE["motion_running"] and obj:
        _, _, motion_type = CATALOG_MAP.get(name, (name, 0.0, None))
        if motion_type == "horse":
            apply_horse_rocking(obj, STATE["motion_t"])
        elif motion_type == "top":
            apply_top_motion(obj, STATE["motion_t"])
        elif motion_type == "yula":
            apply_yula_motion(obj, STATE["motion_t"])
        else:
            # Для статичной модели показываем мягкий круговой поворот вокруг её оси
            pose = STATE["rest_poses"].get(name)
            if pose:
                _, base_rot, _ = pose
                obj.rotation_euler = Euler((base_rot.x, base_rot.y, base_rot.z + STATE["motion_t"] * 0.85), 'XYZ')

    if STATE["turntable_running"]:
        # Мягко вращаем саму камеру 3D-вьюпорта по кругу вокруг модели (можно смотреть все 360° без рук!)
        rot_step = Quaternion((0, 0, 1), dt * 0.55)
        for area, _, r3d in iter_view3d():
            r3d.view_rotation = rot_step @ r3d.view_rotation
            area.tag_redraw()
    else:
        for area, _, _ in iter_view3d():
            area.tag_redraw()

    return dt


def ensure_timer():
    if not STATE["timer_registered"]:
        STATE["timer_registered"] = True
        bpy.app.timers.register(animation_timer_step, first_interval=0.02)


# --- Операторы Blender для кнопок панели ---

class NURSERY_OT_isolate(bpy.types.Operator):
    bl_idname = "nursery.isolate_model"
    bl_label = "Показать только эту модель"
    bl_description = "Скрывает всё остальное в комнате и приближает камеру к выбранной модели"
    model_name: bpy.props.StringProperty()

    def execute(self, context):
        enter_solo_mode(self.model_name)
        return {'FINISHED'}


class NURSERY_OT_whole_room(bpy.types.Operator):
    bl_idname = "nursery.whole_room"
    bl_label = "Вся комната"
    bl_description = "Показывает всю детскую целиком в открытом макете"

    def execute(self, context):
        enter_room_mode()
        return {'FINISHED'}


class NURSERY_OT_toggle_motion(bpy.types.Operator):
    bl_idname = "nursery.toggle_motion"
    bl_label = "Показать движение"
    bl_description = "Показывает, как эта модель двигается (качание лошадки, вращение волчка/юлы)"

    def execute(self, context):
        if STATE["motion_running"]:
            STATE["motion_running"] = False
            if STATE["active_model"]:
                restore_object_pose(STATE["active_model"])
            for area, _, _ in iter_view3d():
                area.tag_redraw()
        else:
            STATE["motion_t"] = 0.0
            STATE["motion_running"] = True
            ensure_timer()
        return {'FINISHED'}


class NURSERY_OT_toggle_turntable(bpy.types.Operator):
    bl_idname = "nursery.toggle_turntable"
    bl_label = "Осмотр 360°"
    bl_description = "Плавно облетает модель по кругу со всех сторон без рук"

    def execute(self, context):
        STATE["turntable_running"] = not STATE["turntable_running"]
        if STATE["turntable_running"]:
            ensure_timer()
        return {'FINISHED'}


class NURSERY_OT_set_gizmo(bpy.types.Operator):
    bl_idname = "nursery.set_gizmo"
    bl_label = "Режим манипуляции"
    mode: bpy.props.StringProperty(default="MOVE")

    def execute(self, context):
        STATE["gizmo_mode"] = self.mode
        apply_gizmo_mode()
        return {'FINISHED'}


class NURSERY_OT_reset_pose(bpy.types.Operator):
    bl_idname = "nursery.reset_pose"
    bl_label = "Сбросить сдвиг"
    bl_description = "Возвращает модель на исходное место и угол"

    def execute(self, context):
        stop_animations(restore_pose=False)
        if STATE["active_model"]:
            restore_object_pose(STATE["active_model"])
            frame_model(STATE["active_model"], "34")
        else:
            restore_all_poses()
        return {'FINISHED'}


class NURSERY_OT_view_preset(bpy.types.Operator):
    bl_idname = "nursery.view_preset"
    bl_label = "Ракурс"
    preset: bpy.props.StringProperty(default="34")

    def execute(self, context):
        if STATE["mode"] == "solo" and STATE["active_model"]:
            frame_model(STATE["active_model"], self.preset)
        else:
            frame_whole_room()
        return {'FINISHED'}


class NURSERY_OT_zoom_step(bpy.types.Operator):
    bl_idname = "nursery.zoom_step"
    bl_label = "Масштаб"
    factor: bpy.props.FloatProperty(default=0.78)

    def execute(self, context):
        for area, sp, r3d in iter_view3d():
            r3d.view_distance = max(0.12, min(16.0, r3d.view_distance * self.factor))
            sp.clip_start = min(0.02, max(0.002, r3d.view_distance * 0.02))
            area.tag_redraw()
        return {'FINISHED'}


class NURSERY_OT_toggle_floor(bpy.types.Operator):
    bl_idname = "nursery.toggle_floor"
    bl_label = "Уровень пола (Z=0)"
    bl_description = "Показать/скрыть пол под одиночной моделью для проверки опоры"

    def execute(self, context):
        STATE["show_floor_ref"] = not STATE["show_floor_ref"]
        if STATE["mode"] == "solo":
            floor = bpy.data.objects.get("Nursery_Floor")
            if floor:
                floor.hide_viewport = not STATE["show_floor_ref"]
                floor.hide_render = not STATE["show_floor_ref"]
        return {'FINISHED'}


class NURSERY_OT_toggle_wire(bpy.types.Operator):
    bl_idname = "nursery.toggle_wire"
    bl_label = "Сетка полигонов"
    bl_description = "Показать/скрыть каркас сетки поверх модели"

    def execute(self, context):
        STATE["show_wireframe"] = not STATE["show_wireframe"]
        apply_gizmo_mode()
        return {'FINISHED'}


# --- Боковая панель-каталог «Детская» в 3D Viewport ---

class VIEW3D_PT_nursery_catalog(bpy.types.Panel):
    bl_label = "Модели детской"
    bl_idname = "VIEW3D_PT_nursery_catalog"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = "Детская"

    def draw(self, context):
        layout = self.layout

        # Кнопка возврата ко всей комнате
        top = layout.row(align=True)
        top.scale_y = 1.25
        top.operator(
            "nursery.whole_room",
            text="Вся комната целиком",
            icon='HOME',
            depress=(STATE["mode"] == "room"),
        )

        # Блок управления активной моделью (показывается, когда выбрана 1 модель)
        if STATE["mode"] == "solo" and STATE["active_model"]:
            name = STATE["active_model"]
            label, _, motion_type = CATALOG_MAP.get(name, (name, 0.0, None))
            box = layout.box()
            box.label(text=label, icon='OBJECT_DATA')

            # Движение / осмотр 360°
            row_anim = box.row(align=True)
            row_anim.scale_y = 1.2
            if motion_type is not None:
                motion_lbl = "Стоп" if STATE["motion_running"] else "Показать движение"
                row_anim.operator(
                    "nursery.toggle_motion",
                    text=motion_lbl,
                    icon=('PAUSE' if STATE["motion_running"] else 'PLAY'),
                    depress=STATE["motion_running"],
                )
            turn_lbl = "Стоп 360°" if STATE["turntable_running"] else "Крутить 360°"
            row_anim.operator(
                "nursery.toggle_turntable",
                text=turn_lbl,
                icon=('PAUSE' if STATE["turntable_running"] else 'FILE_REFRESH'),
                depress=STATE["turntable_running"],
            )

            # Инструменты ручного сдвига/вращения
            row_g = box.row(align=True)
            op = row_g.operator("nursery.set_gizmo", text="Двигать", icon='ORIENTATION_GLOBAL', depress=(STATE["gizmo_mode"] == "MOVE"))
            op.mode = "MOVE"
            op = row_g.operator("nursery.set_gizmo", text="Крутить", icon='ORIENTATION_GIMBAL', depress=(STATE["gizmo_mode"] == "ROTATE"))
            op.mode = "ROTATE"
            row_g.operator("nursery.reset_pose", text="Сброс", icon='LOOP_BACK')

            # Удобные ракурсы для тачпада (1 клик)
            col_v = box.column(align=True)
            r1 = col_v.row(align=True)
            for lbl, key in [("3/4", "34"), ("Фронт", "FRONT"), ("Сбоку", "SIDE"), ("Сзади", "BACK")]:
                o = r1.operator("nursery.view_preset", text=lbl)
                o.preset = key
            r2 = col_v.row(align=True)
            for lbl, key in [("Сверху", "TOP"), ("Снизу", "BOTTOM")]:
                o = r2.operator("nursery.view_preset", text=lbl)
                o.preset = key
            oz1 = r2.operator("nursery.zoom_step", text="Ближе", icon='ZOOM_IN')
            oz1.factor = 0.78
            oz2 = r2.operator("nursery.zoom_step", text="Дальше", icon='ZOOM_OUT')
            oz2.factor = 1.28

            # Вспомогательные переключатели
            row_t = box.row(align=True)
            row_t.operator("nursery.toggle_floor", text="Пол (Z=0)", icon='MESH_GRID', depress=STATE["show_floor_ref"])
            row_t.operator("nursery.toggle_wire", text="Сетка", icon='SHADING_WIRE', depress=STATE["show_wireframe"])

        # Каталог всей комнаты
        list_box = layout.box()
        list_box.label(text="Кликни по модели (покажет только её):", icon='OUTLINER')
        col = list_box.column(align=True)
        for obj_name, label, _, motion_type in MODEL_CATALOG:
            if obj_name not in bpy.data.objects:
                continue
            is_active = (STATE["mode"] == "solo" and STATE["active_model"] == obj_name)
            icon = 'PLAY' if motion_type else 'MESH_CUBE'
            op = col.operator("nursery.isolate_model", text=label, icon=icon, depress=is_active)
            op.model_name = obj_name

        # Краткая памятка для тачпада
        tip = layout.box()
        tip.scale_y = 0.85
        tip.label(text="Тачпад: Alt+тянуть — вращать", icon='INFO')
        tip.label(text="Shift+Alt — сдвиг | Ctrl+Alt — зум")


CLASSES = (
    NURSERY_OT_isolate,
    NURSERY_OT_whole_room,
    NURSERY_OT_toggle_motion,
    NURSERY_OT_toggle_turntable,
    NURSERY_OT_set_gizmo,
    NURSERY_OT_reset_pose,
    NURSERY_OT_view_preset,
    NURSERY_OT_zoom_step,
    NURSERY_OT_toggle_floor,
    NURSERY_OT_toggle_wire,
    VIEW3D_PT_nursery_catalog,
)


def activate_touchpad_and_open_catalog():
    """Однократная настройка сразу после поднятия окна Blender."""
    if bpy.app.background:
        return None
    # Удобная навигация для тачпада MacBook (без колёсика)
    inp = bpy.context.preferences.inputs
    inp.use_mouse_emulate_3_button = True
    inp.use_rotate_around_active = True
    inp.use_zoom_to_mouse = True

    capture_rest_poses()
    scene = bpy.context.scene
    cam = scene.camera
    quilt = bpy.data.objects.get("Bed_Quilt")

    # Открываем правую N-панель и сразу переключаем её на вкладку «Детская»
    wm = bpy.context.window_manager
    if wm:
        for win in wm.windows:
            if not win.screen:
                continue
            for area in win.screen.areas:
                if area.type == 'VIEW_3D':
                    sp = area.spaces.active
                    if sp and sp.type == 'VIEW_3D':
                        sp.show_region_ui = True
                        sp.shading.type = 'SOLID'
                        sp.shading.light = 'STUDIO'
                        sp.shading.studio_light = scene.display.shading.studio_light
                        sp.shading.color_type = 'TEXTURE'
                        sp.shading.show_cavity = False
                        sp.shading.show_specular_highlight = scene.display.shading.show_specular_highlight
                        sp.overlay.show_extras = False
                        sp.overlay.show_floor = sp.overlay.show_axis_x = sp.overlay.show_axis_y = False
                        sp.overlay.show_cursor = False
                        if quilt and cam:
                            # Переносим сохранённый ракурс в свободный вид только
                            # здесь, когда окно уже открыто. Можно сразу вращать.
                            rv = sp.region_3d
                            rot = cam.matrix_world.to_quaternion()
                            dist = cam.data.dof.focus_distance
                            rv.view_perspective = 'PERSP'
                            rv.view_distance = dist
                            rv.view_rotation = rot
                            rv.view_location = cam.location + rot @ Vector((0, 0, -dist))
                            sp.clip_start = .01
                            sp.lens = 2 * cam.data.lens
                    for reg in area.regions:
                        if reg.type == 'UI':
                            try:
                                reg.active_panel_category = "Детская"
                            except Exception:
                                pass
                    area.tag_redraw()

    if quilt and cam:
        bpy.ops.object.select_all(action='DESELECT')
        quilt.select_set(True)
        bpy.context.view_layer.objects.active = quilt
        STATE["gizmo_mode"] = "NONE"
        apply_gizmo_mode()
    else:
        enter_room_mode()

    print("=== Панель-каталог «Детская» активирована ===")
    return None


def register():
    for cls in CLASSES:
        try:
            bpy.utils.unregister_class(cls)
        except Exception:
            pass
        bpy.utils.register_class(cls)
    bpy.app.timers.register(activate_touchpad_and_open_catalog, first_interval=0.25)


if __name__ == "__main__" and not bpy.app.background:
    register()
