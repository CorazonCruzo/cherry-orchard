// Дореволюционная резная деревянная детская кровать конца XIX века (в духе Абрамцева / Поленова / Мелихова),
// пухлые подушки без центрального полюсного залома, натуральный текстиль в цветовой триаде Матюшина (Зорвед, IV тетрадь)
// и тёплые игрушки эпохи на кровати: антикварный плюшевый мишка 1900-х, льняной зайчик и раскрытая книга сказок.
import * as THREE from 'three';
import { smooth } from '../core/util.js';
import { occupy } from './plan.js';
import { Kit, C, bar, fielded, clamp, onSheet, lathe, put, tube, sheet, sawn, V, TAU, lerp } from './kit.js';
import { AT } from './textures.js';

const PI = Math.PI;

// После поворота на PI сторона комнаты — это −X, изголовье — −Z.
// Границы по плинтусам в локальных координатах: x < .540 и z > −.940.
export const BED_AT = [-6.80, 0, 5.60];
export const BED_RY = PI;

// У воска светлее выступающие кромки. В выемках сохранилась тёмная протрава.
const WOOD_MAIN  = C('#98613e');
const WOOD_PANEL = C('#714229');
const WOOD_CARVE = C('#b87b48');
const BRASS      = C('#cca962');
const { sin, cos, abs, exp } = Math;
const bell = x => exp(-x * x);

// Цвет в линейном пространстве. В глубине складки остаётся тёплый рефлекс.
function shaded(g, tone, light) {
  const { position: p, uv } = g.attributes;
  const rgb = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const k = light(i, p, uv);
    rgb.setXYZ(i, tone[0] * (.12 + .88 * k), tone[1] * k, tone[2] * k ** 1.11);
  }
  return g.setAttribute('color', rgb);
}

// На карте ореха волокна идут по U. На веретене разворачиваем их по оси,
// поперечный масштаб берём по обхвату, чтобы рисунок не мельчил на тонких ножках.
function turned(k, x, y, z, profile, seg, tone = WOOD_MAIN) {
  const g = lathe(profile, seg);
  const circumference = TAU * Math.max(...profile.map(([r]) => r));
  const phase = x * 1.7 + z * .73;
  shaded(g, tone, (i, p, uv) => {
    const [, , depth = 1] = profile[Math.floor(i / (seg + 1))];
    uv.setXY(i, (p.getY(i) + y) * 1.25 + phase, uv.getX(i) * circumference * 1.6 + phase);
    return depth;
  });
  k.add('wood_bed', put(g, [x, y, z]));
}

function bedPost(k, x, z, topY) {
  k.add('metal', put(lathe([
    [.013, 0], [.016, .010], [.018, .026], [.017, .034],
  ], 12), [x, 0, z]), BRASS);

  turned(k, x, 0, z, [
    [.017, .032, .55], [.015, .055], [.024, .115, 1.14], [.028, .175],
    [.022, .225, .62], [.026, .238, 1.3], [.025, .248, .58],
  ], 14);
  k.add('wood_bed', bar(.054, .172, .054, [x, .331, z], [0, 0, 0], .004), WOOD_MAIN);

  const h = topY - .415;
  turned(k, x, .415, z, [
    [.025, 0, .7], [.029, .016, 1.38], [.023, .029, .52], [.026, .035, 1.18],
    [.022, .042, .68], [.025, h * .45, 1.08], [.022, h - .084, .8],
    [.028, h - .073, 1.45], [.022, h - .065, .46], [.026, h - .061, 1.3],
    [.021, h - .053, .65], [.029, h - .03, 1.24], [.021, h - .009, .55], [.026, h, 1.2],
  ], 16);
  k.add('metal', put(lathe([
    [.022, 0], [.026, .006], [.021, .014],
  ], 14), [x, topY, z]), BRASS);
  turned(k, x, topY, z, [
    [.019, .012, .6], [.029, .030], [.031, .036, 1.16], [.029, .040, .48],
    [.031, .046], [.029, .059, 1.15], [.024, .072], [.010, .090], [0, .096],
  ], 16, WOOD_CARVE);
}

function spindle(kit, x, z, y0, y1) {
  const h = y1 - y0;
  turned(kit, x, y0, z, [
    [.010, 0, .55], [.012, h * .08, 1.2], [.008, h * .18, .65], [.013, h * .50],
    [.008, h * .82, .65], [.012, h * .92, 1.25], [.010, h, .52],
  ], 10);
}

// Две половины шпона от одного среза, положенные в разворот.
// У калёвки сохраняем продольную развёртку frame(), затеняем паз.
function bedPanel(k, width, height, y, z, scale) {
  const [rim, bevel] = fielded(width, height, 0, y, 0, scale);
  const w = width - .15 * scale, h = height - .15 * scale;
  const panel = sheet(12, 6, (u, v) => V((.5 - u) * w, y + (v - .5) * h, .01 * scale), {
    uv: (u, v) => [.10 + abs(u - .5) * .83, .66 + .39 * (v - .5) + .10 * abs(u - .5)],
  });
  shaded(panel, WOOD_MAIN, i => {
    const u = i % 13, v = Math.floor(i / 13);
    return u === 0 || u === 12 || v === 0 || v === 6 ? .72 : 1.18;
  });
  shaded(rim, WOOD_CARVE, (i, p) => .36 + .8 * smooth(.003, .013, p.getZ(i) / scale));
  shaded(bevel, WOOD_MAIN, (i, p) => .54 + .57 * smooth(.002, .010, p.getZ(i) / scale));
  for (const side of [1, -1]) {
    k.add('wood_bed', [rim, bevel, panel].map(g =>
      put(g.clone(), [0, 0, z + side * .011], [0, side > 0 ? 0 : PI, 0])));
  }
}

