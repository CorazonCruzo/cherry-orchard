// Дореволюционная резная деревянная детская кровать конца XIX века (в духе Абрамцева / Поленова / Мелихова),
// пухлые подушки без центрального полюсного залома, натуральный текстиль в цветовой триаде Матюшина (Зорвед, IV тетрадь)
// и тёплые игрушки эпохи на кровати: антикварный плюшевый мишка 1900-х, льняной зайчик и раскрытая книга сказок.
import * as THREE from 'three';
import { smooth } from '../core/util.js';
import { occupy } from './plan.js';
import { Kit, C, bar, fielded, clamp, onSheet, lathe, put, tube, sheet, sawn, V, TAU, lerp } from './kit.js';
import { AT } from './textures.js';

const PI = Math.PI;
const LACE = C('#fff7e9', 1.09);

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

// Наволочку кроим от центра к шву. В каждом полотнище одна общая вершина
// в середине, у шва оба полотнища сходятся на одном округлом контуре.
function downPillow(k, center, angles, {
  w, d, loft, lace, color, seed, segments, rings, back = false, embroidered = false,
}) {
  const rotation = new THREE.Euler(...angles, 'YXZ');
  function place(p, sag = 0) {
    p.applyEuler(rotation).add(center);
    p.y -= sag;
    // Между думочками ткань поджата по косой, в том числе сам подзор.
    if (!back) {
      const side = embroidered ? 1 : -1;
      const joint = .021 + .31 * (p.z + .407) + .12 * (p.y - .695);
      const room = side * (joint - p.x);
      if (room < .032) p.x = joint - side * .032 * exp((room - .032) / .032);
    }
    // Опора приходится на распластанное донышко. Пух расходится в стороны.
    const base = bear.press(p.x, p.z, sheetHeight(p.x, p.z));
    if (p.y < base + .031) {
      p.x += (p.x - center.x) * .102 * smooth(.031, -.043, p.y - base);
      p.y = base - .003 + .034 * exp((p.y - base - .031) / .034);
    }
    // Изголовье и большая подушка сминают дальнюю сторону наволочек.
    const limit = back ? -.830 : -.545 - .31 * (p.y - .72) - .041 * (p.x / .37) ** 2 + .008 * smooth(0, .094, p.x);
    if (p.z < limit + .04) p.z = limit + .04 * exp((p.z - limit - .04) / .04);
    return p;
  }

  // Прямые участки у шва чуть полнее, чем у эллипса. К середине
  // эта прибавка исчезает, оставляя единую плавную кривизну купола.
  const outline = Array.from({ length: segments }, (_, i) => {
    const a = TAU * i / segments, u = cos(a), v = sin(a);
    const power = back ? 4.75 : 4.3;
    const ease = (abs(u) ** power + abs(v) ** power) ** (-1 / power) - 1;
    return { a, u, v, ease };
  });
  // Часть наполнителя уходит от самых уголков. У пары защипов
  // с каждой стороны есть короткая впадина и мягкое поднятое плечо.
  function pleat(i, r) {
    const { a } = outline[i];
    const drift = seed + .46 * sin(3 * a - seed) + (1 - r) * (1.2 + 2.6 * cos(5 * a));
    const reach = .82 + .096 * cos(5 * a + seed);
    const line = sin((back ? 6 : 5) * a + drift);
    const height = bell((r - reach) / .226) * smooth(.29, .63, r);
    return height * (bell(line / .36) - .34 * bell((line - .61) / .35));
  }
  function point(i, r, height) {
    const { a, u, v, ease } = outline[i];
    const ear = bell(cos(2 * a) / .42) * r ** 6;
    const radius = r * (1 + r * r * ease + .054 * ear);
    const x = radius * u, z = radius * v;
    const hollow = Math.hypot((x + .07 - .14 * sin(seed) - .13 * z) / .4, (z + .17) / .44);
    const slope = .096 * z + .065 * sin(3.5 * x + seed) * cos(4 * z - seed);
    const roll = (back ? .22 : .088) * bell((hollow - 1.38) / .56);
    const swell = 1 + slope + (height > 0 ? roll - (back ? .41 : .17) * bell(hollow) : -.09);
    const wave = .46 * sin(3 * a + seed) + .36 * cos(6 * a + seed) + .18 * sin(10 * a - seed);
    const dart = pleat(i, r) * (1 - .62 * smooth(.94, 1, r));
    const tuck = 1 + .036 * wave * r ** 3 - .019 * dart - .018 * bell(height / .142);
    const tip = ear * (.15 * sin(3 * a + seed) - .046);
    return V(
      w * .5 * (x * tuck + .035 * z * z * sin(seed)),
      loft * (height * (swell - .173 * dart - .34 * ear) + .184 * r ** 3 * wave
        - .02 * dart + .079 * smooth(.55, .95, z) + tip),
      d * .5 * (z * tuck + .045 * x * x * cos(seed)),
    );
  }

  const rim = outline.map((_, i) => point(i, 1, 0));
  for (const face of [1, -1]) {
    const pos = [], tex = [], index = [];
    const rows = face > 0 ? rings : 7; // тыльное полотно примято у изголовья
    function vertex(p, t = 0) {
      // Разворачиваем высоту бортика, чтобы нить у шва не растянулась.
      const arc = 1 + .24 * (t * 2 / PI) ** 4;
      tex.push(p.x * arc, p.z * arc);
      pos.push(...place(p).toArray());
    }
    vertex(point(0, 0, face));
    for (let row = 1; row <= rows; row++) {
      const t = PI * .5 * row / rows;
      const first = 1 + (row - 1) * segments;
      for (let i = 0; i < segments; i++) {
        vertex(row === rows ? rim[i].clone() : point(i, sin(t), face * cos(t)), t);
        const a = first + i, b = first + (i + 1) % segments;
        if (row === 1) index.push(0, b, a);
        else index.push(a - segments, b, a, a - segments, b - segments, b);
      }
    }
    if (face < 0) index.reverse();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    shaded(g, C(color), (i, p) => {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.ceil(i / segments) / rows;
      const dart = i === 0 ? 0 : pleat((i - 1) % segments, sin(r * PI * .5));
      const edge = smooth(.46, 1, r);
      const contact = back
        ? .45 * bell((abs(x) - .15) / .15) * bell((y - .72) / .131)
        : .22 * smooth(-.365, -.539, z) + .17 * bell((x - .02) / .056);
      const base = .49 * smooth(.701, .569, y);
      const light = .215 * g.attributes.normal.getY(i) - .085 * g.attributes.normal.getX(i);
      return Math.max(.224, 1.102 + light - .249 * dart - .273 * edge - base - contact - (face < 0 ? .14 : 0));
    });
    k.add(embroidered && face > 0 ? 'cloth_sprig' : 'cloth_bed', g);
  }

  // Подзор пришит по касательной к волнистому шву. К свободному краю
  // кружево загибается вперёд, опадая собственным весом.
  const normal = rim.map((_, i) => {
    const t = rim[(i + 2) % segments].clone().sub(rim[(i + segments - 2) % segments]);
    return V(t.z, 0, -t.x).normalize();
  });
  rim.push(rim[0]);
  const seam = rim.map(p => place(p.clone()));
  const dist = [0];
  for (let i = 1; i <= segments; i++) dist.push(dist[i - 1] + seam[i - 1].distanceTo(seam[i]));
  const repeats = Math.round(dist[segments] / (5.1 * lace));
  const ribbon = (a, b, rows) => sheet(segments, rows, (s, t, i) => {
    const len = lerp(a, b, t), r = len / (lace + .007);
    const n = normal[i % segments];
    const curl = .32 * sin(TAU * 10 * s + seed + .59 * n.x)
      + .21 * cos(TAU * 7 * s) - .31 * n.z + .12 * sin(TAU * 14 * s + 2 * r);
    const p = rim[i].clone().addScaledVector(n, len * (1 - .041 * r));
    p.y += len * r * (.41 + curl);
    p.z += len * r * .132;
    return place(p, .012 * r * r);
  }, { uv: (s, t) => {
    const length = dist[Math.round(s * segments)];
    return a === 0 ? [length, t * b] : [length / dist[segments] * repeats, 1 - t];
  } });
  k.add('cloth_bed', tube(seam, .0036, 5, { closed: true, uvScale: [.021, 1] }), C(back ? '#cfb997' : '#eddbbb'));
  k.add('cloth_bed', ribbon(0, .007, 1), C('#fbf5e9'));
  k.add('pillowLace', ribbon(.007, .007 + lace, 3), LACE);
}

