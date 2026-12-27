// Коробка комнат: стены с проёмами, откосы, панели, карнизы, потолки, полы, двери. Снаружи — боковое крыльцо,
// окно кабинета и задняя стена с окошком кухни.
import * as THREE from 'three';
import { ROOMS, OPENINGS, DOORS, T, room, inner, occupy, opening } from './plan.js';
import { centroidMaterial, Kit, C, bar, run, frame, fielded, plane, panelDoor, knob, onSheet, lathe, put, tube, sheet, sawn, merge, mesh, V, TAU, lerp } from './kit.js';
import { PARQUET } from './textures.js';
import { M } from '../world/materials.js';
import { std } from '../render/shading.js';
import { wood } from '../world/textures.js';

const PI = Math.PI, IVORY = C('#e2dac6'), WHITE = C('#ece7da'), CREAM = C('#d9d0b8'), LIME = C('#e8e4d8'), OAKDARK = C('#4a2a17');
const ARCH = [[0, 0], [0, .024], [.010, .028], [.066, .028], [.074, .038], [.096, .038], [.110, .022], [.110, 0]], CORNICE = [[0, -.19], [.018, -.185], [.018, -.160], [.044, -.134], [.052, -.100], [.090, -.062], [.128, -.044], [.128, -.024], [.150, -.016], [.150, .02]], SKIRT = [[.018, 0], [.018, .125], [.012, .142], [.004, .156], [0, .158]], RAIL = [[.012, -.05], [.022, -.044], [.022, -.020], [.044, -.008], [.044, .010], [.012, .016]];

/** Четыре стены комнаты: поворот, начало и отрезок вдоль стены в её собственных координатах (лицом к +z). */
export function walls(r) {
  return [{ side: 'z0', ry: 0, s: 1, o: [0, 0, r.z0], a: r.x0, b: r.x1 }, { side: 'z1', ry: PI, s: -1, o: [0, 0, r.z1], a: r.x0, b: r.x1 }, { side: 'x0', ry: PI / 2, s: -1, o: [r.x0, 0, 0], a: r.z0, b: r.z1 }, { side: 'x1', ry: -PI / 2, s: 1, o: [r.x1, 0, 0], a: r.z0, b: r.z1 }].map(w => {
    const axis = w.side[0], at = r[w.side], cut = [];
    for (const o of OPENINGS) if (o.room === r.id && o.axis === axis && Math.abs(inner(o) - at) < .01) { const k = o.id === 'veranda' ? .22 : o.id === 'porch' ? .02 : .10; cut.push({ o, x: w.s * o.c, w: o.w + k * 2, y0: o.y0, y1: o.y1 + (o.id === 'porch' ? .02 : .06), win: o.y0 > 0, D: Math.abs(at - o.at), k }); }
    for (const d of DOORS) if ((d.a === r.id || d.b === r.id) && d.axis === axis && Math.abs(d.at - at) < .1) cut.push({ d, x: w.s * d.c, w: d.w, y0: 0, y1: d.h });
    const [x0, x1] = [w.s * w.a, w.s * w.b].sort((p, q) => p - q); return { ...w, x0, x1, cut: cut.sort((p, q) => p.x - q.x) };
  });
}
/** Простенки между проёмами: [от, до, высота, под окном?]. */
const piers = (w, H, sill = H) => { const out = []; let x = w.x0; for (const c of w.cut) { const a = c.x - c.w / 2, b = c.x + c.w / 2; if (a - x > .02) out.push([x, a, H]); if (c.win) out.push([a - .108, b + .108, Math.min(H, c.y0 - .05, sill)]); x = b; } if (w.x1 - x > .02) out.push([x, w.x1, H]); return out; };

function paper(kit, r, bin, color) {
  for (const w of walls(r)) kit.at(w.o, w.ry, () => { const q = (a, b, y0, y1) => { if (b - a > .005 && y1 - y0 > .005) kit.add(bin, plane(b - a, y1 - y0, (a + b) / 2, (y0 + y1) / 2, 0), color); }; const e = .07, top = r.h + .08; let x = w.x0 - e; for (const c of w.cut) { const a = c.x - c.w / 2, b = c.x + c.w / 2; q(x, a, 0, top); if (c.y0) q(a, b, 0, c.y0); q(a, b, c.y1, top); x = b; } q(x, w.x1 + e, 0, top); }); // края уходят в толщу стен: солнцу не за что зацепиться
}
// Наличник между столовой и сенями. За широкой полкой плавный валик,
// с внешней стороны скос доходит до обшивки стены.
const ENTRY_ARCH = [[0, 0], [.003, .012], [.008, .023], [.016, .027], [.050, .027],
  [.060, .028], [.075, .036], [.084, .038], [.094, .035], [.103, .025], [.110, 0]];

// Масляная краска сохраняет волокно сосны. Узкие сколы исчезают
// с уменьшением рисунка, без резкой отсечки по альфе древесины.
function entryPaint() {
  return centroidMaterial('paintEntry', std({ map: wood().map, roughness: .82, vertexColors: true }, {
    room: true,
    fColor: `{
      vec2 span = fwidth(vMapUv) * vec2(textureSize(map, 0));
      float wear = (1. - smoothstep(.06, .30, diffuseColor.a)) * (1. - smoothstep(1., 5., max(span.x, span.y)));
      vec3 pine = diffuseColor.rgb / vec3(.285, .180, .108);
      diffuseColor.rgb = mix(vec3(.89 + .15 * diffuseColor.a), pine, .06 + .34 * wear);
    }`,
  }));
}

