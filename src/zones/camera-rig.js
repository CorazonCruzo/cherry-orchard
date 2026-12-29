// Весомая камера: взгляд с инерцией, шаг по веранде и дорожке, перелёты между зонами.
import * as THREE from 'three';
import { V, clamp, damp, lerp, smooth, easeInOut, TAU } from '../core/util.js';
import { HOUSE as H, TABLE as T, pathX, pathHalf } from '../world/layout.js';
import { supportY } from '../world/house.js';
import { CHAIRS } from '../world/furniture.js';
import { PORCH } from './zones.js';
import { HEROES } from '../world/orchard.js';
import { canStandInside, doorwayGuide, roomOf, route } from '../rooms/plan.js';

const angles = d => ({ yaw: Math.atan2(d.x, -d.z), pitch: Math.asin(clamp(d.y, -1, 1)) });
const dirOf = (yaw, pitch, to = V()) => to.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), _d = V(), _p = V(), _q = V();
const near = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d; };

/** Область точки: сад, веранда или комната. Между областями камера летит по проёмам. */
const areaOf = p => p.z < -3.4 ? 'garden' : p.z > H.wall ? roomOf(p.x, p.z)?.id ?? 'dining' : 'veranda';
const wayBetween = (a, b) => { if (a === b) return []; const out = []; if (a === 'garden') { out.push(...PORCH); a = 'veranda'; } if (b === 'garden') return [...out, ...route(a, 'veranda'), ...[...PORCH].reverse()]; return [...out, ...route(a, b)]; };
let TREE_OBS = [];
/** Зарегистрировать стволы и импосторы сада, чтобы свободная прогулка не утыкалась в плоские импосторы. */
export function setTreeObstacles(list) { TREE_OBS = list ?? []; }
/** Где можно стоять: настил без стола и стульев, ступени, дорожка и луг у неё, комнаты без мебели. */
export function canStand(x, z) {
  if (Math.abs(x - H.door.x) < .72 && z >= H.wall - .65 && z <= 3.30) return true;
  if (x > H.x0 + .26 && x < H.x1 - .26 && z > H.front + .26 && z < H.wall - .20) { if (Math.abs(x - T.x) < T.w / 2 + .18 && Math.abs(z - T.z) < T.d / 2 + .18) return false; return !CHAIRS.some(c => Math.hypot(c.x - x, c.z - z) < .20); }
  const s = H.steps; if (x > s.x0 + .2 && x < s.x1 - .2 && z <= H.front + .32 && z > -4) return true;
  if (z >= H.wall - .32) return canStandInside(x, z);
  if (z <= -3.35 && z > -36 && Math.abs(x - pathX(z)) < pathHalf(z) + 3.8) {
    if (HEROES.some(h => Math.hypot(h.x - x, h.z - z) < .55)) return false;
    return !TREE_OBS.some(o => Math.hypot(o.x - x, o.z - z) < o.r);
  }
  return false;
}

