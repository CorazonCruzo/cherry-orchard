// План дома: пять комнат за стеной веранды, проёмы наружу и двери между комнатами. Метры, пол y = 0.
// Отсюда берут размеры стены и двери, расчёт света, тени, шаг и перелёты камеры.
import { HOUSE as H } from '../world/layout.js';

/** Комнаты. Порядок — номер комнаты в шейдере. x0…z1 — внутренние грани стен, h — высота потолка. */
export const ROOMS = [
  { id: 'dining', x0: -1.34, x1: 4.90, z0: 2.60, z1: 7.90, h: 3.30 },
  { id: 'kitchen', x0: .96, x1: 4.90, z0: 8.06, z1: 11.06, h: 2.92 },
  { id: 'seni', x0: 5.06, x1: 7.36, z0: 2.60, z1: 6.90, h: 2.92 },
  { id: 'nursery', x0: -7.36, x1: -1.50, z0: 2.60, z1: 6.56, h: 3.20 },
  { id: 'study', x0: -7.36, x1: -1.50, z0: 6.72, z1: 11.06, h: 3.30 },
];
export const room = id => ROOMS.find(r => r.id === id);
export const index = id => ROOMS.findIndex(r => r.id === id);

/**
 * Проёмы наружу. axis — нормаль стены, at — наружная грань, c — середина, w × (y0…y1) — свет проёма.
 * cover — над проёмом крыша веранды; gap — просвет между портьерами.
 */
export const OPENINGS = [
  { id: 'veranda', room: 'dining', axis: 'z', at: H.wall, dir: 1, c: H.door.x, w: H.door.w, y0: 0, y1: 2.79, cover: true },
  { id: 'dining', room: 'dining', axis: 'z', at: H.wall, dir: 1, c: 3.62, w: 1.04, y0: .78, y1: 2.32, cover: true },
  { id: 'nursery-1', room: 'nursery', axis: 'z', at: H.wall, dir: 1, c: -6.2, w: .98, y0: .78, y1: 2.32 },
  { id: 'nursery-2', room: 'nursery', axis: 'z', at: H.wall, dir: 1, c: -2.55, w: 1.12, y0: .78, y1: 2.32, cover: true },
  { id: 'seni', room: 'seni', axis: 'z', at: H.wall, dir: 1, c: 6.3, w: .98, y0: .78, y1: 2.32 },
  { id: 'porch', room: 'seni', axis: 'x', at: 7.6, dir: -1, c: 4.86, w: .92, y0: 0, y1: 2.12 },
  { id: 'study', room: 'study', axis: 'x', at: -7.6, dir: 1, c: 8.35, w: 1.02, y0: .74, y1: 2.42, gap: .78 },
  { id: 'kitchen', room: 'kitchen', axis: 'z', at: 11.3, dir: -1, c: 3.52, w: .84, y0: 1.04, y1: 2.12 },
];
export const opening = id => OPENINGS.find(o => o.id === id);
/** Внутренняя грань наружной стены у проёма. */
export const inner = o => { const r = room(o.room); return o.axis === 'z' ? (o.dir > 0 ? r.z0 : r.z1) : (o.dir > 0 ? r.x0 : r.x1); };

/** Двери между комнатами. at — середина перегородки толщиной .16. */
export const DOORS = [
  { a: 'dining', b: 'nursery', axis: 'x', at: -1.42, c: 5.24, w: .92, h: 2.18 },
  { a: 'dining', b: 'study', axis: 'x', at: -1.42, c: 7.27, w: .88, h: 2.18 },
  { a: 'dining', b: 'seni', axis: 'x', at: 4.98, c: 4.42, w: .94, h: 2.18 },
  { a: 'dining', b: 'kitchen', axis: 'z', at: 7.98, c: 2.06, w: .98, h: 2.18 },
  { a: 'nursery', b: 'study', axis: 'z', at: 6.64, c: -2.52, w: .88, h: 2.18 },
];
export const doorOf = (a, b) => DOORS.find(d => (d.a === a && d.b === b) || (d.a === b && d.b === a));
export const T = .16;                               // толщина перегородки
export const CLOTH = { low: .10, high: .30 };       // косина просвета портьеры: внизу шире