// Положение опоры и отпечаток веса. Внутри контура ткань расправлена в
// плоскость, снаружи переходит в свободные складки. Отдельно учитываем
// лапы мишки и узкую ленту закладки, выходящую за край обложки.
function support(x, z, y, yaw, halfW, back, front, margin = .034) {
  const c = cos(yaw), s = sin(yaw);
  const local = (px, pz) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c];
  function distance(px, pz) {
    const [u, v] = local(px, pz);
    const a = abs(u) - halfW, b = Math.max(v - front, -v - back);
    return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b));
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

const bear = support(-.122, -.179, .593, -.78, .105, .072, .18);
const bunny = support(.191, .178, .690, 1.85, .070, .092, .142, .023);
const book = support(-.062, .56, .713, -.26, .154, .106, .141, .043);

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

// Купол перины продолжается вниз за царгу. Задняя половина примята
// горкой подушек, передняя держит мишку в неглубокой ложбинке.
function sheetHeight(x, z) {
  const crown = .049 * bell((x + .036) / .373);
  const rise = .040 * smooth(-.51, -.12, z);
  const turn = .016 * sin(11 * z + 4 * x) + .010 * cos(16 * x - 4 * z);
  const tuck = .028 * smooth(.66, .838, abs(z)) + .059 * smooth(-.095, .036, z - foldZ(x));
  const dimple = .036 * bell((z + .47 + .06 * x) / .21) * bell(x / .34);
  const cheek = .018 * bell((x + .341) / .091) * bell((z + .348) / .46);
  const pillow = .044 * bell((x + .191) / .171) * bell((z + .316) / .163);
  const pinch = .019 * bell((x + .326 - .11 * sin(6 * z)) / .045) * bell((z + .4) / .28)
    + .014 * bell((z + .17 + .17 * sin(x * 9)) / .04);
  return .565 + crown + rise + turn - tuck - dimple - pillow + cheek - pinch;
}

