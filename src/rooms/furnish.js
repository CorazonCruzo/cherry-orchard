// Мебель и утварь, общие для комнат: стулья, столы, шкафы, рамы, посуда, лампы, портьеры.
import * as THREE from 'three';
import { C, bar, run, frame, fielded, plane, onSheet, book, leg, V, put, beam, lathe as latheGrid, latheHard, tube, sheet, sawn, lerp, clamp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { rng } from '../core/util.js';

const PI = Math.PI;

// На полюсе сетки первая или последняя строка стягивается в точку.
// Убираем по одному вырожденному треугольнику из ячейки на этом краю.
// Порядок треугольников одинаков у latheGrid и sheet, UV и нормали не меняются.
export function trimPoles(g, seg, first, last) {
  if (!first && !last) return g;
  const idx = g.index.array, row = 6 * seg;
  const faces = idx.filter((_, i) => i % 6 < 3
    ? !first || i >= row
    : !last || i < idx.length - row);
  return g.setIndex(new THREE.BufferAttribute(faces, 1));
}

export function lathe(profile, seg = 48, opts) {
  return trimPoles(latheGrid(profile, seg, opts), seg, profile[0][0] === 0, profile.at(-1)[0] === 0);
}

export const WALNUT = C('#6b4229'), OAK = C('#7a5130'), MAHOGANY = C('#5a2d1c'), GILT = C('#b08a48'), BRASS = C('#b98f48'), TARNISH = C('#8f7a58'), SILVER = C('#b9b4aa'), COPPER = C('#c06a40');
export const squircle = (n, kx = 1, kz = 1) => a => { const s = Math.abs(Math.sin(a) / kx), c = Math.abs(Math.cos(a) / kz); return 1 / Math.pow(Math.pow(s, n) + Math.pow(c, n), 1 / n); };
/** Подушка сиденья w × d высотой h. */
export const cushion = (w, d, h, n = 6) => lathe([[.94, 0], [1, h * .30], [.985, h * .62], [.90, h * .86], [.66, h * .97], [.34, h], [0, h * 1.01]], 24, { smoothPts: 7, shape: squircle(n, w / 2, d / 2), uvScale: [2, .4] });
export const ball = (r, p, s = 9) => put(new THREE.SphereGeometry(r, s, Math.max(3, s * .65 | 0)), p);

// ── Ориентация волокон вдоль оси точёных/гнутых и резных столярных деталей (U — вдоль древесины, V — бесшовный оборот) ──
const V_WOOD = 1 / 1.15;
function alongUV(g, uScale = 1, vSpan = V_WOOD, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * uScale + uOff, uv.getX(i) * vSpan + vOff);
  return g;
}
function swapUV(g, uScale = 1, vScale = 1, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * uScale + uOff, uv.getX(i) * vScale + vOff);
  return g;
}
function scaleUV(g, uScale = 1, vScale = 1, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uScale + uOff, uv.getY(i) * vScale + vOff);
  return g;
}