function openings(kit, r, tone, { sill = 'paint', arch = ARCH, enamel } = {}) { // откосы, подоконники, наличники, коробки дверей
  for (const w of walls(r)) kit.at(w.o, w.ry, () => { for (const c of w.cut) {
    const h = c.y1 - c.y0, cy = (c.y0 + c.y1) / 2;
    const entry = c.d && (c.d.a === 'seni' || c.d.b === 'seni');
    const casing = frame(entry ? ENTRY_ARCH : arch, c.w, h, { x: c.x, y: cy, open: !c.win, smooth: entry });
    // На стороне сеней красим сам наличник в тон вагонке.
    // Коробка ниже сохраняет общий с соседней комнатой профиль.
    if (r.id === 'seni' && c.d) {
      const uv = casing.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) / .80, uv.getX(i) / 1.25);
      kit.add('seniPanel', casing, tone.map(x => x * 1.12));
    } else kit.add(entry ? enamel : 'paint', casing, tone);
    if (c.o) { const porch = c.o.id === 'porch', D = porch ? .112 : c.D - .055, k = porch ? .004 : c.k; if (c.win) { kit.add('plaster', frame([[-k, -D], [0, 0]], c.w, h, { x: c.x, y: cy }), LIME); kit.add(sill, bar(c.w + .20, .034, D + .11, [c.x, c.y0 + .004, -D / 2 + .055], [0, 0, 0], .010), tone); kit.add('paint', bar(c.w + .12, .07, .022, [c.x, c.y0 - .050, .013]), tone); }
      else for (const s of [-1, 1]) { const g = sheet(1, 1, (u, v) => V(c.x + s * (c.w / 2 - k * u), c.y0 + v * h, -D * u), { uv: (u, v) => [v * h, u * D] }); kit.add('plaster', s < 0 ? flipIf(g) : g, LIME); } if (!c.win) kit.add('plaster', put(plane(c.w, D, 0, 0, 0), [c.x, c.y1, -D / 2], [PI / 2, 0, 0]), LIME); }
    else if (entry) {
      // Общий притвор по оси стены. Обе половины у шва имеют одинаковую
      // касательную, а их запилы сходятся с внутренним ребром наличника.
      const seam = -T / 2;
      const jamb = [[-.032, seam], [-.032, seam + .011], [-.030, seam + .018],
        [-.024, seam + .027], [-.024, -.013], [-.021, -.006], [-.012, -.0015], [0, 0]];
      kit.add(enamel, frame(jamb, c.w, h, { x: c.x, y: cy, open: true, smooth: true }), tone);
      kit.add(enamel, bar(c.w + .30, .045, .066, [c.x, h + .110 + .045 / 2, .020], [0, 0, 0], .009), tone);
    }
    else { // коробка в перегородке: половину толщины закрывает каждая комната
      for (const s of [-1, 1]) kit.add('paint', bar(.030, h, T + .01, [c.x + s * (c.w / 2 - .013), h / 2, -T / 2]), tone); kit.add('paint', bar(c.w, .030, T + .01, [c.x, h - .013, -T / 2]), tone); kit.add('paint', bar(c.w + .30, .045, .055, [c.x, h + .135, .026], [0, 0, 0], .008), tone); } } });
}
const flipIf = g => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };
/** Панели по низу стен: гладкий щит, филёнки, плинтус, поручень. */
function dado(kit, r, H, bin, tone, { cell = .62, rows = 1, skirt = SKIRT } = {}) {
  for (const w of walls(r)) kit.at(w.o, w.ry, () => { for (const [a0, b0, hh] of piers(w, H)) { const e = .108, a = w.cut.some(c => Math.abs(c.x + c.w / 2 - a0) < .01) && !(hh < H) ? a0 + e : a0, b = w.cut.some(c => Math.abs(c.x - c.w / 2 - b0) < .01) && !(hh < H) ? b0 - e : b0, L = b - a; if (L < .05) continue;
    kit.add(bin, plane(L, hh, (a + b) / 2, hh / 2, .012), tone); kit.add(bin, run(skirt.map(([d, y]) => [d + .012, y]), a, b), tone); kit.add(bin, run(RAIL, a, b, { y: hh }), tone); const n = Math.max(1, Math.round(L / cell)), pw = L / n, lo = .19, hi = hh - .075, span = hi - lo; if (span > .16 && L > .16) for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) { const y0 = lo + (k ? span * .66 + .03 : 0), y1 = rows > 1 && !k ? lo + span * .66 - .03 : hi; if (hh < H && rows > 1 && k) continue; kit.add(bin, fielded(Math.max(.10, pw - .09), (hh < H ? hi : y1) - y0, a + (i + .5) * pw, ((hh < H ? hi : y1) + y0) / 2, .016), tone); } } });
}
const skirting = (kit, r, bin, tone, profile = SKIRT) => { for (const w of walls(r)) kit.at(w.o, w.ry, () => { for (const [a, b, h] of piers(w, r.h)) { void h; const l = w.cut.some(c => !c.win && Math.abs(c.x + c.w / 2 - a) < .01) ? .108 : 0, q = w.cut.some(c => !c.win && Math.abs(c.x - c.w / 2 - b) < .01) ? .108 : 0; if (b - q - a - l > .04) kit.add(bin, run(profile, a + l, b - q), tone); } }); };
const cornice = (kit, r, tone = WHITE, profile = CORNICE) => { for (const w of walls(r)) kit.at(w.o, w.ry, () => kit.add('plaster', run(profile, w.x0, w.x1, { y: r.h }), tone)); };
const ceiling = (kit, r, tone = WHITE) => kit.add('plaster', put(plane(r.x1 - r.x0 + .14, r.z1 - r.z0 + .14), [(r.x0 + r.x1) / 2, r.h, (r.z0 + r.z1) / 2], [PI / 2, 0, 0]), tone);
function floor(kit, r, bin, map) { const e = .10, g = put(new THREE.PlaneGeometry(r.x1 - r.x0 + e * 2, r.z1 - r.z0 + e * 2), [(r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2], [-PI / 2, 0, 0]), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, ...map(p.getX(i), p.getZ(i))); kit.add(bin, g); }
const herring = (x, z) => [(x + z) * Math.SQRT1_2 / PARQUET, (z - x) * Math.SQRT1_2 / PARQUET];