export class CameraRig {
  constructor(camera, dom, { reduced = false } = {}) {
    this.compact = matchMedia('(pointer: coarse), (max-width: 680px)');
    this.touch = { forward: 0, side: 0 };
    this.cam = camera; this.dom = dom; this.reduced = reduced; this.eye = V(); this.base = { eye: V(), yaw: 0, pitch: 0, dist: 4 }; this.off = { yaw: 0, pitch: 0, zoom: 0, lift: 0 }; this.goal = { yaw: 0, pitch: 0, zoom: 0, lift: 0 }; this.zone = null; this.flight = null; this.ride = null; this.keys = new Set(); this.shift = false; this.vel = V(); this.lens = { fov: 46, focus: 4, aperture: .4 }; this.t = 0; this.dtSmooth = .016; this.onChange = null; this.enabled = true; this.speedScale = 1; this.bind();
  }
  bind() {
    const d = this.dom, pts = new Map(); let pinch = 0; this.moved = 0;
    d.addEventListener('pointerdown', e => {
      this.held = true;
      d.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      // Оба пальца щипка отпускаются без случайного касания предмета.
      this.multi = pts.size > 1;
      this.moved = this.multi ? Infinity : 0;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
    });
    d.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); this.moved += Math.abs(dx) + Math.abs(dy); if (!this.enabled || this.blockDrag) return; if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); this.zoom((pinch - q) * .0034); pinch = q; return; } const k = this.cam.fov / innerHeight * Math.PI / 180 * 1.18; this.turn(-dx * k, dy * k); });
    const up = e => { pts.delete(e.pointerId); this.held = pts.size > 0; };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) d.addEventListener(event, up);
    const reset = () => { pts.clear(); this.multi = this.held = false; this.moved = Infinity; };
    addEventListener('blur', reset);
    document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
    d.addEventListener('wheel', e => { e.preventDefault(); this.zoom(clamp(e.deltaY, -80, 80) * .00145); }, { passive: false });
    const navCodes = new Set(['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight']);
    addEventListener('keydown', e => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { this.shift = true; return; }
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName ?? '')) return;
      if (e.code === 'Escape' && this.ride) { this.ride.onExit?.(); e.preventDefault(); return; }
      this.shift = !!e.shiftKey;
      if (navCodes.has(e.code)) { this.keys.add(e.code); e.preventDefault(); }
    });
    addEventListener('keyup', e => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.shift = !!e.shiftKey;
      else this.keys.delete(e.code);
    });
    addEventListener('blur', () => { this.keys.clear(); this.shift = false; });
  }
  /** Текущие нажатые направления: стрелки или WASD (без залипаний при смене Shift). */
  dirAxes() {
    const k = this.keys;
    const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    return [clamp(f + this.touch.forward, -1, 1), clamp(s + this.touch.side, -1, 1)];
  }
  /** Мягко отпустить жёсткий якорь зоны, сохранив точную текущую позицию и взгляд (без рывка). */
  releaseZone() {
    if (!this.zone) return;
    this.base = { ...this.base, eye: this.eye.clone(), yaw: this.base.yaw + this.off.yaw, pitch: this.base.pitch + this.off.pitch };
    this.base.eye.y -= this.off.lift;
    // Палец на холсте мог начать поворот до первого шага. Сохраняем
    // остаток поворота, который камера ещё не успела пройти за пальцем.
    const walking = this.touch.forward || this.touch.side;
    this.goal.yaw = walking ? this.goal.yaw - this.off.yaw : 0;
    this.goal.pitch = walking ? this.goal.pitch - this.off.pitch : 0;
    this.off.yaw = this.off.pitch = 0;
    if (walking && this.zone.orbit > .5) {
      // На орбите часть зума уже учтена в положении глаза.
      this.off.zoom *= .55;
      this.goal.zoom *= .55;
    }
    this.zone = null; this.strolling = true; this.onChange?.(null);
  }
  turn(dy, dp, { free = false } = {}) {
    const z = this.zone, g = this.goal; if (this.flight) return;
    const ny = g.yaw + dy, np = g.pitch + dp;
    if (z && free && (ny < z.yaw[0] || ny > z.yaw[1] || np < z.pitch[0] || np > z.pitch[1])) {
      this.releaseZone();
      this.goal.yaw += dy;
      this.goal.pitch = clamp(this.goal.pitch + dp, -.84 - this.base.pitch, .74 - this.base.pitch);
      return;
    }
    g.yaw = ny; g.pitch = np;
    if (z) { g.yaw = clamp(g.yaw, ...z.yaw); g.pitch = clamp(g.pitch, ...z.pitch); }
    else g.pitch = clamp(g.pitch, -1.05 - this.base.pitch, 1.05 - this.base.pitch);
  }
  /** Взгляд тащат или камера летит: искать предмет под указателем незачем. */
  get busy() { return !!this.flight || (this.held && this.moved >= 7); }
  zoom(k) { this.goal.zoom = clamp(this.goal.zoom + k, -.42, .26); }
  poseOf(z) {
    const eye = V(...z.eye), d = V(...z.look).sub(eye);
    const pose = { eye, dist: d.length(), ...angles(d.normalize()), fov: z.fov, focus: z.focus, aperture: z.aperture };
    if (!this.compact.matches) return pose;
    // Переносим взгляд вместе с рамкой кадра, сохраняя орбиту, зум и свободный шаг.
    const portrait = smooth(1.1, .60, this.cam.aspect);
    if (z.id === 'samovar') {
      const short = smooth(390, 300, innerHeight);
      pose.pitch -= lerp(.056 + .02 * short, .124, portrait);
      pose.fov = lerp(53 + 4 * short, 40, portrait);
      // Под блюдцем в портрете помещаются обе строки навигации и чайная лента.
      if (innerWidth < 540) pose.fov = Math.max(pose.fov, Math.min(64, this.cam.aspect * 72));
    } else if (z.id === 'nursery') {
      pose.yaw += .245 * portrait;
      pose.pitch -= .205;
    } else if (z.id === 'dining') {
      eye.x += .40 * portrait;
      eye.z += .42 * portrait;
      pose.yaw -= .17 * portrait;
    }
    return pose;
  }
  reframe() {
    if (!this.zone || this.ride) return;
    const pose = this.poseOf(this.zone);
    if (this.flight) {
      // Конец кривой и профиль поворота следуют за новой композицией кадра.
      const { to, curve, yawTable } = this.flight;
      if (!to.eye.equals(pose.eye)) {
        to.eye.copy(pose.eye);
        curve.updateArcLengths();
      }
      const delta = near(to.yaw, pose.yaw) - to.yaw;
      if (yawTable) for (let i = 1; i < yawTable.length; i++) yawTable[i] += delta * smooth(0, 1, i / (yawTable.length - 1));
      to.yaw += delta;
      to.pitch = pose.pitch;
      to.fov = pose.fov;
      return;
    }
    this.base = pose;
    this.lens.fov = pose.fov;
  }
  /** Поставить камеру в зону немедленно (честно завершая незавершённый перелёт). */
  set(z) { if (this.ride) { const r = this.ride; this.ride = null; r.onExit?.(true); } const prev = this.flight; this.flight = null; prev?.done(false); const p = this.poseOf(z); this.zone = z; this.base = p; this.eye.copy(p.eye); this.off = { yaw: 0, pitch: 0, zoom: 0, lift: 0 }; this.goal = { yaw: 0, pitch: 0, zoom: 0, lift: 0 }; this.lens = { fov: p.fov, focus: p.focus, aperture: p.aperture }; this.place(0); }
  /** Сесть верхом на интерактивный объект (например, лошадку-качалку от первого лица). */
  mount(ride) {
    const prev = this.flight; this.flight = null; prev?.done(false);
    this.vel.set(0, 0, 0);
    this.ride = ride;
    this.zone = { yaw: [-.95, .95], pitch: [-.42, .45], orbit: 0 };
    this.off = { yaw: 0, pitch: 0, zoom: 0, lift: 0 };
    this.goal = { yaw: 0, pitch: 0, zoom: 0, lift: 0 };
    this.lens = { fov: ride.fov ?? 54, focus: 2.2, aperture: .08 };
  }
  dismount() { this.ride = null; }
  /** Перелёт в зону или к произвольной позе {eye, look, fov, focus, aperture}. */
  fly(z, { seconds } = {}) {
    if (this.ride) { const r = this.ride; this.ride = null; r.onExit?.(true); }
    this.vel.set(0, 0, 0);
    if (this.reduced || seconds === 0) { this.set(z); return Promise.resolve(); }
    const from = { eye: this.eye.clone(), yaw: this.base.yaw + this.off.yaw, pitch: this.base.pitch + this.off.pitch, ...this.lens }, to = this.poseOf(z), way = [from.eye]; const A = areaOf(from.eye), B = areaOf(to.eye), home = !['garden', 'veranda'].includes(A) || !['garden', 'veranda'].includes(B); for (const p of wayBetween(A, B)) { const q = V(...p); if (q.distanceTo(way[way.length - 1]) > .35 && q.distanceTo(to.eye) > .25) way.push(q); } way.push(to.eye);
    const curve = new THREE.CatmullRomCurve3(way, false, 'centripetal', .5), len = curve.getLength(); to.yaw = near(from.yaw, to.yaw); const prev = this.flight; this.flight = null; prev?.done(false);
    const along = home && way.length > 3;
    // Заранее строим гладкий (C¹) развёрнутый профиль угла yaw: без 360°-раскруток, без рывков на поворотах и независимо от FPS
    let yawTable = null;
    if (along) {
      const N = 64, endYaw = near(from.yaw, to.yaw);
      to.yaw = endYaw;
      yawTable = new Float64Array(N + 1);
      for (let i = 0; i <= N; i++) {
        const u = i / N, chord = lerp(from.yaw, endYaw, u);
        const a = curve.getPointAt(clamp(u - .10)), b = curve.getPointAt(clamp(u + .14)), dx = b.x - a.x, dz = b.z - a.z;
        const go = (dx * dx + dz * dz) > 1e-6 ? Math.atan2(dx, -dz) : chord;
        const dTan = near(chord, go) - chord;
        // Мягко подворачиваем взгляд по ходу движения на длинном проходе; без двойного ускорения и без лишнего разворота на 180°
        const k = smooth(.08, .36, u) * smooth(.92, .60, u) * smooth(2.1, .95, Math.abs(dTan)) * .65;
        yawTable[i] = chord + dTan * k;
      }
      yawTable[0] = from.yaw; yawTable[N] = endYaw;
      // Лапласово сглаживание с закреплёнными концами: острые дверные углы превращаются в плавный кинематографический поворот
      const tmp = new Float64Array(N + 1);
      for (let pass = 0; pass < 96; pass++) {
        tmp[0] = from.yaw; tmp[N] = endYaw;
        for (let i = 1; i < N; i++) tmp[i] = .25 * yawTable[i - 1] + .5 * yawTable[i] + .25 * yawTable[i + 1];
        yawTable.set(tmp);
      }
    }
    let maxYawRate = Math.abs(to.yaw - from.yaw);
    if (yawTable) for (let i = 1; i < yawTable.length; i++) maxYawRate = Math.max(maxYawRate, Math.abs(yawTable[i] - yawTable[i - 1]) * (yawTable.length - 1));
    // Пиковая производная quintic easeInOut = 1.875; держим пиковую скорость <= ~130°/с (<= 4.4°/кадр при 30 FPS)
    const turnSec = (maxYawRate * 1.875) / 2.25;
    return new Promise(done => { this.flight = { curve, from, to, z, t: 0, T: seconds ?? clamp(Math.max(1.55 + len * (home ? .28 : .22), turnSec), 1.60, home ? 5.2 : 4.6), done, along, yawTable }; this.zone = z; });
  }
  /** Осмотр с клавиатуры (Shift + стрелки / Shift + WASD): поворот влево-вправо и плавный наклон + деликатный сдвиг высоты взгляда. */
  lookKeys(dt) {
    if (!this.shift || !this.keys.size) return false;
    const [ud, lr] = this.dirAxes();
    if (!ud && !lr) return false;
    const dy = lr * 1.45 * dt;
    const dp = ud * .86 * dt;
    if (dy || dp) this.turn(dy, dp, { free: true });
    if (ud) this.goal.lift = clamp(this.goal.lift + ud * .34 * dt, -.24, .22);
    return true;
  }
  walk(dt, yaw) {
    const [f, s] = this.shift ? [0, 0] : this.dirAxes(); const want = V(Math.sin(yaw) * f + Math.cos(yaw) * s, 0, -Math.cos(yaw) * f + Math.sin(yaw) * s); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(1.88 * this.speedScale); this.vel.x = damp(this.vel.x, want.x, 8.2, dt); this.vel.z = damp(this.vel.z, want.z, 8.2, dt); if (this.vel.lengthSq() < 1e-5) return false;
    if (this.zone) this.releaseZone();
    const e = this.base.eye, x = e.x, z = e.z, nx = e.x + this.vel.x * dt, nz = e.z + this.vel.z * dt, here = canStand(e.x, e.z);
    if (canStand(nx, nz) || (!here && Math.hypot(nx - T.x, nz - T.z) > .2)) { e.x = nx; e.z = nz; }
    else {
      // Если зритель идёт стрелками в дверной проём чуть сбоку от оси, мягко подправляем его к центру двери
      const g = doorwayGuide(e.x, e.z, this.vel.x, this.vel.z);
      const gx = g ? e.x + (this.vel.x + g[0]) * dt : nx, gz = g ? e.z + (this.vel.z + g[1]) * dt : nz;
      if (g && canStand(gx, gz)) { e.x = gx; e.z = gz; }
      else if (g && canStand(e.x + g[0] * dt, e.z + g[1] * dt)) { e.x += g[0] * dt; e.z += g[1] * dt; }
      else if (canStand(nx, e.z)) e.x = nx;
      else if (canStand(e.x, nz)) e.z = nz;
      else this.vel.multiplyScalar(.5);
    }
    const y = (supportY(e.x, e.z) ?? 0) + 1.58; e.y = damp(e.y, y, 6.0, dt); this.stride = (this.stride ?? 0) + Math.hypot(e.x - x, e.z - z); return true;
  }
  place(dt) {
    void dt;
    const b = this.base, o = this.off, z = this.zone, yaw = b.yaw + o.yaw, pitch = clamp(b.pitch + o.pitch, -1.35, 1.35), d = dirOf(yaw, pitch, _d), pivot = z?.orbit ?? 0; this.eye.copy(b.eye); if (pivot) this.eye.lerp(_p.copy(b.eye).addScaledVector(dirOf(b.yaw, b.pitch, _q), b.dist).addScaledVector(d, -b.dist * (1 + o.zoom * .55)), pivot);
    // Деликатный сдвиг высоты взгляда от Shift+Вверх/Вниз (безопасно зажат над полом и под потолком)
    const floor = supportY(this.eye.x, this.eye.z);
    const minY = floor != null ? floor + .35 : -1.0;
    const maxY = this.eye.z > H.wall - .2 ? 2.86 : 4.2;
    this.eye.y = clamp(this.eye.y + o.lift, minY, maxY);
    // Неподвижная камера стоит ровно как на штативе (убирает микро-рябь воздуха, балясин и травы при покое)
    this.cam.position.copy(this.eye); this.cam.lookAt(_p.copy(this.cam.position).add(d));
    const zoom = 1 + o.zoom * (pivot > .5 ? .55 : 1);
    const compact = this.compact.matches;
    const base = this.lens.fov * (compact ? 1 : zoom);
    const hmin = base * .98 * Math.PI / 180;
    let v = Math.max(base, Math.min(76, 2 * Math.atan(Math.tan(hmin / 2) / this.cam.aspect) * 180 / Math.PI));
    if (compact) {
      // Щипок меняет уже вписанный кадр, чтобы у предела 76° начало жеста тоже давало приближение.
      v = Math.min(90, v * zoom);
    }
    if (Math.abs(this.cam.fov - v) > .001) { this.cam.fov = v; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld();
  }
  /** По дому камера идёт лицом вперёд по предрасчитанной C¹-кривой направления без единого скачка угла на любой частоте кадров. */
  alongPath(f, e) {
    const tbl = f.yawTable, N = tbl.length - 1, x = clamp(e) * N, i = Math.min(N - 1, x | 0);
    this.base.yaw = lerp(tbl[i], tbl[i + 1], x - i);
    const k = smooth(.04, .26, e) * smooth(.96, .70, e);
    this.base.pitch = lerp(f.from.pitch, f.to.pitch, smooth(0, 1, e)) * (1 - .50 * k);
  }
  update(dt) {
    const sdt = dt > 0 ? (this.dtSmooth = lerp(this.dtSmooth, clamp(dt, .001, .05), .35)) : 0;
    this.t += sdt;
    // Режим верхом на лошадке-качалке: ↑/↓ (W/S) раскачивают импульсами таза, ←/→ (A/D) мягко поворачивают саму лошадку, мышь (и Shift+стрелки) позволяют оглядеться!
    if (this.ride) {
      const [rawFb, rawLr] = this.dirAxes();
      const fb = this.shift ? 0 : rawFb, lr = this.shift ? 0 : rawLr;
      const pose = this.ride.step(sdt, fb, lr);
      if (this.shift && (rawFb || rawLr)) this.turn(rawLr * 1.15 * sdt, rawFb * .75 * sdt);
      for (const k of ['yaw', 'pitch', 'zoom']) this.off[k] = damp(this.off[k], this.goal[k], this.reduced ? 30 : 9.2, sdt);
      this.base.eye.copy(pose.eye);
      this.base.yaw = pose.yaw;
      this.base.pitch = pose.pitch - (this.compact.matches ? .12 : 0);
      this.off.lift = 0; this.goal.lift = 0;
      this.place(sdt);
      return;
    }
    // Нажатие стрелок или WASD сразу перехватывает управление из перелёта — без паузы и задержки
    if (this.flight && this.enabled && this.keys.size) { const prev = this.flight; this.flight = null; this.zone = null; this.strolling = true; this.onChange?.(null); prev.done(false); }
    const f = this.flight;
    if (f) { f.t = Math.min(1, f.t + sdt / f.T); const e = easeInOut(f.t), s = Math.min(1, e * 1.04); f.curve.getPointAt(clamp(e), this.base.eye); this.base.yaw = lerp(f.from.yaw, f.to.yaw, s); this.base.pitch = lerp(f.from.pitch, f.to.pitch, s); if (f.along) this.alongPath(f, e); for (const k of ['fov', 'focus', 'aperture']) this.lens[k] = lerp(f.from[k], f.to[k], e); this.off = { yaw: 0, pitch: 0, zoom: this.off.zoom * (1 - e), lift: this.off.lift * (1 - e) }; this.goal = { yaw: 0, pitch: 0, zoom: this.goal.zoom * (1 - e), lift: this.goal.lift * (1 - e) }; const piv = this.zone; this.zone = null; this.place(sdt); this.zone = piv; if (f.t >= 1) { this.base = { ...f.to, eye: f.to.eye.clone() }; this.flight = null; this.place(sdt); f.done(true); } return; }
    // на прогулке глаз отпускает крупный план: боке мягко уходит за секунду, и сад вокруг снова весь в фокусе
    if (this.zone) this.strolling = false; else if (this.strolling) { this.lens.aperture = damp(this.lens.aperture, .12, 3.6, sdt); this.lens.focus = damp(this.lens.focus, 4, 3.6, sdt); }
    if (this.enabled) this.lookKeys(sdt);
    for (const k of ['yaw', 'pitch', 'zoom', 'lift']) this.off[k] = damp(this.off[k], this.goal[k], this.reduced ? 30 : 9.2, sdt);
    if (this.enabled) this.walk(sdt, this.base.yaw + this.off.yaw);
    this.place(sdt);
  }
}
