// Дореволюционная резная деревянная детская кровать конца XIX века (в духе Абрамцева / Поленова / Мелихова),
// пухлые подушки без центрального полюсного залома, натуральный текстиль в цветовой триаде Матюшина (Зорвед, IV тетрадь)
// и тёплые игрушки эпохи на кровати: антикварный плюшевый мишка 1900-х, льняной зайчик и раскрытая книга сказок.
import * as THREE from 'three';
import { smooth } from '../core/util.js';
import { occupy } from './plan.js';
import { Kit, C, bar, fielded, clamp, onSheet, lathe, put, tube, sheet, sawn, V, TAU, lerp } from './kit.js';
import { AT } from './textures.js';
import { withBedMaterials } from './bed-materials.js';

const PI = Math.PI;
const LACE = C('#fff7e9', 1.09);

// После поворота на PI сторона комнаты — это −X, изголовье — −Z.
// Границы по плинтусам в локальных координатах: x < .540 и z > −.940.
export const BED_AT = [-6.80, 0, 5.60];
export const BED_RY = PI;

// Тёплый срез, чуть темнее в пазах. Воск высветляет выступы резьбы.
const WOOD_MAIN  = C('#bc976e');
const WOOD_PANEL = C('#a37c57');
const WOOD_CARVE = C('#caa77b');
const BRASS      = C('#edd09b');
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

// Кольцо содержит n+1 точек [x, y, z, u, v, цвет] либо один общий полюс.
// Края UV-развёртки оставляем раздельными, нормали по обе стороны усредняем.
function ringMesh(n, rows, section, { unit = 1, reverse = false } = {}) {
  const pos = [], uv = [], rgb = [], index = [], seams = [];
  let prev, pole;
  for (let j = 0; j < rows; j++) {
    const ring = section(j), cap = ring.length === 1;
    const first = pos.length / 3;
    for (const [x, y, z, u, v, tone] of ring) {
      pos.push(x * unit, y * unit, z * unit);
      uv.push(u * unit, v * unit);
      if (tone) rgb.push(...tone);
    }
    if (!cap) seams.push(first);
    if (j) for (let i = 0; i < n; i++) {
      const a = prev + i, b = first + i;
      if (!pole) index.push(a, a + 1, cap ? first : b);
      if (!cap) index.push(pole ? prev : a + 1, b + 1, b);
    }
    prev = first;
    pole = cap;
  }
  if (reverse) index.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (rgb.length) g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const normals = g.attributes.normal;
  for (const start of seams) {
    const q = V().fromBufferAttribute(normals, start).add(V().fromBufferAttribute(normals, start + n)).normalize();
    for (const k of [start, start + n]) normals.setXYZ(k, q.x, q.y, q.z);
  }
  return g;
}

function woodLathe(profile, n) {
  return ringMesh(n, profile.length, j => {
    const [r, y] = profile[j];
    return Array.from({ length: r ? n + 1 : 1 }, (_, i) => {
      const a = i * TAU / n;
      return [r * sin(a), y, r * cos(a), 0, 0];
    });
  });
}

// На веретене волокна идут вдоль оси. Поперёк проецируем срез на
// цилиндр по хорде, чтобы не разрезать рисунок на видимой стороне.
function turned(k, x, y, z, profile, seg, tone = WOOD_MAIN) {
  const g = woodLathe(profile, seg);
  const phase = x * 1.7 + z * .73;
  shaded(g, tone, (i, p, uv) => {
    const [, , depth = 1] = profile[Math.floor(i / (seg + 1))];
    uv.setXY(i, p.getY(i) + y + phase, phase + p.getX(i) * .94 + p.getZ(i) * .34);
    return lerp(1, depth, .76);
  });
  k.add('wood_bed', put(g, [x, y, z]));
}

function bedPost(k, x, z, topY) {
  k.add('metal', put(lathe([
    [.013, 0], [.016, .010], [.018, .026], [.016, .035],
  ], 12), [x, 0, z]), BRASS);

  turned(k, x, 0, z, [
    [.0165, .030, .55], [.015, .055], [.024, .115, 1.14], [.028, .175],
    [.022, .225, .62], [.026, .238, 1.3], [.025, .248, .58],
  ], 14);
  k.add('wood_bed', bar(.054, .172, .054, [x, .331, z], [0, 0, 0], .004), WOOD_MAIN);

  const h = topY - .415;
  turned(k, x, .415, z, [
    [.025, 0, .7], [.029, .016, 1.38], [.023, .029, .52], [.026, .035, 1.18],
    [.022, .042, .68], [.025, h * .45, 1.08], [.022, h - .084, .8],
    [.028, h - .073, 1.45], [.022, h - .065, .46], [.026, h - .061, 1.3],
    [.021, h - .053, .65], [.029, h - .03, 1.24], [.021, h - .009, .55],
    [.025, h - .003, 1.18], [.021, h + .003, .62],
  ], 16);
  // Оба конца обоймы утоплены в дерево. У стойки нет открытого торца.
  k.add('metal', put(lathe([
    [.020, -.002], [.025, .001], [.026, .006], [.022, .012], [.017, .015],
  ], 16), [x, topY, z]), BRASS);
  turned(k, x, topY, z, [
    [.018, .009, .6], [.029, .030], [.031, .036, 1.16], [.029, .040, .48],
    [.031, .046], [.029, .059, 1.15], [.024, .072], [.014, .086],
    [.006, .093], [0, .095],
  ], 16, WOOD_CARVE);
}

function spindle(kit, x, z, y0, y1) {
  const h = y1 - y0;
  turned(kit, x, y0, z, [
    [.010, 0, .55], [.011, h * .074, .81], [.013, h * .09, 1.34],
    [.009, h * .104, .48], [.008, h * .18, .76], [.013, h * .50, 1.1],
    [.008, h * .82, .76], [.009, h * .896, .48], [.013, h * .91, 1.34],
    [.011, h * .926, .81], [.010, h, .52],
  ], 10);
}