// ── Стул столовой: резная спинка, выгоревшая обивка ──────────────────────────
export function diningChair(kit, x, z, ry, { cloth = '#8a5a4c', tone = C('#754b2f') } = {}) {
  kit.at([x, 0, z], ry, () => {
    const w = [], q = Math.abs(x * 13.7 + z * 7.3 + ry * 3.1) % 1;
    for (const s of [-1, 1]) {
      w.push(put(alongUV(leg(.425, .023, 10), .44, V_WOOD, q + s * .17, q * .7), [s * .205, 0, .195]));
      w.push(alongUV(tube([[s * .180, 0, -.262], [s * .183, .20, -.225], [s * .186, .43, -.205], [s * .192, .66, -.225], [s * .186, .86, -.262], [s * .176, .97, -.290]], t => .0175 - .004 * t, 8, { steps: 10, flat: 1.25 }), .90, V_WOOD, q + s * .23, q * .5));
      w.push(bar(.028, .060, .40, [s * .205, .415, 0], [0, s * .05, 0], .005), alongUV(tube([[s * .200, .19, .19], [s * .190, .19, -.21]], .0085, 6, { caps: false }), .95, V_WOOD, q + s * .29, .2));
    }
    w.push(bar(.41, .060, .028, [0, .415, .200], [0, 0, 0], .005), bar(.37, .060, .028, [0, .415, -.200], [0, 0, 0], .005), alongUV(tube([[-.195, .19, 0], [.195, .19, 0]], .0085, 6, { caps: false }), .95, V_WOOD, q + .37, .4), bar(.36, .034, .020, [0, .560, -.214], [.05, 0, 0], .006));
    const crest = new THREE.Shape(); crest.moveTo(-.20, -.035); crest.quadraticCurveTo(0, -.055, .20, -.035); crest.quadraticCurveTo(.225, .005, .196, .034); crest.bezierCurveTo(.12, .030, .09, .050, .055, .078); crest.quadraticCurveTo(0, .110, -.055, .078); crest.bezierCurveTo(-.09, .050, -.12, .030, -.196, .034); crest.quadraticCurveTo(-.225, .005, -.20, -.035);
    w.push(put(scaleUV(sawn(crest, .024, 7, .005), .90, .90, q, q * .6), [0, .965, -.288], [.20, 0, 0]));
    for (let i = -3; i <= 3; i++) w.push(put(alongUV(lathe([[.004, 0], [.009, .012], [.0065, .034], [0, .042]], 5), .07, V_WOOD, q + i * .09, .3), [i * .010, .955, -.270], [.20, 0, -i * .30]));
    const splat = new THREE.Shape(); splat.moveTo(-.040, 0); splat.bezierCurveTo(-.030, .07, -.105, .11, -.098, .20); splat.bezierCurveTo(-.092, .26, -.040, .27, -.052, .365); splat.lineTo(.052, .365); splat.bezierCurveTo(.040, .27, .092, .26, .098, .20); splat.bezierCurveTo(.105, .11, .030, .07, .040, 0); const hole = f => { const p = new THREE.Path(); f(p); splat.holes.push(p); }; for (const s of [-1, 1]) hole(p => { p.moveTo(s * .018, .06); p.bezierCurveTo(s * .020, .11, s * .076, .13, s * .070, .195); p.bezierCurveTo(s * .062, .235, s * .022, .24, s * .018, .28); p.bezierCurveTo(s * .012, .20, s * .012, .12, s * .018, .06); });
    w.push(put(swapUV(sawn(splat, .014, 7, .003), .92, .92, q + .41, q * .4), [0, .566, -.216], [.14 * -1, 0, 0]));
    kit.add('wood', w, tone);
    kit.add('upholstery', put(cushion(.425, .42, .055), [0, .432, 0]), C(cloth));
    // Тыльная половина шляпки утоплена в переднюю царгу.
    const nail = new THREE.SphereGeometry(.0042, 4, 2, 0, PI);
    kit.add('metal', Array.from({ length: 11 }, (_, i) => nail.clone().translate(-.19 + i * .038, .438, .2125)), BRASS);
  });
}
/** Старый венский стул для простых комнат. */
export function plainChair(kit, x, z, ry, k = 1, tone = WALNUT) { kit.at([x, 0, z], ry, () => { const w = [], q = a => a.map(p => p.map(v => v * k)); for (const s of [-1, 1]) { w.push(tube(q([[s * .17, 0, .19], [s * .155, .44, .165]]), t => (.013 + .004 * t) * k, 8), tube(q([[s * .175, 0, -.215], [s * .165, .45, -.170], [s * .170, .70, -.200], [s * .150, .87, -.240]]), .0125 * k, 8, { steps: 14 })); } for (const y of [.60, .72, .84]) w.push(put(bar(.31 * k, .045 * k, .013 * k, [0, 0, 0], [0, 0, 0], .004), [0, y * k, (-.188 - (y - .6) * .16) * k], [.12, 0, 0])); w.push(tube(q([[-.16, .18, .175], [.16, .18, .175]]), .008 * k, 6), tube(q([[-.162, .22, .18], [-.170, .22, -.195]]), .008 * k, 6), tube(q([[.162, .22, .18], [.170, .22, -.195]]), .008 * k, 6), put(lathe([[0, -.012], [.95, -.012], [1, -.004], [1, .006], [.94, .012], [0, .010]], 32, { shape: squircle(4, .195, .19) }), [0, .455 * k, 0], [0, 0, 0], k)); kit.add('wood', w, tone); }); }

/** Стол на точёных ножках: столешница w × d, скруглённые углы; волокна идут вдоль столешницы, царг и по высоте каждой ножки. */
export function table(kit, x, z, w, d, { h = .765, ry = 0, tone = OAK, r = .20, bin = 'wood', legR = .034, apron = .10 } = {}) {
  kit.at([x, 0, z], ry, () => {
    const s = new THREE.Shape(), X = w / 2, Z = d / 2; s.moveTo(-X + r, -Z); s.lineTo(X - r, -Z); s.quadraticCurveTo(X, -Z, X, -Z + r); s.lineTo(X, Z - r); s.quadraticCurveTo(X, Z, X - r, Z); s.lineTo(-X + r, Z); s.quadraticCurveTo(-X, Z, -X, Z - r); s.lineTo(-X, -Z + r); s.quadraticCurveTo(-X, -Z, -X + r, -Z);
    const fine = bin === 'oak' || bin === 'wood';
    const topGeo = sawn(s, .030, r > .06 ? 10 : 4, .007);
    if (fine) scaleUV(topGeo, .78, .85, .17, .23);
    const g = [put(topGeo, [0, h - .015, 0], [-PI / 2, 0, 0])], lx = X - .12, lz = Z - .11, vSpan = fine ? V_WOOD : .5;
    let idx = 0;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      g.push(put(alongUV(leg(h - .03, legR, fine ? 14 : 10), (h - .03) * .88, vSpan, idx * .23, idx * .19), [a * lx, 0, b * lz]));
      idx++;
    }
    for (const a of [-1, 1]) g.push(bar(lx * 2 - .05, apron, .024, [0, h - .03 - apron / 2, a * lz]), bar(.024, apron, lz * 2 - .05, [a * lx, h - .03 - apron / 2, 0]));
    kit.add(bin, g, tone);
  });
}
/** Дорожка поперёк стола со свисающими концами. raw = true — чистые UV [0..1] под собственную текстуру камчатного дамаста. */
export const tableRunner = (len, wid, drop, y, r, { raw = false } = {}) => {
  const L = len + drop * 2;
  // На плоскости нужны лишь лёгкие волны льна. На обоих сгибах ставим ряды
  // по дуге радиусом 12 мм и сохраняем U по длине ткани, включая свес.
  const c = .012, arc = Math.min(drop, c * PI / 2);
  const flatSteps = 7, bendSteps = 3, dropSteps = 3;
  const half = flatSteps + bendSteps + dropSteps;
  const along = t => {
    const i = Math.abs(t * 2 - 1) * half, j = i - flatSteps;
    const d = j <= 0 ? len / 2 * i / flatSteps
      : j <= bendSteps ? len / 2 + arc * j / bendSteps
      : len / 2 + lerp(arc, drop, (j - bendSteps) / dropSteps);
    return Math.sign(t - .5) * d;
  };
  const g = sheet(2 * half, 10, (u, v) => {
    const s = along(u), a = Math.abs(s) - len / 2, k = s < 0 ? -1 : 1, z = (v - .5) * wid;
    if (a < 0) return V(s, y + .0035 + .0010 * Math.sin(s * 9 + v * 7), z + .003 * Math.sin(s * 3));
    const t = Math.min(a / c, PI / 2);
    if (t < PI / 2) return V(k * (len / 2 + Math.sin(t) * c), y + .0035 - (1 - Math.cos(t)) * c, z);
    const q = a - c * PI / 2;
    return V(k * (len / 2 + c + .011 * Math.sin(v * 13 + k) * Math.min(1, q * 5.5) + r * q), y - c - q, z * (1 - .04 * q));
  }, { uv: (u, v) => [.5 + along(u) / L, 1 - v], up: true });
  return raw ? g : onSheet(g, CLOTH_AT.towel);
};