function bottomSheet(k) {
  k.add('cloth_bed', bar(.836, .136, 1.648, [0, .398, 0], [0, 0, 0], .03), C('#d4c4ac'));
  const nx = 44, nz = 38;
  const g = sheet(nx, nz, (u, v) => {
    const s = lerp(-.69, .575, u);
    // За отворотом достаточно нескольких широких полос до изножья.
    const z = v <= .87 ? lerp(-.827, .2, v / .87) : lerp(.2, .817, (v - .87) / .13);
    const near = s < 0, radius = near ? .179 : .108;
    const a = clamp((abs(s) - .304) / (PI * .5 * radius)) * PI / 2;
    const drop = Math.max(0, abs(s) - .304 - PI * .5 * radius);
    const crease = z + .065 * sin(4 * s + .2) + .14 * drop;
    const gather = .012 * sin(13 * z - .27) + .006 * sin(26 * z + 1.4)
      - .018 * bell((crease + .49) / .039) - .013 * bell((crease + .28) / .042)
      + .010 * bell((crease + .35) / .074);
    const cheek = .012 * sin(2 * a) ** 2 * smooth(.09, -.119, z);
    const pinch = bell((z + .64 - .17 * (s + .5)) / .045) + .82 * bell((z + .131 + .39 * (s + .5)) / .039);
    // Защип расправляется на деревянном валике царги (его край на x = −.465).
    const width = Math.max(near ? .170 : 0, radius + gather + cheek - .015 * pinch);
    const x = Math.sign(s) * (Math.min(.304, abs(s)) + sin(a) * width);
    const side = .451 + gather - drop * (.92 + .092 * sin(10 * z));
    const y = lerp(side, sheetHeight(x, z), cos(a)) - .012 * pinch * sin(2 * a);
    return V(x, bear.press(x, z, y), z);
  }, { uv: (u, v) => [1.265 * u, 1.18 * v] });
  shaded(g, C('#fff9ee'), (i, p) => {
    const x = p.getX(i), z = p.getZ(i);
    const [u, v] = bear.local(x, z);
    const shadow = .98 * bell(u / .111) * bell(v / .103)
      + .88 * bell((abs(u) - .079) / .041) * bell((v - .147) / .073);
    const pillows = .83 * bell((abs(x) - .168) / .195) * bell((z + .389) / .15)
      + .69 * bell(x / .356) * bell((z + .628) / .109);
    const under = .45 * smooth(-.154, -.038, z - foldZ(x));
    const side = smooth(.305, .466, abs(x));
    const folds = side * (.139 * sin(13 * z - .27) + .071 * sin(26 * z + 1.4)
      - .23 * bell((z + .45) / .052) - .17 * bell((z + .24) / .047));
    const light = .165 * g.attributes.normal.getY(i) + folds;
    return Math.max(.134, .975 + light - shadow - pillows - under - .143 * smooth(.531, .37, p.getY(i)));
  });
  const hem = sheet(nz, 2, (s, t, i) => {
    const p = V().fromBufferAttribute(g.attributes.position, (nx + 1) * i);
    return p.add(V(-(.006 + .005 * sin(39 * p.z)) * t, -(.048 + .004 * cos(p.z * 38)) * t, 0));
  }, { uv: (s, t) => [5.1 * s, 1 - t] });
  k.add('cloth_bed', g);
  k.add('pillowLace', hem, LACE);
}