/** Удобная обёртка над sawn(): принимает массив 2D-точек [[x, y], …] и выдавливает симметрично по Z на depth. */
function sawnPts(pts, depth) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  return sawn(sh, depth);
}

// Профиль спинки и калёвки идут по одной дуге. У верхнего валика
// волокна огибают плечики, в плоскости доски идут вдоль её ширины.
function carvedArch(k, z, base, height, thickness, radius) {
  const contour = [], crest = [], inset = [];
  const side = z < 0 ? 1 : -1;
  for (let i = 0; i <= 32; i++) {
    const u = i / 16 - 1;
    const y = base + height * (cos(u * PI * .5) ** 1.45 + .14 * bell((abs(u) - .78) / .16));
    contour.push([u * .435, y]);
    crest.push([u * .432, y + .002, z]);
    inset.push([u * .406, y - .019, z + side * thickness * .5]);
  }
  const board = sawnPts([...contour, [.435, base - .036], [-.435, base - .036]], thickness);
  k.add('wood_bed', put(board, [0, 0, z]), WOOD_MAIN);
  function bead(points, r, color) {
    const g = tube(points, r, r === radius ? 8 : 5);
    shaded(g, color, (i, p, uv) => {
      uv.setXY(i, uv.getY(i), uv.getX(i) * TAU * r + .28);
      return .58 + .57 * smooth(-.6, .76, g.attributes.normal.getY(i));
    });
    k.add('wood_bed', g);
  }
  bead(crest, radius, WOOD_CARVE);
  bead(inset, .0046, WOOD_PANEL);
  bead(inset.map(([x, y, z]) => [x, y + .004, z + .002 * side]), .0031, WOOD_CARVE);
}

/** Скульптурная резная розетка-медальон в центре изголовья (деликатный барельеф, минимум треугольников). */
function carvedMedallion(kit, x, y, z) {
  kit.at([x, y, z], 0, () => {
    // Резной овальный ободок
    const ring = put(new THREE.TorusGeometry(.058, .0085, 8, 28), [0, 0, .019], [0, 0, 0], [1.45, .82, .64]);
    const well = put(new THREE.CircleGeometry(.058, 28), [0, 0, .0174], [0, 0, 0], [1.45, .82, 1]);
    // Внутренний резной цветочек-листочек (6 лепестков)
    const petals = [put(new THREE.SphereGeometry(.016, 10, 8), [0, 0, .022], [0, 0, 0], [1.1, .9, .45])];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      petals.push(put(
        new THREE.SphereGeometry(.014, 8, 6),
        [Math.cos(a) * .038, Math.sin(a) * .022, .020],
        [0, 0, a],
        [1.55, .62, .38],
      ));
    }
    for (const g of [well, ring, ...petals]) {
      shaded(g, g === well ? WOOD_PANEL : WOOD_CARVE, (i, p, uv) => {
        uv.setXY(i, .23 + p.getX(i), .53 + p.getY(i));
        return .61 + .79 * smooth(.017, .025, p.getZ(i));
      });
      kit.add('wood_bed', g);
    }
  });
}