// ── Шкаф с книгами: цоколь, стойки, полки, карниз ─────────────────────────────
export function bookcase(kit, x, z, ry, { w = 1.05, h = 2.7, d = .36, shelves = 6, base = .62, tone = MAHOGANY, doors = true } = {}, fill) {
  kit.at([x, 0, z], ry, () => { const t = .028, g = [], F = d; for (const s of [-1, 1]) g.push(bar(t, h, d, [s * (w / 2 - t / 2), h / 2, d / 2], [0, 0, 0], .003), bar(.055, h - base - .16, .020, [s * (w / 2 - .0275), (h + base) / 2 - .02, F + .008], [0, 0, 0], .005)); g.push(plane(w - .02, h - .06, 0, h / 2, .012), bar(w + .05, .10, d + .035, [0, .05, d / 2 + .008], [0, 0, 0], .008), bar(w + .03, .032, d + .04, [0, base, d / 2 + .012], [0, 0, 0], .008), bar(w, .10, .022, [0, h - .05, F + .008], [0, 0, 0], .004)); g.push(run([[F, 0], [F + .020, .006], [F + .026, .030], [F + .058, .062], [F + .070, .066], [F + .070, .092], [0, .096]], -w / 2 - .02, w / 2 + .02, { y: h - .02 })); for (const s of [-1, 1]) g.push(bar(.02, .10, d + .06, [s * (w / 2 + .018), h + .028, d / 2 + .02], [0, 0, 0], .004));
    if (doors) for (const s of [-1, 1]) for (const q of fielded(w / 2 - .05, base - .18, s * (w / 4 - .008), .10 + (base - .10) / 2, F + .004)) g.push(q); g.push(plane(w - .05, base - .12, 0, base / 2 + .04, F + .002)); if (doors) kit.add('metal', [-1, 1].map(s => ball(.011, [s * .030, base * .58, F + .024], 10)), BRASS); const lo = base + .016, hi = h - .11, n = shelves; for (let i = 1; i < n; i++) g.push(bar(w - t * 2, .020, d - .03, [0, lerp(lo, hi, i / n), d / 2], [0, 0, 0], .003)); kit.add('wood', g, tone); for (let i = 0; i < n; i++) kit.at([0, lerp(lo, hi, i / n) + (i ? .011 : .002), d - .125], 0, () => fill?.(i, w - t * 2 - .02, (hi - lo) / n)); });
}
/** Рама картины и сама картина: при малом k (акварели, гравюры) пропорционально утончается и глубина багета, чтобы рама была изящной, а не массивной коробкой. */
export function picture(kit, p, ry, w, h, box, { gilt = GILT, k = 1, lean = .03, bin = 'metal', art = null, slip = null } = {}) {
  const d = Math.min(1, Math.max(.34, k * 1.15));
  kit.tilt(p, [lean, ry, 0], () => {
    kit.add(bin, [
      frame([[0, .012 * d], [0, .020 * d], [.012 * k, .026 * d], [.020 * k, .018 * d], [.050 * k, .040 * d], [.066 * k, .046 * d], [.080 * k, .038 * d], [.090 * k, .046 * d], [.098 * k, .030 * d], [.100 * k, 0]], w, h, {}),
      frame([[-.010 * Math.min(1, k * 1.6), .013 * d], [0, .020 * d]], w, h, {}),
    ], gilt);
    if (slip) kit.add('metal', frame([[0, .014 * d], [.007, .019 * d], [.010, .014 * d]], w, h, {}), slip);
    if (k > 1) { const g = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i < 5; i++) { const a = Math.atan2(sy, sx) + (i - 2) * .42; g.push(put(lathe([[.004, 0], [.016, .020], [.012, .052], [0, .066]], 8), [sx * (w / 2 + .045 * k), sy * (h / 2 + .045 * k), .046], [0, 0, a - PI / 2], [1, 1, .5])); } for (const [x, y, a] of [[0, h / 2 + .05 * k, 0], [0, -h / 2 - .05 * k, PI], [w / 2 + .05 * k, 0, -PI / 2], [-w / 2 - .05 * k, 0, PI / 2]]) for (let i = -2; i <= 2; i++) g.push(put(lathe([[.004, 0], [.013, .016], [.010, .040], [0, .052]], 8), [x, y, .044], [0, 0, a + i * .5], [1, 1, .5])); kit.add(bin, g, gilt); }
    art ? kit.add(art, plane(w, h, 0, 0, .014 * d, false)) : kit.add('print', onSheet(plane(w, h, 0, 0, .014 * d, false), box));
  });
}

