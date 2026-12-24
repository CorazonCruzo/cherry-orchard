// Весомая камера: взгляд с инерцией, шаг по веранде и дорожке, перелёты между зонами.
import * as THREE from 'three';
import { V, clamp, damp, lerp, smooth, easeInOut, TAU } from '../core/util.js';
import { HOUSE as H, TABLE as T, pathX, pathHalf } from '../world/layout.js';
import { supportY } from '../world/house.js';
import { CHAIRS } from '../world/furniture.js';
import { PORCH } from './zones.js';
import { HEROES } from '../world/orchard.js';
import { canStandInside, roomOf, route } from '../rooms/plan.js';

const angles = d => ({ yaw: Math.atan2(d.x, -d.z), pitch: Math.asin(clamp(d.y, -1, 1)) });
const dirOf = (yaw, pitch, to = V()) => to.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), _d = V(), _p = V(), _q = V();
const near = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d; };

/** Область точки: сад, веранда или комната. Между областями камера летит по проёмам. */
const areaOf = p => p.z < -3.4 ? 'garden' : p.z > H.wall ? roomOf(p.x, p.z)?.id ?? 'dining' : 'veranda';
const wayBetween = (a, b) => { if (a === b) return []; const out = []; if (a === 'garden') { out.push(...PORCH); a = 'veranda'; } if (b === 'garden') return [...out, ...route(a, 'veranda'), ...[...PORCH].reverse()]; return [...out, ...route(a, b)]; };
/** Где можно стоять: настил без стола и стульев, ступени, дорожка и луг у неё, комнаты без мебели. */
export function canStand(x, z) {
  if (x > H.x0 + .32 && x < H.x1 - .32 && z > H.front + .32 && z < H.wall - .3) { if (Math.abs(x - T.x) < T.w / 2 + .3 && Math.abs(z - T.z) < T.d / 2 + .3) return false; return !CHAIRS.some(c => Math.hypot(c.x - x, c.z - z) < .36); }
  const s = H.steps; if (x > s.x0 + .2 && x < s.x1 - .2 && z <= H.front + .32 && z > -4) return true;
  if (z >= H.wall - .3) return canStandInside(x, z);
  if (z <= -3.35 && z > -30 && Math.abs(x - pathX(z)) < pathHalf(z) + 3.2) return !HEROES.some(h => Math.hypot(h.x - x, h.z - z) < .5); return false;
}