// Наволочка: выпуклые полотнища сходятся в один волнистый шов.
// Вдоль кромки мелкие косые защипы, от углов расходятся длинные заломы.
function downPillow(k, center, angles, {
  w, d, loft, lace, color, seed, nx, nz, back = false, embroidered = false,
}) {
  const rotation = new THREE.Euler(...angles, 'YXZ');
  const place = p => {
    p.applyEuler(rotation).add(center);
    // У основания пух сминается, а шов слегка расползается по простыне.
    const base = sheetHeight(p.x, p.z);
    if (p.y < base + .024) {
      p.x += (p.x - center.x) * .07 * smooth(.024, -.042, p.y - base);
      p.y = base + .024 * exp((p.y - base - .024) / .024);
    }
    // Верхние ушки маленьких наволочек загибаются о большую подушку.
    const limit = back ? -.831 : -.503 - .33 * (p.y - .69);
    if (p.z < limit + .025) p.z = limit + .025 * exp((p.z - limit - .025) / .025);
    return p;
  };
  const dart = (u, v, a) => {
    const t = 1 - abs(v);
    const q = u * 23 + 2.5 * sin(6 * u + a) + a + t * (4 + 6 * sin(u * 12 + a)) * v;
    return bell((t - .115) / .23) * (.065 * sin(q) - .26 * bell(sin(q * .5) / .43));
  };
  const coord = t => .48 * (2 * t - 1) - .52 * cos(PI * t);
  function point(u, v, face, width = 0) {
    const corner = u * u * v * v;
    const envelope = Math.max(0, (1 - u * u) * (1 - v * v));
    const puff = envelope ** .32;
    const pinch = dart(u, v, seed) + dart(v, u, seed + 2)
      - .22 * bell((abs(u) - .63 - .23 * abs(v)) / .09) * v ** 4;
    const hollow = .31 * bell((u - .14 * sin(seed)) / .39) * bell((v + .09) / .51);
    const fullness = 1 + .14 * v + .08 * sin(4 * u + seed) * sin(4 * v - seed)
      + pinch - (face > 0 ? hollow : .06);
    const edge = .010 * sin(u * 7 + 1.7 * v + seed) + .007 * cos(8 * v + 2.3 * u)
      + .024 * corner * sin(4 * u - v + seed) + .003 * sin(u * 16 - 11 * v + seed);
    const ruffle = width * (.25 * sin(17 * u + 15 * v + seed) - .16 - .32 * v);
    const x = u * w * .5 * (1 + .052 * v * v - .022 * corner) + .008 * sin(5 * v + seed) + width * u ** 5;
    const z = v * d * .5 * (1 + .078 * u * u - .044 * corner) + .008 * sin(6 * u + seed) + width * v ** 5;
    return place(V(x, edge + ruffle + face * loft * puff * fullness, z));
  }

  for (const face of [1, -1]) {
    const U = s => coord(s) * face;
    const g = sheet(nx, nz, (s, t) => point(U(s), coord(t), face), {
      uv: (s, t) => [U(s) * w * .5, coord(t) * d * .5],
    });
    shaded(g, C(color), (i, p, uv) => {
      const u = uv.getX(i) * 2 / w, v = uv.getY(i) * 2 / d;
      const tuck = dart(u, v, seed) + dart(v, u, seed + 2);
      const seam = smooth(.79, 1, Math.max(abs(u), abs(v)));
      const base = smooth(.51, .635, p.getY(i));
      const shade = back ? .43 * smooth(-.53, .16, v) : .045 + .17 * smooth(.37, .9, v);
      return (.53 + .56 * base) * (face > 0 ? 1 - shade : .66) * Math.max(.3, 1 - .28 * seam + 1.68 * tuck);
    });
    k.add(embroidered && face > 0 ? 'cloth_sprig' : 'cloth_bed', g);
  }

  // Лента идёт через те же вершины, что и шов. Длина раппорта не зависит от шага сетки.
  const rim = [];
  for (let i = 0; i < nx; i++) rim.push([coord(i / nx), -1]);
  for (let i = 0; i < nz; i++) rim.push([1, coord(i / nz)]);
  for (let i = 0; i < nx; i++) rim.push([-coord(i / nx), 1]);
  for (let i = 0; i < nz; i++) rim.push([-1, -coord(i / nz)]);
  const n = rim.length;
  rim.push(rim[0]);
  const seam = rim.map(([u, v]) => point(u, v, 0));
  const dist = [0];
  for (let i = 1; i <= n; i++) dist.push(dist[i - 1] + seam[i - 1].distanceTo(seam[i]));
  const repeats = Math.round(dist[n] / (5.1 * lace));
  const ribbon = (a, b, rows) => sheet(n, rows, (s, t, i) => {
    const [u, v] = rim[i];
    return point(u, v, 0, lerp(a, b, t));
  }, { uv: (s, t) => [dist[Math.round(s * n)] / dist[n] * repeats, 1 - t] });
  k.add('cloth_bed', tube(seam, .0026, 4, { closed: true }), C('#e6d5b8'));
  k.add('cloth_bed', ribbon(0, .009, 1), C('#faf2e3'));
  k.add('pillowLace', ribbon(.009, .009 + lace, 3));
}

// Положение опоры и отпечаток веса. Внутри контура ткань расправлена в
// плоскость, снаружи переходит в свободные складки. Отдельно учитываем
// лапы мишки и узкую ленту закладки, выходящую за край обложки.
function support(x, z, y, yaw, halfW, back, front, margin = .034) {
  const c = cos(yaw), s = sin(yaw);
  const local = (px, pz) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c];
  function distance(px, pz) {
    const [u, v] = local(px, pz);
    return Math.max(abs(u) - halfW, v - front, -v - back);
  }
  return {
    x, z, y, yaw, local, distance,
    press(px, pz, free) {
      // Одна ячейка запаса, чтобы и треугольники под самым краем
      // предмета целиком лежали в плоскости опоры.
      return lerp(y, free, smooth(margin, margin + .084, distance(px, pz)));
    },
  };
}

const bear = support(-.133, -.148, .542, -.78, .105, .072, .18);
const bunny = support(.167, .195, .634, 1.85, .070, .092, .142, .023);
const book = support(-.062, .548, .651, -.26, .154, .106, .141, .043);

function placeToy(k, seat, make) {
  const { x, y, z, yaw } = seat;
  const local = new Kit();
  make(local, [0, 0, 0], [0, yaw, 0]);
  // Нижняя точка реальной сетки, включая жилет зайца и закладку.
  let bottom = Infinity;
  for (const list of local.bins.values()) for (const g of list) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) bottom = Math.min(bottom, p.getY(i));
  }
  k.at([x, y, z], 0, () => {
    for (const [bin, list] of local.bins) for (const g of list) {
      g.translate(0, -bottom, 0);
      if (seat !== book) {
        // Плюш чуть сплющен под тяжестью туловища и на подошвах лап.
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const height = p.getY(i);
          p.setY(i, height * smooth(.007, .021, height));
        }
      }
      k.add(bin, g);
    }
  });
}

const folds = (x, z) => .006 * sin(36 * x + 12 * z) + .005 * sin(68 * z - 9 * x)
  + .011 * sin(26 * z - 15 * x + 2 * sin(15 * x));

function sheetHeight(x, z) {
  const crease = .011 * bell((z + .35 + .42 * x) / .039) + .008 * sin(42 * z - x * 12);
  const free = .513 + (.035 + folds(x, z)) * smooth(-.56, -.19, z)
    + crease * smooth(.24, .43, abs(x));
  return bear.press(x, z, Math.max(.511, free));
}