// ── Посуда ───────────────────────────────────────────────────────────────────
const CHINA = C('#efeadd'), COBALT = C('#27356e'), GOLD = C('#a8803c');
export const ring = (r0, y0, r1, y1, c, seg = 32) => ({ g: lathe([[r0, y0], [r1, y1]], seg), c });
function porcelainDishGeo(R, { depth = .024, seg = 48, scallop = .004, sx = 1, sz = 1, stacked = false, bottom = true } = {}) {
  // Число секторов кратно 12 фестонам. У вложенных тарелок сохраняем
  // толщину канта и опорное кольцо. Центральные диски видны только
  // сверху и снизу стопки, между соседними тарелками они закрыты бортами.
  const profile = [
    ...(stacked ? [] : [[0, .0035]]), [R * .54, .0042], [R * .95, depth * .92],
    [R, depth], [R * .99, depth * .76], [R * .54, 0], ...(bottom ? [[0, .002]] : []),
  ];
  const g = lathe(profile, seg, { shape: a => 1 + scallop * Math.cos(a * 12) });
  if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
  // Проекция UV строго сверху: роспись кобальтом, золотом и розами ложится на 3D-тарелку без искажений
  const p = g.attributes.position, u = g.attributes.uv, invX = 1 / (2 * R * sx * (1 + scallop)), invZ = 1 / (2 * R * sz * (1 + scallop));
  for (let i = 0; i < u.count; i++) u.setXY(i, .5 + p.getX(i) * invX, .5 - p.getZ(i) * invZ);
  return g;
}
export function plate(kit, p, rot, R = .12) {
  kit.tilt(p, rot, () => kit.add('chinaDecor', porcelainDishGeo(R, { depth: R * .19 })));
}
/** Стопка из n расписных фарфоровых тарелок на полке (с живым микро-сдвигом). */
export function plateStack(kit, p, count = 4, R = .118) {
  for (let i = 0; i < count; i++) {
    const jx = Math.sin(i * 2.7 + p[0] * 13) * .0025, jz = Math.cos(i * 3.1 + p[2] * 11) * .0025;
    kit.tilt([p[0] + jx, p[1] + i * .0145, p[2] + jz], [0, i * .55 + p[0] * 4, 0], () => {
      kit.add('chinaDecor', porcelainDishGeo(R * (1 - i * .012), { depth: R * .18, seg: 36, stacked: i < count - 1, bottom: i === 0 }));
    });
  }
}
/** Овальное фестончатое фарфоровое блюдо для буфета. */
export function ovalPlatter(kit, p, rot, R = .145, aspect = 1.34) {
  kit.tilt(p, rot, () => kit.add('chinaDecor', porcelainDishGeo(R, { depth: .022, seg: 72, scallop: .005, sx: aspect, sz: 1 })));
}
export function cup(kit, p, { tea = 0, spoon = false } = {}) {
  const seg = 20;
  kit.at(p, .6, () => {
    // Профиль от 40 до 70 мм держит кобальтовую отводку над глазурью.
    kit.add('china', lathe([[0, .003], [.030, .004], [.040, .009], [.070, .017], [.071, .019], [.069, .016], [.038, .003], [0, 0]], seg), CHINA);
    kit.add('china', lathe([[.054, .0132], [.064, .0160]], seg), COBALT);
    kit.add('china', [lathe([[.020, .006], [.022, .010], [.037, .042], [.043, .068], [.0415, .068], [.035, .042], [.022, .014], [0, .012]], seg), tube([[.036, .058, 0], [.056, .060, 0], [.060, .042, 0], [.044, .030, 0], [.031, .032, 0]], .0028, 4, { steps: 10, caps: false })], CHINA);
    kit.add('china', lathe([[.0402, .054], [.0424, .063]], seg), COBALT);
    if (tea) kit.add('china', put(lathe([[0, 0], [.0385, 0]], 16), [0, .052, 0]), C('#5a2408'));
    if (spoon) kit.add('metal', [tube([[-.02, .022, .052], [.03, .021, .056], [.078, .026, .046]], .0018, 5, { steps: 8 }), put(new THREE.SphereGeometry(.0115, 8, 6), [-.032, .0215, .050], [0, .1, 0], [1.4, .25, 1])], SILVER);
  });
}
export function teapot(kit, p, ry, k = 1) { kit.at(p, ry, () => { const q = [lathe([[0, 0], [.040, 0], [.042, .006], [.064, .030], [.074, .062], [.062, .096], [.036, .112], [.032, .116]], 24, { smoothPts: 12 }), tube([[.062, .040, 0], [.098, .056, 0], [.112, .092, 0], [.132, .112, 0]], t => .0145 - .008 * t, 6, { steps: 8 }), tube([[-.056, .092, 0], [-.106, .096, 0], [-.112, .052, 0], [-.062, .034, 0]], .0052, 5, { steps: 8, caps: false }), lathe([[.036, .114], [.030, .124], [.010, .132], [.006, .138], [.011, .147], [0, .153]], 18)]; q.forEach(g => g.scale(k, k, k)); kit.add('china', q, CHINA); const b = lathe([[.0745, .056], [.0735, .070]], 24); b.scale(k, k, k); kit.add('china', b, COBALT); }); }
export const decanter = (kit, p) => kit.at(p, 0, () => { kit.add('crystal', [lathe([[0, .002], [.044, .002], [.050, .010], [.052, .080], [.046, .112], [.020, .150], [.016, .205], [.024, .216]], 12), lathe([[.012, .212], [.016, .222], [.026, .238], [.022, .262], [0, .276]], 8)], C('#eef0ee')); kit.add('crystal', lathe([[0, .010], [.045, .012], [.047, .060], [0, .061]], 12), C('#6a2412')); });
export const glassware = (kit, p) => kit.at(p, 0, () => kit.add('crystal', lathe([[.026, 0], [.026, .003], [.005, .008], [.0045, .052], [.020, .072], [.027, .100], [.026, .128]], 12), C('#eef0ee')));
export const jar = (kit, p, h, r, fill, lid) => kit.at(p, 0, () => { kit.add('crystal', lathe([[0, .002], [r, .002], [r, h * .82], [r * .82, h * .90], [r * .84, h]], 20), C('#e6eee8')); if (fill) kit.add('china', lathe([[0, .006], [r * .93, .006], [r * .93, h * fill], [0, h * fill]], 18), lid.c); kit.add('cloth', lathe([[r * 1.12, h * .84], [r * .92, h * .92], [r * .94, h * 1.02], [r * .4, h * 1.05], [0, h * 1.05]], 20, { shape: (a, t) => 1 + .06 * (1 - t) * Math.cos(a * 11) }), C(lid.top)); kit.add('cloth', put(new THREE.TorusGeometry(r * .93, .003, 5, 18), [0, h * .91, 0], [PI / 2, 0, 0]), C('#7a5a34')); });
export const jug = (kit, p, k, tone, ry = 0) => kit.at(p, ry, () => { const g = [lathe([[0, 0], [.050, 0], [.056, .010], [.086, .070], [.090, .115], [.066, .170], [.044, .200], [.046, .232], [.054, .244], [.050, .242], [.040, .202], [.03, .19]], 22, { smoothPts: 16 }), tube([[-.046, .226, 0], [-.092, .220, 0], [-.108, .160, 0], [-.084, .100, 0]], .0085, 6, { steps: 10, caps: false })]; g.forEach(q => q.scale(k, k, k)); kit.add('china', g, C(tone)); });
/** Веточка вишни в вазе: ветки, тонкие цветоножки (каждый цветок физически соединён с веткой) и 5-лепестковые чашечки. */
export function blossomBranch(kit, p, seed, { h = .46, n = 5 } = {}) {
  const r = rng(seed);
  // Один веер на чашечку. Все 20 точек пяти лепестков остаются на месте,
  // цветоножка обоими концами входит в соседние детали.
  const flower = trimPoles(sheet(20, 1, (u, v) => {
    const a = u * TAU, lobe = Math.pow(Math.abs(Math.sin(a * 2.5)), .52);
    const radius = v * (.36 + .64 * lobe);
    return V(Math.sin(a) * radius, .34 * Math.sin(v * PI * .55), Math.cos(a) * radius);
  }), 20, true, false);
  const leaf = trimPoles(sheet(1, 4, (u, v) =>
    V((u - .5) * Math.sin(v * PI) * .015, v * .034, .005 * v * v)), 1, true, true);
  const core = new THREE.SphereGeometry(.17, 5, 2);
  kit.at(p, 0, () => {
    const wood = [], pet = [], cores = [], green = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + r.range(-.4, .4), out = r.range(.10, .23), H = h * r.range(.75, 1.08);
      const P = t => V(Math.sin(a) * out * t * t + .012 * Math.sin(t * 9 + i), H * t, Math.cos(a) * out * t * t);
      wood.push(tube([...Array(7)].map((_, k) => P(k / 6)), t => .0032 - .0020 * t, 5));
      for (let k = 0; k < 20; k++) {
        const anchor = P(r.range(.30, .98));
        const q = V(r.gauss() * .85, r() * .85 + .32, r.gauss() * .85).normalize();
        const stemLen = r.range(.005, .013), c = anchor.clone().addScaledVector(q, stemLen);
        // Настоящая цветоножка от ветки до чашечки — ни один цветок не парит в воздухе!
        green.push(tube([anchor, c], .00075, 3, { caps: false }));
        const s = r.range(.0105, .0155), m = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q);
        pet.push(flower.clone().scale(s, s, s).applyQuaternion(m).translate(c.x, c.y, c.z));
        cores.push(core.clone().scale(s, s, s).translate(c.x + q.x * s * .08, c.y + q.y * s * .08, c.z + q.z * s * .08));
        if (k % 3 === 0) {
          const ld = V(r.gauss(), r.range(.1, .7), r.gauss()).normalize();
          const lm = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ld);
          green.push(leaf.clone().applyQuaternion(lm).translate(anchor.x, anchor.y, anchor.z));
        }
      }
    }
    kit.add('raw', wood, C('#4a3228')); kit.add('china', pet, C('#f4ece8')); kit.add('china', cores, C('#e3be6a')); kit.add('cloth', green, C('#6f8b42'));
  });
}