export class CameraRig {
  constructor(camera, dom, { reduced = false } = {}) {
    this.cam = camera; this.dom = dom; this.reduced = reduced; this.eye = V(); this.base = { eye: V(), yaw: 0, pitch: 0, dist: 4 }; this.off = { yaw: 0, pitch: 0, zoom: 0 }; this.goal = { yaw: 0, pitch: 0, zoom: 0 }; this.zone = null; this.flight = null; this.keys = new Set(); this.vel = V(); this.lens = { fov: 46, focus: 4, aperture: .4 }; this.t = 0; this.onChange = null; this.enabled = true; this.speedScale = 1; this.bind();
  }
  bind() {
    const d = this.dom, pts = new Map(); let pinch = 0; this.moved = 0;
    d.addEventListener('pointerdown', e => { this.held = true; d.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    d.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); this.moved += Math.abs(dx) + Math.abs(dy); if (!this.enabled) return; if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); this.zoom((pinch - q) * .003); pinch = q; return; } const k = this.cam.fov / innerHeight * Math.PI / 180 * .92; this.turn(-dx * k, dy * k); });
    const up = e => { pts.delete(e.pointerId); this.held = pts.size > 0; }; d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up); d.addEventListener('wheel', e => { e.preventDefault(); this.zoom(clamp(e.deltaY, -80, 80) * .0011); }, { passive: false });
    const code = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }; addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName ?? '')) return; if (code[e.code]) { this.keys.add(code[e.code]); e.preventDefault(); } }); addEventListener('keyup', e => this.keys.delete(code[e.code])); addEventListener('blur', () => this.keys.clear());
  }
  turn(dy, dp) { const z = this.zone, g = this.goal; if (this.flight) return; g.yaw += dy; g.pitch += dp; if (z) { g.yaw = clamp(g.yaw, ...z.yaw); g.pitch = clamp(g.pitch, ...z.pitch); } else g.pitch = clamp(g.pitch, -1.1 - this.base.pitch, 1.1 - this.base.pitch); }
  /** Взгляд тащат или камера летит: искать предмет под указателем незачем. */
  get busy() { return !!this.flight || (this.held && this.moved >= 7); }
  zoom(k) { this.goal.zoom = clamp(this.goal.zoom + k, -.42, .26); }
  poseOf(z) { const eye = V(...z.eye), d = V(...z.look).sub(eye), dist = d.length(); return { eye, dist, ...angles(d.normalize()), fov: z.fov, focus: z.focus, aperture: z.aperture }; }
  /** Поставить камеру в зону немедленно. */
  set(z) { const p = this.poseOf(z); this.zone = z; this.base = p; this.eye.copy(p.eye); this.off = { yaw: 0, pitch: 0, zoom: 0 }; this.goal = { yaw: 0, pitch: 0, zoom: 0 }; this.lens = { fov: p.fov, focus: p.focus, aperture: p.aperture }; this.flight = null; this.place(0); }
  /** Перелёт в зону или к произвольной позе {eye, look, fov, focus, aperture}. */
  fly(z, { seconds } = {}) {
    if (this.reduced || seconds === 0) { this.set(z); return Promise.resolve(); }
    const from = { eye: this.eye.clone(), yaw: this.base.yaw + this.off.yaw, pitch: this.base.pitch + this.off.pitch, ...this.lens }, to = this.poseOf(z), way = [from.eye]; const A = areaOf(from.eye), B = areaOf(to.eye), home = !['garden', 'veranda'].includes(A) || !['garden', 'veranda'].includes(B); for (const p of wayBetween(A, B)) { const q = V(...p); if (q.distanceTo(way[way.length - 1]) > .35 && q.distanceTo(to.eye) > .25) way.push(q); } way.push(to.eye);
    const curve = new THREE.CatmullRomCurve3(way, false, 'centripetal', .5), len = curve.getLength(); to.yaw = near(from.yaw, to.yaw); this.flight?.done(false); this.vel.set(0, 0, 0);
    return new Promise(done => { this.flight = { curve, from, to, z, t: 0, T: seconds ?? clamp(2.4 + len * (home ? .50 : .34), 2.6, home ? 10 : 7.5), done, along: home && way.length > 3 }; this.zone = z; });
  }
  walk(dt, yaw) {
    const k = this.keys, f = (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0), s = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); const want = V(Math.sin(yaw) * f + Math.cos(yaw) * s, 0, -Math.cos(yaw) * f + Math.sin(yaw) * s); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(1.15 * this.speedScale); this.vel.x = damp(this.vel.x, want.x, 4.2, dt); this.vel.z = damp(this.vel.z, want.z, 4.2, dt); if (this.vel.lengthSq() < 1e-5) return false;
    if (this.zone) { this.base = { ...this.base, eye: this.eye.clone(), yaw: this.base.yaw + this.off.yaw, pitch: this.base.pitch + this.off.pitch }; this.goal.yaw = this.goal.pitch = this.off.yaw = this.off.pitch = 0; this.zone = null; this.strolling = true; this.onChange?.(null); }
    const e = this.base.eye, nx = e.x + this.vel.x * dt, nz = e.z + this.vel.z * dt, here = canStand(e.x, e.z); if (canStand(nx, nz) || (!here && Math.hypot(nx - T.x, nz - T.z) > .2)) { e.x = nx; e.z = nz; } else if (canStand(nx, e.z)) e.x = nx; else if (canStand(e.x, nz)) e.z = nz; else this.vel.multiplyScalar(.5);
    const y = (supportY(e.x, e.z) ?? 0) + 1.58; e.y = damp(e.y, y, 3.4, dt); this.stride = (this.stride ?? 0) + this.vel.length() * dt; return true;
  }
  place(dt) {
    const b = this.base, o = this.off, z = this.zone, yaw = b.yaw + o.yaw, pitch = clamp(b.pitch + o.pitch, -1.35, 1.35), d = dirOf(yaw, pitch, _d), pivot = z?.orbit ?? 0; this.eye.copy(b.eye); if (pivot) this.eye.lerp(_p.copy(b.eye).addScaledVector(dirOf(b.yaw, b.pitch, _q), b.dist).addScaledVector(d, -b.dist * (1 + o.zoom * .55)), pivot);
    const t = this.t, k = this.reduced ? 0 : 1, w = k * (pivot > .5 ? .5 : 1); this.cam.position.set(this.eye.x + Math.sin(t * .43) * .0035 * w, this.eye.y + Math.sin(t * .71) * .0028 * w, this.eye.z + Math.cos(t * .37) * .003 * w); this.cam.lookAt(_p.copy(this.cam.position).add(d));
    const asp = this.cam.aspect, base = this.lens.fov * (1 + o.zoom * (pivot > .5 ? .55 : 1)), hmin = base * .98 * Math.PI / 180, v = Math.max(base, Math.min(76, 2 * Math.atan(Math.tan(hmin / 2) / asp) * 180 / Math.PI)); if (Math.abs(this.cam.fov - v) > .001) { this.cam.fov = v; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld();
  }
  /** По дому камера идёт лицом вперёд: взгляд поворачивает за дверью, а не сквозь стену. */
  alongPath(f, e, dt) {
    const d = f.curve.getPointAt(clamp(e + .06)).sub(f.curve.getPointAt(clamp(e - .02))), go = Math.atan2(d.x, -d.z), k = smooth(.02, .26, e) * smooth(.98, .70, e); f.yaw ??= f.from.yaw; const want = k > .001 ? near(f.yaw, go) : f.yaw, end = near(f.yaw, f.to.yaw), aim = e > .5 ? lerp(end, near(end, want), k) : lerp(near(f.yaw, f.from.yaw), want, k);
    f.yaw = damp(f.yaw, near(f.yaw, aim), lerp(3.2, 14, smooth(.8, 1, e)), dt); this.base.yaw = lerp(f.yaw, near(f.yaw, f.to.yaw), smooth(.88, 1, e)); this.base.pitch = lerp(f.from.pitch, f.to.pitch, smooth(.55, 1, e)) * (1 - .6 * k);
  }
  update(dt) {
    this.t += dt; const f = this.flight;
    if (f) { f.t = Math.min(1, f.t + dt / f.T); const e = easeInOut(f.t), s = Math.min(1, e * 1.04); f.curve.getPointAt(clamp(e), this.base.eye); this.base.yaw = lerp(f.from.yaw, f.to.yaw, s); this.base.pitch = lerp(f.from.pitch, f.to.pitch, s); if (f.along) this.alongPath(f, e, dt); for (const k of ['fov', 'focus', 'aperture']) this.lens[k] = lerp(f.from[k], f.to[k], e); this.off = { yaw: 0, pitch: 0, zoom: this.off.zoom * (1 - e) }; this.goal = { yaw: 0, pitch: 0, zoom: this.goal.zoom * (1 - e) }; const piv = this.zone; this.zone = null; this.place(dt); this.zone = piv; if (f.t >= 1) { this.base = { ...f.to, eye: f.to.eye.clone() }; this.flight = null; this.place(dt); f.done(true); } return; }
    // на прогулке глаз отпускает крупный план: боке мягко уходит за секунду, и сад вокруг снова весь в фокусе
    if (this.zone) this.strolling = false; else if (this.strolling) { this.lens.aperture = damp(this.lens.aperture, .12, 2.6, dt); this.lens.focus = damp(this.lens.focus, 4, 2.6, dt); }
    for (const k of ['yaw', 'pitch', 'zoom']) this.off[k] = damp(this.off[k], this.goal[k], this.reduced ? 30 : 5.2, dt); if (this.enabled) this.walk(dt, this.base.yaw + this.off.yaw); this.place(dt);
  }
}
