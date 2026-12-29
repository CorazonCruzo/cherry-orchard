// Мебель и утварь, общие для комнат: стулья, столы, шкафы, рамы, посуда, лампы, портьеры.
import * as THREE from 'three';
import { centroidMaterial, C, bar, run, frame, fielded, plane, onSheet, book, leg, V, put, beam, lathe as latheGrid, latheHard, tube, sheet, sawn, lerp, clamp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { std } from '../render/shading.js';
import { rng, smooth } from '../core/util.js';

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

// U вдоль волокон. На точёной ножке годовые слои прорезают профиль
// насквозь, поэтому при смене радиуса волокна не стягиваются в кольца.
export function turnedWood(g, shift) {
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, shift + p.getY(i), shift * .61 + p.getX(i) * 1.12 + p.getZ(i) * .82);
  return g;
}

// Детали из соседних досок слегка отличаются глубиной и теплом тона.
// Цвет запекается в вершины, все детали остаются в общей сетке Kit.
export function joinery(kit, bin, parts, tone, seed) {
  const rand = rng(seed);
  for (const g of parts) {
    const shade = rand.range(.95, 1.05), warmth = rand.range(-.025, .025);
    kit.add(bin, g, [tone[0] * (shade + warmth), tone[1] * shade, tone[2] * (shade - warmth)]);
  }
}

function alongUV(g, uScale = 1, vSpan = 1, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * uScale + uOff, uv.getX(i) * vSpan + vOff);
  return g;
}
function scaleUV(g, uScale = 1, vScale = 1, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uScale + uOff, uv.getY(i) * vScale + vOff);
  return g;
}

// Сечения стойки с округлёнными углами. Подошва лежит на y=0, торец
// вверху прячется в перекладине. Все размеры сначала в масштабе 1:1.
function chairPost(stations, side, shift) {
  const ends = [[...stations[0].slice(0, 3), 0], ...stations, [...stations.at(-1).slice(0, 3), 0]];
  const g = trimPoles(sheet(12, ends.length - 1, (u, v, i, j) => {
    const [x, y, z, r, depth = r] = ends[j], a = (1 / 24 - u) * TAU;
    const c = Math.cos(a), s = Math.sin(a), k = (c ** 6 + s ** 6) ** (-1 / 6);
    return V(side * x + r * s * k, y, z + depth * c * k);
  }), 12, true, true);
  // На шве развёртки убираем продольное ребро света.
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i += 13) {
    const a = V().fromBufferAttribute(n, i).add(V().fromBufferAttribute(n, i + 12)).normalize();
    n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(i + 12, a.x, a.y, a.z);
  }
  return turnedWood(g, shift);
}

// Замкнутая царговая рама и Н-образные проножки. Оси проходят через
// центры ножек на своей высоте, концы утоплены за фаску.
function chairFrame(wood, [fx, fz, bx, bz], top, depth, [x0, y, z0, x1, z1], q) {
  const mid = top - depth / 2, dx = fx - bx, dz = fz - bz;
  wood.push(bar(fx * 2 - .014, depth, .026, [0, mid, fz]),
    bar(bx * 2 - .014, depth, .023, [0, mid, bz]));
  for (const s of [-1, 1]) {
    wood.push(bar(.023, depth, Math.hypot(dx, dz) - .014,
      [s * (fx + bx) / 2, mid, (fz + bz) / 2], [0, s * Math.atan2(dx, dz), 0]));
    wood.push(alongUV(tube([[s * x0, y, z0], [s * x1, y, z1]], .0105, 8, { caps: false }), 1, .066, q + s * .31, q));
  }
  const x = (x0 + x1) / 2;
  wood.push(alongUV(tube([[-x, y, (z0 + z1) / 2], [x, y, (z0 + z1) / 2]], .0085, 8, { caps: false }), 1, .053, q + .41, q));
}

