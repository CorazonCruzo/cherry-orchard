// Столярная мастерская комнат: детали складываются по материалам и в конце сливаются в одну сетку на материал.
import * as THREE from 'three';
import { V, merge, put, beam, lathe, latheHard, tube, sheet, mesh, tint, sawn, lerp, clamp, TAU } from '../core/util.js';
import { SHEET } from './textures.js';

const hexMemo = new Map();
/** Цвет '#rrggbb' → линейные доли; k — светлее или темнее. */
export const C = (hex, k = 1) => { const key = hex + k; if (!hexMemo.has(key)) { const c = new THREE.Color(hex); hexMemo.set(key, [c.r * k, c.g * k, c.b * k]); } return hexMemo.get(key); };

export class Kit {
  constructor() { this.bins = new Map(); this.m = new THREE.Matrix4(); this.tris = 0; }
  /** Вложенная система координат: точка, поворот вокруг вертикали. */
  at(p, ry, fn) { const old = this.m.clone(); this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(...p)); fn(); this.m.copy(old); return this; }
  tilt(p, r, fn) { const old = this.m.clone(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')); this.m.multiply(new THREE.Matrix4().compose(V(...p), q, V(1, 1, 1))); fn(); this.m.copy(old); return this; }
  add(bin, geo, color = null) { for (const g of [geo].flat(Infinity)) { if (!g) continue; if (color || !g.attributes.color) tint(g, ...(color ?? [1, 1, 1])); g.applyMatrix4(this.m); if (!this.bins.has(bin)) this.bins.set(bin, []); this.bins.get(bin).push(g); } return this; }
  /** Слить всё по материалам. quiet — что не отбрасывает тени. */
  build(name, materials, { quiet = [], order = {} } = {}) {
    const g = new THREE.Group(); g.name = name; for (const [bin, list] of this.bins) { const mat = materials[bin]; if (!mat) throw new Error(`Нет материала «${bin}»`); const geo = merge(list); this.tris += geo.index.count / 3; const m = mesh(geo, mat, { name: `${name}: ${bin}`, cast: !quiet.includes(bin) }); if (order[bin]) m.renderOrder = order[bin]; g.add(m); } g.userData.tris = this.tris; return g;
  }
}

/** Развёртка на лист: UV 0…1 переносятся в прямоугольник [x, y, w, h] в пикселях. */
export function onSheet(g, [x, y, w, h], { turn = false, flipX = false } = {}) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { let a = u.getX(i), b = u.getY(i); if (turn) [a, b] = [b, 1 - a]; if (flipX) a = 1 - a; u.setXY(i, (x + clamp(a) * w) / SHEET, 1 - (y + (1 - clamp(b)) * h) / SHEET); } return g; }
/** Плоскость лицом к +z с UV в метрах. */
export function plane(w, h, x = 0, y = 0, z = 0, metres = true) { const g = new THREE.PlaneGeometry(w, h); if (metres) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w + x - w / 2, u.getY(i) * h + y - h / 2); } g.translate(x, y, z); return g; }
let shift = 0; const roll = () => { shift = (shift * 1.37 + .713) % 7; return [shift, (shift * 3.1) % 1]; };
/** Брусок: каждый следующий берёт своё место на доске, рисунок дерева не повторяется. */
export const bar = (w, h, d, p, rot = [0, 0, 0], b = .004) => put(beam(w, h, d, b, roll()), p, rot);