// Две половины шпона от одного среза, положенные в разворот.
// У калёвки сохраняем продольную развёртку frame(), затеняем паз.
function bedPanel(k, width, height, y, z, scale) {
  const [rim, bevel] = fielded(width, height, 0, y, 0, scale);
  const w = width - .15 * scale, h = height - .15 * scale;
  const panel = sheet(8, 4, (u, v) => V((.5 - u) * w, y + (v - .5) * h, .01 * scale), {
    uv: (u, v) => [.075 + abs(u - .5) * w, .328 + h * (v - .5) + .016 * abs(u - .5)],
  });
  shaded(panel, WOOD_MAIN, i => {
    const u = i % 9, v = Math.floor(i / 9);
    return u === 0 || u === 8 || v === 0 || v === 4 ? .75 : 1.08;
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
  // Лицевые стороны обращены к комнате у изножья и к подушкам у изголовья.
  const front = z + thickness / 2;
  for (let i = 0; i <= 32; i++) {
    const u = i / 16 - 1;
    const y = base + height * (cos(u * PI * .5) ** 1.45 + .14 * bell((abs(u) - .78) / .16));
    contour.push([u * .435, y]);
    crest.push([u * .432, y + .002, z]);
    inset.push([u * .406, y - .019, front]);
  }
  const board = sawnPts([...contour, [.435, base - .036], [-.435, base - .036]], thickness);
  k.add('wood_bed', put(board, [0, 0, z]), WOOD_MAIN);
  function bead(points, r, color) {
    const g = tube(points, r, r === radius ? 8 : 5);
    shaded(g, color, (i, p, uv) => {
      uv.setXY(i, uv.getY(i), .28 + p.getZ(i) - z);
      return .58 + .57 * smooth(-.6, .76, g.attributes.normal.getY(i));
    });
    k.add('wood_bed', g);
  }
  bead(crest, radius, WOOD_CARVE);
  bead(inset, .0042, WOOD_PANEL);
  bead(inset.map(([x, y]) => [x, y + .004, front + .002]), .003, WOOD_CARVE);
}

// Овальная розетка. Три профиля резца дают ободок, ложбинку и сердцевину.
// На лепестках сохраняется тот же срез древесины, что и на спинке.
function carvedMedallion(kit, x, y, z) {
  kit.at([x, y, z], 0, () => {
    function carving(g, light) {
      shaded(g, WOOD_CARVE, (i, p, uv) => {
        uv.setXY(i, x + p.getX(i), y + p.getY(i));
        return light(i, p) + .11 * g.attributes.normal.getY(i);
      });
      kit.add('wood_bed', g);
    }
    const profile = [
      [.067, .016, .57], [.065, .020, .9], [.062, .022, 1.26],
      [.059, .0215, 1.13], [.057, .018, .51], [.055, .0195, .94],
      [.053, .0181, .35], [.014, .0181, .54], [.012, .020, .66],
      [.010, .025, 1.11], [.006, .027, 1.26], [0, .026, .81],
    ];
    const rim = woodLathe(profile, 32).rotateX(PI / 2).scale(1.4, .84, 1);
    carving(rim, i => profile[Math.floor(i / 33)][2]);

    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const leaf = sheet(6, 7, (u, v) => {
        const t = 2 * u - 1, arch = sin(PI * v);
        const w = t * (.001 + .013 * arch ** .73 * (.74 + .55 * v));
        const r = .008 + v * .044 - .21 * w * t;
        // Две мягко скошенные грани сходятся у продольной бороздки.
        const depth = .0175 + (.010 - .0034 * bell(t / .17)) * arch ** .66 * (1 - t * t);
        return V(1.4 * (r * cos(a) - w * sin(a)), .84 * (r * sin(a) + w * cos(a)), depth);
      });
      carving(leaf, (j, p) => .48 + .72 * smooth(.0175, .025, p.getZ(j)) - (j % 7 === 3 ? .26 : 0));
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
const bunny = support(.191, .178, .690, 1.85, .085, .119, .150, .023);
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
          p.setY(i, height * smooth(.002, .011, height));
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
    // Бёдра лежат ближе к корпусу, к пяткам ноги слегка расходятся.
    const leg = abs(u) - .044 - .248 * v;
    const shadow = 1.07 * bell(u / .093) * bell((v + .008) / .085)
      + .88 * bell(leg / .04) * bell((v - .106) / .094)
      + .52 * bell(leg / .031) * bell((v - .155) / .03);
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
    const shadow = .91 * bell(u / .06) * bell((v - .018) / .092)
      + .4 * bell(u / .055) * bell((v + .064) / .047)
      + .73 * bell((abs(u + .006) - .045) / .026) * bell((v + .084) / .043)
      + .77 * bell((abs(u) - .052) / .031) * bell((v - .108) / .049);
    const turned = .55 * smooth(.21, .112, z - foldZ(s));
    const throwShade = .56 * smooth(-.08, -.012, z - throwStart(s));
    const light = .102 * g.attributes.normal.getY(i) - .096 * smooth(.46, .31, p.getY(i));
    return Math.max(.166, .952 + light + .132 * quilting(s, z) - shadow - turned - throwShade);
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
  // У шали единая кайма по периметру. С обеих сторон оставляем
  // запас на перегиб ткани и возвращаем рисунок на торец.
  const shawlU = u => .03 + .94 * u;
  const g = sheet(nx, nz, point, { uv: (u, v) => [shawlU(u), v] });
  shaded(g, C('#fffaf1'), (i, p, uv) => {
    const v = uv.getY(i), u = i % (nx + 1) / nx;
    const fall = smooth(.46, .168, u);
    const [bx, bz] = book.local(p.getX(i), p.getZ(i));
    const cover = Math.max(book.distance(p.getX(i), p.getZ(i)), bz - .106);
    const shadow = .74 * smooth(.047, -.006, cover)
      + .15 * bell((bx - .012) / .017) * bell((bz - .123) / .021);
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
    }, { uv: (v, t) => [shawlU(edge) + (edge ? 1 : -1) * .018 * t, v] });
    shaded(lip, C('#ffe8cb'), i => {
      const t = Math.floor(i / (nz + 1)) / 6;
      return .94 - .44 * bell((t - .5) / .126) - .29 * t;
    });
    k.add('bedThrow', lip);
  }

  // Узел, перехват и пышный веер свободных концов из меланжевой пряжи.
  const tassels = [C('#e4d5ba'), C('#d5b5a9'), C('#d9c2a2'), C('#b9c3bf')];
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

// Тедди. Мерки лекал и шаг стежков в миллиметрах, сетка и развёртка в метрах.
function antiqueTeddyBear(kit, p, rot) {
  const mm = (x, y, z) => [x / 1000, y / 1000, z / 1000];
  const thread = (points, r, col, n = 4) =>
    kit.add('cloth', tube(points.map(q => mm(...q)), r / 1000, n, { caps: false, uvScale: [TAU * r / 1000, 1] }), C(col));

  function shell(bin, count, rows, point, reverse = false) {
    const g = ringMesh(count, rows.length, j =>
      Array.from({ length: rows[j][0] ? count + 1 : 1 }, (_, i) =>
        point(rows[j], (i / count - .5) * TAU, j)), { unit: .001, reverse });
    kit.add(bin, g);
  }

  // Вытертый ворс пропускает светлую основу, особенно на переносице и кончиках лап.
  const pile = (k, worn = 0) => [k * (1 + .4 * worn), k * (1 + 1.02 * worn), k * (1 + 2.27 * worn)];
  function head() {
    // Поперечники головы от подбородка к темени. Сетка гуще у переносицы.
    // Полуширина, высота, глубина черепа, длина и ширина клина мордочки.
    shell('toy_mohair', 48, [
      [0,-52,0], [17,-50,16,7,16], [29,-46,27,14,22], [39,-41,34,23,24],
      [45,-36,39,28,25], [51,-30,43,31,26], [55,-24,47,31,26],
      [58,-18,49,31,26], [60,-12,51,30,25], [61,-6,52,28,24],
      [61,0,52,23,21], [60,5,52,17,19], [59,10,52,11,17],
      [58,15,51,7,16], [56,20,50,4,16], [53,26,48,2,16], [49,32,44],
      [43,38,39], [36,44,33], [26,49,25], [14,52,14], [0,53.5,0],
    ], ([r, y, depth, length = 0, width = 1], t) => {
      const a = t - .57 * sin(t), x = r * sin(a), d = abs(x);
      const front = smooth(.14, .83, cos(a));
      const muzzle = front * exp(-((d / width) ** 2.52));
      const socket = bell((d - 25) / 11) * bell((y - 7) / 9);
      const brow = bell((d - 25) / 15) * bell((y - 18 + .23 * (d - 25)) / 7);
      const cheek = bell((d - 34) / 14) * bell((y + 11) / 14);
      const seam = bell(x / 1.34) * smooth(-9, 4, y) * smooth(54, 50, y);
      const faded = bell((d - 3) / 3) * smooth(-7, 4, y);
      const z = cos(a) * (depth - 1.15 * seam + .46 * faded) + length * muzzle
        + front * (4.2 * cheek + 2.8 * brow - 4.6 * socket);
      const k = .95 + front * (.11 * brow + .09 * cheek - .65 * socket) - (.13 + .3 * front) * seam
        - .43 * smooth(-28, -54, y) + .04 * sin(4 * a + .12 * y);
      const worn = front * (1.19 * exp(-((d / 25) ** 3)) * bell((y + 17) / 20) + .47 * faded);
      // У темени обхват сходит на нет. Вдоль лба и клина сохраняем шаг ворса.
      const arc = 56 * Math.asin(y / (y < 0 ? 52 : 53.5));
      return [x, y, z, a * r, arc - .48 * length * muzzle, pile(k, worn)];
    });

    for (const s of [-1, 1]) {
      // От затылка к дну ушной раковины через толстый подвёрнутый край.
      kit.tilt(mm(48 * s, 39 + s, -5), [.04, -.23 * s, -.42 * s], () => {
        shell('toy_mohair', 20, [
          [0,-11,.76], [13,-9,.91], [20,-5,1], [22,0,1.02], [21,5,1.07],
          [18,8,1.1], [15,8,.97,.28], [13,5,.64,.67], [10,1,.54,.82], [0,-2,.67,.87],
        ], ([r, z, k, w], a) => {
          const y = r * cos(a), x = r * sin(a) * (.96 + .005 * y);
          const pinch = bell(x / 6) * smooth(0, -14, y);
          return [x, y, z + 2.4 * pinch, x * 1.19, y * 1.18, pile(k - .23 * pinch, w)];
        }, true);
      });

      // Оправа, янтарный край стекла и угольно-чёрная сердцевина в одном профиле.
      kit.tilt(mm(25 * s, 7, 43.5), [-.093, .39 * s, 0], () => {
        shell('china', 16, [
          [0,-4,'#241409'], [7.1,-2,'#422314'], [7.4,.5,'#27140a'], [6.7,3.4,'#723913'],
          [5.55,4.7,'#a9682d'], [4.9,5.2,'#30190f'], [4.55,5.5,'#140d0a'], [0,6.6,'#0b0908'],
        ], ([r, z, color], a) => [r * sin(a), r * cos(a), z, a * 7, z,
          C(color).map(v => v * (1 - .68 * cos(a)))], true);
        kit.add('china', put(new THREE.SphereGeometry(.00118, 8, 4), mm(-2.4, 2.7, 5.72), [0,0,0], [1,.92,.48]), C('#fff4dc', 1.65));
      });
    }

    // Гладь крупной кручёной шерстью. Девять выпуклых горизонтальных стежков
    // соприкасаются в ложбинках. У кромки нить уходит в плюш.
    const stitches = [2.5, 4.7, 7, 9.1, 11.1, 12.9, 14.2, 14.4, 13.5, 11];
    const nose = sheet(10, 27, (u, v, i, j) => {
      const x = 1 - 2 * u, t = 9 * v, row = Math.min(8, Math.floor(t));
      const w = lerp(stitches[row], stitches[row + 1], t - row);
      const edge = smooth(0, .97, t) * smooth(9, 7.75, t);
      const height = j % 3 ? .65 : -.15;
      const y = -14.5 + 1.72 * t + (1.2 + .08 * t) * (1 - x * x) + .22 * x;
      const z = 79.3 - .092 * t * t + (4.85 + height) * edge
        - (.032 * w * w + 4 * edge) * x * x - 3 * x ** 8;
      return V(...mm(x * w, y, z));
    }, { uv: (u, v) => [u * .026, v * .019] });
    kit.add('toy_linen', shaded(nose, C('#4d3026'), i => {
      const j = Math.floor(i / 11);
      return [.39, .87, 1.49][j % 3] + .12 * sin(j * .77);
    }));
    thread([[0,-10,80], [0,-15,80.8], [0,-19,79.9], [0,-23.6,78.4]], 1.17, '#41251b', 5);
    for (const s of [-1, 1]) thread([
      [0,-23.2,78.6], [3*s,-24.5,77.8], [6*s,-25,76.4], [9*s,-24.2,75.5], [12*s,-22.6,71.9],
    ], 1.04, '#49271a', 5);
  }

  function body() {
    // Передняя половина наполнена плотнее. Небольшой горбик выступает за шею.
    shell('toy_mohair', 30, [
      [0,0,0,-4], [34,0,33,-4], [48,4,46,-4], [59,13,54,-2], [67,25,60,0],
      [71,41,65,3], [72,60,68,6], [71,78,68,8], [68,95,65,8], [64,111,62,6],
      [59,125,56,3], [54,137,51,1], [47,147,46,-1], [41,154,41,-3],
      [38,163,39,-4], [34,170,32,-6], [0,175,0,-6],
    ], ([r, y, depth, z], a) => {
      const x = sin(a) * r, front = cos(a);
      const joint = bell((y - 129) / 27) + bell((y - 36) / 38);
      const seam = bell(x / 3.2) * smooth(20, 52, y) * smooth(152, 107, y);
      const hump = 18 * bell((y - 149) / 29) * smooth(-.38, -1, front);
      const k = 1.03 - .35 * seam - .45 * joint * smooth(.59, .99, abs(sin(a)))
        - .44 * smooth(41, 0, y) - .39 * smooth(118, 154, y);
      return [x, y, z + (depth - 1.2 * seam) * front - hump, a * r, y + (r - 66) * smooth(32, 0, y), pile(k, .18 * front ** 2)];
    });
  }

  // Одна непрерывная набивка от шарнира до фетровой вставки. В сечениях
  // указаны обе полуоси, центр, наклон к оси конечности и прижатость ворса.
  function paw(s, arm) {
    const n = 20;
    const rows = arm ? [
      [0,0,59,142,-13,1,.42], [14,13,62,143,-9,1,.61], [21,20,67,140,-3,1.08,.76],
      [24,23,72,134,2,1.12,.91], [25.5,24,78,126,8,1.12,1], [25,23,84,116,14,1.11,1],
      [23,22,93,104,22,1.02,.98], [22,21,99,95,29,.88,.96], [22.5,21.7,103,88,37,.73,.98],
      [22,21,104,83,45,.57,1], [20.5,20,104,79,53,.41,.95], [19,19,103,76,59,.29,.98],
      [20,19,101,74,65,.14,1], [22,21,99,73,71,.02,1.05], [22.5,22,97,73,77,-.08,1.04],
      [21,21,95,73,82,-.15,1], [18.5,18,94,74,86,-.18,.91], [15,15,94,74,88,-.2,.6],
    ] : [
      [0,0,0,34,-16,0,.43], [22,21,0,35,-11,0,.6], [30,30,0,35,0,0,.8],
      [34,34,0,35,16,0,.88], [35,35,0,35,31,0,.95], [34,34,0,34,48,0,1],
      [31,31,0,31,65,0,1], [28,27,0,28,82,0,1], [26,25,0,26,99,0,.99],
      [25,25,0,25,111,0,.96], [26,29,0,29,120,-.09,1], [27,35,0,35,128,-.15,1.02],
      [29,39,0,39,136,-.17,1.04], [30,40,0,40,143,-.2,1.07], [29,39,0,40,150,-.21,1],
      [27,36,0,40,155,-.21,.95], [23,31,0,40,158,-.21,.65],
    ];
    const rim = rows.at(-1);
    function ring(r, dz) {
      const [w, h, x, y, z, angle] = rim;
      return [w * r, h * r, x, y - dz * sin(angle), z + dz * cos(angle), angle];
    }
    const felt = [rim, ring(.95,1.3), ring(.74,2.8), ring(0,4.4)];
    function section([w, h, x, y, z, angle], a, raise = 0) {
      const u = sin(a), v = cos(a), b = (h + raise) * v;
      const lean = arm ? 0 : .095 * b;
      const width = (w + raise) * (1 + (arm ? -.035 : .09) * v);
      return [(x + lean) * s + u * width, y + b * cos(angle), z + b * sin(angle)];
    }
    const yaw = arm ? -.24 : .24 + .018 * s;
    const origin = arm ? mm(0, 1.4 * s, 2 * s) : mm(47 * s, 0, 14 - 2 * s);
    kit.tilt(origin, [0, yaw * s, 0], () => {
      const length = [0];
      for (let i = 1; i < rows.length; i++) {
        const dist = Math.hypot(...[2,3,4].map(k => rows[i][k] - rows[i - 1][k]));
        length.push(length[i - 1] + dist);
      }
      shell('toy_mohair', n, rows, (row, a, i) => {
        const [x, y, z] = section(row, a);
        const shadow = .27 * smooth(23, 1, y) + .11 * bell((a * s + PI / 2) / .27);
        const wear = .39 * smooth(rows.length - 7, rows.length - 1, i);
        const u = row[0] ? a * (arm ? 22 : 30) : 0;
        return [x, y, z, u, -length[i], pile(row[6] - shadow, wear)];
      }, true);
      shell('toy_linen', n, felt, (row, a, i) => {
        const c = C('#f1d5b2', [.51, .87, 1.04, 1.14][i]);
        return [...section(row, a), row[0] * sin(a), row[1] * cos(a), c];
      }, true);
      // Три коготка огибают валик плюша и прихватывают верхний край фетра.
      for (let j = -1; j <= 1; j++) {
        const a = 2 * j * TAU / n;
        thread([
          section(rows.at(-4), a, -1.65), section(rows.at(-3), a, .5), section(rows.at(-2), a, .8),
          section(rim, a, .4), section(felt[1], a), section(ring(.72,1.45), a),
        ], arm ? .84 : .98, '#683e2a');
      }
    });
  }

  function bow() {
    const silk = C('#8bb5b2');
    // У шёлка нить тоньше батистовой. Уплотняем плетение вдоль
    // ленты, оставляем узкую светлую кромку на обеих петлях.
    const weave = 2.65;
    function ribbon(cols, rows, shape) {
      const light = [];
      const g = sheet(cols, rows, (u, v) => {
        const [x, y, z, k] = shape(2 * u - 1, v);
        light.push(k * (u === 0 || u === 1 ? 1.32 : 1));
        return V(...mm(x, y, z));
      }, { uv: (u, v) => [u * .032 * weave, v * rows * .007 * weave] });
      kit.add('cloth_bed', shaded(g, silk, i => light[i]));
    }
    shell('cloth_bed', 26, [
      [52,141,.62], [53,144,1.1], [48.5,149,.89], [44,155,1.1], [42,160,.86], [39,162,1],
    ], ([r, y, k], a) => {
      const z = 1 - .23 * (y - 141) + (r - 1.8) * cos(a) - 18 * smooth(-.38, -1, cos(a));
      return [r * sin(a), y + 1.4 * sin(a), z, a * 47 * weave, y * weave, silk.map(c => c * k)];
    });
    for (const s of [-1, 1]) {
      // Лента возвращается в узел по внутренней стороне каждой петли.
      ribbon(8, 18, (u, v) => {
        const t = v * TAU, w = sin(PI * v), h = w ** 1.34;
        const r = 6 + (17 + s) * w ** .78;
        const fold = cos(5 * u + t + .6 * s);
        const x = s * (4 + 48 * h + 2 * u - 4.9 * h * u * u + 1.9 * sin(2.3 * u + t));
        const y = 149 + r * .78 * u + (5 + 5 * s) * w - 3.2 * sin(t) - 4 * h * u * u;
        const z = 63 + 11 * sin(t) - 11 * h + 3 * fold + (3 * s - 5 * w) * u;
        return [x, y, z, .89 + .25 * fold + .19 * sin(t) - .22 * (1 - h)];
      });
      ribbon(8, 11, (u, t) => {
        const f = sin(5 * u + 4.7 * t + s);
        const len = 66 + 9 * s;
        const x = s * (5 + 25 * t + 7 * sin(3 * t)) + u * (7 + 6 * sin(2.1 * t));
        const y = 148 - len * t + s * u * 4 + t ** 6 * (4 - 9 * abs(u));
        const z = 53 + 27 * sin(1.6 * t) + 2.6 * f + 4 * u * sin(5 * t + s) + 3 * t ** 5;
        return [x, y, z, .97 + .24 * f - .32 * (1 - t) + .13 * sin(9 * t)];
      });
    }
    shell('cloth_bed', 16, [
      [0,136,.61], [7,137,.81], [10,139,1.2], [11,143,.94], [10,149,1.1],
      [10.5,155,.93], [10,158,1.15], [8,160,.86], [0,161,.69],
    ], ([r, y, k], a) => {
      const roll = sin(4 * a + y * .18);
      return [1.08 * r * sin(a) - .21 * (y - 148), y, 63 + (1.27 * r + roll) * cos(a),
        a * r * weave, y * weave, silk.map(c => c * (k + .13 * roll))];
    });
  }

  kit.tilt(p, rot, () => {
    body();
    kit.tilt(mm(1,209,7), [-.23,.085,-.105], head);
    for (const s of [-1, 1]) {
      paw(s, false);
      paw(s, true);
    }
    bow();
  });
}

// Льняной зайчик. Мерки выкройки и толщины нитей здесь в миллиметрах.
function linenBunny(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const flax = C('#fffefa'), pink = C('#ecb6b7'), chambray = C('#8aa9c3');
    const add = (bin, g, color) => kit.add(bin, g.scale(.001, .001, .001), color);
    const stitch = (points, radius, color, sides = 5) =>
      add('cloth', tube(points, radius, sides, { uvScale: [TAU * radius * .001, .001] }), C(color));

    // Замкнутые поперечные срезы со стянутыми концами. Развёртка ведёт
    // долевую по длине изделия, уток — от середины каждого среза по дуге.
    function sew(n, rows, sample, bin = 'toy_linen') {
      let prev, v = 0;
      const g = ringMesh(n, rows, j => {
        const cap = j === 0 || j === rows - 1;
        const ring = Array.from({ length: cap ? 1 : n + 1 }, (_, i) =>
          sample(j, TAU * i / n, i % n));
        const arc = [0];
        for (let i = 1; i < ring.length; i++) arc.push(arc[i - 1] + ring[i][0].distanceTo(ring[i - 1][0]));
        if (prev) for (let i = 0; i < n; i++)
          v += ring[i % ring.length][0].distanceTo(prev[i % prev.length][0]) / n;
        prev = ring;
        return ring.map(([q, tone = flax, k = 1, patch], i) => [
          q.x, q.y, q.z, ...(patch ?? [arc[i] - arc.at(-1) * .5, v]),
          [tone[0] * (.11 + .89 * k), tone[1] * k, tone[2] * k ** 1.09],
        ]);
      }, { unit: .001 });
      kit.add(bin, g);
    }

    // Полочки облегают спинку. На талии подол подвёрнут и слегка тянет
    // ткань к шву, за подолом набивка вновь расходится к бёдрам.
    // [длина, полуширина, верх, низ, свет]
    const body = [
      [-53, 0, 39, 39], [-49, 19, 56, 21], [-41, 28, 66, 12], [-34, 35, 69, 6],
      [-30, 36, 68, 4, .61], [-29, 38, 71, 3, .67], [-25, 40, 73, 2],
      [-16, 43, 75, 1], [-4, 44, 75, 0], [8, 43, 74, 0], [20, 42, 73, 0],
      [32, 43, 74, 0], [42, 45, 75, 0], [49, 47, 76, 0], [51, 47, 76, 0, 1.2],
      [53, 46, 75, 0, .8], [54.2, 44.6, 73, .4, .4], [55.3, 44.8, 73.2, .5, .52],
      [58, 46, 75, 1, .85], [65, 47, 76, 2], [73, 45, 74, 4],
      [82, 39, 69, 8], [90, 29, 61, 14], [96, 17, 51, 23], [99, 0, 36, 36],
    ];
    function back(j, a) {
      const [z, w, h, bottom, light = 1] = body[j];
      const inVest = j >= 5 && j <= 16;
      const s = sin(a), c = -cos(a), seam = bell((a - PI) / .09);
      const wrinkle = sin(5 * a + .074 * z) * bell((z - 40) / 18);
      const x = .11 * z - 1 + w * (s - .095 * c);
      const y = lerp(bottom, h, .5 + .5 * c) + w * (.019 * wrinkle - .027 * seam + .04 * s);
      const hem = (4 * s + 1.2 * sin(3 * a)) * bell((z - 52) / 21);
      return [V(x, Math.max(0, y), z + hem), inVest ? chambray : flax,
        light * (.83 + .19 * c - .22 * seam + .07 * wrinkle)];
    }
    sew(26, body.length, back);
    const row = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i));
    const dorsal = j => back(j, PI)[0];
    stitch(row(16, 23, dorsal), .63, '#bc9d7d');
    const facing = sheet(4, 9, (u, v, i, j) => {
      const q = dorsal(j + 6);
      q.x += 12 * (u - .5);
      q.y += [.1, 1.54, 1.95, 1.27, .02][i] + .4 * (u - .5);
      return q;
    }, { uv: (u, v) => [.012 * u, .077 * v] });
    add('toy_linen', shaded(facing, C('#92acc1'), i => [.57, .95, 1, 1.05, .52][i % 5]));
    // По краю планки — прерывистая льняная строчка.
    for (let j = 7; j < 14; j++) for (const side of [-1, 1]) {
      const a = dorsal(j), b = dorsal(j + 1);
      const tick = sheet(1, 1, (u, v) => a.clone().lerp(b, .22 + .49 * v)
        .add(V(3.15 * side + (u - .5) * .73, 1.63 - side * .04, 0)));
      add('cloth', tick, C('#e6dac4'));
    }
    for (const j of [9, 11]) {
      const q = dorsal(j);
      kit.tilt([q.x * .001, (q.y + 1.87) * .001, q.z * .001], [j === 9 ? .08 : -.08, j * .31, .04], () => {
        const profile = [[0, -.45], [4.5, -.32], [5.2, .38], [5.1, 1.72], [4.3, 2.11], [3, 1.54], [0, 1.49]];
        sew(12, profile.length, (i, a) => {
          const [r, h] = profile[i];
          return [V(r * sin(a), h, r * cos(a)), C('#fff5e3'), [.46, .53, .82, 1, 1.3, .87, .89][i] + .1 * sin(a)];
        }, 'china');
        for (const x of [-1.38, 1.38])
          add('cloth', put(new THREE.CircleGeometry(.84, 7), [x, 1.6, 0], [-PI / 2, 0, 0]), C('#5e5143'));
        stitch([[-1.4, 1.5, 0], [0, 2, 0], [1.4, 1.5, 0]], .31, '#8598a3', 4);
      });
    }

    // Кружево у горловины собирается на узкую батистовую бейку.
    function frill(u, t) {
      const a = -u * TAU, s = sin(a), c = -cos(a);
      const wave = sin(13 * a + .56 * sin(4 * a)) + .37 * cos(8 * a - t);
      const r = 38.2 + t * (18 - 6 * t + 2.55 * wave);
      return V(-4 + r * s - 3.8 * c, Math.max(2.4, 38 + (r - 2.65) * c),
        -33.5 + t * (20 - 3 * wave) + 2 * c);
    }
    const band = sheet(52, 3, frill, { uv: (u, v) => [3 * u, 1 - v] });
    add('pillowLace', shaded(band, LACE, (i, p, uv) => .99 - .27 * uv.getY(i) + .095 * sin(13 * TAU * uv.getX(i) / 3)));
    const neck = row(0, 20, i => frill(i / 20, .13));
    add('cloth_bed', tube(neck, 1.8, 4, { closed: true, uvScale: [.012, .001] }), C('#ffedd4'));

    // Лапки разной полноты. Выкроенная по косой подушечка вшита прямо
    // в кончик, под её обтачкой есть узкая канавка.
    function paw(points, size) {
      const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y, z)));
      const lengths = [0, .031, .09, .18, .31, .47, .61, .72, .79, .85, .9, .917, .931, .958, .987, 1];
      const widths = [0, .56, .87, 1, .94, .82, .83, .98, 1.03, .99, .89, .81, .78, .69, .42, 0];
      const frames = lengths.map(t => {
        const q = path.getPointAt(t), f = path.getTangentAt(t);
        return [q, V(f.z, 0, -f.x).normalize()];
      });
      const leg = (j, a) => {
        const [q, side] = frames[j], t = lengths[j], h = -cos(a);
        const seam = bell((a - PI) / .16);
        const r = size * widths[j] * (1 - .034 * seam - (j === 11 ? .035 : 0));
        const v = q.clone().addScaledVector(side, r * sin(a));
        v.y = Math.max(0, v.y + r * h * .92);
        v.x += side.z * h * r * .25 * t;
        v.z -= side.x * h * r * .25 * t;
        // У вставки собственный плоский крой по косой. Уток не
        // сворачивается кольцами у полюса, переход спрятан в канавке.
        const patch = j < 12 ? null : [r * sin(a + .67), -.92 * r * cos(a + .67)];
        return [v, patch ? C('#edc2b4') : flax, (.81 + .19 * h - .14 * seam)
          * (.59 + .41 * smooth(.08, .38, t)) * (j === 11 ? .57 : 1), patch];
      };
      sew(14, lengths.length, leg);
      stitch(row(4, 11, i => leg(i, PI)[0]), .39, '#e1cab4', 4);
    }
    paw([[-28, 38, -21], [-46, 23, -38], [-55, 14, -62], [-47, 16, -95], [-34, 18, -113]], 17);
    paw([[23, 37, -23], [37, 21, -37], [42, 14, -58], [40, 15, -85], [30, 18, -107]], 16.5);
    paw([[-17, 31, 55], [-38, 19, 73], [-48, 14, 103], [-58, 17, 132], [-66, 21, 144]], 19);
    paw([[31, 31, 53], [48, 22, 71], [53, 15, 92], [47, 17, 116], [33, 22, 131]], 20);

    // Хлопковый помпон, слегка распушённый на макушке.
    sew(18, 12, (j, a) => {
      const t = PI * j / 11;
      const wave = sin(t) * (.62 * sin(7 * a - j * 2) + .38 * cos(4 * a + j * 2.7));
      const r = 21.5 + 1.25 * wave;
      return [V(12 + r * sin(t) * sin(a), 63 - r * cos(t), 92 + r * sin(t) * cos(a)),
        [1.81, 2.53, 5.1], .9 - .22 * cos(t) + .18 * wave];
    }, 'toy_mohair');

    // Голова чуть запрокинута. Лоб, подглазья и выпуклые щёчки — одно
    // полотно. Розовые стежки носа утапливаются в ткань на обоих концах.
    const origin = [-6, 53, -63], tilt = [.385, .17, -.225];
    const pose = new THREE.Euler(...tilt, 'YXZ');
    kit.tilt(origin.map(x => x * .001), tilt, () => {
      // [высота, полуширина, глубина, смещение к затылку]
      const head = [
        [-36, 0, 0, -9], [-35, 10, 12, -9], [-33, 18, 21, -8], [-30, 26, 28, -6],
        [-26, 32, 32, -4], [-21, 37, 35, -2], [-16, 40, 37, -1], [-12, 41.5, 38, 0],
        [-8, 42, 38.8, 0], [-4, 42.5, 39.5, 0], [0, 42.6, 40, 0], [5, 42.2, 40.3, .1],
        [11, 41.4, 40, .6], [17, 40, 38.5, 1], [23, 37.5, 36, 2], [29, 33.5, 32.5, 3],
        [35, 27.2, 26.8, 4], [39, 20, 20, 4], [42, 12.3, 12, 4], [43.5, 6, 6, 4], [44, 0, 0, 4],
      ];
      function face(j, a) {
        a += .41 * sin(a);
        const [y, w, d, z] = head[j], f = Math.max(0, -cos(a));
        const x = w * sin(a), side = abs(x);
        const socket = f ** 3 * bell((side - 21) / 7.6) * bell((y - 5) / 7);
        const nose = f ** 4 * bell(x / 18) * bell((y + 9) / 11.8);
        const cheek = f ** 2 * bell((side - 10) / 9.6) * bell((y + 14.6) / 10.45);
        const ease = f * bell(x / 2.5) * smooth(-8, 4, y);
        const q = V(x, y, z + cos(a) * d - 13.1 * nose - 10.7 * cheek + 4.6 * socket + .98 * ease);
        const blush = f * bell((side - 25) / 10) * bell((y + 9) / 8);
        return [q, [1, .99 - .235 * blush, .96 - .2 * blush],
          .81 + .18 * f + .12 * smooth(-23, 15, y) - .44 * socket - .15 * ease];
      }
      sew(36, head.length, face);
      // Потайной шов уходит под ткань через каждые несколько миллиметров.
      const seam = [];
      for (let j = 10; j < 19; j++) {
        const a = face(j, PI)[0], b = face(j + 1, PI)[0];
        const normal = V(0, b.z - a.z, a.y - b.y).normalize();
        const count = Math.max(1, Math.round(a.distanceTo(b) / 4.4));
        for (let i = 0; i < count; i++) {
          seam.push(a.clone().lerp(b, i / count).addScaledVector(normal, -.52),
            a.clone().lerp(b, (i + .5) / count).addScaledVector(normal, .13));
        }
      }
      seam.push(face(19, PI)[0].add(V(0, -.52, 0)));
      stitch(seam, .32, '#e6cfb9', 3);
      for (const s of [-1, 1]) {
        const q = face(11, PI - s * 5 * PI / 18)[0].add(V(s * .27, .22, -.88));
        const bead = put(new THREE.SphereGeometry(4.75, 11, 8), q.toArray());
        add('china', shaded(bead, C('#241918'), (i, p) => .52 + 1.19 * smooth(8, 1, p.getY(i))));
        const sparkle = q.clone().add(V(1.12 + s * .81, 2.08, -3.96));
        add('china', put(new THREE.SphereGeometry(1.04, 6, 4), sparkle.toArray()), C('#fff8e5', 1.58));
      }
      // Переходя между рядами, стежки ложатся на выпуклость щёк.
      function thread(x, y, lift = .53) {
        const j = head.findIndex(([h]) => h >= y);
        const depth = row(j - 1, j, i => {
          const strip = row(0, 4, k => face(i, PI - k * PI / 18)[0]);
          const k = strip.findIndex((q, k) => k > 0 && q.x >= abs(x));
          const p = strip[k - 1], q = strip[k];
          return lerp(p.z, q.z, (abs(x) - p.x) / (q.x - p.x));
        });
        return V(x, y, lerp(...depth, (y - head[j - 1][0]) / (head[j][0] - head[j - 1][0])) - lift);
      }
      for (const s of [-1, 1]) {
        const cross = row(-3, 3, i => thread(1.82 * s * i, -7.4 - 1.29 * i,
          abs(i) === 3 ? -.71 : .67 + .4 * s));
        add('cloth', tube(cross, t => 1.04 + .65 * sin(PI * t), 6),
          C(s > 0 ? '#c67676' : '#aa5a61'));
        stitch([thread(0, -17), thread(2.7 * s, -18.5), thread(5.4 * s, -18.7),
          thread(7.9 * s, -17.3), thread(9 * s, -16, -.51)], .63, '#7f514d');
      }
      stitch(row(0, 5, i => thread(0, -8 - 1.8 * i)), .64, '#7f514d');
    });

    // Подкладка поворачивается вместе с ухом. Кант и изнанка замыкаются
    // на том же срезе, поэтому со стороны сгиба видна толщина льна.
    function ear(side, points) {
      const root = V(18 * side, 31, 3).applyEuler(pose).add(V(...origin));
      const path = new THREE.CatmullRomCurve3([root, ...points.map(p => V(...p))]);
      const slices = [0, .048, .087, .12, .151, .18, .213, .25, .29, .333, .385, .448,
        .518, .59, .66, .73, .80, .86, .91, .953, .979, .993, 1];
      const cut = [
        [0, -4], [-.57, -3.8], [-.85, -2.8], [-.98, -.6], [-1, 1.6], [-.94, 3.75],
        [-.81, 4.65], [-.72, 3.75], [-.68, 1.75], [-.65, 1.47], [-.36, 1.3],
        [0, 1.23], [.36, 1.3], [.65, 1.47], [.68, 1.75], [.72, 3.75], [.81, 4.65],
        [.94, 3.75], [1, 1.6], [.98, -.6], [.85, -2.8], [.57, -3.8],
      ];
      const frames = slices.map(t => {
        const q = path.getPointAt(t), tangent = path.getTangentAt(t);
        const across = tangent.clone().cross(V(side * (.19 + .36 * t), .18 + .44 * t, -1)).normalize();
        const normal = across.clone().cross(tangent).normalize();
        return { q, across, normal, t };
      });
      sew(cut.length, frames.length, (j, a, i) => {
        const { q, across, normal, t } = frames[j];
        // У закруглённых концов кант заворачивается на торец.
        const end = 1 - smooth(.055, .15, t) + smooth(.84, .987, t);
        const u = lerp(cut[i][0], -sin(a), end);
        const h = lerp(cut[i][1], -4 * cos(a), end);
        const tip = Math.sqrt(1 - clamp((t - .81) / .19) ** 2);
        const width = (6.6 + 11.9 * smooth(.15, .74, t) + .8 * sin(3 * PI * t)) * tip;
        const depth = (h + (1 - end) * (u * u * (3.3 - 1.3 * t) + 1.4 * u * sin(t * 8)))
          * Math.min(1, 1.75 * tip, t * 18);
        const v = q.clone().addScaledVector(across, u * width).addScaledVector(normal, depth);
        const inset = abs(i - 11) <= 2 && t > .12 && t < .978;
        const fold = (i === 8 || i === 14) && end < .6;
        return [v, inset ? pink : flax, (.74 + .26 * smooth(.09, .41, t))
          * (fold ? .55 : h > 3 ? 1.08 : h < 0 ? .78 : .94)];
      });
    }
    ear(-1, [[-36, 99, -46], [-53, 95, -43], [-62, 77, -39], [-66, 53, -35], [-63, 28, -24]]);
    ear(1, [[32, 93, -57], [47, 89, -58], [55, 72, -58], [59, 47, -59], [67, 26, -65], [72, .18, -78]]);
  });
}