// s — расстояние по ткани поперёк кровати. У изголовья ближайший
// угол откинут сильнее, к стене одеяло доходит почти до подушек.
function foldZ(s) {
  return .116 - .276 * smooth(-.154, .209, s) - .245 * smooth(-.238, -.602, s)
    + .026 * bell((s + .218) / .115) + .013 * sin(13 * s + .72);
}

function throwStart(s) {
  return .329 + .06 * smooth(-.118, .21, s) + .032 * bell((s + .19) / .133)
    - .106 * smooth(-.306, -.82, s) + .013 * sin(9 * s + .55) + .008 * cos(14 * s - .67);
}

// Те же четыре ромба на 58 см, что и на карте мателассе.
// Сетка даёт только высоту пуховых карманов, стежки оставлены карте.
function quilting(s, z) {
  const k = PI * 4 / .58;
  return Math.sqrt(abs(sin(k * (s + z)) * sin(k * (s - z))));
}

// Нормаль к плавной дуге плеча определяет направление толщины ткани.
// За перегибом и одеяло, и шаль падают под собственным весом.
function drape(s, z, extra = 0, layer = 'quilt') {
  const near = s < 0, r = near ? .196 : .139;
  const a = clamp((abs(s) - .304) / (r * PI * .5)) * PI / 2;
  const drop = Math.max(0, abs(s) - .304 - r * PI * .5);
  const shoulder = cos(a);
  const crown = .038 * bell((s + .067) / .346);
  const billow = .012 * sin(9 * s + 7 * z) + .008 * sin(13 * z - 5 * s)
    + .015 * bell((s + .292 + .043 * sin(z * 8)) / .098);
  const q = layer === 'quilt'
    ? .014 * (quilting(s, z) - .48) * smooth(.057, -.024, z - throwStart(s)) : 0;
  const edge = .039 * smooth(.126, 0, z - foldZ(s)) + .054 * smooth(.705, .833, z);
  const fall = .009 * sin(10 * z + .38) + .005 * cos(19 * z - .19);
  const x = Math.sign(s) * (Math.min(.304, abs(s)) + sin(a) * (r + fall + .48 * q));
  let y = lerp(.508 + fall, .672 + crown + billow + q - edge, shoulder)
    - drop * (.94 + .053 * sin(z * 10 + .7));
  // Под книгой между переплётом и одеялом остаётся слой шерсти.
  if (layer !== 'roll') {
    y = book.press(x, z, y) - .018 * smooth(.125, .049, book.distance(x, z));
    y = bunny.press(x, z, y);
  }
  return V(x + Math.sign(s) * sin(a) * extra, y + shoulder * extra, z);
}