// ── Портьеры и занавески ─────────────────────────────────────────────────────
/** Полотнище в складках: edge(v) → [левый край, правый край] на высоте v (1 — верх). Лицом к +z. */
export const drape = (edge, y0, y1, { folds = 9, depth = .035, seed = 1, nu = 44, nv = 18, uvk = [1.6, 1], puddle = 0 } = {}) => sheet(nu, nv, (u, v) => { const y = lerp(y0, y1, v), [a, b] = edge(v), t = u * folds * TAU, f = Math.sin(t + Math.sin(v * 2.1 + seed) * .7) * depth * (1.15 - .45 * v) + Math.sin(t * .37 + seed) * depth * .5; return V(lerp(a, b, u) + Math.cos(t) * depth * .16, y, f + depth * 1.4 + puddle * Math.pow(1 - v, 6)); }, { uv: (u, v) => [u * uvk[0], v * uvk[1]] });
/**
 * Воздушная прямая кисейная штора в эстетике главной занавески веранды (furniture.js):
 * частые мягкие вертикальные складки на кольцах без искусственной перетяжки посередине,
 * книзу полотнище свободно и естественно расходится с лёгким ветерком и кружевной каймой внизу.
 */
export const naturalCurtain = (xOuter, topW, botW, y0, y1, side, { folds = 5.5, depth = .016, seed = 1, nu = 56, nv = 28, billow = .026 } = {}) => sheet(nu, nv, (u, v) => {
  // v = 1 — верх на карнизе, v = 0 — кружевной низ; u = 0 — внешний край у стены, u = 1 — свободный край к центру окна
  const drop = 1 - v;
  const y = lerp(y0, y1, v) + .004 * Math.sin(u * 7.5 + seed) * drop;
  const width = lerp(topW, botW, Math.pow(drop, 1.12));
  const softSway = (.012 * Math.sin(drop * 2.8 + seed) + .020 * drop * drop * u) * side;
  const x = xOuter - side * (u * width) + softSway;
  const t = u * folds * TAU;
  // Мягкие широкие живые складки кисеи (как на главной шторе веранды), без жёсткой гармошки-жалюзи
  const pl = Math.sin(t + .55 * Math.sin(drop * 2.4 + u * 3.2 + seed)) * depth * (.72 + .32 * drop)
           + Math.sin(u * 10.5 + seed * 1.3) * depth * .48 * (.55 + .45 * drop);
  const breeze = billow * drop * drop * (.42 + .58 * Math.sin(u * 2.5 + .35));
  return V(x + Math.cos(t) * depth * .10, y, depth * 1.1 + pl + breeze);
}, { uv: (u, v) => [u, v] });
export const rod = (kit, x0, x1, y, z, tone = BRASS, r = .012, bin = 'metal') => { const g = [tube([[x0, y, z], [x1, y, z]], r, 12), ball(r * 2, [x0, y, z]), ball(r * 2, [x1, y, z])]; for (const x of [x0 + .10, x1 - .10]) g.push(tube([[x, y, z], [x, y, 0]], r * .6, 8)); for (let i = 0; i < Math.round((x1 - x0) / .075); i++) g.push(put(new THREE.TorusGeometry(r * 1.55, .0022, 3, 10), [x0 + .04 + i * .075, y - .003, z], [0, PI / 2, 0])); kit.add(bin, g, tone); };