// Простыня видна в раскрытом углу, под подушками и у ближней царги.
function bottomSheet(k) {
  k.add('cloth_bed', bar(.842, .175, 1.635, [0, .418, 0], [0, 0, 0], .036), C('#d4c4ac'));
  const nx = 40, nz = 38;
  const g = sheet(nx, nz, (u, v) => {
    const s = -.647 + u * 1.076, z = lerp(-.808, .25, v);
    const a = clamp((-.354 - s) / .185) * PI / 2;
    const drop = Math.max(0, -.539 - s);
    const x = Math.max(-.354, s) - .134 * sin(a);
    const y = sheetHeight(x, z);
    return V(x - (drop * .06 + sin(a) * folds(x, z) * .71) * (1 + drop * 2),
      .477 + (y - .477) * cos(a) - drop * (.87 + .116 * sin(19 * z)), z);
  }, { uv: (s, t) => [s, t] });
  shaded(g, C('#fff8eb'), (i, p) => {
    const x = p.getX(i), z = p.getZ(i);
    const [u, v] = bear.local(x, z);
    const shadow = .84 * bell(u / .104) * bell(v / .094)
      + .67 * bell((abs(u) - .078) / .041) * bell((v - .128) / .073);
    const pillowShade = .64 * smooth(-.166, -.313, z) * smooth(.465, .29, abs(x));
    const under = pillowShade + .44 * smooth(-.12, -.015, z - foldZ(x));
    return Math.max(.16, 1.06 - shadow - under + 4 * folds(x, z));
  });
  const hem = sheet(nz, 3, (s, t, i) => {
    const p = V().fromBufferAttribute(g.attributes.position, (nx + 1) * i);
    return p.add(V(-(.01 + .008 * sin(49 * p.z)) * t, -.060 * t, 0));
  }, { uv: (s, t) => [4.5 * s, 1 - t] });
  k.add('cloth_bed', g);
  k.add('pillowLace', hem, C('#efe5d3'));
}

// s — расстояние по ткани поперёк кровати. Слева от зрителя у изголовья
// простыня раскрыта, к стене одеяло поднимается выше, почти до подушек.
function foldZ(s) {
  return .100 - .265 * smooth(-.139, .235, s) + .049 * bell((s + .308) / .15)
    + .010 * sin(16 * s + .72) + .008 * sin(23 * s);
}
function throwStart(s) {
  return .389 + .038 * sin(s * 4 + .54) + .021 * sin(13 * s + .24)
    + .014 * bell((s + .31) / .14);
}

function quilting(s, z) {
  return (abs(sin(PI * 3.8 * (s + z)) * sin(PI * 3.8 * (s - z)))) ** .55;
}

// Складки проходят с верха через закруглённое плечо на свес.
// На внутреннем краю полотно подоткнуто, на внешнем свободно опадает.
function drape(s, z, extra = 0) {
  const near = s < 0;
  const r = near ? .151 : .111;
  const a = Math.min(PI / 2, Math.max(0, abs(s) - .341) / r);
  const drop = Math.max(0, abs(s) - .341 - r * PI / 2);
  const tuck = smooth(.325, .52, s);
  const q = lerp(quilting(s, z), .54, smooth(.28, .45, z));
  const billow = .011 * sin(16 * s + 8 * z) + .009 * sin(22 * z - 6 * s)
    + .006 * cos(31 * s - 15 * z) * sin(15 * z + 1.2)
    + .014 * bell((s + .27 + .09 * sin(z * 11)) / .092);
  const pleat = .012 * sin(z * 30 + s * 4 + .8 * sin(z * 16)) + .006 * sin(z * 47 - s * 5);
  const sc = z - foldZ(s);
  const lip = .048 * (1 - smooth(0, .12, sc));
  const tail = smooth(.701, .831, z);
  const shoulder = cos(a);
  const h = .613 + (.031 * q + billow - lip - .065 * tail) * shoulder;
  const x = Math.min(.341, abs(s)) + sin(a) * (r + (.009 * q + pleat + extra + drop * .06) * (1 - .51 * tuck));
  const y = h - (near ? .113 : .103) * (1 - shoulder) - drop * (.92 + .056 * sin(z * 23));
  return V(near ? -x : x, y + extra * cos(a), z);
}