/** Лепная розетка: кольца, листья аканта, ягодки. */
function rosette(kit, x, y, z, R = .52) {
  kit.add('plaster', put(lathe([[R, 0], [R, .012], [R * .94, .026], [R * .88, .022], [R * .84, .010], [R * .52, .012], [R * .49, .030], [R * .43, .034], [R * .40, .016], [R * .16, .020], [R * .13, .046], [R * .05, .058], [0, .058]], 32), [x, y, z], [PI, 0, 0]), WHITE); const g = [];
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16, l = R * .30; g.push(put(sheet(3, 4, (u, v) => { const q = u * 2 - 1, wv = Math.sin(Math.min(1, v * 1.15) * PI) * .5 + .12 * (1 - v); return V(q * wv * R * .19, .010 + .020 * Math.sin(v * PI) + .007 * (1 - q * q) - .004 * Math.abs(Math.sin(v * 14)) * Math.abs(q), R * .53 + v * l); }, { up: true }), [x, y, z], [PI, a, 0])); if (i % 2) g.push(put(new THREE.SphereGeometry(R * .024, 6, 5), [x + Math.sin(a) * R * .86, y - .022, z + Math.cos(a) * R * .86])); } for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.push(put(sheet(3, 4, (u, v) => { const q = u * 2 - 1; return V(q * Math.sin(v * PI * .92 + .1) * R * .075, .020 + .018 * Math.sin(v * PI), R * .15 + v * R * .22); }, { up: true }), [x, y, z], [PI, a, 0])); } kit.add('plaster', g, WHITE);
}
const leafAt = (kit, x, z, ry, w, tone, paint = 'paint') => kit.at([x, .006, z], ry, () => { kit.add(paint, panelDoor(w - .012, 2.165), tone); kit.add('metal', [...knob(w - .06, 1.0, .021, 1), ...knob(w - .06, 1.0, -.021, -1)], C('#a07a3c')); for (const y of [.25, 1.9]) kit.add('metal', put(new THREE.CylinderGeometry(.008, .008, .09, 8), [0, y, .024]), C('#7a5c30')); });
const threshold = (kit, d, tone) => kit.add('wood', d.axis === 'x' ? bar(T + .05, .014, d.w, [d.at, .004, d.c], [0, 0, 0], .005) : bar(d.w, .014, T + .05, [d.c, .004, d.at], [0, 0, 0], .005), tone);