/**
 * Тяжёлая усадебная льняная портьера конца XIX века в пол, собранная мягким шнуровым подхватом с кисточкой:
 * — естественная асимметричная пластика: внешний край идёт почти отвесно, внутренний плавно стекает по цепной линии,
 * — мягкий живой напуск (blouse) прямо над шнуром, углубление складок в месте сборки и свободный струящийся низ до паркета,
 * — многомасштабные вертикальные и диагональные гравитационные складки,
 * — плетёный шнуровой подхват с латунной стенной розеткой-крючком и висящей текстильной кисточкой (никаких «бубликов»!).
 */
export function manorPortiere(kit, { xCenter, side, outerOff = .82, topW = .54, tieW = .22, botW = .37, y0 = .016, y1 = 2.605, vTie = .43, zBase = .178, seed = 1, tone = C('#dad0b8'), cordTone = C('#b89a6a'), tasselTone = C('#c3a672') }) {
  const xOuter = xCenter + side * outerOff;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const widthAt = v => {
    if (v >= vTie) {
      const s = (v - vTie) / (1 - vTie);
      // Плавная цепная кривая от широкого верха к узлу подхвата + естественный мягкий напуск чуть выше шнура
      const sweep = sm(0, 1, Math.pow(s, .72));
      const blouse = .034 * Math.exp(-Math.pow((s - .11) / .095, 2));
      return lerp(tieW, topW, sweep) + blouse;
    }
    const r = (vTie - v) / vTie;
    // Ниже подхвата тяжёлый лён свободно расправляется под весом и отвесно струится к полу
    const skirt = (1 - Math.exp(-r * 3.3)) / (1 - Math.exp(-3.3));
    return lerp(tieW, botW, .72 * skirt + .28 * r);
  };
  const outerAt = v => {
    // Внешний край у стены чуть тянется к крючку подхвата и далее падает отвесно к плинтусу
    const hookPull = Math.exp(-Math.pow((v - vTie) / .16, 2));
    return xOuter + side * (.010 * hookPull);
  };
  // Точная 3D-поверхность полотнища: u = 0 — край у стены, u = 1 — край к центру окна; v = 0 — пол, v = 1 — карниз
  const surf = (u, v) => {
    const w = widthAt(v);
    const xo = outerAt(v);
    // Сжатие ширины у подхвата углубляет вертикальные складки (сохранение длины ткани!)
    const gather = clamp(topW / Math.max(w, .16), 1.0, 1.95);
    const cinch = Math.exp(-Math.pow((v - vTie) / .048, 2));
    const blouseZ = .022 * Math.exp(-Math.pow((v - (vTie + .085)) / .090, 2)) * sm(.06, .75, u);
    const belowZ = .012 * Math.exp(-Math.pow((v - (vTie - .070)) / .085, 2)) * sm(.06, .75, u);
    // Неравномерный органический шаг складок (лёгкое смещение фаз, чтобы не было «гармошки»)
    const up = u + .048 * Math.sin(u * TAU + seed * 1.3) + .020 * Math.sin(u * 2 * TAU - seed * 1.7);
    const amp = .021 * (.82 + .34 * Math.min(gather - 1, .95)) * (1.06 - .24 * v);
    const p1 = Math.sin(up * 5.2 * TAU + seed * 1.15 + .32 * Math.sin(v * 2.8 + seed));
    const p2 = .38 * Math.sin(up * 2.8 * TAU - seed * .85 + .42 * v);
    const p3 = .08 * Math.sin(up * 9.5 * TAU + seed * 2.4 - .45 * Math.sin(v * 4.2));
    // Широкие мягкие диагональные складки натяжения от подхвата вверх к внутреннему верхнему краю
    let pDiag = 0;
    if (v > vTie) {
      const s = (v - vTie) / (1 - vTie);
      const mask = sm(.18, .96, u) * Math.sin(clamp(s, 0, 1) * PI) * (1 - .35 * s);
      pDiag = Math.sin((u * 1.15 - s * 1.35) * TAU * 1.25 + seed * 1.4) * .0075 * mask;
    }
    // Мягкий отворот внешнего и внутреннего краёв к стене (ощущение толщины ткани, не бумажного листа)
    const wallReturn = -.030 * Math.pow(1 - u, 2.6);
    const leadTurn = -.012 * Math.pow(u, 4.0);
    const zWave = amp * (p1 + p2 + p3) + pDiag + blouseZ + belowZ - .015 * cinch * sm(.05, .95, u) + wallReturn + leadTurn;
    const xWave = -side * Math.cos(up * 5.2 * TAU + seed * 1.15) * amp * .14 * sm(.08, .92, u);
    const px = xo - side * (u * w) + xWave;
    // Живой подшитый низ: едва заметная волна подола от складок, строго выше паркета (y >= .012)
    const hemDip = .0045 * (1 - v) * (p1 * .5 + .5);
    const py = lerp(y0, y1, v) + hemDip;
    const pz = zBase + zWave;
    return V(px, py, pz);
  };
  // У подхвата фаза и глубина складок быстро меняются. Сгущаем ряды
  // с обеих сторон узла, сохраняя физическую высоту в UV для ветра.
  const height = v => v < .5
    ? vTie * (1 - Math.pow(1 - 2 * v, 1.6))
    : vTie + (1 - vTie) * Math.pow(2 * v - 1, 1.6);
  const geo = sheet(48, 18, (u, v) => surf(u, height(v)), { uv: (u, v) => [u * 1.5, height(v)] });
  // Согласуем обход вершин так, чтобы лицевая нормаль смотрела в комнату (+z) на обеих сторонах
  {
    const n = geo.attributes.normal; let nz = 0;
    for (let i = 0; i < n.count; i++) nz += n.getZ(i);
    if (nz < 0) {
      const a = geo.index.array;
      for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; }
      geo.computeVertexNormals();
    }
  }
  kit.add('drape', geo, tone);

  // ── Деликатный латунный настенный крючок-розетка, плетёный текстильный шнур-подхват и кисточка ──
  const yTie = lerp(y0, y1, vTie);
  const xHook = xOuter + side * .048, yHook = yTie + .026, zHook = .018;
  // Настенная латунная розетка-держатель шнура
  kit.add('metal', [
    put(lathe([[0, 0], [.020, 0], [.022, .005], [.016, .011], [.007, .015], [.006, .026], [.012, .031], [.011, .038], [0, .041]], 10), [xHook, yHook, .003], [PI / 2, 0, 0]),
  ], BRASS);

  // Строим точную облегающую траекторию передней ветви шнура прямо по гребням складок (0 воздушного зазора!),
  // а задняя ветвь уходит чисто позади полотнища к стенному крючку — без «двойной палки» сбоку.
  let zBackMin = zBase;
  for (let i = 0; i <= 32; i++) {
    const p = surf(i / 32, vTie);
    if (p.z < zBackMin) zBackMin = p.z;
  }
  const frontEnvZ = u => {
    let mz = -1e9;
    for (let k = -4; k <= 4; k++) mz = Math.max(mz, surf(clamp(u + k * .025, 0, 1), vTie).z);
    return mz;
  };
  const pOut = surf(0, vTie), pIn = surf(1, vTie);
  const yInner = yTie - .026;
  const frontPts = [[xHook, yHook - .002, zHook + .006], [lerp(xHook, pOut.x, .55), lerp(yHook - .006, yTie - .008, .55), lerp(zHook + .012, pOut.z + .005, .55)]];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const p = surf(u, vTie);
    const py = lerp(yTie - .008, yInner, Math.pow(u, .82)) - .012 * Math.sin(u * PI);
    const pz = frontEnvZ(u) + .0055;
    frontPts.push([p.x, py, pz]);
  }
  // Плавный оборот вокруг внутреннего края полотнища назад
  const wrapPt = [pIn.x - side * .007, yInner + .002, pIn.z - .010];
  frontPts.push(wrapPt);
  const backPts = [
    [xHook, yHook, zHook + .002],
    [lerp(xHook, pOut.x, .6), lerp(yHook, yTie - .002, .6), lerp(zHook + .004, zBackMin - .018, .5)],
    [lerp(pOut.x, pIn.x, .35), lerp(yTie - .002, yInner + .004, .35), zBackMin - .018],
    [lerp(pOut.x, pIn.x, .75), lerp(yTie - .002, yInner + .003, .75), Math.min(zBackMin - .014, pIn.z - .014)],
    wrapPt,
  ];
  // Плетёный текстильный шнур (матовая кручёная ткань, без пластикового блеска)
  kit.add('cloth', [
    tube(frontPts, .0052, 5, { steps: 20 }),
    tube(backPts, .0046, 4, { steps: 7 }),
    // Небольшая петелька на латунном крючке
    put(new THREE.TorusGeometry(.0105, .0034, 4, 9), [xHook, yHook - .003, zHook + .004], [0, PI / 2, 0]),
  ], cordTone);

  // Изящная усадебная текстильная кисточка у внутреннего узла шнура (головка, перетяжка, мягкая рифлёная бахрома)
  const knotPt = frontPts[frontPts.length - 4];
  const tx = knotPt[0], ty = knotPt[1] - .004, tz = knotPt[2] + .003;
  kit.add('cloth', [
    // Узел крепления и короткий подвес кисти
    ball(.0095, [tx, ty, tz], 6),
    tube([[tx, ty, tz], [tx, ty - .022, tz]], .0034, 6),
    // Головка кисти (оплетенный шарик + перетяжка + струящаяся бахрома 9 см вниз)
    put(lathe([
      [.0175, -.116], [.0165, -.092], [.0132, -.060], [.0092, -.036],
      [.0072, -.032], [.0102, -.028], [.0118, -.020], [.0095, -.011], [.0050, -.006], [0, -.005],
    ], 20, { smoothPts: 11, shape: (a, t) => t < .62 ? 1 + .075 * Math.cos(a * 16) * (1 - t / .62) : 1 }), [tx, ty - .016, tz]),
  ], tasselTone);
  // Тонкий латунно-золотистый перехват на шейке кисти
  kit.add('cloth', put(new THREE.TorusGeometry(.0082, .0024, 4, 10), [tx, ty - .048, tz], [PI / 2, 0, 0]), cordTone);
}