function duvet(k) {
  const nx = 58, nz = 44;
  const width = u => lerp(-.783, .574, u);
  const coords = (u, v) => {
    const s = width(u), z = lerp(foldZ(s), .829, v);
    return [s, z];
  };
  const g = sheet(nx, nz, (u, v) => {
    const [s, z] = coords(u, v);
    const p = drape(s, z);
    p.y = bunny.press(p.x, z, book.press(p.x, z, p.y) - .031 * smooth(.105, .022, book.distance(p.x, z)));
    return p;
  }, { uv: coords });
  shaded(g, C('#f7e8d2'), (i, p, uv) => {
    const s = uv.getX(i), z = uv.getY(i);
    const [u, v] = bunny.local(p.getX(i), z);
    const shadow = .64 * bell(u / .062) * bell(v / .098) + .26 * bell(u / .056) * bell((v + .065) / .045);
    const turned = .40 * smooth(.22, .132, z - foldZ(s));
    const throwShade = .48 * smooth(-.044, .016, z - throwStart(s));
    return Math.max(.24, .89 + .18 * quilting(s, z) - shadow - turned - throwShade);
  });

  // Подгибка свисающего низа одеяла с мягкой тенью на изнанке.
  const border = sheet(nz, 4, (u, v, i) => {
    const p = V().fromBufferAttribute(g.attributes.position, i * (nx + 1));
    return p.add(V(.021 * (1 - cos(PI * v)), -.020 * sin(PI * v), 0));
  }, { uv: (u, v) => [u, .06 * v] });
  // Подоткнутый торец виден сквозь балясины изножья.
  const end = sheet(nx, 3, (u, v, i) => {
    const p = V().fromBufferAttribute(g.attributes.position, nz * (nx + 1) + i);
    const drop = smooth(.54, .40, abs(p.x));
    return p.add(V(-.063 * v * Math.sign(p.x) * (1 - drop),
      -.093 * v * drop, -.035 * v * v));
  }, { uv: (u, v) => [width(u), .1 * v] });
  k.add('cloth_quilt', g);
  k.add('cloth_bed', [border, end], C('#decaac'));

  // Сечение отворота: изнанка загнута под пух, огибает валик
  // и возвращается поверх стёжки. Приподнятый угол ближе к комнате.
  function turn(s, t) {
    const a = Math.min(1, t / .48) * PI;
    const v = Math.max(0, (t - .48) / .52);
    const corner = bell((s + .34) / .105);
    const wave = .006 * sin(s * 38 + 3 * v) + .008 * sin(s * 21 - 3 * v);
    const z = foldZ(s) - (.037 + .016 * corner) * sin(a) + .020 * cos(a)
      + v * (.134 + wave + .026 * corner);
    const under = drape(s, foldZ(s));
    const lift = (.053 + .009 * corner + wave) * (1 - cos(a)) - .042;
    const side = smooth(.335, .535, abs(s));
    const p = drape(s, z, .026 + .022 * sin(Math.min(1, v) * PI) + .016 * corner + wave * .65);
    const roll = drape(s, foldZ(s), .004 + .027 * (1 - cos(a)) * side);
    roll.y = under.y + lift * (1 - side) + .007 * sin(s * 21);
    roll.z = z;
    return roll.lerp(p, smooth(0, .85, v));
  }
  const strip = (a, b, rows, bin, color, repeats = 1) => {
    const g = sheet(nx, rows, (u, v) => turn(width(u), lerp(a, b, v)), {
      uv: (u, v) => [repeats * u, 1 - v],
    });
    shaded(g, C(color), (i, p, uv) => {
      const t = lerp(a, b, 1 - uv.getY(i));
      return .55 + .52 * smooth(.05, .48, t) - .17 * smooth(.8, 1, t);
    });
    k.add(bin, g);
  };
  strip(0, .92, 14, 'cloth_bed', '#fffaf1');
  strip(.92, .934, 1, 'cloth_bed', '#829f9d');
  strip(.934, .966, 2, 'cloth_bed', '#fffbee');
  strip(.966, .972, 1, 'cloth_bed', '#b67d73');
  strip(.972, 1, 1, 'cloth_bed', '#fff9ed');
  strip(1, 1.35, 4, 'pillowLace', '#fffdf7', 5.5);
}

function woolThrow(k) {
  const nx = 52, nz = 28;
  function point(u, v) {
    const s = lerp(-.876, .508, u);
    const z = lerp(throwStart(s), .766 + .024 * cos(7 * s) + .012 * sin(20 * s), v);
    const fall = smooth(-.26, -.70, s);
    const ridge = v + .068 * sin(7 * s + 4 * v);
    const gather = .023 * bell((ridge - .14) / .127) + .023 * bell((ridge - .66) / .15)
      + .008 * cos(v * 19 - 7 * s) + .004 * cos(28 * v + 3 * s);
    const lift = .024 + gather + fall * (.020 + .013 * sin(20 * v + s * 5));
    const p = drape(s, z, lift);
    p.y += fall * (.021 * sin(10 * v + .8) + .010 * cos(v * 17) + .028 * v);
    p.z += fall * (.016 * sin(7 * v - .6) + .013 * sin(s * 7));
    p.y = book.press(p.x, p.z, p.y);
    return p;
  }
  const g = sheet(nx, nz, point, { uv: (u, v) => [u * 1.92, v] });
  shaded(g, C('#fffaf5'), (i, p, uv) => {
    const u = uv.getX(i) / 1.92, v = uv.getY(i);
    const shade = .57 * smooth(.052, -.006, book.distance(p.getX(i), p.getZ(i)));
    return .95 + .10 * sin(v * 19 - u * 9) - shade;
  });
  k.add('bedThrow', g);
  for (const v of [0, 1]) {
    const hem = Array.from({ length: nx + 1 }, (_, i) => point(i / nx, v));
    k.add('cloth_bed', tube(hem, .005, 5), C('#a06d61'));
  }
  // Кисти на коротком крае. У каждой свой наклон и длина.
  const fringe = [];
  for (let i = 0; i < 45; i++) {
    const v = (i + .5) / 45;
    const p = point(0, v), d = .043 + .013 * sin(i * 3.8);
    fringe.push(tube([p, p.clone().add(V(-.005, -.012, 0)), p.clone().add(V(.009 * sin(i), -d, .006 * sin(i * 2)))],
      t => t === 0 ? .0024 : .0037, 4, { caps: false }));
  }
  k.add('cloth_bed', fringe, C('#d6c4a4'));
}