// Сосна под масляной краской. У стыка двух досок V-паз глубиной 5 мм
// с мягким валиком по плечу. Ширину подгоняем к простенку без обрезков.
function lining(kit, wall, a, b, h, panel, trim) {
  const count = Math.max(1, Math.round((b - a) / .16)), w = (b - a) / count;
  const edge = [[0, .017, .49], [.0012, .0173, .61], [.006, .0214, .95],
    [.0083, .0226, 1.06], [.012, .022, 1]];
  const sections = [...edge, ...edge.slice().reverse().map(([x, z, k]) => [w - x, z, k])];
  // На узких скосах нормаль зависит от профиля. Площадь большой
  // плоской грани не должна менять наклон соседней калёвки.
  const normals = sections.map(([x, z], i) => {
    const prev = sections[i - 1], next = sections[i + 1];
    const a = prev ? Math.atan2(z - prev[1], x - prev[0]) : 0;
    const b = next ? Math.atan2(next[1] - z, next[0] - x) : 0;
    const angle = (a + b) / 2;
    return [-Math.sin(angle), 0, Math.cos(angle)];
  });
  // Центры вырезов на карте сосны. Узкий срез между сучками даёт
  // несколько более спокойных прямослойных досок.
  const centers = [.24, .49, .90, .36, .71, .92, .12, .34, .88, .59, .22, .37, .48];
  const levels = [[h, .68], [h - .052, 1], [h - .13, .12], [.24, .08], [.14, .91], [.008, 1]];
  for (let i = 0; i < count; i++) {
    const left = a + w * i;
    // Смещаем заготовки вдоль ствола, чтобы сучки не шли рядами.
    const variation = Math.sin(left * 79.6 + 1.4);
    const stripe = centers[(i + Math.round(Math.abs(a) * 37)) % centers.length];
    const width = (.184 + variation * .017) * (stripe > .32 && stripe < .4 ? .78 : 1);
    const flip = Math.sin(left * 36.3) < 0;
    const offset = Math.sin(left * 17.9) * .46;
    const g = sheet(sections.length - 1, levels.length - 1, (u, v, j, k) =>
      V(left + sections[j][0], levels[k][0], sections[j][1]));
    const { position: p, uv, normal } = g.attributes, colors = [];
    for (let j = 0; j < p.count; j++) {
      const wear = levels[Math.floor(j / sections.length)][1];
      const [x, , shade] = sections[j % sections.length];
      normal.setXYZ(j, ...normals[j % sections.length]);
      const k = (1.21 + variation * .11) * shade;
      colors.push(panel[0] * k * (1 - wear * .07), panel[1] * k * (1 - wear * .15),
        panel[2] * k * (1 - wear * .21 - .025 * variation));
      uv.setXY(j, stripe + width * (x / w - .5) * (flip ? -1 : 1), p.getY(j) * (.78 + .087 * variation) + offset);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add('seniPanel', g);
  }

  // Рисунок идёт вдоль поручня и плинтуса, поперёк считаем путь по
  // профилю калёвки. В углах доски сходятся на ус, у проёмов виден торец.
  const rail = [[.014, -.055], [.029, -.052], [.034, -.047], [.034, -.041], [.032, -.037],
    [.033, -.025], [.041, -.015], [.052, -.011], [.055, -.006], [.055, .005],
    [.052, .011], [.046, .015], [0, .016]];
  const skirt = [[.032, 0], [.032, .112], [.030, .118], [.030, .126], [.034, .131],
    [.034, .137], [.031, .142], [.024, .151], [.015, .153]];
  for (const [profile, y, u0] of [[rail, h, .245], [skirt, 0, .79]]) {
    const g = run(profile, a, b, { y });
    const { position: p, uv } = g.attributes, start = uv.getY(0);
    for (let i = 0; i < uv.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      if (a === wall.x0 && Math.abs(x - a) < .0001) p.setX(i, a + z);
      if (b === wall.x1 && Math.abs(x - b) < .0001) p.setX(i, b - z);
      uv.setXY(i, u0 + (uv.getY(i) - start) / .80, p.getX(i) / 1.25);
    }
    kit.add('seniPanel', g, trim);
    for (const x of [a, b]) {
      if (x === wall.x0 || x === wall.x1 || h < 1) continue;
      const outline = profile.map(([z, dy]) => new THREE.Vector2(z, dy));
      if (profile === skirt) outline.push(new THREE.Vector2(.015, 0));
      else outline.push(new THREE.Vector2(0, -.055));
      const cap = new THREE.ShapeGeometry(new THREE.Shape(outline)).rotateY(-PI / 2);
      kit.add('seniPanel', (x === a ? cap : flipIf(cap)).translate(x, y, 0), trim);
    }
  }
}

export function buildShell(kits) {
  const { dining: D, kitchen: K, seni: S, nursery: N, study: B } = kits, rd = room('dining'), rk = room('kitchen'), rs = room('seni'), rn = room('nursery'), rb = room('study');
  const enamel = entryPaint();
  // Столовая: светлая буазери, дамаск, розетка
  floor(D, rd, 'parquet', herring); paper(D, rd, 'damask'); dado(D, rd, .92, 'paint', IVORY); openings(D, rd, IVORY, { enamel }); cornice(D, rd); ceiling(D, rd); rosette(D, 2.35, rd.h, 5.05); for (const w of walls(rd)) D.at(w.o, w.ry, () => D.add('paint', run([[0, -.022], [.014, -.016], [.018, 0], [.006, .012], [0, .014]], w.x0, w.x1, { y: 2.86 }), IVORY));
  // Кухня: белёные стены, скоблёный пол, тяжёлая балка
  floor(K, rk, 'bricks', (x, z) => [z, x]); paper(K, rk, 'plaster', LIME); skirting(K, rk, 'paint', C('#a9a088')); openings(K, rk, C('#cfc6ae')); ceiling(K, rk, C('#d8d2c0')); K.add('raw', bar(rk.x1 - rk.x0, .20, .20, [(rk.x0 + rk.x1) / 2, rk.h - .10, 9.5], [0, 0, 0], .012), C('#8a7256'));
  // Сени. Нижний простенок под окном уже расширен в piers на 108 мм.
  floor(S, rs, 'boardsSeni', (x, z) => [x, z]);
  paper(S, rs, 'plaster', C('#ddd9d4'));
  const SENI_PANEL = C('#7b928b'), SENI_TRIM = C('#6c827b');
  openings(S, rs, SENI_TRIM, { enamel });
  for (const w of walls(rs)) S.at(w.o, w.ry, () => {
    for (const [a0, b0, h] of piers(w, 1.36)) {
      const cutL = w.cut.some(c => Math.abs(c.x + c.w / 2 - a0) < .01) && h > 1.3;
      const cutR = w.cut.some(c => Math.abs(c.x - c.w / 2 - b0) < .01) && h > 1.3;
      const a = a0 + (cutL ? .108 : 0), b = b0 - (cutR ? .108 : 0);
      if (b - a > .04) lining(S, w, a, b, h, SENI_PANEL, SENI_TRIM.map(c => c * 1.18));
    }
  });
  // Светлый русский усадебный потолок сеней: чистая белёная вагонка, аккуратный классический карниз и пара тонких крашеных балочек (без средневековых трактирных кронштейнов и железных обручей!)
  for (let i = 0; i < 14; i++) {
    const cw = (rs.x1 - rs.x0) / 14;
    S.add('paint', bar(cw - .003, .022, rs.z1 - rs.z0 + .08, [rs.x0 + (i + .5) * cw, rs.h + .004, (rs.z0 + rs.z1) / 2], [0, 0, 0], .0025), C('#e4dfd2'));
  }
  cornice(S, rs, C('#e6e2d6'), CORNICE.map(([d, y]) => [d * .58, y * .56]));
  const bw = rs.x1 - rs.x0, bcx = (rs.x0 + rs.x1) / 2;
  for (const z of [4.04, 5.56]) {
    // Тонкая усадебная балка-матица в цвет потолка с мягкой калёвкой
    S.add('paint', [
      bar(bw - .02, .072, .092, [bcx, rs.h - .036, z], [0, 0, 0], .008),
      bar(bw - .02, .016, .112, [bcx, rs.h - .008, z], [0, 0, 0], .004),
    ], C('#dbd5c6'));
  }
  // Детская: обои до самого низа, белый плинтус, тонкий карниз
  floor(N, rn, 'boards', (x, z) => [z, x]); paper(N, rn, 'floral'); skirting(N, rn, 'paint', WHITE, SKIRT.map(([d, y]) => [d * 1.1, y * 1.15])); openings(N, rn, WHITE); cornice(N, rn, WHITE, CORNICE.map(([d, y]) => [d * .72, y * .72])); ceiling(N, rn);
  // Кабинет: в едином светлом дачном духе дома — светлые панели до пояса, выцветшая шалфейная полоса, тёплый паркет
  floor(B, rb, 'parquetDark', herring); paper(B, rb, 'stripes'); dado(B, rb, .96, 'paint', IVORY, { cell: .60, rows: 1 }); openings(B, rb, IVORY); cornice(B, rb, WHITE); ceiling(B, rb, WHITE);
  // Двери
  const d = (a, b) => DOORS.find(q => q.a === a && q.b === b), g = w => w * PI / 180; { const q = d('dining', 'nursery'); leafAt(D, -1.305, q.c + q.w / 2, g(-84), q.w, IVORY); threshold(D, q, C('#6b4526')); } { const q = d('dining', 'study'); leafAt(B, -1.535, q.c + q.w / 2, g(-96), q.w, IVORY); threshold(D, q, C('#6b4526')); } { const q = d('dining', 'seni'); leafAt(D, rd.x1 - .050, q.c - q.w / 2 - .014, g(97), q.w, IVORY, enamel); threshold(D, q, C('#6b4526')); } { const q = d('dining', 'kitchen'); leafAt(D, q.c - q.w / 2, 7.865, g(113), q.w, IVORY); threshold(D, q, C('#6b4526')); occupy(1.40, 7.42, .10, .86, { ry: g(23), y1: 2, walk: false, ao: false }); } { const q = d('nursery', 'study'); leafAt(B, q.c - q.w / 2, 6.755, g(186), q.w, IVORY); threshold(N, q, C('#6b4526')); }
  // Дверь на боковое крыльцо: низ глухой с цельной филёнкой на сплошном сердечнике, верх остеклён; все стойки, поперечины и переплёты строго разведены по глубине/стыкам (0 z-fighting, 0 щелей, 0 ряби!)
  {
    const q = opening('porch'), w = q.w - .03, h = 2.085, t = .044, sW = .10, pw = w - sW * 2, ph = .64, tone = SENI_TRIM;
    S.at([7.40, .016, q.c + q.w / 2 - .012], g(-145), () => {
      const segW = (pw - .024) / 2;
      const X = [
        // Вертикальные стойки и поперечины обвязки строго между стойками (ноль перекрытия лицевых плоскостей в углах!)
        bar(sW, h, t, [sW / 2, h / 2, 0], [0, 0, 0], .0025),
        bar(sW, h, t, [w - sW / 2, h / 2, 0], [0, 0, 0], .0025),
        bar(pw, .20, t, [w / 2, .10, 0], [0, 0, 0], .0025),
        bar(pw, .12, t, [w / 2, .90, 0], [0, 0, 0], .0025),
        bar(pw, .11, t, [w / 2, h - .055, 0], [0, 0, 0], .0025),
        // Переплёты остекления: вертикальный (.032) и разбитые горизонтальные (.028) разнесены по глубине — 0 z-fighting в крестах и стойках
        bar(.024, 1.028, .032, [w / 2, 1.47, 0], [0, 0, 0], .002),
        ...[1.30, 1.66].flatMap(my => [-1, 1].map(side => bar(segW + .004, .024, .028, [w / 2 + side * (.012 + segW / 2), my, 0], [0, 0, 0], .002))),
        // Сплошной сердечник нижней филёнки (z = ±0.008) — закрывает полотно наглухо без единой щели!
        bar(pw + .016, ph + .016, .016, [w / 2, .52, 0], [0, 0, 0], .001),
      ];
      // Рельефная классическая филёнка с обеих сторон строго внутри просвета pw × ph (не наползает на обвязку и разнесена на 10 мм от сердечника)
      for (const f of [1, -1]) {
        const rot = [0, f > 0 ? 0 : PI, 0];
        X.push(
          put(frame([[.032, .019], [.022, .020], [.010, .015], [0, .0085]], pw - .064, ph - .064, {}), [w / 2, .52, 0], rot),
          put(frame([[.034, .0085], [0, .018]], pw - .176, ph - .176, {}), [w / 2, .52, 0], rot),
          put(plane(pw - .176, ph - .176, 0, 0, .018), [w / 2, .52, 0], rot),
        );
      }
      S.add('paint', X, tone);
      S.add('glass', plane(pw + .006, 1.026, w / 2, 1.47, 0));
      // Ручки и аккуратные карточные петли строго в пределах петлевой стойки (не залезают на стекло и филёнку!)
      const iron = [...knob(w - .05, 1.02, .022, 1), ...knob(w - .05, 1.02, -.022, -1)];
      for (const py of [.26, 1.86]) {
        iron.push(
          put(new THREE.CylinderGeometry(.0085, .0085, .095, 10), [0, py, -.023]),
          bar(.064, .034, .006, [.036, py, -.023], [0, 0, 0], .0015),
        );
      }
      S.add('iron', iron);
    });
    S.add('wood', bar(.28, .030, q.w + .06, [7.49, -.001, q.c], [0, 0, 0], .006), C('#745c44'));
  }
  // Рамы новых окон и латунные оконные шпингалеты внутри откосов (без двойного стекла и неестественно торчащих «ставней»)
  const sash = (kit, o, ry, at, tone) => kit.at(at, ry, () => { const w = o.w, h = o.y1 - o.y0, cy = (o.y0 + o.y1) / 2, X = []; for (const s of [-1, 1]) X.push(bar(.055, h, .045, [s * (w / 2 - .027), cy, 0])); X.push(bar(.06, h, .045, [0, cy, 0]), bar(w, .055, .045, [0, o.y0 + .027, 0]), bar(w, .055, .045, [0, o.y1 - .027, 0]), bar(w, .035, .04, [0, o.y0 + h * .70, 0])); for (const s of [-1, 1]) X.push(bar(w / 2, .022, .03, [s * w / 4, o.y0 + h * .36, 0])); kit.add('paint', X, tone); });
  const cremone = (kit, p, ry, h) => kit.at(p, ry, () => {
    // Старинный русский латунный шпингалет-оливка на среднем импосте рамы
    kit.add('metal', [
      bar(.016, .064, .014, [0, h * .44, .012], [0, 0, 0], .002),
      put(lathe([[0, 0], [.007, .004], [.005, .016], [.010, .026], [.007, .034], [0, .036]], 12), [0, h * .44, .020], [PI / 2, 0, 0]),
      tube([[0, .06, .009], [0, h * .68, .009]], .0032, 6),
    ], C('#b48f4c'));
  });
  { const o = opening('study'); sash(B, o, PI / 2, [-7.565, 0, o.c], IVORY); cremone(B, [-7.54, o.y0, o.c], PI / 2, o.y1 - o.y0); }
  { const o = opening('nursery-1'); cremone(N, [o.c, o.y0, 2.33], 0, o.y1 - o.y0); }
  { const o = opening('nursery-2'); cremone(N, [o.c, o.y0, 2.33], 0, o.y1 - o.y0); }
  { const o = opening('dining'); cremone(D, [o.c, o.y0, 2.33], 0, o.y1 - o.y0); }
  { const o = opening('seni'); cremone(S, [o.c, o.y0, 2.33], 0, o.y1 - o.y0); }
  { const o = opening('kitchen'); sash(K, o, PI, [o.c, 0, 11.27], C('#d6cfbd')); }
}

/** Снаружи: наличники новых окон, задняя стена, боковое крыльцо со ступенями и основательными точёными перилами. */
export function buildAnnex() {
  const g = new THREE.Group(), trim = [], wall = [], grey = [], glass = []; g.name = 'боковое крыльцо и новые окна'; const add = (l, m, n, o) => { if (l.length) g.add(mesh(merge(l), m, { name: n, ...o })); };
  const row = .152, k = opening('kitchen'); for (let y = -.1; y < 4.72; y += row) { const hit = y + row > k.y0 - .08 && y < k.y1 + .08; for (const [a, b] of hit ? [[-7.6, k.c - k.w / 2 - .06], [k.c + k.w / 2 + .06, 7.6]] : [[-7.6, 7.6]]) wall.push(bar(b - a, row + .012, .022, [(a + b) / 2, y + row / 2, 11.29], [-.075, 0, 0], .003)); }
  const casing = (o, ry, p, y0) => { const X = [], w = o.w, h = o.y1 - y0, cy = (o.y1 + y0) / 2, cap = o.id === 'porch' ? .14 : .44; for (const s of [-1, 1]) X.push(bar(.115, h + .16, .036, [s * (w / 2 + .05), cy, 0]), bar(.03, h + .1, .05, [s * (w / 2 + .10), cy, 0])); if (o.y0 > 0) X.push(bar(w + .36, .05, .13, [0, y0 - .055, .03])); X.push(bar(w + (o.id === 'porch' ? .12 : .30), .12, .04, [0, o.y1 + .07, 0]), bar(w + cap, .035, .11, [0, o.y1 + .145, .025])); for (const q of X) trim.push(put(q, p, [0, ry, 0])); if (o.y0 > 0) glass.push(put(new THREE.PlaneGeometry(w - .06, h - .06), [p[0] - (o.axis === 'x' ? o.dir * -.03 : 0), cy, p[2] + (o.axis === 'z' ? -.03 : 0)], [0, ry, 0])); };
  { const o = opening('study'); casing(o, -PI / 2, [-7.63, 0, o.c], o.y0); } casing(k, 0, [k.c, 0, 11.32], k.y0); const p = opening('porch'); casing(p, PI / 2, [7.63, 0, p.c], .02); for (const s of [-1, 1]) trim.push(bar(.17, p.y1 + .02, .034, [7.555, p.y1 / 2, p.c + s * (p.w / 2 + .013)])); trim.push(bar(.17, .034, p.w + .06, [7.555, p.y1 + .012, p.c]));
  // крыльцо: светлые доски настила заходят ВПЛОТНУЮ под порог дома (x = 7.42..9.34 — 0 дыр под входом!), сплошной подпорожный брус и 4 глухие ступени до самой земли
  const z = p.c, x0 = 7.62;
  for (let i = 0; i < 7; i++) grey.push(bar(1.92, .036, .168, [x0 + .76, -.018 - .0008 * (i % 2), z - .54 + i * .172], [0, 0, 0], .006));
  // Глухой настил-подкладка и фартук под порогом у входа (x = 7.38..7.70) — трава никогда не просвечивает в щель!
  grey.push(
    bar(.36, .044, 1.24, [7.54, -.026, z], [0, 0, 0], .004),
    bar(.28, .92, 1.26, [7.54, -.48, z], [0, 0, 0], .004),
  );
  const nSteps = 4, runS = .30, riseS = .175, stW = 1.18;
  for (let s = 0; s < nSteps; s++) {
    const sx = x0 + 1.70 + s * runS, sy = -(s + 1) * riseS;
    // Проступь (две доски) + глухой вертикальный подступенок под каждой ступенью + боковые тетивы до земли
    for (let i = 0; i < 2; i++) grey.push(bar(.150, .036, stW, [sx + .075 + i * .152, sy, z], [0, 0, 0], .006));
    grey.push(bar(.032, riseS + .028, stW - .01, [sx + .006, sy + riseS * .5 - .006, z], [0, 0, 0], .004));
    const hDrop = sy - (-.96);
    for (const side of [-1, 1]) {
      grey.push(bar(runS + .01, hDrop, .048, [sx + runS * .5, -.96 + hDrop * .5, z + side * (stW * .5 - .03)], [0, 0, 0], .005));
    }
  }
  // Нижний передний подступенок последней ступени до земли
  grey.push(bar(.032, .32, stW - .02, [x0 + 1.70 + nSteps * runS - .015, -nSteps * riseS - .15, z], [0, 0, 0], .004));
  // Глухая цокольная зашивка самого крыльца до земли (y = -0.95)
  grey.push(
    bar(.04, .95, 1.24, [x0 + 1.69, -.49, z]),
    bar(1.86, .95, .036, [x0 + .75, -.49, z - .61]),
    bar(1.86, .95, .036, [x0 + .75, -.49, z + .61]),
  );
  // Точёная балясина бокового крыльца (высота 0.72 м: сидит плотно от нижнего бруса y=.13 до подпоручневой рейки y=.85)
  const balProf = [[.021, 0], [.021, .055], [.013, .08], [.021, .11], [.013, .145], [.023, .26], [.024, .34], [.018, .44], [.012, .53], [.020, .575], [.013, .615], [.021, .66], [.021, .72]];
  const balGeo = lathe(balProf, 10);
  const brk = new THREE.Shape(); brk.moveTo(0, 0); brk.lineTo(.42, 0); brk.lineTo(.42, -.04); brk.quadraticCurveTo(.24, -.06, .15, -.18); brk.quadraticCurveTo(.08, -.28, .04, -.40); brk.lineTo(0, -.40); brk.closePath();
  const brkGeo = sawn(brk, .032, 8, .003);
  for (const s of [-1, 1]) {
    const rz = z + s * .56;
    // Угловой столб с цоколем на настиле + пристенный полустолб у стены дома
    trim.push(
      bar(.135, .14, .135, [x0 + 1.58, .07, rz], [0, 0, 0], .008),
      bar(.102, 2.38, .102, [x0 + 1.58, 1.22, rz], [0, 0, 0], .010),
      bar(.130, .032, .130, [x0 + 1.58, .92, rz], [0, 0, 0], .006),
      bar(.085, 2.42, .095, [x0 + .055, 1.21, rz], [0, 0, 0], .008),
      // Нижний опорный брус с ножками-подкладками прямо на настиле y = 0 (ничего не висит в воздухе!)
      bar(1.50, .058, .068, [x0 + .82, .105, rz], [0, 0, 0], .008),
      bar(.065, .085, .065, [x0 + .46, .042, rz], [0, 0, 0], .004),
      bar(.065, .085, .065, [x0 + 1.18, .042, rz], [0, 0, 0], .004),
      // Профилированный верхний поручень и подпоручневая рейка
      bar(1.52, .046, .084, [x0 + .82, .885, rz], [0, 0, 0], .012),
      bar(1.50, .028, .054, [x0 + .82, .852, rz], [0, 0, 0], .004),
      // Верхний прогон навеса и резные кронштейны
      bar(1.64, .11, .085, [x0 + .82, 2.42, rz], [0, 0, 0], .008),
      put(brkGeo.clone(), [x0 + 1.53, 2.365, rz], [0, PI, 0]),
      put(brkGeo.clone(), [x0 + .095, 2.365, rz], [0, 0, 0]),
    );
    for (let i = 0; i < 9; i++) {
      trim.push(put(balGeo.clone(), [x0 + .20 + i * .152, .132, rz]));
    }
  }
  // Основательный усадебный двускатный навес крыльца: лежит плотно НА прогонах y = 2.475 (ноль висящих зазоров!), с подшивкой, фронтоном и стоячими фальцами
  trim.push(
    bar(.095, .11, 1.32, [x0 + 1.58, 2.42, z], [0, 0, 0], .008),
    bar(.095, .11, 1.32, [x0 + .055, 2.42, z], [0, 0, 0], .008),
    // Сплошная деревянная подшивка потолка крыльца ровно поверх балок (y = 2.475)
    bar(1.74, .028, 1.40, [x0 + .86, 2.488, z], [0, 0, 0], .004),
    // Карнизная лобовая доска по периметру навеса
    bar(1.78, .085, .028, [x0 + .87, 2.505, z - .71], [0, 0, 0], .003),
    bar(1.78, .085, .028, [x0 + .87, 2.505, z + .71], [0, 0, 0], .003),
  );
  // Треугольный зашитый фронтон над передней балкой крыльца + примыкание к стене дома
  const gabH = .48, gabHalf = .76, gabPitch = Math.atan2(gabH, gabHalf), slopeLen = Math.hypot(gabHalf + .14, gabH + .08);
  const pedS = new THREE.Shape();
  pedS.moveTo(-gabHalf, 0); pedS.lineTo(gabHalf, 0); pedS.lineTo(0, gabH); pedS.closePath();
  trim.push(
    put(sawn(pedS, .048, 2, .003), [x0 + 1.60, 2.495, z], [0, PI / 2, 0]),
    put(sawn(pedS, .048, 2, .003), [x0 + .02, 2.495, z], [0, PI / 2, 0]),
  );
  // Карнизные ветровые доски-причелины на фронтоне крыльца
  const porchRoof = [];
  for (const s of [-1, 1]) {
    trim.push(bar(.032, .090, slopeLen, [x0 + 1.76, 2.495 + gabH * .5 - .02, z + s * (gabHalf + .05) * .5], [s * gabPitch, 0, 0], .003));
    // Скаты фальцевой кровли в цвет основной усадебной крыши, плотно примыкающие к стене дома
    porchRoof.push(put(new THREE.BoxGeometry(1.92, .028, slopeLen + .04), [x0 + .92, 2.522 + gabH * .5 + .01, z + s * (gabHalf + .05) * .5], [s * gabPitch, 0, 0]));
    for (let rx = x0 + .12; rx <= x0 + 1.82; rx += .42) {
      porchRoof.push(put(new THREE.BoxGeometry(.016, .020, slopeLen + .02), [rx, 2.542 + gabH * .5 + .01, z + s * (gabHalf + .05) * .5], [s * gabPitch, 0, 0]));
    }
  }
  // Конёк навеса и декоративный точёный шпиль-шишка
  porchRoof.push(put(new THREE.BoxGeometry(1.94, .048, .095), [x0 + .92, 2.522 + gabH + .035, z]));
  trim.push(put(lathe([[.026, 0], [.018, .04], [.030, .08], [.014, .14], [.004, .26]], 10), [x0 + 1.76, 2.52 + gabH + .02, z]));
  add(trim, M.trim, 'обвязка крыльца'); add(wall, M.wall, 'тёс задней стены'); add(grey, M.floor, 'доски крыльца'); add(porchRoof, std({ color: 0x3b5245, roughness: .72, metalness: .16 }), 'навес крыльца'); add(glass, M.glass({ min: .12, max: .56, pow: 2.4, shade: true, env: .85, side: THREE.FrontSide, depth: false }), 'стёкла новых окон', { cast: false, receive: false }); return g;
}
void onSheet; void tube; void lerp; void ROOMS;