/** Благородный латунный карниз с точёными навершиями и кольцами строго над полотнищами портьер. */
export function manorRod(kit, x0, x1, y, z, spans, tone = BRASS, r = .012) {
  const g = [tube([[x0, y, z], [x1, y, z]], r, 14)];
  // Точёные навершия-шишечки по краям карниза
  for (const [x, dir] of [[x0, -1], [x1, 1]]) {
    const fin = lathe([[0, 0], [.015, .003], [.014, .012], [.019, .020], [.024, .034], [.022, .048], [.012, .058], [.006, .068], [0, .074]], 12, { smoothPts: 10 });
    g.push(put(fin, [x, y, z], [0, 0, dir > 0 ? -PI / 2 : PI / 2]));
  }
  // Стеновые кронштейны с точёной розеткой у стены
  for (const x of [x0 + .11, x1 - .11]) {
    g.push(
      tube([[x, y, z], [x, y, .004]], r * .55, 8),
      put(lathe([[0, 0], [.022, 0], [.024, .006], [.015, .014], [.009, .020]], 10), [x, y, .002], [PI / 2, 0, 0]),
    );
  }
  // Латунные кольца только там, где реально висит ткань портьер
  for (const [a, b] of spans) {
    const n = Math.max(5, Math.round((b - a) / .068));
    for (let i = 0; i <= n; i++) {
      g.push(put(new THREE.TorusGeometry(r * 1.52, .0024, 3, 10), [lerp(a, b, i / n), y - .004, z], [0, PI / 2, 0]));
    }
  }
  kit.add('metal', g, tone);
}