/** Просвет между шторами кабинета на высоте y: [z от, z до]. Шире и воздушнее, чтобы в кабинет входил живой свет сада. */
export const gapAt = y => { const o = opening('study'), t = Math.max(0, Math.min(1, (y - o.y0) / (o.y1 - o.y0))); return [o.c - .40 + .06 * t, o.c + .42 - .05 * t]; };

// ── Где можно стоять ─────────────────────────────────────────────────────────
const solids = [];
/** Мебель на плане: центр, размеры, поворот, низ и верх. Нужна шагу и мягкой тени на полу. */
export const occupy = (x, z, w, d, { ry = 0, y0 = 0, y1 = .8, walk = true, ao = true } = {}) => { solids.push({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1, walk, ao }); };
export const furniture = () => solids;
const PAD = .24;
export function roomOf(x, z) { let best = null, m = 1e9; for (const r of ROOMS) { const d = Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1); if (d < m) { m = d; best = r; } } return m < .13 ? best : null; }
export function canStandInside(x, z) {
  if (Math.abs(x - H.door.x) < .46 && z >= H.wall - .3 && z < 3.0) return true;
  for (const d of DOORS) { const u = d.axis === 'x' ? z : x, v = d.axis === 'x' ? x : z; if (Math.abs(u - d.c) < d.w / 2 - .16 && Math.abs(v - d.at) < T / 2 + PAD + .04) return true; }
  const r = ROOMS.find(r => x > r.x0 + PAD && x < r.x1 - PAD && z > r.z0 + PAD && z < r.z1 - PAD); if (!r) return false;
  return !solids.some(s => { if (!s.walk) return false; const dx = x - s.x, dz = z - s.z, u = Math.abs(dx * s.c - dz * s.s), v = Math.abs(dx * s.s + dz * s.c); return u < s.hw + .20 && v < s.hd + .20; });
}

// ── Перелёты ────────────────────────────────────────────────────────────────
const E = 1.54, nodes = {
  veranda: [1.05, E, 1.62], dining: [.72, E, 4.05], seni: [6.0, E, 5.15], nursery: [-2.45, E, 5.35], study: [-2.25, E, 7.9], kitchen: [2.06, E, 9.0],
};
const links = { 'veranda|dining': [[1.05, 1.52, 1.7], [1.0, E, 3.1]], 'dining|seni': [[3.6, E, 3.62], [4.98, E, 4.42]], 'dining|nursery': [[-.7, E, 5.22], [-1.42, E, 5.24]], 'dining|study': [[-.84, E, 6.5], [-1.0, E, 7.16], [-1.42, E, 7.27]], 'dining|kitchen': [[1.55, E, 6.6], [2.06, E, 7.98]], 'nursery|study': [[-2.52, E, 6.64]] };
const step = (a, b) => links[`${a}|${b}`] ?? (links[`${b}|${a}`] && [...links[`${b}|${a}`]].reverse());
/** Путь между областями ('veranda' или комната): точки, через которые проходит камера. */
export function route(a, b) {
  if (a === b) return []; const from = { [a]: null }, q = [a]; while (q.length) { const n = q.shift(); if (n === b) break; for (const m of Object.keys(nodes)) if (!(m in from) && step(n, m)) { from[m] = n; q.push(m); } }
  const path = []; for (let n = b; n && n !== a; n = from[n]) path.unshift(n); const out = []; let at = a; path.forEach((n, i) => { out.push(...step(at, n)); if (i < path.length - 1 && n !== 'dining') out.push(nodes[n]); at = n; }); return out;
}