function duvet(k) {
  const nx = 60, nz = 38;
  const width = u => lerp(-.833, .584, u);
  const coords = (u, v) => {
    const s = width(u);
    // Под пледом оставляем более редкую сетку.
    return [s, lerp(foldZ(s), .819, v * (.73 + .27 * v))];
  };
  const g = sheet(nx, nz, (u, v) => drape(...coords(u, v)), { uv: coords });
  shaded(g, C('#fff4de'), (i, p, uv) => {
    const s = uv.getX(i), z = uv.getY(i);
    const [u, v] = bunny.local(p.getX(i), z);
    const shadow = .73 * bell(u / .063) * bell(v / .097)
      + .3 * bell(u / .058) * bell((v + .065) / .045)
      + .28 * bell((abs(u) - .035) / .043) * bell((v - .103) / .039);
    const turned = .55 * smooth(.21, .112, z - foldZ(s));
    const throwShade = .56 * smooth(-.08, -.012, z - throwStart(s));
    const light = .102 * g.attributes.normal.getY(i) - .096 * smooth(.46, .31, p.getY(i));
    return Math.max(.248, .952 + light + .132 * quilting(s, z) - shadow - turned - throwShade);
  });

  const border = sheet(nz, 4, (u, v, i) => {
    const p = V().fromBufferAttribute(g.attributes.position, i * (nx + 1));
    return p.add(V(.010 * (1 - cos(PI * v)), -.016 * sin(PI * v), 0));
  }, { uv: (u, v) => [u, .08 * v] });
  const end = sheet(nx, 4, (u, v, i) => {
    const p = V().fromBufferAttribute(g.attributes.position, nz * (nx + 1) + i);
    const drop = p.x > 0 ? smooth(.50, .375, p.x) : smooth(.52, .40, -p.x);
    const corner = p.x > 0 ? -.052 * smooth(.35, .432, p.x) : .021 * (1 - drop);
    return p.add(V(corner * v,
      -.181 * v * drop, .012 * sin(PI * v) - .036 * v * v));
  }, { uv: (u, v) => [width(u), .16 * v] });
  k.add('cloth_quilt', g);
  k.add('cloth_bed', [border, end], C('#e7d7be'));

  // Полукруглый сгиб переходит в отворот, его лёгкий край опускается
  // на стёжку. Только у самой царги толщина пухового валика уменьшается.
  function turn(s, t) {
    const a = Math.min(1, t / .5) * PI;
    const v = Math.max(0, 2 * t - 1);
    const corner = bell((s + .319) / .112);
    const side = smooth(.35, .632, abs(s));
    const wave = .009 * sin(s * 20 + .13) + .006 * sin(s * 11 - .24);
    const gather = bell((s + .483 - .082 * t) / .043) + .78 * bell((s + .135 + .076 * t) / .038)
      + .7 * bell((s - .187 + .052 * t) / .047);
    const radius = .077 + .015 * corner + wave - .039 * side - .017 * gather;
    const start = foldZ(s);
    const spread = .114 + wave + .009 * sin(s * 28) + .014 * corner - .009 * gather;
    const z = start - radius * sin(a) + v * spread;
    const p = drape(s, start, .009 - radius * cos(a), 'roll');
    p.z = z;
    if (v === 0) return p;
    const lap = .025 * bell((v - .32) / .42) + .014 * corner + .007 * sin(30 * s - v * 3);
    const lift = .011 + (.018 + lap - .018 * gather) * smooth(1.56, .63, v)
      + .005 * sin(46 * s + v) * smooth(1, 1.56, v);
    return p.lerp(drape(s, z, lift, 'lap'), smooth(0, .93, v));
  }
  const strip = (a, b, rows, bin, color, repeats = 1) => {
    const g = sheet(76, rows, (u, v) => turn(width(u), lerp(a, b, v)), {
      uv: (u, v) => bin === 'pillowLace' ? [repeats * u, 1 - v] : [width(u), .43 * lerp(a, b, v)],
    });
    shaded(g, C(color), (i, p, uv) => {
      if (bin === 'pillowLace') return 1.08 + .062 * g.attributes.normal.getY(i);
      const t = uv.getY(i) / .43;
      const s = uv.getX(i), fall = smooth(-.31, -.8, s);
      const crease = .25 * bell((s + .483 - .082 * t) / .046) + .175 * bell((s + .135 + .076 * t) / .039)
        + .14 * bell((s - .187 + .052 * t) / .054);
      return .46 + .66 * smooth(.05, .5, t) - .11 * smooth(.8, 1, t)
        + .11 * g.attributes.normal.getY(i) - crease - .185 * fall;
    });
    k.add(bin, g);
  };
  strip(0, .92, 17, 'cloth_bed', '#fffaf1');
  strip(.92, .934, 1, 'cloth_bed', '#829f9d');
  strip(.934, .966, 1, 'cloth_bed', '#fffbee');
  strip(.966, .972, 1, 'cloth_bed', '#b67d73');
  strip(.972, 1, 1, 'cloth_bed', '#fff9ed');
  strip(1, 1.24, 3, 'pillowLace', '#fff7e9', 5.6);
}