/**
 * Старинный плюшевый мишка 1900-х (в духе раннего Штайфа / московской усадебной игрушки):
 * тёплый золотисто-охристый мохер, светлая мордочка и ладошки, вышитый носик, стеклянные глазки
 * и пыльно-бирюзовый шёлковый бант (сцепляющий цвет Зорведа!). Сидит уютно, прислонившись к подушкам.
 */
function antiqueTeddyBear(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const fur   = C('#b68450');
    const buff  = C('#dfd0b3');
    const nose  = C('#362218');
    const eye   = C('#161311');
    const rib   = C('#6d8c8b'); // пыльный селадон-бирюза (сцепляющий Зорведа)

    // Плюшевое грушевидное туловище с лёгким винтажным горбиком на спинке (лёгкая гладкая топология!)
    kit.add('cloth', [
      put(lathe([
        [0, 0], [.054, .008], [.076, .036], [.078, .078], [.068, .122], [.052, .156], [.032, .172], [0, .178],
      ], 14), [0, 0, 0], [-.14, 0, 0], [1.0, 1.0, .92]),
      put(new THREE.SphereGeometry(.054, 12, 8), [0, .076, .032], [0, 0, 0], [.82, 1.02, .72]),
    ], fur);
    kit.add('cloth', put(new THREE.SphereGeometry(.044, 10, 8), [0, .074, .048], [0, 0, 0], [.76, .92, .45]), buff);

    // Округлая плюшевая голова, чуть наклонённая набок с тёплым выражением
    kit.tilt([0, .212, .012], [.12, .14, -.10], () => {
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.056, 14, 10), [0, 0, 0], [0, 0, 0], [1.02, .96, 1.04]),
        put(new THREE.SphereGeometry(.021, 9, 7), [-.044, .040, -.004], [0, .25, .40], [1.0, 1.0, .52]),
        put(new THREE.SphereGeometry(.021, 9, 7), [ .044, .040, -.004], [0, -.25, -.40], [1.0, 1.0, .52]),
      ], fur);
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.028, 10, 8), [0, -.012, .048], [.12, 0, 0], [.92, .78, 1.15]),
        put(new THREE.SphereGeometry(.012, 7, 5), [-.044, .040, .003], [0, .25, .40], [1.0, 1.0, .35]),
        put(new THREE.SphereGeometry(.012, 7, 5), [ .044, .040, .003], [0, -.25, -.40], [1.0, 1.0, .35]),
      ], buff);
      kit.add('china', [
        put(new THREE.SphereGeometry(.0065, 8, 6), [-.021, .012, .048]),
        put(new THREE.SphereGeometry(.0065, 8, 6), [ .021, .012, .048]),
      ], eye);
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.0095, 8, 6), [0, -.004, .076], [0, 0, 0], [1.22, .78, .72]),
        tube([[0, -.010, .075], [0, -.021, .072]], .0024, 5),
        tube([[-.012, -.022, .068], [0, -.021, .072], [.012, -.022, .068]], .0022, 5, { steps: 5 }),
      ], nose);
    });

    // Шарнирные плюшевые лапки (ручки мягко опущены вперёд, ножки расслабленно раскинуты на одеяле!)
    for (const s of [-1, 1]) {
      kit.add('cloth', tube([
        [s * .058, .138, .004],
        [s * .088, .106, .034],
        [s * .078, .068, .068],
      ], .021, 7, { steps: 6 }), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.020, 8, 6), [s * .076, .062, .072], [0, 0, 0], [.92, 1.08, .92]), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.014, 7, 5), [s * .068, .060, .076], [0, s * .4, 0], [.65, .95, .45]), buff);

      kit.add('cloth', tube([
        [s * .044, .034, .022],
        [s * .068, .032, .092],
        [s * .082, .034, .148],
      ], .025, 8, { steps: 6 }), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.027, 8, 6), [s * .086, .038, .158], [.15, s * .25, 0], [.85, 1.22, .72]), fur);
      kit.add('cloth', put(new THREE.SphereGeometry(.021, 8, 6), [s * .089, .038, .172], [.15, s * .25, 0], [.78, 1.12, .35]), buff);
    }

    // Шёлковая ленточка и мягкий бант на шее
    kit.add('cloth', [
      put(new THREE.TorusGeometry(.044, .0065, 5, 14), [0, .162, .006], [PI * .52, 0, 0], [1.0, .92, 1.0]),
      put(new THREE.SphereGeometry(.012, 7, 5), [0, .158, .048]),
      put(new THREE.SphereGeometry(.024, 8, 6), [-.024, .156, .048], [0, .25, .28], [1.35, .62, .38]),
      put(new THREE.SphereGeometry(.024, 8, 6), [ .024, .156, .048], [0, -.25, -.28], [1.35, .62, .38]),
      tube([[-.006, .152, .048], [-.020, .124, .058], [-.028, .100, .062]], .0055, 5, { steps: 4 }),
      tube([[ .006, .152, .048], [ .018, .122, .059], [ .024, .098, .064]], .0055, 5, { steps: 4 }),
    ], rib);
  });
}

/**
 * Тряпичный льняной зайчик ручной работы (небелёный лён, мягкие длинные висячие ушки с пыльно-розовой подкладкой
 * и приглушённый серо-голубой воротничок-жилетик) — лежит расслабленно на пуховом одеяле, мордочкой к комнате!
 */