/** Профиль [[вылет d, высота y], …] вдоль стены: от x0 до x1, лицом к +z. */
export function run(profile, x0, x1, { y = 0, z = 0 } = {}) {
  const pos = [], uv = [], idx = [], L = x1 - x0; let l = 0; const o = roll(); for (let i = 0; i < profile.length - 1; i++) { const [d0, y0] = profile[i], [d1, y1] = profile[i + 1], k = Math.hypot(d1 - d0, y1 - y0), b = pos.length / 3; pos.push(x0, y + y0, z + d0, x1, y + y0, z + d0, x1, y + y1, z + d1, x0, y + y1, z + d1); uv.push(o[0], o[1] + l, o[0] + L, o[1] + l, o[0] + L, o[1] + l + k, o[0], o[1] + l + k); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); l += k; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Рама с усовыми углами: профиль [[наружу от проёма, вылет], …] обходит прямоугольник w × h. open — без нижней стороны. */
export function frame(profile, w, h, { x = 0, y = 0, z = 0, open = false } = {}) {
  if (profile[0][0] > profile[profile.length - 1][0]) profile = [...profile].reverse();
  const pos = [], uv = [], idx = [], P = (o, k) => [[-w / 2 - o, -h / 2 - (open ? 0 : o)], [w / 2 + o, -h / 2 - (open ? 0 : o)], [w / 2 + o, h / 2 + o], [-w / 2 - o, h / 2 + o]][k];
  for (let s = open ? 1 : 0; s < 4; s++) { let l = 0; const q = roll(), horiz = s % 2 === 0; for (let i = 0; i < profile.length - 1; i++) { const [o0, d0] = profile[i], [o1, d1] = profile[i + 1], k = Math.hypot(o1 - o0, d1 - d0), b = pos.length / 3, a0 = P(o0, s), a1 = P(o0, (s + 1) % 4), b0 = P(o1, s), b1 = P(o1, (s + 1) % 4); for (const [p, d, v] of [[a0, d0, l], [b0, d1, l + k], [b1, d1, l + k], [a1, d0, l]]) { pos.push(x + p[0], y + p[1], z + d); uv.push(q[0] + (horiz ? p[0] : p[1]), q[1] + v); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); l += k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Филёнка: рамка-калёвка и приподнятое поле (все плоскости чисто разнесены по глубине — 0 z-fighting и ряби на дверях и буазери!). */
export const fielded = (w, h, x, y, z, k = 1) => [frame([[.030 * k, .013 * k], [.022 * k, .014 * k], [.010 * k, .008 * k], [0, .0015 * k]], w - .06 * k, h - .06 * k, { x, y, z }), frame([[0, .0015 * k], [-.030 * k, .010 * k]], w - .09 * k, h - .09 * k, { x, y, z }), plane(w - .15 * k, h - .15 * k, x, y, z + .010 * k)];
/** Дверное полотно с филёнками с обеих сторон. Петля в начале координат, полотно уходит в +x. */
export function panelDoor(w, h, t = .042, rows = [[.12, .72], [.84, 1.46], [1.58, null]]) {
  const g = [], s = .105, bot = .20; g.push(bar(s, h, t, [s / 2, h / 2, 0]), bar(s, h, t, [w - s / 2, h / 2, 0])); const R = rows.map(([a, b]) => [Math.max(a, bot), b ?? h - .12]), rails = [[0, R[0][0]]]; R.forEach((q, i) => rails.push([q[1], i < R.length - 1 ? R[i + 1][0] : h])); for (const [a, b] of rails) g.push(bar(w - s * 2 + .004, b - a, t, [w / 2, (a + b) / 2, 0])); const pw = w - s * 2;
  // Сплошной сердечник полотна между филёнками (толщина t - 22 мм) + чистый рельеф филёнок с обеих сторон без щелей и z-fighting
  for (const [a, b] of R) {
    g.push(bar(pw + .01, b - a + .01, t - .022, [w / 2, (a + b) / 2, 0], [0, 0, 0], .001));
    for (const f of [1, -1]) for (const q of fielded(pw + .02, b - a + .02, 0, 0, 0)) g.push(put(q, [w / 2, (a + b) / 2, f * (t / 2 - .011)], [0, f > 0 ? 0 : Math.PI, 0]));
  }
  return g;
}
export const knob = (x, y, z, s) => [put(lathe([[.004, 0], [.012, .004], [.007, .016], [.008, .024], [.020, .034], [.024, .046], [.019, .058], [0, .062]], 16), [x, y, z], [s * Math.PI / 2, 0, 0]), bar(.036, .17, .006, [x, y - .02, z + s * .002], [0, 0, 0], .002)];

/** Книга корешком к +z; корешок чуть выпуклый. */
export function book(w, h, d, spine, pages, hide) {
  const s = sheet(4, 1, (u, v) => V((u - .5) * w, v * h, d / 2 - .012 * (1 - Math.cos((u - .5) * 2.2))), {}); onSheet(s, spine); const side = [plane(d - .02, h, 0, 0, 0, false), plane(d - .02, h, 0, 0, 0, false)].map((g, i) => onSheet(put(g, [(i ? 1 : -1) * w / 2, h / 2, -.008], [0, (i ? 1 : -1) * Math.PI / 2, 0]), hide)), top = onSheet(put(plane(w * .9, d - .02, 0, 0, 0, false), [0, h - .004, -.008], [-Math.PI / 2, 0, 0]), pages); return [s, ...side, top];
}
/** Ряд книг длиной L: с наклонёнными томами и пробелами. */
export function shelfOfBooks(kit, L, r, { h = [.20, .29], d = .17, gap = .12, AT, bin = 'print', series = .35 }) {
  let x = -L / 2 + .012; let set = null; while (x < L / 2 - .05) { if (r() < gap) { x += r.range(.05, .20); set = null; continue; } if (!set || set.n-- <= 0) set = r() < series ? { n: r.int(3, 7), s: r.int(0, 23), w: r.range(.026, .040), h: r.range(...h) } : { n: 0, s: r.int(0, 23), w: r.range(.018, .052), h: r.range(...h) }; if (x + set.w > L / 2) break; const lean = r() < .07 && set.n === 0 ? r.range(.10, .20) : 0, k = r.range(.62, 1.02); kit.tilt([x + set.w / 2 + Math.sin(lean) * set.h * .5 * 0, 0, r.range(-.008, .006)], [0, r.range(-.02, .02), lean], () => kit.add(bin, book(set.w - .0015, set.h, d, AT.spine(set.s), AT.pages, AT.hide), [k, k * .98, k * .95])); x += set.w + (lean ? Math.sin(lean) * set.h * .9 : 0) + .0008; }
}

/** Точёная ножка высотой h. */
export const leg = (h, R = .028, seg = 18) => lathe([[R * .55, 0], [R * .8, .012], [R * .62, .035], [R * .70, .06], [R, h * .42], [R * .96, h * .66], [R * .62, h * .72], [R * 1.12, h * .745], [R * 1.16, h * .775], [R * .66, h * .80], [R * 1.05, h * .84], [R * 1.05, h]], seg);
export { V, merge, put, beam, lathe, latheHard, tube, sheet, mesh, sawn, lerp, clamp, TAU };