// Раскрытый томик. Верх каждого обреза повторяет сетку страницы вплоть
// до приподнятого уголка. У корешка оставлена ложбинка для шёлковой ленты.
function fairyTaleBook(kit, p, rot) {
  kit.tilt(p, rot, () => {
    kit.add('hide', bar(.308, .005, .212, [0, .0025, 0], [0, 0, 0], .0015), C('#713039'));
    const folds = [0, .045, .095, .17, .26, .37, .50, .64, .78, .90, .968, 1];
    const n = folds.length - 1, m = 6;
    function leaf(side, i, v) {
      const u = folds[i], turn = u ** 9 * (side > 0 ? v ** 6 : (1 - v) ** 6);
      const y = .0064 + .021 * (1 - exp(-6 * u)) * (1.1 - .84 * u)
        + .0024 * turn + .0006 * u * sin(5 * v + side);
      return V(side * .146 * u, y, .198 * (v - .5));
    }
    function edge(steps, at, across) {
      const g = sheet(steps, 3, (u, t, i) => {
        const q = at(i);
        q.y = lerp(.005, q.y, t);
        q[across] *= 1 - .003 * sin(PI * t);
        return q;
      });
      shaded(g, C('#fff6ea'), (i, p, uv) => .72 + .48 * uv.getY(i));
      const [x, y, w] = AT.pages;
      kit.add('print', onSheet(g, [x + 4, y + 12, w - 8, 45]));
    }
    for (const side of [-1, 1]) {
      const page = sheet(n, m, (u, v, i) => leaf(side, i, v), {
        up: true, uv: (u, v) => [.5 + .5 * side * folds[Math.round(u * n)], 1 - v],
      });
      kit.add('book_bed', page);
      edge(m, i => leaf(side, n, side > 0 ? i / m : 1 - i / m), 'x');
      for (const end of [0, 1]) {
        edge(n, i => leaf(side, (side > 0) === !!end ? n - i : i, end), 'z');
      }
      // Тиснёная нитка по краю кожаной крышки.
      kit.add('metal', [
        sheet(1, 1, (u, v) => V(side * (.149 + .00065 * u), .00508, (v - .5) * .205), { up: true }),
        sheet(1, 1, (u, v) => V((u - .5) * .299, .00508, side * (.102 + .00065 * v)), { up: true }),
      ], C('#c39c63'));
    }

    // Пока лента в переплёте, обе кромки следуют наклону первых граней
    // страниц. Дальше ткань огибает обложку и расправляется на вязке.
    const ribbon = [
      [0, -.097], [0, -.065], [0, -.021], [0, .022], [0, .063], [0, .088], [0, .099],
      [.0003, .102, .0068], [.0008, .105, .006], [.0014, .107, .0054],
      [.0024, .109, .0039], [.0044, .111, .0014], [.0078, .115, 0],
      [.012, .121, 0], [.018, .129, 0], [.021, .138, 0],
    ];
    const last = ribbon.length - 1;
    function ribbonPoint(i, j) {
      const [cx, z, y] = ribbon[j], t = [-1, -.84, -.70, 0, .70, .84, 1][i];
      const x = .0042 * t;
      const height = y ?? lerp(.0064, leaf(Math.sign(t), 1, (z + .099) / .198).y, abs(x) / (.146 * folds[1]));
      const notch = j === last ? .0026 * (1 - abs(t)) : 0;
      return V(cx + x, height + .00042, z - notch - x * .47 * smooth(.108, .122, z));
    }
    const silk = sheet(6, last, (u, v, i, j) => ribbonPoint(i, j),
      { uv: (u, v) => [u * .0084, v * .235], up: true });
    shaded(silk, C('#ac414d'), i => [.53, 1.87, .84, 1.15, .84, 1.87, .53][i % 7]);
    kit.add('cloth_bed', silk);
    // Торец доходит до пледа, верхняя нить лежит на толщину тесьмы выше.
    const cut = [...ribbon.slice(6).map((_, i) => [0, i + 6]),
      ...[1, 2, 3, 4, 5].map(i => [i, last]), ...ribbon.slice(6).map((_, i) => [6, last - i])];
    kit.add('cloth_bed', sheet(cut.length - 1, 1, (u, v, i) => {
      const q = ribbonPoint(...cut[i]);
      q.y -= v * .00042;
      return q;
    }), C('#8c3441'));
  });
}

/** Кровать, три подушки, две игрушки и раскрытая книга. */
export function buildNurseryBed(kit, onPart = null) {
  if (onPart) return withBedMaterials(() => assembleBed(onPart));
  assembleBed((name, fn) => fn(kit));
}

function assembleBed(part) {
  const [x, y0, z] = BED_AT;
  const ry = BED_RY;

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