/** Цепь от a до b: звенья чередуются. */
export const chain = (a, b, s = .017) => {
  const d = b.clone().sub(a), n = Math.max(2, Math.round(d.length() / (s * 1.35)));
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  // Контур звена остаётся восьмисегментным, экономим на сечении проволоки.
  const link = new THREE.TorusGeometry(s * .5, s * .10, 3, 8).scale(.62, 1, 1);
  const pair = [link, link.clone().rotateY(PI / 2)];
  pair.forEach(g => g.applyQuaternion(q));
  return Array.from({ length: n }, (_, i) => {
    const c = a.clone().addScaledVector(d, (i + .5) / n);
    return pair[i % 2].clone().translate(c.x, c.y, c.z);
  });
};
/** Огонёк с ламповым стеклом — для всех комнатных ламп. */
export const flameGeo = (p, k = 1) => put(lathe([[0, 0], [.0085, .003], [.0110, .013], [.0085, .028], [.0040, .041], [0, .052]], 10, { smoothPts: 8 }), p, [0, 0, 0], k);
export const chimney = (p, k = 1) => put(lathe([[.0225, 0], [.0290, .020], [.0305, .040], [.0250, .068], [.0185, .098], [.0165, .148], [.0165, .226], [.0175, .229]], 18, { smoothPts: 12 }), p, [0, 0, 0], k);
void beam; void latheHard; void clamp; void book; void AT;
/** Ковёр: лежит с едва заметной волной, по торцам бахрома. mat — отдельный антикварный ковёр из ASSETS (иначе атлас box). */
export function rug(kit, x, z, w, d, box, { ry = 0, fringe = true, tone = [1, 1, 1], lift = .009, mat = null } = {}) {
  kit.at([x, 0, z], ry, () => {
    const r = rng(x * 31 + z * 17 | 0), a = r() * 9;
    const y = (u, v) => lift * (.55 + .45 * Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 40)) + .0016 * Math.sin(u * 13 + a) * Math.sin(v * 9 + a);
    const body = sheet(22, 16, (u, v) => V((u - .5) * w, y(u, v), (v - .5) * d), { uv: (u, v) => [u, 1 - v], up: true });
    mat ? kit.add(mat, body, tone) : kit.add('weave', onSheet(body, box), tone);
    const e = [bar(w, .007, .008, [0, .0045, -d / 2]), bar(w, .007, .008, [0, .0045, d / 2])];
    kit.add('cloth', e, C('#8c7e66'));
    if (fringe) {
      const f = [];
      for (const s of [-1, 1]) for (let i = 0; i < d / .028; i++) {
        const zz = -d / 2 + (i + .5) * .028, q = r.range(.034, .052), k = r.gauss() * .011;
        f.push(sheet(1, 1, (u, v) => V(s * (w / 2 + v * q), .006 - v * .0045, zz + (u - .5) * .0055 + k * v * v), { up: true }));
      }
      kit.add('cloth', f, C('#cabca0'));
    }
  });
}