// Один непрерывный лист. Первые шесть рядов огибают сгиб, последние
// три подворачиваются у изножья. На свесе складки расходятся веером.
function woolThrow(k) {
  const nx = 58, nz = 40, foldRows = 6, hemRows = 3;
  const flatRows = nz - foldRows - hemRows;
  function point(u, v) {
    const row = v * nz;
    const a = PI * Math.min(1, row / foldRows);
    const t = clamp((row - foldRows) / flatRows);
    const b = PI * clamp(1 + (row - nz) / hemRows);
    const hem = -.91 + .055 * t - .019 * sin(t * 6 + .42) + .009 * sin(t * 13);
    const s = lerp(hem, .514 - .02 * sin(5 * t), u);
    const fall = smooth(-.27, -.666, s);
    const puff = .5 + .5 * sin(12 * s + .9);
    const radius = .022 + .009 * puff + .008 * fall;
    const start = throwStart(s);
    const end = .782 + .016 * sin(7 * s - .46) + .012 * fall;
    const z = lerp(start, end, t) - radius * sin(a) + .016 * sin(b);
    const bias = t + .078 * sin(6 * s + .5) + .037 * sin(11 * s + 1.2) - .082 * fall;
    const crest = .039 * bell((bias - .29) / .141) + .028 * bell((bias - .79) / .15)
      - .009 * bell((bias - .51) / .086);
    const roll = radius * (1 - cos(a)) * bell(t / .214);
    const layers = .012 + .012 * sin(a * .5) * (.5 + .5 * cos(b));
    const lift = layers + roll + crest * (.51 + .74 * fall) * sin(a * .5) + fall * .01 * t;
    const p = drape(s, z, lift, 'wool');
    // Под книгой плоскость опоры общая для всей обложки. На подвороте
    // сохраняем зазор между двумя слоями, даже если они рядом с углом книги.
    p.y = book.press(p.x, z, p.y) - .014 * (sin(b / 2) ** 2 + cos(a / 2) ** 2) * (1 - fall);
    return p;
  }
  const g = sheet(nx, nz, point, { uv: (u, v) => [2.55 * u + .02, v] });
  shaded(g, C('#fffaf1'), (i, p, uv) => {
    const v = uv.getY(i), u = i % (nx + 1) / nx;
    const fall = smooth(.46, .168, u);
    const shadow = .74 * smooth(.051, -.006, book.distance(p.getX(i), p.getZ(i)));
    const folds = .088 * bell((v - .26) / .12) - .21 * bell((v - .49) / .121)
      + .13 * bell((v - .75) / .136) - .119 * bell((v - .873) / .072);
    const hem = .46 * smooth(.128, 0, v) + .49 * smooth(.917, 1, v)
      + .16 * smooth(.043, 0, u) + .17 * smooth(.96, 1, u);
    const light = .16 * g.attributes.normal.getY(i) - .059 * fall;
    return Math.max(.19, .96 + light + folds * (.56 + .61 * fall) - shadow - hem);
  });
  k.add('bedThrow', g);

  // Мягкие торцы двойного слоя и тёмная ложбинка между ними.
  for (const edge of [0, 1]) {
    const lip = sheet(nz, 6, (v, t) => {
      const p = point(edge, v);
      const curve = .006 * sin(t * TAU) ** 2 - .004 * bell((t - .5) / .12);
      return p.add(V((edge ? 1 : -1) * (curve - .013 * t), -.027 * t, 0));
    }, { uv: (v, t) => [.02 + 2.55 * edge + (edge ? 1 : -1) * .048 * t, v] });
    shaded(lip, C('#ffe8cb'), i => {
      const t = Math.floor(i / (nz + 1)) / 6;
      return .94 - .44 * bell((t - .5) / .126) - .29 * t;
    });
    k.add('bedThrow', lip);
  }

  // Узел, перехват и пышный веер свободных концов из меланжевой пряжи.
  const tassels = [C('#e8d7b9'), C('#c59a7d'), C('#efe2ca'), C('#92aaa0')];
  for (let i = 0; i < 34; i++) {
    const v = .125 + .815 * (i + .5) / 34;
    const row = Math.floor(v * nz);
    const p = point(0, row / nz).lerp(point(0, (row + 1) / nz), v * nz - row);
    p.y -= .009;
    const len = .056 + .009 * sin(i * 2.13) + .006 * cos(i * .71);
    const bend = .009 * sin(2.16 * i) + .004 * sin(.68 * i);
    const knot = p.clone().add(V(-.004, -.014, bend * .18));
    const yarn = tassels[i % 4];
    const tie = tube([p, p.clone().add(V(-.004, -.007, 0)), knot],
      t => t === .5 ? .006 : .0036, 5, { caps: false, uvScale: [.031, 1] });
    k.add('cloth_bed', tie, yarn);
    for (const dir of [-1, 1]) {
      const tip = knot.clone().add(V(-.004 * dir, .014 - len + .005 * dir * cos(i), bend + .0048 * dir));
      const bow = knot.clone().lerp(tip, .58).add(V(-.004, 0, .002 * sin(i + dir)));
      const strand = tube([knot, bow, tip], t => .0033 + .0016 * sin(t * PI),
        4, { uvScale: [.026, 1], flat: .82 });
      shaded(strand, dir < 0 ? yarn : tassels[(i + 3) % 4], (j, p, uv) =>
        .55 + .4 * smooth(0, .025, uv.getY(j)) + .13 * sin(uv.getX(j) * 241));
      k.add('cloth_bed', strand);
    }
  }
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
    downPillow(k, V(.009, .729, -.693), [1.141, -.035, -.053], {
      w: .752, d: .439, loft: .164, lace: .047, color: '#fff9ee', seed: .45, segments: 88, rings: 14, back: true,
    });
    downPillow(k, V(-.161, .683, -.424), [.798, -.109, -.125], {
      w: .418, d: .355, loft: .134, lace: .041, color: '#91b0b0', seed: 2.4, segments: 76, rings: 14, embroidered: true,
    });
    downPillow(k, V(.202, .713, -.453), [.948, -.24, .351], {
      w: .367, d: .394, loft: .137, lace: .039, color: '#d49e93', seed: 4.6, segments: 76, rings: 14,
    });
  }));

  part('Bed_Toys', k => k.at([x, y0, z], ry, () => {
    placeToy(k, bear, antiqueTeddyBear);
    placeToy(k, bunny, linenBunny);
    placeToy(k, book, fairyTaleBook);
  }));
}