function linenBunny(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const flax  = C('#ebe2cf');
    const inner = C('#ca9a94');
    const vest  = C('#687c8a');
    const dark  = C('#2c221d');

    // Мягкое тельце (лежит вдоль Z, мордочка к -z, хвостик к +z)
    kit.add('cloth', [
      put(new THREE.SphereGeometry(.047, 12, 8), [0, .034, .022], [0, 0, 0], [.92, .74, 1.44]),
      put(new THREE.SphereGeometry(.038, 12, 8), [0, .054, -.058], [.14, .12, -.06], [.94, .92, 1.12]),
      put(new THREE.SphereGeometry(.016, 8, 6), [0, .036, .090]),
      tube([[-.032, .026, -.016], [-.056, .016, -.036], [-.066, .014, -.060]], .012, 6, { steps: 5 }),
      tube([[ .032, .026, -.014], [ .054, .020, -.004], [ .046, .015,  .030]], .012, 6, { steps: 5 }),
      tube([[-.026, .022,  .060], [-.044, .016,  .106], [-.046, .014,  .134]], .013, 6, { steps: 5 }),
      tube([[ .026, .022,  .060], [ .036, .018,  .102], [ .024, .014,  .132]], .013, 6, { steps: 5 }),
    ], flax);

    // Аккуратный льняной жилетик строго облегает середину туловища вдоль Z (0 выступов и перекосов!)
    kit.add('cloth', put(lathe([
      [.036, -.026], [.045, -.006], [.047, .020], [.044, .048], [.037, .062],
    ], 14), [0, .034, 0], [PI * .5, 0, 0], [.96, 1.0, .78]), vest);
    // Тонкий кружевной воротничок на шее зайчика
    kit.add('cloth', put(new THREE.TorusGeometry(.026, .0055, 5, 14), [0, .045, -.026], [.25, 0, 0]), C('#f7f2e8'));

    // Два длинных мягких висячих льняных ушка
    const ear = (side, sweepZ, droopY) => {
      const outerEar = sheet(6, 8, (u, v) => {
        const w = .018 * Math.sin(Math.pow(v, .65) * PI) + .004 * (1 - v);
        const s = (u * 2 - 1);
        const ex = side * (.018 + .026 * v + .018 * Math.sin(v * PI)) + s * w;
        const ey = .074 + .022 * Math.sin(v * PI * .7) - droopY * v * v + .004 * (1 - s * s);
        const ez = -.054 + sweepZ * v + .010 * Math.sin(v * PI);
        return V(ex, ey, ez);
      }, { up: true });
      const innerEar = sheet(5, 7, (u, v) => {
        const w = .011 * Math.sin(Math.pow(v, .65) * PI);
        const s = (u * 2 - 1);
        const ex = side * (.018 + .026 * v + .018 * Math.sin(v * PI)) + s * w;
        const ey = .071 + .022 * Math.sin(v * PI * .7) - droopY * v * v - .002;
        const ez = -.054 + sweepZ * v + .010 * Math.sin(v * PI);
        return V(ex, ey, ez);
      }, { up: true });
      kit.add('cloth', outerEar, flax);
      kit.add('cloth', innerEar, inner);
    };
    ear(-1,  .100, .050);
    ear( 1,  .052, .058);

    kit.add('cloth', put(new THREE.SphereGeometry(.0055, 7, 5), [-.004, .050, -.100], [0, 0, 0], [1.2, .8, .7]), inner);
    kit.add('china', [
      put(new THREE.SphereGeometry(.0038, 7, 5), [-.019, .060, -.088]),
      put(new THREE.SphereGeometry(.0038, 7, 5), [ .014, .062, -.090]),
    ], dark);
  });
}

/** Раскрытая книга русских сказок (в духе изданий Билибина 1901–1903 гг.) с бордовой обложкой и ленточкой-закладкой. */
function fairyTaleBook(kit, p, rot) {
  kit.tilt(p, rot, () => {
    kit.add('hide', bar(.308, .005, .212, [0, .0025, 0], [0, 0, 0], .0015), C('#6d2b33'));
    const arch = q => .005 + .018 * sin(Math.min(1, q * 1.85) * PI * .58) * (1 - q * .70);
    const page = sd => sheet(10, 4, (u, v) => {
      const q = sd < 0 ? 1 - u : u;
      return V(sd * q * .146, arch(q), (v - .5) * .198);
    }, { uv: (u, v) => [sd < 0 ? u * .5 : .5 + u * .5, 1 - v], up: true });
    kit.add('print', [page(-1), page(1)].map(g => onSheet(g, AT.spread)));
    // Обрез книжного блока замыкает зазор между разворотом и переплётом.
    for (const side of [-1, 1]) {
      kit.add('cloth', [
        sheet(20, 1, (u, v) => V(.292 * (u - .5), lerp(.005, arch(abs(u * 2 - 1)), v), side * .099)),
        sheet(1, 1, (u, v) => V(side * .146, lerp(.005, arch(1), v), .198 * (u - .5))),
      ], C('#e6cfa8'));
    }
    // Шёлковая закладка лежит строго в ложбинке корешка и изящно свисает за нижний обрез страниц!
    kit.add('cloth', tube([
      [.001, .007, -.094],
      [.003, .007,  .000],
      [.008, .007,  .096],
      [.022, .0035, .140],
    ], .0030, 5, { steps: 8 }), C('#943742'));
  });
}

/**
 * Полная сборка резной деревянной кровати детской, 3 мягких подушек и 3 старинных игрушек на одеяле.
 * Совместима с хуком onPart(name, fn) для экспорта в Blender и веб-инспектора!
 */