// Общее лекало сиденья. Уже у спинки, чуть выпуклое спереди.
// Профиль идёт от нижней плоскости через борт к центру сиденья.
function chairSeat(padded, nails) {
  const front = padded ? .218 : .195, back = padded ? .199 : .184;
  const near = padded ? .215 : .188, far = padded ? -.197 : -.174;
  const c = .040, outline = [];
  for (const s of [1, -1]) {
    const a = s > 0 ? front : back, b = s > 0 ? back : front;
    const z0 = s > 0 ? near : far, z1 = s > 0 ? far : near;
    for (let j = 0; j < 8; j++) {
      const t = j / 4 - 1;
      outline.push([s * t * (a - c), z0 + (s > 0 ? .007 : -.001) * (1 - t * t)]);
    }
    for (let j = 0; j < 4; j++) outline.push([s * (a - c + c * Math.sin(j * PI / 8)), z0 - s * c * (1 - Math.cos(j * PI / 8))]);
    for (let j = 0; j < 8; j++) outline.push([s * lerp(a, b, j / 8), lerp(z0 - s * c, z1 + s * c, j / 8)]);
    for (let j = 0; j < 4; j++) outline.push([s * (b - c + c * Math.cos(j * PI / 8)), z1 + s * c * (1 - Math.sin(j * PI / 8))]);
  }
  // Отдельная длина по ткани для вертикальной части борта. Сверху
  // нити и рисунок идут прямо, без полярного стягивания в середине.
  const profile = padded ? [
    [0, .426, 0], [.967, .426, 1.22], [.991, .430, 1.19], [1, .440, 1.14],
    [.996, .448, 1.10], [1.005, .451, 1.08], [1.001, .454, 1.065],
    [.989, .456, 1.05], [.972, .468, .99], [.911, .478, .911],
    [.725, .485, .725], [.41, .483, .41], [0, .479, 0],
  ] : [[0, .441], [.96, .441], [1, .446], [1, .462], [.976, .467], [.84, .468], [.55, .463], [0, .457]];
  const count = outline.length, pos = [], uv = [], idx = [];
  for (const [j, [r, y, span = r]] of profile.entries()) {
    const pole = !r, base = pos.length / 3;
    for (let i = 0; i < (pole ? 1 : count); i++) {
      const [x, z] = outline[i], t = TAU * i / count;
      const wave = padded && y > .456 ? .0013 * Math.sin(t * 5 + z * 8) * r : 0;
      pos.push(r * x, y + wave, r * z);
      uv.push(.37 + x * span * 1.55, .37 - z * span * 1.55);
      if (!j) continue;
      const next = (i + 1) % count;
      if (j === 1) idx.push(0, base + next, base + i);
      else if (!pole) idx.push(base - count + i, base - count + next, base + i, base + i, base - count + next, base + next);
    }
    if (j && pole) for (let i = base - count; i < base; i++) idx.push(i, i + 1 === base ? base - count : i + 1, base);
  }
  if (padded) {
    // Шляпка гвоздика на самой поверхности борта, ось по внешней нормали.
    const head = lathe([[.0044, -.001], [.0045, .0008], [0, .0033]], 7).rotateX(PI / 2);
    for (const [i, [x, z]] of outline.entries()) {
      if ((i % 12 > 8 && i % 12 !== 10) || (i >= 21 && i <= 35)) continue;
      const [ax, az] = outline[(i + count - 1) % count], [bx, bz] = outline[(i + 1) % count];
      nails.push(put(head.clone(), [x, .440, z], [0, Math.atan2(az - bz, bx - ax), 0]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Стул столовой. Верхняя и нижняя перекладины, ажурная вставка и рельеф
// лежат в единой наклонной системе, ось y идёт вдоль спинки.
function carvedBack(wood, q) {
  const origin = [0, .575, -.220], rake = [-.175, 0, 0];
  const mount = g => wood.push(put(g, origin, rake));
  const span = .350, tenon = .013, shoulder = .003;
  mount(bar(.366, .039, .030, [0, -.0195, 0], [0, 0, 0], .004));
  const crest = new THREE.Shape();
  crest.moveTo(-.072, span); crest.lineTo(.072, span);
  crest.bezierCurveTo(.132, span, .153, .341, .197, .346);
  crest.bezierCurveTo(.214, .360, .216, .399, .200, .411);
  crest.bezierCurveTo(.105, .399, .094, .431, .054, .460);
  crest.bezierCurveTo(.023, .485, -.023, .485, -.054, .460);
  crest.bezierCurveTo(-.094, .431, -.105, .399, -.200, .411);
  crest.bezierCurveTo(-.216, .399, -.214, .360, -.197, .346);
  crest.bezierCurveTo(-.153, .341, -.132, span, -.072, span);
  mount(scaleUV(sawn(crest, .034, 8, .004), .9, .9, q, q * .6));

  // Оба шипа заходят внутрь перекладин на 13 мм. Боковые плечики
  // перекрывают фаску в 2,2 мм, не оставляя щели по лицу и с тыла.
  const splat = new THREE.Shape(), hi = span + shoulder;
  splat.moveTo(-.029, -tenon); splat.lineTo(.029, -tenon);
  splat.lineTo(.029, -shoulder); splat.lineTo(.049, -shoulder);
  splat.bezierCurveTo(.026, .081, .104, .111, .099, .200);
  splat.bezierCurveTo(.095, .263, .033, .275, .060, hi);
  splat.lineTo(.040, hi); splat.lineTo(.040, span + tenon);
  splat.lineTo(-.040, span + tenon); splat.lineTo(-.040, hi); splat.lineTo(-.060, hi);
  splat.bezierCurveTo(-.033, .275, -.095, .263, -.099, .200);
  splat.bezierCurveTo(-.104, .111, -.026, .081, -.049, -shoulder);
  splat.lineTo(-.029, -shoulder); splat.closePath();
  for (const s of [-1, 1]) {
    const cut = new THREE.Path();
    cut.moveTo(s * .018, .071);
    cut.bezierCurveTo(s * .026, .103, s * .077, .135, s * .074, .194);
    cut.bezierCurveTo(s * .071, .238, s * .036, .252, s * .024, .283);
    cut.quadraticCurveTo(s * .020, .289, s * .019, .277);
    cut.bezierCurveTo(s * .023, .208, s * .006, .168, s * .012, .073);
    cut.quadraticCurveTo(s * .014, .064, s * .018, .071);
    splat.holes.push(cut);
  }
  mount(alongUV(sawn(splat, .016, 9, .0022), .92, .92, q + .41, q * .4));

  // Веер пальметты на навершии и вытянутая капля на середине спинки.
  const relief = (x, y, z, length, width, sweep) => {
    const leaf = lathe([[.18, 0], [.64, .36], [1, .72], [.76, .90], [0, 1]], 6);
    mount(put(alongUV(leaf, length, width * 5, q + x, .22), [x, y, z], [0, 0, -sweep], [width, length, width * .54]));
  };
  for (let i = -3; i <= 3; i++) relief(.005 * i, .374, .0164, .079 - .006 * Math.abs(i), .010, i * .278);
  mount(put(ball(.010, [0, 0, 0], 9), [0, .377, .017], [0, 0, 0], [1.25, .74, .56]));
  relief(0, .067, .0077, .224, .011, 0);
}

export function diningChair(kit, x, z, ry, { cloth = '#496669', tone = C('#835f45') } = {}) {
  kit.at([x, 0, z], ry, () => {
    const wood = [], nails = [], q = Math.abs(x * 13.7 + z * 7.3 + ry * 3.1) % 1;
    for (const s of [-1, 1]) {
      const legProfile = [[0, 0], [.014, 0], [.016, .004], [.016, .014], [.012, .026], [.013, .059],
        [.019, .175], [.020, .241], [.016, .288], [.013, .296], [.019, .300],
        [.023, .310], [.023, .319], [.019, .329], [.014, .334], [.019, .344], [.020, .359]];
      wood.push(put(turnedWood(lathe(legProfile, 10), q + s * .17), [s * .186, 0, .177]),
        bar(.044, .074, .044, [s * .186, .390, .177], [0, 0, 0], .003));
      wood.push(chairPost([
        [.181, 0, -.254, .013], [.181, .004, -.254, .014],
        [.180, .090, -.235, .014], [.179, .185, -.217, .016],
        [.178, .308, -.201, .018], [.178, .369, -.198, .0195],
        [.178, .426, -.199, .020], [.181, .493, -.206, .018],
        [.183, .556, -.217, .017], [.183, .625, -.231, .016],
        [.179, .736, -.253, .0145], [.177, .802, -.264, .014],
        [.176, .865, -.273, .014], [.176, .941, -.2845, .013, .012],
      ], s, q + s * .23));
    }
    chairFrame(wood, [.186, .177, .178, -.198], .427, .059, [.186, .185, .177, .179, -.217], q);
    carvedBack(wood, q);
    joinery(kit, 'wood', wood, tone, Math.round(q * 10000));
    kit.add('upholstery', chairSeat(true, nails), C(cloth));
    kit.add('metal', nails, BRASS);
  });
}

/** Кухонный стул с гнутыми поперечинами и неглубокой выборкой сиденья. */
export function plainChair(kit, x, z, ry, k = 1, tone = WALNUT, onFoot) {
  kit.at([x, 0, z], ry, () => {
    const wood = [chairSeat(false)], q = Math.abs(x * 7.3 + z * 3.1) % 1;
    for (const s of [-1, 1]) {
      const front = [.171, 0, .185, .012], rear = [.170, 0, -.222, .012];
      for (const [fx, , fz, r] of [front, rear]) onFoot?.(kit, s*fx*k, fz*k, r*k);
      wood.push(chairPost([
        front, [.171, .004, .185, .013], [.164, .195, .169, .015],
        [.156, .381, .151, .017], [.156, .444, .151, .018],
      ], s, q + .16 * s));
      wood.push(chairPost([
        rear, [.170, .004, -.222, .013], [.164, .195, -.196, .015],
        [.159, .342, -.181, .017], [.159, .408, -.178, .018], [.160, .463, -.181, .017],
        [.163, .582, -.194, .016], [.161, .706, -.216, .015],
        [.155, .833, -.243, .015], [.154, .873, -.252, .015], [.154, .877, -.253, .012],
      ], s, q + .31 * s));
    }
    chairFrame(wood, [.156, .151, .159, -.178], .442, .047, [.164, .195, .169, .164, -.196], q);
    for (const [w, y, z, h] of [[.163, .581, -.194, .017], [.161, .706, -.216, .019], [.155, .834, -.243, .027]]) {
      // Широкая верхняя планка повторяет пологую дугу плеч.
      const profile = [];
      for (let j = -4; j <= 4; j++) {
        const t = j / 4, arch = 1 - t * t;
        profile.push([.011 * arch, w * t, -.019 * arch, h * (1 + arch * .14), .008]);
      }
      wood.push(chairPost(profile, 1, q + y).rotateZ(PI / 2).rotateX(-.18).translate(0, y, z));
    }
    if (k !== 1) wood.forEach(g => g.scale(k, k, k));
    kit.add('wood', wood, tone);
  });
}

/** Стол на точёных ножках: столешница w × d, скруглённые углы; волокна идут вдоль столешницы, царг и по высоте каждой ножки. */
export function table(kit, x, z, w, d, { h = .765, ry = 0, tone = OAK, r = .20, bin = 'wood', legR = .034, apron = .10, onFoot } = {}) {
  kit.at([x, 0, z], ry, () => {
    const s = new THREE.Shape(), X = w / 2, Z = d / 2; s.moveTo(-X + r, -Z); s.lineTo(X - r, -Z); s.quadraticCurveTo(X, -Z, X, -Z + r); s.lineTo(X, Z - r); s.quadraticCurveTo(X, Z, X - r, Z); s.lineTo(-X + r, Z); s.quadraticCurveTo(-X, Z, -X, Z - r); s.lineTo(-X, -Z + r); s.quadraticCurveTo(-X, -Z, -X + r, -Z);
    const fine = bin === 'oak' || bin === 'wood';
    const topGeo = sawn(s, .030, r > .06 ? 10 : 4, .007);
    if (fine) scaleUV(topGeo, .64, .88, .51, .48);
    const g = [put(topGeo, [0, h - .015, 0], [-PI / 2, 0, 0])], lx = X - .12, lz = Z - .11;
    let idx = 0;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const foot = leg(h - .03, legR, fine ? 14 : 10);
      onFoot?.(kit, a * lx, b * lz, foot.attributes.position.getZ(0));
      g.push(put(fine ? turnedWood(foot, idx * .23) : alongUV(foot, (h - .03) * .88, .5, idx * .23, idx * .19), [a * lx, 0, b * lz]));
      idx++;
    }
    for (const a of [-1, 1]) g.push(bar(lx * 2 - .05, apron, .024, [0, h - .03 - apron / 2, a * lz]), bar(.024, apron, lz * 2 - .05, [a * lx, h - .03 - apron / 2, 0]));
    if (fine) joinery(kit, bin, g, tone, 771);
    else kit.add(bin, g, tone);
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
    if (doors) for (const s of [-1, 1]) {
      const [rim, bevel, panel] = fielded(w / 2 - .05, base - .18, s * (w / 4 - .008),
        .10 + (base - .10) / 2, F + .004);
      g.push(rim, bevel, turnedWood(panel, s * .24 + z));
    }
    g.push(plane(w - .05, base - .12, 0, base / 2 + .04, F + .002));
    if (doors) kit.add('metal', [-1, 1].map(s => ball(.011, [s * .030, base * .58, F + .024], 10)), BRASS);
    const lo = base + .016, hi = h - .11, n = shelves;
    for (let i = 1; i < n; i++) g.push(bar(w - t * 2, .020, d - .03,
      [0, lerp(lo, hi, i / n), d / 2], [0, 0, 0], .003));
    joinery(kit, 'wood', g, tone, Math.round(100 * z + x));
    for (let i = 0; i < n; i++) kit.at([0, lerp(lo, hi, i / n) + (i ? .011 : .002), d - .125], 0,
      () => fill?.(i, w - t * 2 - .02, (hi - lo) / n));
  });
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
// Банки с припасами. Стеклянная стенка одна, варенье отступает от неё на 5 мм.
// Пергамент перетянут у горловины, наружу выступают неровные складки.
export function jar(kit, p, h, r, fill, lid, glass = 'glass', pottery = 'china') {
  kit.at(p, 0, () => {
    const y = h * fill, neck = h * .91;
    kit.add(glass, lathe([[r * .81, 0], [r * .94, .002], [r, .009], [r, h * .78],
      [r * .97, h * .82], [r * .79, h * .89], [r * .79, h * .95]], 24));
    const inside = r - .005;
    kit.add(pottery, lathe([[0, .007], [inside - .003, .007], [inside, .013],
      [inside, y], [inside - .004, y - .002], [0, y - .002]], 24), lid.c);
    // Шнур и пергамент сходятся по двум общим окружностям. Под шнуром
    // нет второй стенки, которая проступала бы сквозь него при движении.
    const low = [r * .91, neck - .003], high = [r * .91, neck + .003];
    const uvScale = [TAU * r, .10];
    kit.add('cloth', lathe([[r * 1.15, h * .81], [r * 1.04, neck - .008], low], 32, {
      shape: (a, t) => 1 + .065 * (1 - t) * Math.cos(a * 7), uvScale,
    }), C(lid.top));
    kit.add('cloth', lathe([low, [r * .97, neck - .001], [r * .97, neck + .001], high], 32, { uvScale }), C('#7a5a34'));
    kit.add('cloth', lathe([high, [r * .96, h], [r * .87, h * 1.03], [0, h * 1.03]], 32, { uvScale }), C(lid.top));
  });
}
export const jug = (kit, p, k, tone, ry = 0) => kit.at(p, ry, () => { const g = [lathe([[0, 0], [.050, 0], [.056, .010], [.086, .070], [.090, .115], [.066, .170], [.044, .200], [.046, .232], [.054, .244], [.050, .242], [.040, .202], [.03, .19]], 22, { smoothPts: 16 }), tube([[-.046, .226, 0], [-.092, .220, 0], [-.108, .160, 0], [-.084, .100, 0]], .0085, 6, { steps: 10, caps: false })]; g.forEach(q => q.scale(k, k, k)); kit.add('china', g, C(tone)); });
// Один цветок в локальной плоскости XZ. Каждый лепесток загнут по краям,
// с выемкой на конце и переходом от розового зева к светлой кайме.
function cherryBlossom(r, light) {
  const pos = [], uv = [], colors = [], index = [];
  const point = (x, y, z, color) => {
    uv.push(x * .18, z * .18);
    colors.push(...color);
    pos.push(x, y, z);
    return pos.length / 3 - 1;
  };
  const petal = [[0, 0], [.29, .32], [.43, .58], [.42, .79], [.28, .96],
    [.105, 1], [.01, .938], [-.115, 1.01], [-.32, .93], [-.435, .73], [-.39, .52], [-.23, .31]];
  const white = C(r.pick(['#fffdfa', '#fff8f3', '#fff5f2', '#ffedee', '#fffaf7']), light);
  const pink = C(r.pick(['#e89089', '#ffc4ba', '#f5aba7']), light), cup = r.range(.14, .48);
  for (let j = 0; j < 5; j++) {
    const a = j * TAU / 5 + r.range(-.055, .055), sn = Math.sin(a), cs = Math.cos(a);
    const width = r.range(.90, 1.09), length = r.range(.90, 1.07), tilt = cup + r.range(-.14, .14);
    const center = point(sn * .54, tilt * .35, cs * .54, white);
    for (const [u, v] of petal) {
      const x = u * width, z = v * length, y = tilt * z ** 1.5 + x * (.11 + .58 * x);
      point(x * cs + z * sn, y, z * cs - x * sn, v === 0 ? pink : white);
    }
    for (let i = 0; i < petal.length; i++)
      index.push(center, center + 1 + (i + 1) % petal.length, center + 1 + i);
  }
  // Тёплый глазок, шесть тонких нитей с объёмными пыльниками.
  const honey = C('#edaf39'), pollen = C('#ffc644'), thread = C('#ffe5a1');
  const calyx = point(0, -.17, 0, C('#9da657')), eye = point(0, .14, 0, honey);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, sn = Math.sin(a), cs = Math.cos(a);
    point(.17 * sn, .015, .17 * cs, honey);
    const a0 = eye + i + 1, a1 = eye + (i + 1) % 6 + 1;
    index.push(eye, a0, a1, calyx, a1, a0);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i + r.range(-.18, .18)) * TAU / 6, sn = Math.sin(a), cs = Math.cos(a);
    const h = r.range(.235, .375), radius = r.range(.145, .25);
    const tip = (d, y, w) => point(d * sn + w * cs, y, d * cs - w * sn, y < .10 ? thread : pollen);
    const b = tip(.065, .06, -.026);
    tip(.065, .06, .026); tip(radius, h - .048, 0);
    tip(radius + .049, h, 0); tip(radius - .025, h + .03, .048); tip(radius - .025, h + .03, -.048);
    index.push(b, b + 2, b + 1, b + 3, b + 4, b + 5);
    for (let j = 0; j < 3; j++) {
      const u = b + 3 + j, v = b + 3 + (j + 1) % 3;
      index.push(b + 2, v, u);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Цветущие побеги из одного узкого горлышка. h — высота от начала пучка. */
export function blossomBranch(kit, p, seed, { h = .46, n = 5, petalLight = 1 } = {}) {
  const r = rng(seed + 37 * n), small = h < .34, scale = small ? .83 : 1;
  const rim = Math.min(.065, h * .3), reach = h - rim;
  const up = V(0, 1, 0), wood = [], leaf = [], flowers = [], stems = [], buds = [];
  const bud = lathe([[0, -.001], [.0036, .001], [.0049, .005], [.0033, .009], [0, .011]], 6);
  const shoot = (a, y) => V(Math.sin(a), y, Math.cos(a)).normalize();
  const orient = (g, base, axis, spin, size) => g.scale(size, size, size).rotateY(spin)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis)).translate(base.x, base.y, base.z);

  function youngLeaf(base, azimuth) {
    const length = r.range(.027, .051) * scale, width = length * r.range(.19, .28);
    const lift = r.range(.06, .62), curl = r.range(.25, .74), roll = r.range(-.55, .55);
    const g = trimPoles(sheet(2, 5, (u, v) => {
      const across = (u * 2 - 1) * width * Math.sin(PI * v) * (1.28 - .63 * v);
      return V(across + width * .18 * v * v, length * v * (lift - curl * v)
        + across * (roll + .38 * v) + .32 * Math.abs(across), length * v);
    }, { uv: (u, v) => [u * .06, v * .11] }), 2, true, true);
    const baseColor = C(r.pick(['#91ad50', '#a0b952', '#79a04c', '#bbca62']));
    const colors = [];
    for (let i = 0; i < g.attributes.position.count; i++) {
      const shade = (i % 3 === 1 ? 1.18 : .91) * (.8 + Math.floor(i / 3) * .06);
      colors.push(...baseColor.map(c => c * shade));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    leaf.push(g.rotateY(azimuth).translate(base.x, base.y, base.z));
  }

  function cluster(base, azimuth, count, tipped = false) {
    const normal = shoot(azimuth, r.range(-.12, 1.5));
    const cross = V(Math.cos(azimuth), 0, -Math.sin(azimuth));
    const along = normal.clone().cross(cross), phase = r() * TAU;
    for (let j = 0; j < count; j++) {
      const a = phase + j * TAU / count + r.range(-.21, .21);
      const side = cross.clone().multiplyScalar(Math.cos(a)).addScaledVector(along, Math.sin(a));
      const closed = (tipped && j === 0) || r() < .12;
      const spread = r.range(.014, .022) * scale, height = r.range(.011, .025) * scale;
      const c = base.clone().addScaledVector(normal, height).addScaledVector(side, spread);
      const elbow = base.clone().lerp(c, .53).addScaledVector(up, -.003);
      stems.push(tube([base, elbow, c], t => t < 1 ? .00064 : .00165, 3, { caps: false }));
      const axis = normal.clone().addScaledVector(side, r.range(.4, 1.3)).addScaledVector(up, r.range(.05, .45)).normalize();
      if (closed) buds.push(orient(bud.clone(), c, axis, a, r.range(.77, 1.15) * scale));
      else flowers.push(orient(cherryBlossom(r, petalLight), c, axis, a, r.range(.012, .017) * scale));
    }
    youngLeaf(base, azimuth + r.range(-1.8, 1.8));
    if (r() < .5) youngLeaf(base, azimuth + r.range(1.9, 4.1));
  }

  // Высокая ветвь, две расходящиеся низкие, дальняя и ближняя.
  // Два отрезка на междоузлие сохраняют на кривой все точки ветвления.
  const spread = [[-.19, .94, .045], [.50, .59, .12], [-.46, .47, .19],
    [.19, .78, -.205], [.015, .45, .37], [-.31, .68, -.20]];
  const crown = [];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = spread[i % spread.length];
    const tip = V(x + r.range(-.06, .06), y + r.range(-.05, .035), z + r.range(-.07, .07));
    const az = Math.atan2(tip.x, tip.z), side = V(Math.cos(az), 0, -Math.sin(az));
    const foot = shoot(az, 0).multiplyScalar(r.range(.008, .014) * scale);
    const path = [foot.clone().multiplyScalar(.55).setY(small ? -.021 : -.016), foot.clone().setY(rim)];
    const arc = r.range(-.12, .12), radius = r.range(.003, .0047) * scale;
    for (let j = 1; j <= 8; j++) {
      const t = j / 8, bend = Math.sin(PI * t), out = t + bend * (i === 0 ? -.105 : .08);
      const point = foot.clone().lerp(tip.clone().multiplyScalar(reach), out);
      point.y = rim + reach * (tip.y * t - (i % 2 ? .045 : -.02) * bend);
      point.addScaledVector(side, reach * (arc * bend + .024 * Math.sin(j * 1.67 + i)));
      path.push(point);
    }
    wood.push(alongUV(tube(path, t => lerp(radius, .0011, t), 6, {
      steps: 2 * (path.length - 1), rough: (k, j) => 1 + .07 * Math.sin(k * 1.65 + j * 4.7),
    }), 1, .25));
    if (tip.y * reach > .34) crown.push([path[7], tip.x < 0 ? 1.04 : -.66]);
    for (const j of small ? [4, 7, 9] : [4, 6, 8, 9]) {
      const base = path[j], a = az + (j % 4 ? 1 : -1) * r.range(.4, 1.6);
      cluster(base, a, r.int(3, 5), j === 9);
    }
    for (const j of small ? [4] : [3, 6]) {
      const base = path[j], a = az + (j === 3 ? 1 : -1) * r.range(.82, 1.75);
      const direction = shoot(a, r.range(.24, 1.24)), length = r.range(.20, .36) * reach;
      const end = base.clone().addScaledVector(direction, length);
      const mid = base.clone().lerp(end, .6).addScaledVector(up, -.12 * length);
      const fork = base.clone().lerp(mid, .28).addScaledVector(side, .045 * length);
      wood.push(alongUV(tube([base, fork, mid, end], t => .0022 - .0013 * t, 5, { steps: 6 }), 1, .15),
        ball(radius * (j === 3 ? 1.18 : .85), base.toArray(), 5));
      youngLeaf(fork, a + 1.2);
      cluster(end, a, r.int(3, 5), true);
      if (!small && j === 3) cluster(mid, a - 1.5, 3);
    }
  }
  // На длинных верхушках ещё по одному короткому цветущему побегу.
  for (const [base, a] of crown) {
    const end = base.clone().addScaledVector(shoot(a, .55), reach * .145);
    const elbow = base.clone().lerp(end, .52).addScaledVector(up, -.007);
    wood.push(alongUV(tube([base, elbow, end], t => .0015 - .00065 * t, 5, { steps: 4 }), 1, .15));
    cluster(end, a - .30, 5);
  }
  kit.at(p, 0, () => {
    kit.add('raw', wood, C('#542f29'));
    kit.add('cloth', stems, C('#99a251'));
    kit.add('cloth', [leaf, flowers]);
    kit.add('china', buds, C('#f4a5ab'));
  });
}

// ── Луговые цветы и пряные травы ──────────────────────────────────────────
const radial = (a, d, y = 0) => V(Math.sin(a) * d, y, Math.cos(a) * d);

// Одна корзинка в радиусах цветка. Снизу зелёная чашечка, сверху
// выпуклый диск с крупинками пыльцы. У незабудок венчик из пяти долей.
function meadowFlower(r, blue) {
  const pos = [], colors = [], index = [];
  const vertex = (a, d, y, c, light = 1) => {
    pos.push(Math.sin(a) * d, y, Math.cos(a) * d);
    colors.push(c[0] * light, c[1] * light, c[2] * light);
    return pos.length / 3 - 1;
  };
  // Лепестки расходятся от общей чашечки. У каждого свой сектор, изгиб
  // и выемка на конце, но вдоль основания нет ни щелей, ни двойных граней.
  const n = blue ? 5 : r.int(13, 16), step = TAU / n, core = blue ? .23 : .31;
  const tip = C(blue ? r.pick(['#83b7ee', '#98c2f6', '#9bcffc', '#83b8ff', '#90a8eb'])
    : r.pick(['#fffdf8', '#fffdf3', '#fffaf4', '#fafaff']));
  const base = C(blue ? '#e2e2ff' : '#ead7a5'), fall = blue ? -.15 : r.range(.09, .42);
  const rim = [], cleft = [];
  for (let i = 0; i < n; i++) {
    rim.push(vertex(i * step, core, .015, base));
    cleft.push(vertex(i * step, r.range(.49, .61), .05 - .29 * fall, tip, .88));
  }
  const outline = blue ? [[-.86, .76], [-.54, .94], [0, 1], [.55, .94], [.86, .75]]
    : [[-.90, .79], [-.72, .94], [-.33, 1], [.03, .965], [.39, 1], [.76, .93], [.88, .76]];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = (i + .5) * step;
    const long = r.range(.91, 1.07), twist = r.range(-.064, .064), curl = fall + r.range(-.075, .065);
    const point = (u, v) => {
      const d = v * long;
      return vertex(a + u * step * .5, d, .11 * d - curl * d * d + u * (twist + .033 * u),
        tip, 1.02 + .10 * v - .14 * u * u);
    };
    const center = point(0, .64);
    const edge = [rim[i], cleft[i], ...outline.map(([u, v]) => point(u, v)), cleft[k], rim[k]];
    for (let j = 0; j < edge.length; j++) index.push(center, edge[j], edge[(j + 1) % edge.length]);
  }
  const bottom = vertex(0, 0, -.23, C('#869752'));
  const rings = blue ? [[core, .015, '#ffd06b']] : [[.24, -.105, '#a8b065'],
    [core, .015, '#cd8e29'], [.274, .095, '#ffb225'], [.18, .13, '#ffcf4a']];
  let prev = bottom;
  for (const [d, y, tint] of rings) {
    const start = pos.length / 3;
    for (let j = 0; j < n; j++) {
      const join = d === core;
      vertex(j * step, d, join ? y : y + r.range(-.014, .014), C(tint), r.range(.77, 1.23));
      const k = (j + 1) % n;
      if (prev === bottom) index.push(bottom, start + k, start + j);
      else index.push(prev + j, prev + k, start + j, start + j, prev + k, start + k);
    }
    prev = start;
  }
  const top = vertex(0, 0, .14, C(blue ? '#fff4be' : '#ed9b1e'));
  for (let j = 0; j < n; j++) index.push(prev + j, prev + (j + 1) % n, top);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

// Тонкая зелень и венчики пропускают часть света. Вся охапка рисуется
// одним матовым материалом без нитей и карты нормалей льна.
function wildflowerMaterial() {
  const mat = std({ vertexColors: true, roughness: .96, side: THREE.DoubleSide }, {
    room: true, glow: { back: .23, fwd: .12, pow: 3 },
    fNormal: /* glsl */`{
      vec3 up = mat3(viewMatrix) * vec3(0., 1., 0.);
      normal = normalize(normal + up * .24);
    }`,
    // На общем плане соседние стебли и венчики попадают в один пиксель.
    // Часть рассеянного света берём по всей полусфере над букетом.
    fEnd: /* glsl */`{
      float small = smoothstep(1.25, 4.1, length(vViewPosition));
      vec3 soft = (.54 * diffuseColor.rgb + vec3(.205, .235, .155)) * roomE(vec3(0., .56, 0.)) * RECIPROCAL_PI;
      outgoingLight = mix(outgoingLight, soft + .75 * reflectedLight.directDiffuse, .58 * small);
    }`,
  });
  return centroidMaterial('clothWildflowers', mat);
}

/** p — центр венчика вазы. Первые пять сантиметров стеблей уходят в воду. */
export function wildflowerBouquet(kit, p, seed) {
  const mat = wildflowerMaterial(), r = rng(seed), up = V(0, 1, 0);
  const green = () => C(r.pick(['#86a757', '#91ac59', '#85a459', '#a3b863', '#7a9a63']));
  const orient = (g, axis, base, size = 1) => g.scale(size, size, size)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis))
    .translate(base.x, base.y, base.z);
  function stem(tip, axis, width) {
    const a = Math.atan2(tip.x, tip.z), foot = radial(a + r.range(-.45, .45), r.range(.009, .023), 0);
    const handle = foot.clone().lerp(tip, .34).add(radial(a + PI / 2, r.range(-.03, .03), .002));
    const path = new THREE.CubicBezierCurve3(foot, handle, tip.clone().addScaledVector(axis, -.064), tip).getPoints(6);
    path.unshift(foot.clone().multiplyScalar(.64).setY(-.05));
    kit.add(mat, tube(path, t => width * (1 - .27 * t), 6, { caps: false }), green());
    return path;
  }
  function blade(base, a, length, width, lift, drop) {
    const twist = r.range(-.7, .7), sweep = length * r.range(-.23, .23);
    const colors = [], tint = green();
    const g = trimPoles(sheet(2, length > .1 ? 12 : 6, (u, v) => {
      const x = (2 * u - 1) * width * Math.sin(PI * v) ** .58;
      const shade = (.75 + .37 * v) * (u === .5 ? 1.10 : .97);
      colors.push(...tint.map(c => c * shade));
      return V(x + sweep * v * v, length * v * (lift - v * drop)
        + x * (twist + .45 * v) + Math.abs(x) * .17, length * v);
    }, { uv: (u, v) => [u * width * 8, v * length * 4] }), 2, true, true);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add(mat, g.rotateY(a).translate(base.x, base.y, base.z));
  }
  function leaves(path, a) {
    for (const j of [2, 3, 5]) {
      const len = r.range(.049, .088) * (j === 5 ? .64 : 1);
      blade(path[j], a + (j % 2 ? 1 : -1) * r.range(.55, 1.75), len, len * r.range(.105, .18),
        r.range(.74, 1.36), r.range(.55, .96));
    }
  }
  // Крупные ромашки в свободном куполе. Положение головок в сантиметрах,
  // наклон от вертикали и радиус каждой в миллиметрах.
  const daisies = [
    [-3, 28, -2, .36, 29], [3, 25, 4, .76, 31], [5, 27, -5, .55, 27], [-5, 24, 5, .51, 26],
    [-11, 23, 2, .92, 31], [-9, 25, -6, .68, 26], [-1, 22, -10, .98, 32],
    [10, 22, -4, .8, 30], [9, 24, 2, .66, 24], [5, 20, 10, 1.05, 32], [-2, 21, 10, .91, 28],
    [-12, 16, 8, 1.31, 29], [-15, 18, -3, 1.45, 25], [-10, 15, -10, 1.19, 30],
    [-4, 18, -14, .96, 23], [5, 16, -13, 1.4, 28], [13, 18, -8, 1.07, 26],
    [15, 14, 2, 1.54, 26], [11, 17, 9, 1.15, 29], [-3, 14, 14, 1.41, 27],
  ];
  kit.at(p, 0, () => {
    for (const [x, y, z, tilt, size] of daisies) {
      const tip = V(x, y, z).multiplyScalar(.01), a = Math.atan2(x, z);
      const axis = radial(a + r.range(-.52, .52), Math.sin(tilt), Math.cos(tilt));
      leaves(stem(tip, axis, .00208), a);
      kit.add(mat, orient(meadowFlower(r, false), axis, tip, size * .001));
    }
    // Изогнутые кисти незабудок с короткими боковыми цветоножками.
    for (const [x, y, z] of [[-3, 27, 4], [2, 24, -9], [-12, 19, -5], [-8, 18, 10],
      [3, 16, 13], [12, 20, 4], [10, 15, -12], [-1, 12, -15], [-15, 13, 2], [3, 29, 0]]) {
      const tip = V(x, y, z).multiplyScalar(.01), a = Math.atan2(x, z);
      const axis = radial(a, .75, r.range(.42, 1.2)).normalize();
      leaves(stem(tip, axis, .00177), a);
      const cross = radial(a + PI / 2, 1, 0), along = axis.clone().cross(cross);
      for (let i = 0; i < 6; i++) {
        const b = i * 2.4, side = cross.clone().multiplyScalar(Math.cos(b)).addScaledVector(along, Math.sin(b));
        const head = tip.clone().addScaledVector(side, .024 - .002 * i).addScaledVector(axis, .009 + .006 * i);
        const mid = tip.clone().lerp(head, .58).addScaledVector(up, -.004);
        kit.add(mat, tube([tip, mid, head], .00117, 5, { caps: false }), green());
        const normal = axis.clone().addScaledVector(side, r.range(.4, 1.1)).normalize();
        const size = r.range(.0098, .0128);
        kit.add(mat, orient(meadowFlower(r, true), normal, head, size));
      }
    }
    // Поникающие травы размыкают силуэт вокруг горлышка.
    for (let j = 0; j < 13; j++) {
      const a = 2.4 * j, len = r.range(.118, .183);
      blade(radial(a, .018, -.006), a, len, r.range(.0047, .0074), r.range(1.83, 2.25), r.range(1.34, 2.01));
    }
    for (const [x, y, z] of [[-10, 27, 1], [6, 25, 7], [-16, 19, -9], [14, 23, -2], [1, 28, -5]]) {
      const base = V(x, y, z).multiplyScalar(.01), a = Math.atan2(x, z);
      const axis = radial(a, .58, r.range(.64, 1.22)).normalize();
      const path = stem(base, axis, .00185);
      blade(path[4], a + 1.12, .085, .0056, 1.4, .84);
      // Перекрывающиеся округлые зёрна образуют мягкую веретенообразную метёлку.
      const end = base.clone().addScaledVector(axis, .055);
      kit.add(mat, tube([base, end], .00145, 5, { caps: false }), C('#bdab65'));
      for (let i = 0; i < 12; i++) {
        const t = i / 11, q = base.clone().lerp(end, t);
        const dir = radial(i * 2.4, .39 * (1 - t * t), 1).normalize();
        const d = .0036 + .001 * Math.sin(t * PI);
        const grain = lathe([[0, 0], [d, .006], [d * .81, .012], [0, .018]], 6);
        grain.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
        kit.add(mat, orient(grain, axis, q), C(r.pick(['#dbb655', '#e6c478', '#cfaa5a'])));
      }
    }
  });
}

/** Низкое глиняное блюдце стоит на p, стекло со стороны −Z. */
export function pottedMint(kit, p, seed, pottery = 'cloth', leaves = 'cloth') {
  const r = rng(seed);
  function clay(profile) {
    const g = lathe(profile, 32, { uvScale: [1.14, .48] }), colors = [];
    for (const [, , tint] of profile) for (let i = 0; i <= 32; i++) {
      const a = i * TAU / 32, k = 1 + .048 * Math.sin(a * 3) + .031 * Math.sin(a * 7);
      colors.push(...C(tint, 1.76).map(v => v * k));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add(pottery, g);
  }
  // Лист приподнят у черешка и свешивается на конце. Косые складки
  // от светлой жилки к зубчатым краям чередуются по всей пластинке.
  function leaf(base, a, len, young) {
    const width = len * r.range(.27, .35), sweep = len * r.range(-.19, .19);
    const lift = young ? r.range(1.07, 1.6) : r.range(.45, .97);
    // Нижняя пара свешивается поверх бортика горшка.
    const drop = young ? .36 : Math.min(r.range(.66, 1.13), lift + (base.y - .119) / len);
    const roll = r.range(-.54, .54);
    const tint = C(r.pick(young ? ['#9bc857', '#aacf5d'] : ['#578e43', '#6ea543', '#598e39', '#80ac48']), 1.45);
    const colors = [];
    const g = trimPoles(sheet(4, young ? 6 : 10, (u, v, i, j) => {
      const edge = Math.abs(2 * u - 1), tooth = j % 2;
      const shape = Math.sin(PI * v) ** .68 * (1.33 - .72 * v);
      const x = (2 * u - 1) * shape * width * (edge === 1 && !tooth ? .90 : 1);
      const z = v + edge * shape * (.072 + .027 * tooth);
      const fold = width * shape * (i === 2 ? -.06 : edge === 1 ? -.09 : .13 + .066 * tooth);
      const height = len * z * (lift - drop * z) + fold + x * (roll + .33 * z);
      const shade = (.68 + .46 * v) * (i === 2 ? 1.31 : edge === 1 ? 1.04 : .91 + .11 * tooth);
      colors.push(...tint.map(c => c * shade));
      return V(x + sweep * v * v, height, len * z);
    }, { uv: (u, v) => [u * 8 * width, v * len * 4] }), 4, true, true);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add(leaves, g.rotateY(a).translate(base.x, base.y, base.z));
  }
  kit.at(p, 0, () => {
    clay([[.054, 0, '#863f2d'], [.057, .002, '#a25333'], [.070, .016, '#c8744e'],
      [.071, .019, '#d48257'], [.069, .021, '#dd9063'], [.066, .020, '#bc6948'],
      [.055, .008, '#924730'], [.052, .007, '#763e2e'], [.039, .007, '#6c3422']]);
    // Блюдце, горшок и земля сходятся кольцо в кольцо. Не тянем
    // полку поддона под закрытое основание и грунт под стенку.
    clay([[.039, .007, '#843d29'], [.042, .009, '#964930'],
      [.043, .016, '#ad5837'], [.054, .078, '#bf6845'], [.055, .084, '#91482e'],
      [.059, .087, '#994932'], [.062, .090, '#d07c51'], [.064, .109, '#c96c44'],
      [.063, .112, '#e08d5b'], [.061, .113, '#e59967'], [.058, .112, '#c77c50'], [.056, .109, '#a35435'],
      [.055, .101, '#763822']]);
    kit.add(pottery, lathe([[.055, .101], [.042, .104], [0, .106]], 32, { uvScale: [.18, .05] }), C('#4a3329'));
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, center = i < 2;
      const base = radial(a, center ? .011 : .031, .101);
      const top = radial(a + .27, center ? .021 : r.range(.06, .083), center ? .292 - .023 * i : r.range(.19, .257));
      top.z *= .75;
      const middle = base.clone().lerp(top, .55).add(radial(a + .58, .013, -.007));
      const path = new THREE.QuadraticBezierCurve3(base, middle, top).getPoints(center ? 6 : 5);
      kit.add(leaves, tube(path, t => .0021 - .0012 * t, 4, { uvScale: [.01, 1] }), C('#78a545'));
      for (let j = 1; j < path.length; j++) {
        const young = j === path.length - 1, len = young ? .021 : r.range(.045, .061) * (j === path.length - 2 ? .72 : 1);
        const angle = a + j * PI / 2 + r.range(-.32, .32);
        for (const side of [0, PI]) leaf(path[j], angle + side, len * r.range(.93, 1.07), young);
      }
    }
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
// Из каждого узелка расходятся три нити. На торец нужна одна сетка с общим
// набором цветов, без отдельных объектов и материалов на каждую нить.
function woolFringe(w, d, side, height, rand) {
  const n = Math.round(d / .016), base = C('#dfc79e');
  const pos = [], uv = [], colors = [], index = [];
  for (let i = 0; i < n; i++) {
    const v = (i + .5) / n, zz = (v - .5) * d, y = height((side + 1) / 2, v) * .32;
    const length = rand.range(.033, .050), bend = .005 * Math.sin(33 * v) + .005 * rand.gauss();
    for (let strand = -1; strand <= 1; strand++) {
      const q = length * rand.range(.73, 1.18), spread = strand * rand.range(.003, .007);
      const shade = rand.range(.77, 1.13), b = pos.length / 3;
      const wide = rand.range(.004, .006), curl = rand.range(-.0024, .0024), end = rand.range(-.002, .002);
      for (const t of [0, .5, 1]) {
        const z = zz + lerp(strand * .004, spread, t) + bend * t * t + curl * 4 * t * (1 - t);
        for (const u of [0, 1]) {
          const light = shade * (.79 + .28 * t + (u - .5) * (1 - 2 * t) * .33);
          pos.push(side * (w / 2 - .001 + (q + u * end) * t),
            lerp(y, .0012, t) + (u - .5) * curl * t * .65,
            z + side * (u - .5) * wide * (1 - .57 * t * t));
          uv.push(u * wide, t * q);
          colors.push(base[0] * light, base[1] * light, base[2] * light);
        }
      }
      for (const j of [b, b + 2]) index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Ковёр: лежит с едва заметной волной, по торцам бахрома. mat — отдельный антикварный ковёр из ASSETS (иначе атлас box). */
export function rug(kit, x, z, w, d, box, { ry = 0, fringe = true, tone = [1, 1, 1], lift = .009, mat = null } = {}) {
  kit.at([x, 0, z], ry, () => {
    const r = rng(x * 31 + z * 17 | 0), a = r() * 9;
    const y = (u, v) => lift * (.55 + .45 * Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 40)) + .0016 * Math.sin(u * 13 + a) * Math.sin(v * 9 + a);
    const body = sheet(22, 16, (u, v) => V((u - .5) * w, y(u, v), (v - .5) * d), { uv: (u, v) => [u, 1 - v], up: true });
    mat ? kit.add(mat, body, tone) : kit.add('weave', onSheet(body, box), tone);
    if (mat === 'rugDining') {
      // Мягкий обмётанный валик повторяет высоту полотна. На торцах
      // из-под него выходят пряди неравно подстриженной основы.
      for (const s of [-1, 1]) {
        const side = (s + 1) / 2;
        for (const end of [false, true]) {
          const len = end ? d : w;
          kit.add('cloth', sheet(end ? 16 : 22, 3, (u, v) => {
            const t = (u - .5) * len, h = end ? y(side, u) : y(u, side);
            const lip = s * ((end ? w : d) / 2 + .004 * Math.sin(PI * v));
            return end ? V(lip, h * (1 - v), t) : V(t, h * (1 - v), lip);
          }, { uv: (u, v) => [u * len, v * .012] }), C('#7c4938'));
        }
        if (fringe) kit.add('cloth', woolFringe(w, d, s, y, r));
      }
      return;
    }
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