export function buildNurseryBed(kit, onPart = null) {
  const [x, y0, z] = BED_AT;
  const ry = BED_RY;
  const part = (name, fn) => (onPart ? onPart(name, fn) : fn(kit));

  // Регистрируем габарит в карте мебели (для обхода и мягкой тени floorAO)
  occupy(x, z, .98, 1.80, { ry, y0: .22, y1: .62 });

  const W = .90, L = 1.72;

  // ── 1. Резная деревянная кровать + матрас + пуховое одеяло + плед Зорвед ──
  part('Bed', k => k.at([x, y0, z], ry, () => {
    // 4 точёные резные угловые стойки с латунными башмачками и деревянными навершиями
    for (const s of [-1, 1]) {
      bedPost(k, s * W / 2, -L / 2, 1.06); // высокое изголовье
      bedPost(k, s * W / 2,  L / 2,  .74); // изящное изножье
    }

    // Резное изголовье (local_z = -L/2)
    {
      const zz = -L / 2;
      // Нижняя и верхняя горизонтальные обвязки
      k.add('wood_bed', [
        bar(W - .04, .086, .040, [0, .338, zz], [0, 0, 0], .004),
        bar(W - .04, .054, .040, [0, .815, zz], [0, 0, 0], .004),
      ], WOOD_MAIN);
      carvedArch(k, zz, .845, .335, .034, .012);
      // Центральный резной медальон-розетка в арке изголовья
      carvedMedallion(k, 0, 1.011, zz);
      // Центральная филёнчатая панель изголовья (с обеих сторон, чтобы красиво смотрелась и сзади!)
      k.add('wood_bed', bar(.50, .43, .022, [0, .595, zz], [0, 0, 0], .002), WOOD_PANEL);
      bedPanel(k, .48, .40, .595, zz, .75);
      // Вертикальные бруски по бокам филёнки + по 2 точёные балясины в ажурных просветах
      for (const s of [-1, 1]) {
        k.add('wood_bed', bar(.038, .44, .036, [s * .255, .595, zz], [0, 0, 0], .003), WOOD_MAIN);
        spindle(k, s * .328, zz, .375, .795);
        spindle(k, s * .386, zz, .375, .795);
      }
    }

    // Резное изножье (local_z = +L/2)
    {
      const zz = L / 2;
      k.add('wood_bed', [
        bar(W - .04, .078, .038, [0, .332, zz], [0, 0, 0], .004),
        bar(W - .04, .048, .038, [0, .668, zz], [0, 0, 0], .004),
      ], WOOD_MAIN);
      carvedArch(k, zz, .692, .148, .032, .010);
      // Центральная филёнка изножья
      k.add('wood_bed', bar(.52, .30, .022, [0, .515, zz], [0, 0, 0], .002), WOOD_PANEL);
      bedPanel(k, .50, .28, .515, zz, .68);
      for (const s of [-1, 1]) {
        k.add('wood_bed', bar(.034, .30, .034, [s * .265, .515, zz], [0, 0, 0], .003), WOOD_MAIN);
        spindle(k, s * .334, zz, .365, .648);
        spindle(k, s * .390, zz, .365, .648);
      }
    }

    // Фигурные боковые деревянные царги (с плавным вырезом-аркой по нижнему краю) + деревянное основание под матрас
    const railPts = [[-L / 2 + .02, .392], [L / 2 - .02, .392]];
    for (let i = 14; i >= 0; i--) {
      const t = i / 14;
      const rz = lerp(-L / 2 + .02, L / 2 - .02, t);
      const archLift = .034 * Math.sin(t * PI);
      railPts.push([rz, .258 + archLift]);
    }
    const sideRailGeo = sawnPts(railPts, .034);
    for (const s of [-1, 1]) {
      k.add('wood_bed', put(sideRailGeo.clone(), [s * (W / 2 - .004), 0, 0], [0, PI / 2, 0]), WOOD_MAIN);
      // Верхний тонкий валик-калёвка вдоль боковой царги
      k.add('wood_bed', bar(.038, .018, L - .04, [s * (W / 2 - .004), .398, 0], [0, 0, 0], .004), WOOD_CARVE);
    }
    // Сплошное деревянное днище-царга под матрасом (чтобы снизу кровать была полностью цельной!)
    k.add('wood_bed', bar(W - .06, .024, L - .06, [0, .318, 0], [0, 0, 0], .002), WOOD_PANEL);

    bottomSheet(k);
    duvet(k);
    woolThrow(k);
  }));

  part('Pillows', k => k.at([x, y0, z], ry, () => {
    downPillow(k, V(.009, .704, -.703), [1.085, -.047, -.05], {
      w: .665, d: .445, loft: .127, lace: .045, color: '#fff9ee', seed: .45, nx: 30, nz: 20, back: true,
    });
    downPillow(k, V(-.162, .640, -.412), [.801, .145, -.105], {
      w: .405, d: .35, loft: .107, lace: .037, color: '#91b0b0', seed: 2.4, nx: 30, nz: 22, embroidered: true,
    });
    downPillow(k, V(.218, .622, -.384), [.703, -.26, .15], {
      w: .302, d: .296, loft: .096, lace: .033, color: '#d49e93', seed: 4.6, nx: 26, nz: 20,
    });
  }));

  part('Bed_Toys', k => k.at([x, y0, z], ry, () => {
    placeToy(k, bear, antiqueTeddyBear);
    placeToy(k, bunny, linenBunny);
    placeToy(k, book, fairyTaleBook);
  }));
}
