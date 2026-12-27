// Сени (передняя): светлая чеховская передняя в духе Мелихова с дорожным сундуком и настенной вешалкой Ясной Поляны.
// Ореховая консоль с овальным зеркалом, кувшином с цветущей вишней и подносиком для визиток; дубовый дорожный сундук
// с шерстяным клетчатым пледом и соломенной шляпой под окном; дубовая вешалка с летней пелериной, кружевным зонтиком,
// ивовой корзинкой и шляпой-канотье; настенный барометр, ореховая зонтовница, кожаный саквояж с дороги,
// старинные русские резиновые калоши с бордовой подкладкой, пеньковая циновка и банкетка под ботаническими листами.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, V, put, tube, sheet, sawn, lerp, TAU } from './kit.js';
import { lathe, trimPoles, turnedWood, BRASS, TARNISH, SILVER, ball, picture, chain, chimney, flameGeo, blossomBranch } from './furnish.js';
import { smooth, clamp } from '../core/util.js';
import { parasolLace } from './seni-materials.js';

const PI = Math.PI;
// Центрированный по оси сеней антикварный латунный подвесной фонарь
export const LANTERN_AT = [6.21, 2.22, 3.85];

const hatGeo = (crown, dent, brim) => {
  const g = lathe(crown, 56, { smoothPts: 18, uvScale: [5, 1.4] }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z);
    if (q > .10) p.setY(i, y + (q - .10) * brim * Math.cos(a * 2));
    else if (y > .06) p.setY(i, y - dent * Math.exp(-(x * x) / .0011) * smooth(.06, .11, y));
  }
  g.computeVertexNormals(); return g;
};

// U у черенка идёт вдоль образующей, у гнутой ручки — по длине дуги.
// По окружности тонкой детали оставляем узкую полоску шпона.
function alongUV(g, length = 1) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * length / 1.05, .32 + uv.getX(i) * .085);
  return g;
}
// Мебельный шпон 105 × 65 см. Рисунок передней кромки переходит через
// скругление на пласть. Торцы получают собственный поперечный срез.
function board(w, h, d, at, bevel, u, v, blend = .18) {
  const side = d > w;
  const length = Math.max(w, d), depth = Math.min(w, d);
  const g = bar(length, h, depth, [0, 0, 0], [0, 0, 0], bevel);
  const { uv, position: p, normal: n } = g.attributes;
  const normal = V(), tangent = V();
  for (let i = 0; i < uv.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const end = Math.abs(n.getX(i)) > .5;
    const slope = Math.sign(n.getY(i));
    const across = end ? y : n.getZ(i) < -.5
      ? h + depth - y - slope * (depth / 2 + z)
      : y + slope * (depth / 2 - z);
    uv.setXY(i, u + (end ? z : x) / 1.05, v + across / .65);
    // Частично смягчаем переход на грань. У самой кромки остаётся
    // полутон фаски, даже когда она на экране уже пикселя.
    tangent.set(Math.abs(x) > length / 2 - 1e-6 ? Math.sign(x) : 0,
      Math.abs(y) > h / 2 - 1e-6 ? Math.sign(y) : 0, Math.abs(z) > depth / 2 - 1e-6 ? Math.sign(z) : 0);
    normal.fromBufferAttribute(n, i).lerp(tangent, blend).normalize();
    n.setXYZ(i, normal.x, normal.y, normal.z);
  }
  if (side) g.rotateY(-PI / 2);
  return g.translate(...at);
}

// Выкройка в миллиметрах. Тыльная деталь и ладонь сходятся на узких боковых швах.
// От развилок пальцев продолжаем те же ряды сетки, включая втачку большого пальца.
function kidGloves(kit) {
  const lowerPanels = [], panels = [];
  const cut = (side, x0, z0, angle, under) => {
    const leather = [], seams = [], points = [], buttons = [];
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const width = v => 32 + 10 * smooth(.32, 0, v) + 9 * smooth(.34, .78, v) - 2 * smooth(.85, 1, v);
    const place = (x, z, y) => {
      const X = x0 + side * x * ca + z * sa, Z = z0 + z * ca - side * x * sa;
      return V(X, y + (under ? under(X, Z) : 0), Z).multiplyScalar(.001);
    };
    const palm = (u, v, top) => {
      const q = u * 2 - 1, cuff = (1 - v) ** 7;
      const x = q * width(v) + 1.8 * Math.sin(v * 6.2) + .85 * Math.sin(v * 27 + side) * (1 - v);
      const z = -81 + 137 * v - (10 * q * q - 4 * q) * v ** 5 + cuff * (3 * q + 2 * Math.cos(q * 5 + side));
      const crease = Math.sin(v * 34 - q * 3 + side + Math.sin(q * 4)) * Math.exp(-((v - .34) ** 2) * 29);
      const ripple = Math.cos(q * 7 + v * 8 + side) * .48 + Math.sin(v * 19 + q * 4) * .42;
      const roll = 1.6 * cuff * (1 + Math.sin(q * 6 + side));
      const base = .14 + Math.max(0, crease * 1.22 + ripple);
      return place(x, z, base + top * (1.45 + (1 - q * q) * (1.32 + roll + .83 * crease + .72 * ripple)));
    };
    const panel = (nu, nv, fn) => {
      for (const top of [0, 1]) {
        const g = sheet(nu, nv, (u, v) => fn(side === (top ? 1 : -1) ? u : 1 - u, v, top));
        const { position: p, normal, uv } = g.attributes;
        const color = [], dye = C(under ? '#fff3da' : '#f1e2c7');
        for (let i = 0; i < p.count; i++) {
          uv.setXY(i, 5 * p.getX(i), -5 * p.getZ(i));
          // Рассеянный свет на мельчайших складках, узкий затенённый шов.
          const seam = Math.abs(2 * (i % (nu + 1)) / nu - 1);
          const k = .97 - .12 * seam ** 6 + .38 * normal.getZ(i) - .23 * normal.getX(i);
          color.push(dye[0] * k, dye[1] * k, dye[2] * k);
        }
        g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
        if (top && !under) lowerPanels.push(g);
        leather.push(g);
      }
    };
    const seam = (n, fn, open = false) => {
      const lip = sheet(n, 1, fn, { uv: (u, v) => [u * n * .03, v * .01] });
      if (open) kit.add('seniHide', lip, C('#69503a'));
      else seams.push(lip);
      const path = Array.from({ length: n + 1 }, (_, i) => fn(i / n, 1));
      seams.push(tube(path, open ? .00072 : .00037, 3, { caps: false }));
    };
    panel(16, 20, palm);
    seam(16, (u, t) => palm(u, 0, t), true);
    seam(20, (v, t) => palm(0, v, t));
    seam(9, (v, t) => palm(1, v * .45, t));
    seam(7, (v, t) => palm(1, .65 + v * .35, t));
    // Боковые вставки почти плоские. Кончики слегка подвёрнуты, ритм заломов разный.
    const fingers = [[-9, 51, 2.6], [-4, 63, .3], [1, 70, 1.3], [10, 64, 3.1], [22, 60, .6]];
    fingers.forEach(([dx, dz, curl], i) => {
      const thumb = i === 4;
      const root = (u, top) => thumb ? palm(1, .65 - u * .20, top) : palm((i + u) / 4, 1, top);
      const finger = (u, v, top) => {
        if (!v) return root(u, top);
        const t = v < .8 ? v * 1.10 : .88 + (v - .80) * .6, q = u * 2 - 1;
        const w = (i === 0 ? 7.8 : 9.3) * (1 - .19 * t) * (1 - .42 * smooth(.86, 1, t));
        const tip = smooth(.82, 1, t), r = Math.sin(t * PI);
        const x = thumb ? 51 + (dx - 11) * t + 6 * r + q * w * .94 : (i - 1.5) * 19.5 + dx * t + (side * 2.4 + .6 * Math.cos(i)) * r + q * w;
        const z = (thumb ? -6 : 56 - (i === 0 ? 8 : 0)) + dz * t - w * q * (thumb ? .65 : dx / dz) - q * q * tip * 2.25;
        const fold = 1.57 * Math.sin(t * 14 + i * 4 + q + side) * r;
        const y = .12 + Math.max(0, fold) + curl * tip * (.72 + q * .43 * side) + top * (1.35 + (1 - q * q) * (.97 + fold * .45) * (1 - tip * .65));
        return root(u, top).lerp(place(x, z, y), smooth(0, thumb ? .34 : .22, t));
      };
      panel(4, 10, finger);
      for (const u of [0, 1]) seam(10, (v, t) => finger(u, v, t));
      seam(4, (u, t) => finger(u, 1, t));
    });
    // Три защипа и косая застёжка повторяют все складки спинки.
    for (const i of [-1, 0, 1]) {
      const path = Array.from({ length: 10 }, (_, j) => palm(.5 + i * (.086 + j * .011), .45 + j * .05, 1));
      points.push(tube(path, t => .00027 + .00036 * Math.sin(PI * t), 4));
    }
    seams.push(tube(Array.from({ length: 8 }, (_, j) => palm(.74 - .012 * j, .05 * j, 1)), .00056, 4));
    for (const v of [.10, .22]) {
      const p = palm(.8 - v * .24, v, 1);
      buttons.push(new THREE.SphereGeometry(.0032, 8, 4).scale(1, .45, 1).translate(p.x, p.y + .0008, p.z));
      seams.push(new THREE.TorusGeometry(.0024, .00029, 3, 8).rotateX(PI / 2).translate(p.x, p.y + .00177, p.z));
    }
    // Под верхней перчаткой тень следует её выкройке, независимо от
    // ракурса. Координаты пока локальные, до поворота и переноса консоли.
    if (under) for (const g of lowerPanels) {
      const { color, position: p } = g.attributes;
      for (let i = 0; i < p.count; i++) {
        const x = (p.getX(i) - x0 * .001) * 1000, z = (p.getZ(i) - z0 * .001) * 1000;
        const a = x * ca - z * sa, b = z * ca + x * sa;
        const edge = Math.max(-81 - b, b - 123, Math.abs(a) - width((b + 81) / 137));
        const k = .59 + .41 * smooth(-3, 12, edge);
        color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k);
      }
    }
    panels.push(...leather);
    kit.add('cloth', seams, C('#cab28e'));
    kit.add('cloth', points, C('#ead7b4'));
    kit.add('china', buttons, C('#fffae8'));
    // Вторая перчатка огибает край первой и опускается на столешницу.
    return (X, Z) => {
      const x = (X - x0) * ca - (Z - z0) * sa, z = (Z - z0) * ca + (X - x0) * sa;
      const reach = width((z + 81) / 137) + 5.5 * smooth(50, 91, z);
      return smooth(reach + 14, reach + 1, x) * smooth(140, 111, z)
        * (4.1 + .96 * smooth(53, 87, z) + 1.65 * Math.exp(-(((z + 32) / 24) ** 2)) + 1.5 * smooth(-55, -82, z));
    };
  };
  const lower = cut(-1, -2, 177, -.10);
  cut(1, 42, 201, .31, lower);
  kit.add('seniHide', panels);
}

/** ── 1. Мелиховская ореховая консоль у левой стены (с выдвижным ящиком, кувшином с вишней, подносиком и перчатками) ── */
function walnutConsole(kit, x, z) {
  // Консоль отстоит от вагонки (x0 + .038) и оставляет просторный проход к столовой
  occupy(x + .17, z, .34, .82, { y0: 0, y1: .78, walk: false });
  kit.at([x, 0, z], PI / 2, () => {
    const w = .82, d = .33, h = .78, walnut = C('#f6f2f0');
    const top = board(w + .032, .024, d + .026, [0, h - .012, d / 2], .006, .54, .203);
    // Верхние два треугольника заменяем сеткой для мягких контактных
    // теней. Кромка и пласть сходятся точно по фаске, с общими UV.
    top.setIndex(Array.from(top.index.array).filter(i => top.attributes.normal.getY(i) < .999));
    const colors = [];
    const face = sheet(38, 19, (u, v) => {
      const x = (w + .020) * (u - .5), z = d / 2 + (d + .014) * (v - .5);
      const jug = Math.hypot(x + .14, z - d * .52);
      const tray = Math.hypot((x - .235 + .14 * (z - d * .49)) / .079, (z - d * .49) / .121);
      const gloves = Math.hypot((x - .025 - (z - .195) * .16) / .098, (z - .195) / .126);
      const k = 1 - .63 * smooth(.082, .041, jug) - .58 * smooth(1.17, .64, tray)
        - .40 * smooth(1.10, .44, gloves);
      colors.push(...walnut.map(c => c * k));
      return V(x, h, z);
    }, { uv: (u, v) => [.54 + (w + .020) * (u - .5) / 1.05, .203 + (.018 + (d + .014) * (1 - v)) / .65] });
    face.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add('seniWood', face);
    // Боковые царги входят между передней и задней. У стыков нет
    // совпадающих наружных граней, у ящика видна тёмная четверть.
    const wood = [
      top,
      board(w + .012, .017, d + .010, [0, h - .030, d / 2], .0055, .54, .162),
      board(w - .05, .105, .022, [0, h - .084, .028], .003, .22, .64),
      ...[-1, 1].map((s, i) => board(.022, .105, d - .077, [s * .373, h - .084, .1655],
        .002, .31 + i * .37, .36 + i * .32)),
      board(w - .05, .105, .020, [0, h - .084, d - .028], .0045, .58, .12),
    ];
    // Срезы одной заготовки при точении. По ширине ножки видны
    // несколько сантиметров волокон, рисунок смыкается и на тыльной стороне.
    const profile = [[.012, 0], [.015, .004], [.016, .012], [.013, .029], [.013, .05],
      [.020, .358], [.0205, .472], [.019, .507], [.015, .526], [.014, .532], [.014, .539],
      [.016, .544], [.020, .549], [.024, .555], [.0255, .561], [.025, .568],
      [.023, .575], [.016, .586], [.014, .593], [.014, .599], [.017, .607],
      [.021, .615], [.022, .62], [.022, .651]];
    let cut = 0;
    for (const sx of [-1, 1]) for (const sz of [.044, d - .044]) {
      const leg = lathe(profile, 20);
      const { position: p, uv } = leg.attributes;
      for (let i = 0; i < p.count; i++)
        uv.setXY(i, p.getY(i) / 1.05 + cut * .23, (.96 * p.getX(i) + .26 * p.getZ(i)) / .65 + .19 * cut + .158);
      kit.add('seniWood', leg.translate(sx * .36, 0, sz), C('#d7d0cd'));
      cut++;
    }
    kit.add('seniWood', wood, walnut);
    // Часто трогаемый край ящика сильнее скруглён, чем кромка столешницы.
    kit.add('seniWood', board(w - .14, .075, .016, [0, h - .084, d - .018], .0065, .72, .484, .76));
    kit.add('seniWood', board(w - .13, .086, .005, [0, h - .084, d - .019], .002, .58, .12), C('#c3b5a9'));
    kit.add('metal', [
      put(new THREE.CylinderGeometry(.014, .014, .004, 18), [0, h - .084, d - .009], [PI / 2, 0, 0]),
      put(lathe([[.004, 0], [.005, .008], [.0095, .011], [.012, .015], [.011, .020], [.008, .023], [0, .025]], 18), [0, h - .084, d - .007], [PI / 2, 0, 0]),
    ], BRASS);

    // На консоли: 1) Двухцветная глазурованная кринка с живым букетом цветущей вишни (как в Мелихове!)
    kit.at([-.14, h, d * .52], .4, () => {
      // Тёплая глина снизу и светлая молочно-бежевая глазурь сверху с общей окружностью на стыке глазури и глины
      kit.add('china', lathe([
        [0, 0], [.046, 0], [.054, .018], [.074, .072], [.076, .112], [.060, .148],
      ], 36, { smoothPts: 10 }), C('#8f6f4c'));
      kit.add('china', lathe([
        [.060, .146], [.044, .182], [.046, .206], [.053, .218], [.048, .218], [.041, .204], [.040, .180], [.052, .146],
      ], 36, { smoothPts: 14 }), C('#dcd2be'));
      kit.add('iron', put(new THREE.CircleGeometry(.041, 24), [0, .165, 0], [-PI / 2, 0, 0]));
      kit.add('china', tube([[-.045, .196, 0], [-.084, .188, 0], [-.096, .138, 0], [-.072, .092, 0]], .0075, 7, { steps: 16, caps: false }), C('#cabfa8'));
      // Пышная веточка белой цветущей вишни в кувшине
      blossomBranch(kit, [0, .17, 0], 41, { h: .41, n: 3 });
    });

    // 2) Овальный патинированный латунный подносик для визиток + две визитные карточки
    kit.at([.235, h - .002, d * .49], -.14, () => {
      const tray = lathe([[0, .002], [.082, .003], [.098, .012], [.104, .016], [.100, .017], [.093, .013], [.078, .005], [0, .004]], 56, { shape: a => 1 + .24 * Math.cos(a * 2) });
      kit.add('metal', tray, TARNISH);
      kit.add('cloth', [
        bar(.078, .0020, .048, [-.012, .0055, -.004], [0, .18, 0], .0006),
        bar(.078, .0020, .048, [.014, .0078, .008], [0, -.26, .008], .0006),
      ], C('#f2ead8'));
    });

    kit.at([0, h, 0], 0, () => kidGloves(kit));
  });
}

/** ── 2. Мелиховское овальное зеркало в глубокой резной ореховой раме чисто НАД планкой вагонки ── */
function ovalMirror(kit, x, y, z) {
  kit.at([x, y, z], PI / 2, () => {
    const rx = .215, ry = .305, N = 56;
    // Многоступенчатый овальный багет из тёмного ореха (нормали строго наружу; нижний край y ≈ 1.42 — чисто выше вагонки!)
    const prof = [[0, 0], [.004, .022], [.009, .031], [.014, .033], [.018, .032],
      [.023, .038], [.029, .042], [.035, .041], [.044, .034], [.048, .024],
      [.052, .021], [.054, .015], [.054, .006], [.050, 0]];
    const frameGeo = sheet(N, prof.length - 1, (u, v) => {
      const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const pi = Math.min(prof.length - 1, Math.round(v * (prof.length - 1)));
      const [dr, dz] = prof[pi];
      return V(ca * (rx + dr), sa * (ry + dr), dz);
    });
    // Непрерывный рисунок ореха вдоль овала, в том числе у стыка UV.
    const { uv: ringUV, normal: normals } = frameGeo.attributes;
    let across = 0;
    for (let row = 0; row < prof.length; row++) {
      if (row) across += Math.hypot(prof[row][0] - prof[row - 1][0], prof[row][1] - prof[row - 1][1]);
      for (let j = 0; j <= N; j++) ringUV.setXY(row * (N + 1) + j, 2 * j / N, .697 + across / .65);
    }
    for (let i = 0; i < normals.count; i += N + 1) {
      const n = V().fromBufferAttribute(normals, i).add(V().fromBufferAttribute(normals, i + N)).normalize();
      for (const j of [i, i + N]) normals.setXYZ(j, n.x, n.y, n.z);
    }
    kit.add('seniWood', frameGeo, C('#d9d3d0'));
    // Тонкий внутренний латунно-позолоченный ободок у самого стекла
    const giltPts = [...Array(N + 1)].map((_, i) => { const a = i / N * TAU; return [Math.cos(a) * (rx + .002), Math.sin(a) * (ry + .002), .022]; });
    kit.add('metal', tube(giltPts, .0045, 5, { closed: true }), BRASS);
    // Само овальное фацетное антикварное зеркальное стекло (нормаль строго в +z внутрь сеней!)
    // Плоскому стеклу достаточно одного веера по контуру рамы.
    const glass = new THREE.CircleGeometry(1, N);
    glass.scale(rx, ry, 1).translate(0, 0, .018);
    kit.add('seniMirror', glass);
  });
}

// Соломенная косичка идёт по окружности. Поперёк неё V отсчитывается по длине
// образующей, чтобы ряды сохранили шаг и на скруглении донышка тульи.
function gardenHat(kit) {
  const n = 64, straw = C('#ffe3a4'), silk = C('#b2666e'), selvedge = C('#db9890');
  const edge = [], ribbon = [], piping = [];
  const polar = (a, r, h) => V(.965 * r * Math.sin(a), h, 1.045 * r * Math.cos(a));
  const foot = a => .097 + .0014 * Math.sin(3 * a + .3);
  const brim = (a, t) => {
    const r = foot(a) + t * (.086 + .004 * Math.sin(a * 3));
    const y = t * (.004 + .004 * Math.sin(3 * a))
      + t * t * (.014 - .039 * Math.cos(a) ** 2 + .008 * Math.sin(a * 3 + .45));
    return polar(a, r, y);
  };
  const circle = (f, count = n) => Array.from({ length: count + 1 }, (_, i) => f(i * TAU / count));
  // На UV-шве усредняем нормали, чтобы при скользящем свете не было рубца.
  const closeSeam = g => {
    const normal = g.attributes.normal;
    for (let i = 0; i < normal.count; i += n + 1) {
      const mean = V().fromBufferAttribute(normal, i).add(V().fromBufferAttribute(normal, i + n)).normalize();
      for (const j of [i, i + n]) normal.setXYZ(j, mean.x, mean.y, mean.z);
    }
    return g;
  };
  const field = sheet(n, 10, (u, v) => brim(TAU * u, v), { uv: (u, v) => [u * 6, v * 1.55], up: true });
  kit.add('seniStraw', closeSeam(field), straw);
  // Узкий двойной подгиб придаёт краю толщину, видимую в профиль.
  edge.push(tube(circle(a => brim(a, 1)), .0021, 6, { closed: true, uvScale: [.23, 7] }));
  edge.push(tube(circle(a => brim(a, .954)), .00125, 5, { closed: true, uvScale: [.15, 7] }));
  for (const g of edge) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  }
  kit.add('seniStraw', edge, C('#ebc582'));

  const profile = [[97, 0], [94.4, 5], [93.2, 14], [92.2, 32], [91.6, 43], [91, 63],
    [89.8, 78], [87.7, 88], [84.6, 95], [79.2, 100], [71, 103.2], [60, 105.3],
    [46, 106], [31, 106.5], [18, 107], [8, 107], [0, 107]];
  const crown = (a, r, y) => {
    const t = r / 97, d = smooth(53, 106, y);
    const h = y + d * (1.6 * Math.sin(2 * a - .4) * t - 4 * Math.exp(-((r * Math.sin(a) / 32) ** 2)) * (1 - t));
    const p = polar(a, (r + 1.4 * t * Math.sin(3 * a + .3)) * .001, h * .001);
    p.x -= d * .004;
    return p;
  };
  let length = 0;
  const rows = profile.map(([r, y], i) => {
    if (i) length += Math.hypot(r - profile[i - 1][0], y - profile[i - 1][1]);
    return length / 56;
  });
  const dome = sheet(n, rows.length - 1, (u, v, i, j) => crown(-TAU * u, ...profile[j]), {
    uv: (u, v) => [u * 4, rows[Math.round(v * (rows.length - 1))]],
  });
  kit.add('seniStraw', closeSeam(trimPoles(dome, n, false, true)), straw);

  // Шёлк облегает нижние ряды тульи, по обеим кромкам узкий тканый рубчик.
  const band = (a, t) => {
    const y = 7 + 33 * t + 1.15 * Math.sin(2 * a);
    return crown(a, 95.9 - .072 * y + .55 * Math.sin(t * 3 * PI), y);
  };
  ribbon.push(closeSeam(sheet(n, 6, (u, v) => band(-u * TAU, v), { uv: (u, v) => [u * .6, v * .035] })));
  for (const v of [.045, .955]) piping.push(tube(circle(a => band(a, v)), .00065, 4, { closed: true }));

  const azimuth = .49;
  const panel = (fn, steps) => {
    ribbon.push(sheet(6, steps, fn, { uv: (u, v) => [u * .026, v * .112] }));
    for (const u of [.035, .965]) {
      const path = Array.from({ length: steps + 1 }, (_, j) => fn(u, j / steps));
      piping.push(tube(path, .00044, 4, { caps: false }));
    }
  };
  for (const side of [-1, 1]) {
    // Две петли сложенной ленты. Одна кромка чуть выше другой.
    panel((u, v) => {
      const q = 2 * u - 1, s = Math.sin(PI * v);
      const a = azimuth + side * (.036 + (.56 + .06 * side) * s + .028 * q * s);
      const r = .103 + .012 * Math.sin(TAU * v) * s + .009 * s + .002 * q * s;
      const h = .024 + .011 * s + q * (.006 + .013 * s) + side * .005 * s
        + .0024 * Math.sin(q * 5 + v * PI) + .002 * Math.cos(TAU * v);
      return polar(a, r, h);
    }, 16);
    // Зазор задан для каждой точки по всей ширине, включая косой срез и кант.
    panel((u, v) => {
      const q = 2 * u - 1;
      const t = .077 + v * (.765 + side * .044 - .049 * q * side * v);
      const a = azimuth + side * (.069 + v * (.21 + .058 * side) + .022 * Math.sin(TAU * v))
        + q * (.05 + .035 * Math.sin(v * 2.4));
      const p = brim(a, t);
      p.y += .00185 + .020 * (1 - v) ** 3 + .0026 * Math.sin(v * 6 + side) ** 2
        + .00125 * (1 + Math.cos(q * PI + v * 6)) + .0025 * v ** 8;
      return p;
    }, 14);
  }
  kit.add('cloth', ribbon, silk);
  kit.add('cloth', piping, selvedge);
  // Стянутая серединка банта.
  const knot = sheet(12, 6, (u, v) => {
    const a = u * TAU, s = Math.sin(v * PI);
    const p = V((v - .5) * .024, .025 + (.016 - .0036 * s) * Math.cos(a), .104 + (.014 - .003 * s) * Math.sin(a));
    return p.applyAxisAngle(V(0, 1, 0), azimuth);
  }, { uv: (u, v) => [u * .10, v * .024] });
  kit.add('cloth', knot, C('#bd7378'));
}

/** ── 3. Яснополянский антикварный дорожный сундук с выпуклой крышкой, коваными полосами, клетчатым пледом и шляпой ── */
function yasnayaTrunk(kit, x, z) {
  occupy(x, z + .24, .94, .46, { y0: 0, y1: .56, walk: false });
  kit.at([x, 0, z], 0, () => {
    const w = .92, d = .44, bodyH = .41, archH = .115;
    const oakTone = C('#eee9e6'), trimTone = C('#c8c3bf');
    // Профиль мягкой выпуклой крышки сундука по глубине zz ∈ [0..d]
    const lidY = zz => {
      const u = clamp((zz / d) * 2 - 1, -1, 1);
      return bodyH + archH * Math.pow(Math.max(0, 1 - u * u), .72);
    };

    const fittings = [];
    const trim = [
      board(w + .022, .036, d + .022, [0, .018, d / 2], .005, .57, .72),
      board(w + .014, .032, .014, [0, .14, d + .004], .003, .05, .53),
      board(w + .014, .032, .014, [0, .28, d + .004], .003, .76, .32),
      board(w + .024, .028, d + .024, [0, bodyH - .004, d / 2], .005, .33, .11),
    ];
    const wood = [board(w, bodyH, d, [0, bodyH / 2, d / 2], .005, .51, .44)];

    // Свод и щёчки построены по одному лекалу. Так у торцов
    // не проступают зубцы от пересечения двух слегка разных дуг.
    const n = 22, radius = w / 2 + .010;
    const arch = [], arc = [0];
    for (let j = 0; j <= n; j++) {
      const zz = lerp(-.004, d + .004, j / n), yy = lidY(zz);
      if (j) arc.push(arc[j - 1] + Math.hypot(zz - arch[j - 1][0], yy - arch[j - 1][1]));
      arch.push([zz, yy]);
    }
    const lip = [[-radius, .006], [.002 - radius, .001], [.006 - radius, 0],
      [radius - .006, 0], [radius - .002, .001], [radius, .006]];
    wood.push(sheet(lip.length - 1, n, (u, v, i, j) => {
      const [x, drop] = lip[i];
      return V(x, arch[j][1] - drop, arch[j][0]);
    }, { uv: (u, v) => [.37 + lip[Math.round(u * (lip.length - 1))][0] / 1.05, .14 + arc[Math.round(v * n)] / .65] }));
    for (const side of [-1, 1]) {
      const cheek = sheet(1, n, (u, v, i, j) => {
        const [zz, yy] = arch[j], top = side < 0 ? i === 1 : i === 0;
        return V(side * radius, top ? yy - .006 : bodyH - .009, zz);
      });
      const { position: p, uv } = cheek.attributes;
      for (let i = 0; i < p.count; i++) uv.setXY(i, .25 + p.getZ(i) / 1.05, p.getY(i) / .65);
      wood.push(cheek);
    }
    kit.add('seniOak', wood, oakTone);
    kit.add('seniOak', trim, trimTone);

    // Короткие гнутые накладки охватывают только угол доски.
    // Обе полки опираются на стенки между обвязками.
    const studs = [];
    for (const s of [-1, 1]) {
      for (const y of [.056, .376]) {
        fittings.push(
          bar(.055, .026, .005, [s * (w / 2 - .024), y, d + .002], [0, 0, 0], .0015),
          bar(.005, .026, .051, [s * (w / 2 + .002), y, d - .024], [0, 0, 0], .0015),
        );
        studs.push(ball(.0036, [s * (w / 2 - .039), y, d + .004], 6),
          ball(.0036, [s * (w / 2 + .004), y, d - .039], 6));
      }
      const px = s * (w / 2 + .004), hy = .245;
      fittings.push(
        bar(.009, .052, .128, [px, hy, d / 2], [0, 0, 0], .003),
        ...[-.038, .038].map(dz => put(new THREE.TorusGeometry(.009, .003, 5, 10), [px + s * .007, hy, d / 2 + dz], [0, PI / 2, 0])),
        tube([[px + s * .012, hy, d / 2 - .038], [px + s * .026, hy - .036, d / 2 - .032], [px + s * .028, hy - .044, d / 2], [px + s * .026, hy - .036, d / 2 + .032], [px + s * .012, hy, d / 2 + .038]], .0048, 6, { steps: 10, caps: false }),
      );
    }
    // Щиток с фигурным низом, шарнир на пояске крышки и скважина под бородку ключа.
    const shield = new THREE.Shape();
    shield.moveTo(-.037, .393); shield.lineTo(.037, .393); shield.lineTo(.037, .335);
    shield.bezierCurveTo(.016, .335, .017, .317, 0, .317);
    shield.bezierCurveTo(-.017, .317, -.016, .335, -.037, .335); shield.closePath();
    fittings.push(sawn(shield, .008, 4, .002).translate(0, 0, d + .0035),
      bar(.026, .041, .011, [0, .384, d + .011], [0, 0, 0], .003));
    studs.push(put(new THREE.CylinderGeometry(.006, .006, .049, 10), [0, .403, d + .015], [0, 0, PI / 2]));
    for (const sx of [-.027, .027]) for (const y of [.345, .382]) studs.push(ball(.0035, [sx, y, d + .007], 6));
    kit.add('seniBrass', fittings, C('#987b50'));
    kit.add('seniBrass', studs, C('#b29a6e'));
    kit.add('iron', [new THREE.CircleGeometry(.0058, 12).translate(0, .35, d + .008),
      bar(.006, .012, .001, [0, .341, d + .008], [0, 0, 0], 0)]);

    // ── Сложенный шерстяной дорожный клетчатый плед (как в Ясной Поляне!), мягко перекинутый через левую половину крышки ──
    const plaidPt = (u, v) => {
      const px = lerp(-.38, -.03, u) + .008 * Math.sin(v * 6) * smooth(.55, 1, v);
      // v ∈ [0..0.60]: лежит по дуге выпуклой крышки; v ∈ [0.60..1.0]: мягко спадает вдоль передней стенки сундука!
      const wrapEnd = .58;
      if (v <= wrapEnd) {
        const t = v / wrapEnd;
        const zz = lerp(.05, d + .018, t);
        const fold = .007 * Math.sin(u * 14 + t * 4) + .010 * Math.sin(u * PI);
        return V(px, lidY(clamp(zz, 0, d)) + .013 + fold, zz);
      }
      const s = (v - wrapEnd) / (1 - wrapEnd);
      const drop = s * .295;
      const py = lidY(d) + .012 - drop;
      const wave = .008 * Math.sin(u * 15 + s * 3.5) * smooth(0, .35, s) + .006 * Math.sin(u * PI);
      return V(px + .005 * s * (u - .5), py, d + .022 + .014 * Math.sin(s * PI * .7) + wave);
    };
    kit.add('seniPlaid', sheet(18, 22, plaidPt, { uv: (u, v) => [u * 1.15, v * 1.65], up: true }));
    // У ленты и пледа общие 18 отрезков кромки. Плотность пряжи и
    // распушённые концы усредняются в альфа-канале при уменьшении.
    kit.add('seniFringe', sheet(18, 4, (u, t) => {
      const p = plaidPt(u, 1);
      const drift = .0028 * Math.sin(u * 19 + t * 2);
      return V(p.x + drift * t, p.y + .001 - (.053 + .003 * Math.cos(12 * u)) * t,
        p.z + .0009 + t * (.005 * t + drift));
    }, { uv: (u, t) => [u, 1 - t] }));

    kit.at([.21, lidY(d / 2) + .0002, d / 2], -.12, () => gardenHat(kit));
  });
}

/** ── 4. Старинные русские резиновые калоши «Треугольник» конца XIX века: миндалевидный носок, рант, каблучок, пяточная «шпорка» и бордовая фланелевая подкладка ── */
function galoshes(kit, pairs) {
  const flannel = C('#7c222a'), insoleCol = C('#6a1b22');
  for (const [x, z, ry, side] of pairs) {
    // side: +1 — правая калоша (внутренняя сторона свода +x), -1 — левая калоша (-x)
    kit.at([x, 0, z], ry, () => {
      const zBack = -.132, zFront = .144;
      const centerX = t => -side * (.0044 * Math.sin(t * PI) - .0052 * smooth(.55, 1.0, t));
      // Анатомический контур подошвы в плане (мягко скруглённый миндалевидный носок, выраженная талия свода, округлая пятка)
      const footPlan = a => {
        const ca = Math.cos(a), sa = Math.sin(a), t = (1 + ca) * .5;
        const pz = lerp(zBack, zFront, t);
        const waist = -.0112 * Math.exp(-Math.pow((t - .34) / .14, 2));
        const ballB = .0046 * Math.exp(-Math.pow((t - .68) / .18, 2));
        const isInner = sa * side > 0;
        const asym = isInner
          ? (-.0032 * Math.exp(-Math.pow((t - .36) / .14, 2)) + .0020 * smooth(.65, .96, t))
          : (.0024 * Math.exp(-Math.pow((t - .58) / .18, 2)) - .0024 * smooth(.72, .98, t));
        const wEnv = lerp(.0445, .0415, smooth(.70, 1.0, t)) + waist + ballB + asym;
        return { x: centerX(t) + sa * wEnv, z: pz, t };
      };
      // Высота нижней плоскости подошвы: каблук (y=0) → выемка свода (+5.5 мм) → пучок (y=0) → лёгкий живой подъём мыска (toe spring +6 мм)
      const soleBotY = pz => {
        const archLift = .0055 * smooth(-.052, -.040, pz) * (1 - smooth(-.006, .022, pz));
        const toeSpring = .0060 * Math.pow(smooth(.082, zFront, pz), 1.65);
        return archLift + toeSpring;
      };
      // Линия ранта: выраженный каблучок 16.5 мм спереди переходящий в аккуратную 9-мм подошву
      const weltY = pz => soleBotY(pz) + lerp(.0165, .0092, smooth(-.050, .016, pz));
      // Изящный глубокий вырез-горловина с плавной «лодочной» дугой (мягко закруглённый задник 6.7 см → прогиб под щиколоткой 3.9 см → округлый свод союзки 5.7 см)
      const mouthPt = a => {
        const ca = Math.cos(a), sa = Math.sin(a), tm = (1 + ca) * .5;
        const pz = lerp(-.119, .024, tm);
        const tFoot = clamp((pz - zBack) / (zFront - zBack));
        const rx = lerp(.029, .0315, Math.sin(tm * PI)) * lerp(.86, .95, tm);
        // smooth() даёт нулевую производную dy/dz на самой пятке и на своде — плавное скругление без острого уголка!
        const heelRise = .028 * smooth(.48, .0, tm);
        const vampRise = .018 * smooth(.36, 1.0, tm);
        return { x: centerX(tFoot) + sa * rx, y: .039 + heelRise + vampRise, z: pz };
      };
      // Кубическая кривая Безье от ранта (v=0) через объёмный мысок/пятку к кромке горловины (v=1)
      const upperPt = (a, v) => {
        const ca = Math.cos(a), p0 = footPlan(a), y0 = weltY(p0.z), p1 = mouthPt(a);
        const toeW = smooth(-.15, .85, ca), heelW = smooth(.15, -.85, ca);
        const b1x = p0.x * lerp(1.012, 1.022, toeW);
        const b1y = y0 + lerp(.013, .027, toeW) + .007 * heelW;
        const b1z = p0.z + .0028 * toeW - .0040 * heelW;
        const b2x = lerp(p0.x, p1.x, lerp(.68, .44, toeW));
        const b2y = lerp(y0 + .024, p1.y - .003, .85) + .004 * toeW;
        const b2z = lerp(p0.z, p1.z, lerp(.62, .36, toeW)) - .002 * heelW;
        const iv = 1 - v, c0 = iv * iv * iv, c1 = 3 * iv * iv * v, c2 = 3 * iv * v * v, c3 = v * v * v;
        return V(
          c0 * p0.x + c1 * b1x + c2 * b2x + c3 * p1.x,
          c0 * y0 + c1 * b1y + c2 * b2y + c3 * p1.y,
          c0 * p0.z + c1 * b1z + c2 * b2z + c3 * p1.z,
        );
      };

      // 1) Цельный гладкий полуглянцевый корпус калоши (нормали строго наружу)
      // Общий шаг вдоль шва корпуса, ранта и выреза не даёт щелей.
      const outline = 48;
      const upper = sheet(outline, 12, (u, v) => upperPt((1 - u) * TAU, v));

      // 2) Подошва + выраженный 16.5-мм каблучок + аккуратный выступающий по периметру рант (0 мм провала в пол!)
      const soleProf = [
        { k: 0.000, y: (b, w) => b },
        { k: 0.985, y: (b, w) => b },
        { k: 1.015, y: (b, w) => b + .0014 },
        { k: 1.022, y: (b, w) => w - .0032 },
        { k: 1.058, y: (b, w) => w - .0022 }, // выступающий рант калоши
        { k: 1.058, y: (b, w) => w + .0008 }, // верхний обрез ранта (ловит тонкий резиновый блик)
        { k: 0.992, y: (b, w) => w + .0016 }, // герметичный стык с корпусом
      ];
      const sole = sheet(outline, soleProf.length - 1, (u, v) => {
        const a = (1 - u) * TAU, p = footPlan(a), sb = soleBotY(p.z), wy = weltY(p.z);
        const cx = centerX(p.t), s = soleProf[Math.min(soleProf.length - 1, Math.round(v * (soleProf.length - 1)))];
        return V(cx + (p.x - cx) * s.k, s.y(sb, wy), p.z * (.02 + .98 * Math.min(1, s.k > 0 ? s.k : 0)));
      });

      // 3) Мягко загнутая тонкая кромка-валик по всему вырезу горловины
      const rimPts = [...Array(outline + 1)].map((_, i) => {
        const m = mouthPt(i / outline * TAU);
        return [m.x, m.y, m.z];
      });
      const collarRim = tube(rimPts, .0027, 5, { closed: true });

      // 4) Тонкая рельефная дугообразная полоска-присоюзка на мыске, плавно сходящая на нет у самого ранта
      const capPts = [...Array(21)].map((_, i) => {
        const t = i / 20, a = lerp(-1.26, 1.26, t), v = .42 * Math.pow(Math.max(0, Math.cos(a * (PI / 2.52))), 1.15);
        const p = upperPt(a, v);
        return [p.x * 1.003, p.y + .0004, p.z + .0004];
      });
      const toeBead = tube(capPts, t => .0011 * Math.sin(t * PI), 4, { caps: false });

      // 5) Деликатная пяточная «шпорка» сзади на пятке (для снимания калоши носком другой ноги)
      const spur = sheet(10, 5, (u, v) => {
        const ang = (u - .5) * PI, ca = Math.cos(ang), sa = Math.sin(ang);
        const phi = (v - .5) * PI, cp = Math.cos(phi), sp = Math.sin(phi);
        const sx = sa * .0115 * (.65 + .35 * cp);
        const sy = .0245 + sp * .0042 + .0018 * ca * cp;
        const sz = -.128 - ca * (.004 + .0075 * cp);
        return V(sx, sy, sz);
      });

      kit.add('rubber', [upper, sole, collarRim, toeBead, spur]);

      // 6) Знаменитая мягкая бордово-красная фланелевая подкладка внутри (отстоит на 3.2–4.2 мм внутрь от резины — 0 проступания!)
      const innerPt = (a, v) => {
        const ca = Math.cos(a), p = upperPt(a, v), tFoot = clamp((p.z - zBack) / (zFront - zBack));
        const cx = centerX(tFoot);
        const shrinkX = lerp(.13, .085, v);
        const ix = lerp(p.x, cx, shrinkX);
        const zInset = lerp(.0042, .0022, v);
        const iz = p.z - ca * zInset;
        const floorY = weltY(p.z) + .0038;
        const dropY = lerp(.0035, .0012, v) * smooth(-.3, .7, ca) + .0010 * v;
        const iy = Math.max(floorY, p.y - dropY);
        return V(ix, iy, iz);
      };
      // Внутренние стенки (a = u * TAU → нормали строго ВНУТРЬ полости калоши!)
      const liningWall = sheet(32, 5, (u, v) => innerPt(u * TAU, v));
      // Мягкая бордовая стелька на дне (нормали строго вверх в +y)
      const insole = sheet(32, 2, (u, v) => {
        const a = u * TAU, edge = innerPt(a, 0), tFoot = clamp((edge.z - zBack) / (zFront - zBack));
        const cx = centerX(tFoot), cz = lerp(-.055, .025, (1 + Math.cos(a)) * .5);
        const px = lerp(cx, edge.x, v), pz = lerp(cz, edge.z, v);
        return V(px, weltY(pz) + .0040 + .0014 * (1 - v) * Math.exp(-Math.pow((pz + .02) / .04, 2)), pz);
      }, { up: true });
      kit.add('cloth', [liningWall], flannel);
      kit.add('cloth', [insole], insoleCol);
    });
  }
}

/** ── 5. Яснополянская настенная дубовая вешалка с латунными крючками (пелерина, зонтик, корзинка, канотье) ── */
function wallCoatRack(kit, x, z) {
  kit.at([x, 0, z], -PI / 2, () => {
    const w = 1.10, yRail = 1.72;
    kit.add('seniOak', [
      board(w, .118, .022, [0, yRail, .011], .005, .48, .765),
      board(w + .024, .018, .028, [0, yRail + .056, .014], .004, .27, .084),
      board(w + .018, .014, .026, [0, yRail - .056, .013], .004, .66, .65),
    ], C('#e2dcda'));
    const hooks = [-.396, -.076, .129, .418];
    for (const hx of hooks) {
      const reach = hx === hooks[1] ? .016 : 0;
      kit.add('metal', [
        bar(.024, .054, .006, [hx, yRail, .024], [0, 0, 0], .002),
        tube([[hx, yRail + .014, .024], [hx, yRail + .034, .062], [hx, yRail + .068, .082]], .0044, 6, { steps: 6, caps: false }),
        tube([[hx, yRail - .014, .024], [hx, yRail - .042, .064 + reach], [hx, yRail - .034, .091 + reach], [hx, yRail - .014, .095 + reach]], .0044, 6, { steps: 8, caps: false }),
        ball(.0076, [hx, yRail + .068, .082], 6),
        ball(.0072, [hx, yRail - .014, .095 + reach], 6),
      ], BRASS);
    }
    kit.at([hooks[0], 1.664, 0], 0, () => summerCape(kit));
    kit.at([hooks[1] - .037, 1.692 - .815, .082], 0, () => foldedParasol(kit, .815, '#e7d9bc', '#a67e54'));
    // Внутренняя дуга ручки опирается на седло нижнего рожка.
    kit.tilt([hooks[2], 1.682, .070], [-.112, .095, -.034], () => willowBasket(kit));
    kit.tilt([hooks[3], yRail - .002, .059], [1.46, 0, -.05], () => {
      kit.add('straw', hatGeo([[0, .080], [.068, .079], [.080, .072], [.082, .012], [.090, .005], [.144, .004], [.162, .007]], 0, .04));
      kit.add('cloth', lathe([[.0838, .012], [.0834, .036]], 48), C('#232226'));
    });
  });
}

// Пелерина висит за петельку на нижнем рожке. Запах и округлая кайма
// выкроены из одного полотна, тесьма окрашена прямо по рядам его сетки.
function summerCape(kit) {
  const { sin, cos, exp } = Math;
  const oat = C('#ffedca', 1.40), ivory = C('#fff6e2', 1.48), sage = C('#8badab', 1.1);
  const linen = (n, m, sample) => {
    const colors = [], coords = [];
    const g = sheet(n, m, (u, v, i, j) => {
      const [p, s, t, dye, k] = sample(u, v, i, j);
      // Долевая на разложенной веером выкройке.
      const a = (s - .5) * 2.72, r = (.074 + t * .48) / .32;
      coords.push(r * sin(a), -r * cos(a));
      colors.push(k * dye[0], k * dye[1], k * dye[2]);
      return p;
    });
    g.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add('seniLinen', g);
  };
  // s идёт от внутренней полы через спинку к наружной. У крючка лён
  // собран в горсть, ниже распускаются глубокие и мелкие косые складки.
  const angle = (s, t) => -.11 + (TAU + .25 + .47 * t + .056 * sin(PI * t)) * s;
  const fold = (a, t) => .70 * sin(8 * a + .47 * sin(5 * t + a) + t)
    + .38 * cos(13 * a - 1.6 * t + .5) + .22 * sin(5 * a - 3.7 * t);
  const drape = (s, t, roll = 0) => {
    const a = angle(s, t), c = cos(a), b = sin(a);
    const q = (.002 + .026 * (1 - exp(-4 * t))) * fold(a, t) * (.32 + .68 * smooth(-.65, .6, c));
    const width = .03 + .215 * (1 - (1 - t) ** 1.35) + .006 * sin(7 * t);
    const depth = .018 + .045 * (1 - (1 - t) ** 2.5);
    const lap = (.006 + .018 * t + .01 * sin(PI * t)) * smooth(.815, .969, s);
    return V(.008 * sin(5 * t) - .014 * t + b * (width + .47 * q + roll * .70),
      -.486 * t - (.038 * (1 + c) + .008 * b) * (1 - t) ** 2.4 + .006 * sin(3 * a + 5 * t) * sin(PI * t),
      .065 + depth + .012 * sin(PI * t) - .009 * t + c * (depth + q + roll) + lap);
  };
  const hem = s => {
    const a = angle(s, 1);
    return .958 - .134 * sin(a) ** 2 - .041 * sin(2 * a + .2) + .018 * cos(5 * a + 1.2)
      + .014 * sin(8 * a) - .088 * smooth(.932, 1, s);
  };
  const n = 120, rows = 21;
  const braid = [[.095, oat], [.086, ivory], [.079, sage], [.071, ivory], [.059, ivory],
    [.052, sage], [.041, sage], [.029, sage], [.021, ivory], [.009, ivory], [0, oat]];
  linen(n, rows + braid.length - 1, (s, v, i, j) => {
    const bottom = hem(s), [h, dye] = braid[Math.max(0, j - rows)];
    const t = j < rows ? (bottom - h) * j / rows : bottom - h;
    const a = angle(s, t), c = cos(a);
    const k = (.94 + .16 * fold(a, t)) * (.73 + .27 * smooth(-.87, .23, c))
      * (.68 + .32 * smooth(.11, .24, t)) * (.72 + .28 * smooth(.06, .14, s));
    const weave = j === rows + 6 && i % 4 === 2 ? ivory : dye;
    const color = i === n ? ivory : i === n - 1 ? sage : weave;
    return [drape(s, t), s, t, color, k];
  });
  // Лёгкие фестоны продолжают нижний срез. Раппорт отмерен по длине
  // извилистого края, в глубоких складках кружево не сжимается.
  const arc = [0];
  const edge = s => drape(s, hem(s));
  for (let i = 1; i <= n; i++) arc.push(arc[i - 1] + edge(i / n).distanceTo(edge((i - 1) / n)));
  kit.add('pillowLace', sheet(n, 3, (s, v) => {
    const a = angle(s, hem(s)), p = edge(s);
    return p.add(V(.005 * v * sin(a), -.028 * v, v * cos(a) * (.004 + .003 * sin(a * 9))));
  }, { uv: (s, v) => [arc[Math.round(s * n)] / .113, 1 - v] }), ivory);

  // Под запах заходят пять звеньев горловины. Воротник втачан точно
  // по остальным, отогнут наружу и мягко закруглён с обеих сторон застёжки.
  const collar = n - 5;
  linen(collar, 14, (u, v, i, j) => {
    const curve = .059 * v ** 6;
    const s = lerp(5 / n + .033 * smooth(0, .63, v) + curve, 1 - .014 * v - curve, u);
    const a = angle(s, 0), t = v * (.139 + .036 * cos(a) + .014 * sin(a));
    const p = drape(s, t, .016 * sin(PI * v) + .010 * v);
    p.y += .010 * sin(PI * v) + .006 * v ** 8 * smooth(.062, 0, Math.min(u, 1 - u));
    const dye = j === 12 || i === 1 || i === collar - 1 ? sage : ivory;
    return [p, s, t, dye, .88 + .1 * sin(v * PI) + .10 * cos(a)];
  });
  const pin = drape(1, .132);
  kit.tilt([pin.x + .002, pin.y, pin.z + .010], [0, .11, -.23], () => {
    kit.add('metal', new THREE.SphereGeometry(.014, 16, 8).scale(.85, 1, .42), BRASS);
    kit.add('china', new THREE.SphereGeometry(.0115, 12, 6).scale(.80, 1, .48).translate(0, 0, .003), C('#fff1cf'));
  });
  // Внутри петли радиус рожка 4,4 мм, центр в седле его нижней дуги.
  const loop = Array.from({ length: 13 }, (_, i) => {
    const a = i * PI / 12;
    return V(.0088 * cos(a), .01368 + .0088 * sin(a), .06768);
  });
  kit.add('seniLinen', tube([drape(.438, .009), ...loop, drape(.562, .009)],
    .0044, 6, { caps: false, uvScale: [.08, 3] }), ivory);
}

function willowBasket(kit) {
  const { sin, cos } = Math;
  // На овале 42 стойки. Пропускаем три полотна по 14 стоек и 24 ряда
  // плетения. Внизу атласа — распущенный вдоль волокон прут для кос и ручки.
  const wicker = 'seniWicker', offset = .025;
  const weave = (u, v) => [u, (132 + 528 * v) / 704];
  const cord = (n, path, r, shade, sides = 5, closed = false) => {
    const g = tube(Array.from({ length: n + 1 }, (_, i) => path(i / n + (closed ? .25 : 0))), r, sides, { closed, caps: false });
    const { uv, position, normal } = g.attributes;
    // После переноса вдоль витка рамка трубки чуть повёрнута. Замыкаем
    // сечение за креплением ручки, сохраняя независимые UV на стыке.
    if (closed) for (let j = 0; j <= sides; j++) {
      const end = n * (sides + 1) + j;
      position.copyAt(end, position, j);
      normal.copyAt(end, normal, j);
    }
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 5, .034 + .12 * uv.getX(i));
    kit.add(wicker, g, shade);
  };
  // От плоской пятки к выпуклым бокам с перехватом под ободом.
  // По длинным сторонам край слегка просел под натяжением ручки.
  const bowl = (a, t, d = 0) => {
    const b = t * (1 - t), s = sin(a), c = cos(a);
    const lift = .013 * s * s + .0015 * sin(3 * a) - .0014 * cos(5 * a);
    const y = -.303 + .139 * (t - .54 * b * (1 - t)) + lift * t * t;
    const grain = .0016 * sin(3 * a + 1.4 * t) + .001 * cos(7 * a - t) + .0006 * sin(11 * a + t);
    return V((.097 + .041 * t + .131 * b + grain + d) * s, y,
      offset + (.068 + .031 * t + .097 * b + grain + d) * c);
  };
  const swell = (a, row) => .004 + .00115 * cos(21 * a + PI * (row - 1));
  const wall = inside => {
    const n = inside ? 56 : 84, rows = inside ? 12 : 25, color = [];
    const g = sheet(n, rows, (u, v, i, j) => {
      const a = TAU * (inside ? u : 1 - u), t = inside ? v : clamp((j - .5) / 24);
      const p = bowl(a, t, inside ? -.005 : swell(a, j));
      if (inside) p.y += .004 * (1 - t);
      else p.y += (.0026 * sin(4 * a + 3 * t) + .0013 * sin(9 * a - 6 * t)) * sin(t * PI);
      const k = inside ? .25 + .47 * t ** 2 : (.6 + .4 * smooth(0, .34, t)) *
        (1 - .31 * smooth(.89, 1, t)) * (.98 + .065 * sin(5 * a + 4 * t) + .05 * cos(7 * a - t));
      color.push(k, k * .96, k * .88);
      return p;
    }, { uv: (u, v) => weave(inside ? 3 * u + 1 / 14 : 3 * (1 - u), inside ? v : clamp((25 * v - .5) / 24)) });
    const { normal } = g.attributes;
    for (let j = 0; j <= rows; j++) {
      const i = j * (n + 1);
      const p = V().fromBufferAttribute(normal, i).add(V().fromBufferAttribute(normal, i + n)).normalize();
      normal.setXYZ(i, p.x, p.y, p.z); normal.copyAt(i + n, normal, i);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    kit.add(wicker, g);
  };
  wall(false); wall(true);

  // Плетёное дно с вогнутым стыком со стенкой, снизу двойной витой след.
  for (const top of [true, false]) {
    const n = top ? 56 : 84, floor = new THREE.CircleGeometry(1, n);
    const { position, uv } = floor.attributes;
    for (let i = 0; i <= n + 1; i++) {
      const a = (top ? 1 : -1) * TAU * (i - 1) / n;
      const p = bowl(a, 0, top ? -.005 : swell(a, 0));
      if (top) p.y += .004;
      if (!i) p.set(0, top ? -.296 : -.305, offset);
      position.setXYZ(i, p.x, p.y, p.z);
      uv.setXY(i, ...weave(.5 + p.x * 4, .5 + (p.z - offset) * 7));
    }
    floor.computeVertexNormals();
    kit.add(wicker, floor, C('#ffe8d1', top ? .30 : .57));
  }
  for (const sign of [-1, 1]) cord(112, u => {
    const a = TAU * u, p = bowl(a, 0, .002 + sign * .0027 * sin(14 * a));
    p.y += .002 + sign * .0031 * cos(14 * a);
    return p;
  }, .0049, sign > 0 ? [.78, .66, .56] : [.59, .46, .37], 4, true);

  // Под косой спрятаны концы стоек. Три ветви по очереди выходят
  // на лицо и уходят под соседнюю, по наружному краю и со стороны горловины.
  cord(56, u => bowl(TAU * u, 1), .0065, [.37, .28, .21], 6, true);
  for (const [i, shade] of [[0, [.88, .79, .69]], [1, [1.01, .95, .89]], [2, [.69, .56, .44]]]) {
    cord(220, u => {
      const a = TAU * u, b = 10 * a + i * TAU / 3 + .44 * sin(2 * a);
      const p = bowl(a, 1, .0043 * sin(2 * b));
      p.y += .0058 * sin(b);
      return p;
    }, .00485, shade, 6, true);
  }

  // Ручка из трёх скрученных лоз. У основания они входят в стенку,
  // проходя под обвязкой из узкой ленты расщеплённой ивы.
  const arch = t => {
    const a = PI * t, s = sin(a), c = cos(a);
    return V(-.138 * c, -.155 + .165 * s - .0015 * c, offset * (1 - s));
  };
  const wrap = (t, a, r) => {
    const c = cos(t * PI), s = sin(t * PI);
    return arch(t).add(V(-c * sin(a), s * sin(a), cos(a)).multiplyScalar(r));
  };
  const tie = t => .34 + .66 * smooth(0, .022, Math.min(t, 1 - t));
  for (const [i, shade] of [[0, [.86, .72, .57]], [1, [.59, .42, .28]], [2, [1, .90, .77]]]) {
    cord(90, t => wrap(t, TAU * (9 * (t - .5) + i / 3) - PI / 2, .0048 * tie(t)), t => .0052 * tie(t), shade, 6);
  }
  for (const sign of [-1, 1]) {
    const at = t => sign === 1 ? 1 - t : t;
    cord(49, q => wrap(at(.022 + .032 * q), 3.5 * TAU * q, .009 * tie(q)), .0027, [.78, .64, .54], 5);
    for (const step of [-1, 1]) {
      const edge = (t, d, a, lift = 0) => {
        const p = bowl(sign * (PI / 2 + step * a), t, d);
        p.y += lift;
        return p;
      };
      const lashing = new THREE.CatmullRomCurve3([
        edge(.84, 0, .16), edge(.91, .0059, .14), edge(.98, .008, .099), edge(1, .010, .084),
        edge(1, .007, .041, .0095), wrap(at(.032), PI / 2, .006),
      ]);
      cord(14, t => lashing.getPoint(t), .0027, [.88, .75, .62], 5);
    }
  }

  // Салфетка сложена по косой, нижний угол подогнут по дну.
  // Обе вишнёвые полосы вытканы в самом полотне, без накладных слоёв.
  const linen = C('#fff4dc'), cherry = C('#96323c');
  const knots = [0, .025, .05, .055, .089, .094, .11, .115, .13, .135,
    .2, .27, .34, .41, .48, .55, .62, .69, .78, .88, 1];
  const last = knots.length - 1, colors = [];
  const napkin = sheet(last, last, (s, t, i, j) => {
    const u = knots[i], v = knots[j], a = u - v, h = (u + v) / 2;
    // Свободный кончик возвращается к зрителю по косой линии сгиба.
    const turn = smooth(.59, 1.075, h), bend = h + .19 * a;
    const curl = smooth(.147, -.01, bend);
    const pleat = .009 * cos(7 * a + 3 * h) + .006 * sin(13 * a - 3 * h + .4);
    const x = -.051 + .061 * a + .011 * cos(4 * h - .3) + .039 * turn + .004 * smooth(.5, .68, h) + .004 * sin(6 * a) + .012 * curl;
    const y = -.111 - .25 * h + .009 * sin(4 * a + 1.5 * h) + .002 * cos(7 * a) - .031 * clamp(1 - bend / .138) ** 3;
    const z = offset - .086 * Math.sqrt(1 - (x / .14) ** 2) + .017 - .00475 * smooth(.44, .29, h) + pleat + .087 * turn + .031 * curl;
    const hem = Math.min(u, v);
    const red = (hem >= .055 && hem <= .089) || (hem >= .115 && hem <= .13);
    const k = (.99 + 9 * pleat) * (1 - .67 * smooth(.125, .71, h));
    const dye = red ? cherry : linen;
    colors.push(k * dye[0], k * dye[1], k * dye[2]);
    const base = -.29605 - .0022 * Math.hypot(x / .092, (z - offset) / .063) + 9 * pleat * pleat;
    const b = clamp(.5 + (y - base) / .044);
    return V(x, lerp(base, y, b) + .022 * b * (1 - b), z);
  }, { uv: (u, v) => [knots[Math.round(u * last)] * .5, knots[Math.round(v * last)] * .5] });
  napkin.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const edge = Array.from({ length: 2 * last + 1 }, (_, i) =>
    V().fromBufferAttribute(napkin.attributes.position, i < last ? last - i : (i - last) * (last + 1)));
  const hem = tube(edge, .00083, 4, { caps: false, uvScale: [.015, 3.1] });
  kit.add('seniLinen', hem, C('#f7e9d4', .84));
  kit.add('seniLinen', napkin);
}

/** ── 6. Яснополянский круглый настенный барометр-анероид в ореховой и латунной оправе ── */
function wallBarometer(kit, x, y, z) {
  kit.at([x, y, z], -PI / 2, () => {
    const R = .118;
    // Ступенчатый точёный ореховый корпус
    const bezel = lathe([[0, 0], [R + .022, 0], [R + .024, .014], [R + .014, .028],
      [R + .002, .034], [R - .004, .024]], 48, { uvScale: [1, .31] });
    kit.add('seniWood', bezel.rotateX(PI / 2), C('#e0d9d6'));
    // Латунный безель и верхнее подвесное колечко
    kit.add('metal', [
      put(new THREE.TorusGeometry(R, .0065, 5, 40), [0, 0, .034]),
      put(new THREE.TorusGeometry(.016, .0032, 4, 10), [0, R + .034, .012]),
      ball(.008, [0, R + .018, .014], 6),
    ], BRASS);
    // Антикварный русский эмалевый циферблат + выпуклое стекло
    kit.add('barometerDial', put(new THREE.CircleGeometry(R - .003, 40), [0, 0, .032]));
    kit.add('glass', put(lathe([[0, .012], [R * .5, .010], [R * .95, .002], [R, 0]], 32), [0, 0, .032], [PI / 2, 0, 0]));
  });
}

/** ── 7. Мелиховская высокая ореховая подставка для зонтов и тростей в солнечном углу ── */
function umbrellaStand(kit, x, z) {
  occupy(x, z, .27, .27, { y0: 0, y1: 1.02, walk: false, ao: true });
  kit.at([x, 0, z], 0, () => {
    // Ореховый корпус с продольным распилом. Цоколь и горловина
    // выточены поперёк волокон, у закраины видна внутренняя стенка.
    const wood = (profile, tone, offset, upright = false) => {
      const g = lathe(profile, 32);
      const { position: p, uv } = g.attributes;
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        if (upright) uv.setXY(i, offset + p.getY(i) / 1.05, u);
        else uv.setXY(i, u, offset + v * .18);
      }
      kit.add('seniWood', g, C(tone));
    };
    wood([
      [.101, .044], [.102, .075], [.104, .168], [.108, .381], [.110, .46],
    ], '#f5efed', .17, true);
    wood([
      [0, .001], [.116, .001], [.12, .004], [.12, .012], [.119, .014],
      [.114, .016], [.114, .021], [.118, .025], [.118, .03], [.114, .034],
      [.109, .035], [.104, .042], [.102, .049], [.104, .052], [.104, .057], [.101, .061],
    ], '#c8c1bd', .34);
    wood([
      [.109, .439], [.113, .441], [.114, .445], [.113, .448], [.110, .450],
      [.111, .458], [.115, .465], [.120, .47], [.121, .476], [.12, .482],
      [.116, .486], [.109, .488], [.103, .487], [.099, .482], [.098, .472], [.098, .454],
    ], '#ddd6d1', .53);
    wood([[.098, .454], [.091, .084], [.087, .036]], '#958d88', .15, true);
    // Съёмный поддон с завальцованным краем и два узких чеканных обруча.
    kit.add('metal', lathe([
      [.087, .036], [.088, .071], [.09, .073], [.089, .077], [.086, .077],
      [.084, .073], [.084, .045], [.081, .042], [0, .042],
    ], 24), TARNISH);
    for (const [y, r] of [[.095, .1026], [.405, .1089]]) {
      kit.add('metal', lathe([
        [r - .001, y - .008], [r + .002, y - .007], [r + .0022, y - .005],
        [r + .0018, y + .005], [r + .0025, y + .007], [r - .001, y + .008],
      ], 32), BRASS);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        kit.add('metal', ball(.0028, [Math.sin(a) * (r + .002), y, Math.cos(a) * (r + .002)], 5), BRASS);
      }
    }
    // Три разные оси наклона от поддона через просвет горловины.
    const lean = ([bx, bz], [rx, rz], ry, draw) => {
      const dx = rx - bx, dz = rz - bz, dy = .48 - .042;
      const c = Math.cos(ry), s = Math.sin(ry);
      const tilt = Math.atan2(dx * s + dz * c, dy);
      const roll = Math.asin((dz * s - dx * c) / Math.hypot(dx, dy, dz));
      kit.tilt([bx, .042, bz], [tilt, ry, roll], draw);
    };
    lean([.028, -.018], [.051, -.036], -.21, () => foldedParasol(kit, .967, '#30303c', '#645044', true));
    lean([-.024, -.013], [-.056, -.016], 2.62, () => foldedParasol(kit, .864, '#dfcba9', '#97704d'));
    lean([0, .037], [.032, .079], -.87, () => {
      kit.add('seniWood', alongUV(lathe([[.007, .024], [.009, .73], [.01, .767], [.01, .797]], 10), .76), C('#d7cfca'));
      kit.add('seniWood', alongUV(tube([
        [0, .795, 0], [0, .842, 0], [.009, .88, 0], [.035, .895, 0],
        [.063, .89, 0], [.082, .866, 0], [.083, .842, 0],
      ], t => .0103 + .0023 * Math.sin(PI * t), 9, { steps: 19 })), C('#e4d9d1'));
      kit.add('metal', lathe([
        [.0096, .763], [.012, .765], [.012, .769], [.011, .771],
        [.011, .792], [.012, .794], [.012, .798], [.0095, .800],
      ], 12), SILVER);
      kit.add('metal', lathe([[0, 0], [.006, 0], [.008, .005], [.008, .035], [.006, .037]], 10), TARNISH);
    });
  });
}

// Равные длины спиц, неодинаковые сборки восьми клиньев. Размер h задан
// до середины дуги крюка. Все зонты, в том числе настенный, стоят остриём вниз.
function foldedParasol(kit, h, silk, binding, dark = false) {
  const { sin, cos } = Math, top = h - .176, crown = .076, strap = .755;
  const handleTone = C(dark ? '#cdc6c3' : '#faf3e9');
  const metal = [], handle = [[0, h - .118, 0], [0, h - .041, 0]];
  for (let i = 0; i <= 16; i++) {
    const a = i * PI / 16;
    handle.push([.037 * (1 - cos(a)), h - .037 + .037 * sin(a), 0]);
  }
  handle.push([.074, h - .051, 0], [.0715, h - .062, 0]);
  kit.add('seniWood', [
    alongUV(tube(handle, t => .0082 + .0014 * sin(t * PI), 8)),
    alongUV(lathe([[.0052, .073], [.0057, top + .014], [.0066, h - .139],
      [.0083, h - .128], [.0078, h - .111]], 10), h),
  ], handleTone);
  metal.push(
    lathe([[0, 0], [.0034, 0], [.0047, .012], [.006, .061], [.008, .066], [.0082, .075], [.006, .081]], 10),
    lathe([[.006, top - .015], [.011, top - .011], [.010, top + .003], [.008, top + .008], [.0055, top + .009]], 10),
    lathe([[.007, h - .134], [.0098, h - .132], [.0098, h - .129],
      [.0093, h - .128], [.0093, h - .114], [.008, h - .112]], 10),
    ball(.0084, [.0715, h - .062, 0], 7),
  );
  const polar = (a, r, y) => V(sin(a) * r, y, cos(a) * r);
  const rows = [
    [0, .0075], [.036, .011], [.19, .018], [.45, .026], [.62, .028],
    [.692, .026], [.738, .021], [.771, .021], [.832, .028], [.93, .035],
    [.978, .036], [1, .035],
  ];
  const n = 64;
  const fold = (u, v, radius) => {
    const theta = TAU * u, a = theta + .56 * v - .14 * sin(v * PI);
    const ripple = cos(8 * theta) - .12 * sin(16 * theta) + .26 * cos(3 * theta + 2 * v);
    const tight = 1 - .76 * (1 - smooth(.014, .095, Math.abs(v - strap)));
    const r = radius * (1 + .16 * ripple * tight * smooth(0, .2, v));
    const arc = (.006 * cos(8 * theta) + .003 * sin(3 * theta)) * smooth(.88, 1, v);
    return polar(a, r, lerp(crown, top, v) + arc);
  };
  // Сшиваем нормали на замкнутом срезе. Свет на гребне захватывает
  // оба ската, даже когда одна грань видна почти с ребра.
  const soften = (g, blend) => {
    const { position: p, normal } = g.attributes, v = V(), radial = V();
    for (let j = 0; j < p.count; j += n + 1) {
      v.fromBufferAttribute(normal, j).add(radial.fromBufferAttribute(normal, j + n)).normalize();
      normal.setXYZ(j, v.x, v.y, v.z);
      for (let i = j; i < j + n; i++) {
        radial.set(p.getX(i), 0, p.getZ(i)).normalize();
        v.fromBufferAttribute(normal, i).lerp(radial, blend).normalize();
        normal.setXYZ(i, v.x, v.y, v.z);
      }
      normal.copyAt(j + n, normal, j);
    }
    return g;
  };
  // У sheet лицевая сторона задана порядком dv × du. У купола
  // и подгиба обходим кольца в обратную сторону, у оборки — сверху вниз.
  const cover = sheet(n, rows.length - 1, (u, _, i, j) => fold(1 - u, ...rows[j]), {
    uv: (u, t) => [u, rows[Math.round(t * (rows.length - 1))][0] * (top - crown)],
  });
  const colors = [], base = C(silk);
  for (const [v] of rows) {
    const k = .78 * (.74 + .26 * smooth(.01, .08, Math.abs(v - strap)));
    for (let i = 0; i <= n; i++) colors.push(base[0] * k, base[1] * k, base[2] * k);
  }
  cover.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  kit.add('seniSilk', soften(cover, .48));
  // Подгиб и торчащие из-под края латунные головки спиц.
  const rim = u => fold(u, 1, .035);
  const hem = sheet(n, 1, (u, t) => rim(1 - u).lerp(polar(-u * TAU + .56, .008, top - .008), t),
    { uv: (u, t) => [u, t * .029] });
  kit.add('seniSilk', soften(hem, 0), C(silk, .54));
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + .56, edge = rim(i / 8);
    const tip = edge.clone().add(polar(a, .003, .009));
    metal.push(tube([edge.add(polar(a, -.003, -.006)), tip], .0019, 6, { caps: false }),
      ball(.0031, tip.toArray(), 6));
  }
  // По одной розетке кружева на клин. Сборка расходится от шва,
  // а мелкие фестоны остаются в фильтруемой альфе кружева.
  const lace = sheet(n, 1, (u, t) => {
    const a = u * TAU, flutter = .0015 * sin(5 * a + .65) - .003 * cos(8 * a);
    return rim(u).add(polar(a + .56, (.009 + flutter) * t, -(dark ? .018 : .029) * t));
  }, { uv: (u, t) => [u * 2, 1 - t] });
  kit.add(parasolLace(), soften(lace, .62), C(dark ? '#6c605a' : '#fff6df'));
  const y = lerp(crown, top, strap);
  // Светлый след нити вплетён в цвет ремешка, без второго слоя геометрии.
  const strapRows = [
    [.021, -.011, 0], [.024, -.010, 0], [.0241, -.008, .45], [.0242, -.006, 0],
    [.0242, .006, 0], [.0241, .008, .45], [.024, .010, 0], [.021, .011, 0],
  ];
  const belt = lathe(strapRows.map(([r, h]) => [r, y + h]), 20, { uvScale: [.48, .08] });
  const leather = C(binding), thread = C(dark ? '#8a7560' : '#e5c899'), dye = [];
  for (const [, , amount] of strapRows) {
    const color = leather.map((c, i) => lerp(c, thread[i], amount));
    for (let i = 0; i <= 20; i++) dye.push(...color);
  }
  kit.add('seniHide', belt.setAttribute('color', new THREE.Float32BufferAttribute(dye, 3)));
  const az = dark ? -.93 : h > .84 ? 2.88 : .42;
  metal.push(put(new THREE.SphereGeometry(.0056, 8, 5), polar(az, .0246, y).toArray(), [0, az, 0], [1, 1, .57]));
  kit.add('seniBrass', metal, dark ? C('#987b50') : BRASS);
}

/** ── 8. Мелиховский дорожный кожаный саквояж (Gladstone bag) у порога ── */
function gladstoneBag(kit, x, z, ry) {
  occupy(x, z, .44, .24, { ry, y0: 0, y1: .35, walk: false });
  kit.at([x, 0, z], ry, () => {
    const hide = [], gussets = [], welts = [], stitches = [], straps = [], brass = [], worn = [], dark = [];
    const N = 20, path = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const profile = new THREE.CatmullRomCurve3([
      V(.175, .014, .088), V(.183, .026, .103), V(.187, .055, .110), V(.189, .096, .111),
      V(.186, .143, .102), V(.182, .178, .086), V(.173, .214, .055), V(.169, .239, .024), V(.170, .247, .014),
    ]);
    const section = t => profile.getPointAt(t);
    // Мягкие диагональные заломы у нижних углов. Середина держит форму благодаря ремням.
    const face = (s, q, t) => {
      const { x: w, y, z: d } = section(t);
      const pull = smooth(.06, .26, t) * smooth(.98, .54, t);
      const crease = .0041 * Math.sin(32 * t - 8 * Math.abs(q) + q + s)
        * Math.exp(-(((t - .32 - .12 * q * s) / .19) ** 2)) * q * q;
      const wave = .0028 * Math.sin(q * 8 + t * 5 + s) + .0022 * Math.sin(15 * q - t * 3);
      return V(w * q, y, s * (d * (1 - .116 * q ** 6) + pull * (wave + crease)));
    };
    // Вытачка на торце расходится двумя выпуклыми складками к шарниру.
    const end = (s, q, t) => {
      const { x: w, y } = section(t), p = Math.abs(q);
      const rim = face(q < 0 ? -1 : 1, s, t);
      const round = Math.sqrt(Math.max(0, 1 - p ** 6));
      const fold = smooth(.05, .60, t) * smooth(1, .77, t);
      const valley = Math.exp(-(((q + s * .07 * Math.sin(6 * t)) / .26) ** 2));
      const x = w + round * (.022 * smooth(1, .68, t) + .004
        - fold * (.038 * valley + .010 * Math.cos(q * 8) + .018 * Math.exp(-(((p - .69) / .16) ** 2))));
      return V(s * x, y, rim.z * (p * 1.38 - .38 * p ** 3));
    };
    const column = (fn, n = N) => tube(path(n, fn), .0023, 4, { caps: false });
    // Плоский стежок вощёной нитью. На каждый прокол достаточно двух треугольников.
    const stitch = (count, fn) => {
      const g = sheet(1, 2 * count - 1, (u, v, i, j) => fn(i * 2 - 1, (Math.floor(j / 2) + .65 * (j % 2)) / count));
      g.setIndex(new THREE.BufferAttribute(g.index.array.filter((_, i) => i % 12 < 6), 1));
      stitches.push(g);
    };
    for (const s of [-1, 1]) {
      hide.push(sheet(24, N, (u, v) => face(s, s * (1 - 2 * u), v), { uv: (u, v) => [u * 1.9, v * 1.38] }));
      const gusset = sheet(22, N, (u, v) => end(s, s * (2 * u - 1), v), { uv: (u, v) => [u * 1.15, v * 1.38] });
      const dyes = [];
      for (let j = 0; j <= N; j++) for (let i = 0; i <= 22; i++) {
        const t = j / N, q = i / 11 - 1;
        const shade = 1 - .48 * smooth(.08, .56, t) * smooth(1, .80, t) * Math.exp(-((q / .28) ** 2));
        dyes.push(...C('#874828').map(c => c * shade));
      }
      gussets.push(gusset.setAttribute('color', new THREE.Float32BufferAttribute(dyes, 3)));
      for (const i of [-1, 1]) {
        welts.push(column(t => face(s, i, t)));
        stitch(39, (a, t) => face(s, i * (.963 + .003 * a), t).add(V(0, 0, .001 * s)));
      }
      for (const t of [.045, .942]) {
        welts.push(column(u => face(s, 2 * u - 1, t), 24), column(u => end(s, 2 * u - 1, t), 22));
      }
      stitch(57, (a, u) => face(s, u * 1.92 - .96, .066 + a * .0022).add(V(0, 0, s * .0013)));
    }
    // Дно повторяет контур боковин и опирается на четыре латунные ножки.
    for (const t of [0, 1]) for (const s of [-1, 1]) {
      for (const [fn, n] of [[face, 24], [end, 22]]) {
        hide.push(trimPoles(sheet(n, 1, (u, v) => {
          const p = fn(s, 2 * u - 1, t);
          return V(p.x * v, p.y, p.z * v);
        }, { up: t === 1 }), n, true, false));
      }
    }
    for (const i of [-1, 1]) for (const s of [-1, 1]) {
      brass.push(lathe([[.006, 0], [.009, .003], [.009, .010], [.012, .013], [.012, .015]], 10).translate(i * .16, 0, s * .073));
    }

    // Две половины фермуара, латунная окантовка с шарнирами, утопленный паз и накладной замок.
    const frame = (w, h, d, p, b = .002) => bar(w, h, d, p, [0, 0, 0], b);
    dark.push(frame(.359, .011, .011, [0, .25, 0]));
    for (const s of [-1, 1]) {
      brass.push(frame(.36, .015, .016, [0, .25, s * .009], .003));
      worn.push(frame(.356, .003, .002, [0, .248, s * .017]));
      const hinge = new THREE.TorusGeometry(.007, .0028, 6, 12).rotateY(PI / 2);
      brass.push(hinge.translate(s * .182, .247, 0), ball(.005, [s * .182, .247, 0], 7));
      brass.push(frame(.014, .012, .011, [.009 * s, .264, .006 * s]), ball(.0075, [.007 * s, .272, -.003 * s], 9));
    }
    brass.push(frame(.051, .011, .043, [0, .258, 0], .004));
    const plate = new THREE.Shape();
    plate.moveTo(-.024, .008); plate.lineTo(.024, .008); plate.lineTo(.024, -.009);
    plate.bezierCurveTo(.009, -.010, .019, -.033, 0, -.033);
    plate.bezierCurveTo(-.019, -.033, -.009, -.010, -.024, -.009); plate.closePath();
    const lock = g => g.rotateX(-.86).translate(0, .248, .023);
    brass.push(lock(sawn(plate, .006, 5, .001)));
    dark.push(lock(new THREE.CircleGeometry(.0035, 9).translate(0, -.013, .0034)),
      lock(frame(.003, .008, .001, [0, -.019, .0035], 0)));
    for (const i of [-1, 1]) worn.push(lock(ball(.0025, [.017 * i, -.001, .003], 6)));

    // Одна форма для литья обеих пряжек с просветом под ремень.
    const rim = (path, x, y, r) => {
      path.moveTo(-x + r, -y); path.lineTo(x - r, -y);
      path.quadraticCurveTo(x, -y, x, -y + r); path.lineTo(x, y - r);
      path.quadraticCurveTo(x, y, x - r, y); path.lineTo(-x + r, y);
      path.quadraticCurveTo(-x, y, -x, y - r); path.lineTo(-x, -y + r);
      path.quadraticCurveTo(-x, -y, -x + r, -y);
      return path;
    };
    const casting = rim(new THREE.Shape(), .019, .020, .006);
    casting.holes.push(rim(new THREE.Path(), .013, .014, .003));
    const cast = sawn(casting, .005, 3, .0012);
    // У литой фаски скругляем переход нормали в лицевую плоскость.
    // Узкий срез не должен вспыхивать целиком при повороте.
    const normals = cast.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      const n = V().fromBufferAttribute(normals, i);
      if (n.z > .1) {
        n.z += .68;
        n.normalize();
        normals.setXYZ(i, n.x, n.y, n.z);
      }
    }
    // Ремни обнимают тот же профиль, что и кожа под ними. Края завёрнуты внутрь.
    for (const sx of [-.118, .118]) {
      const belt = (s, a, t, lift = 0) => {
        const p = face(s, (sx + .0118 * a) / section(t).x, t);
        const relief = .0045 - .0038 * Math.min(1, Math.abs(a)) ** 9 + lift;
        const slope = .88 * smooth(.36, .82, t);
        return p.add(V(0, relief * Math.sin(slope), s * relief * Math.cos(slope)));
      };
      for (const s of [-1, 1]) {
        straps.push(sheet(6, N, (u, v) => belt(s, (1 - 2 * u) * s, v), { uv: (u, v) => [u * .12, v * 1.42] }));
        for (const i of [-1, 1]) stitch(42, (a, t) => belt(s, i * .70 + .038 * a, t, .00042));
      }
      // Конец поверх рамки и два полукруглых загиба.
      straps.push(frame(.024, .005, .038, [sx, .260, 0]));
      for (const s of [-1, 1]) straps.push(frame(.024, .015, .005, [sx, .254, s * .019]));
      // Литая рамка с плоской лицевой частью и двумя скруглёнными
      // кромками. Рамка, валик и язычок лежат в касательной к ремню.
      const buckle = (a, t, h) => belt(1, a, t, h);
      const mid = buckle(0, .53, .006), tangent = buckle(0, .59, .006).sub(buckle(0, .47, .006));
      const fit = g => g.rotateX(Math.atan2(tangent.z, tangent.y)).translate(mid.x, mid.y, mid.z);
      kit.add('seniBrass', [fit(cast.clone()),
        fit(frame(.029, .0048, .0048, [0, -.002, 0], .0014)),
        fit(tube([[0, -.004, 0], [0, .002, .003], [0, .013, .004], [0, .018, .003]], .00235, 7))], C('#96754a'));
      straps.push(sheet(6, 12, (u, v) => {
        const a = 1 - 2 * u;
        return buckle(a * .89, .25 + .29 * v + .033 * a * a * (1 - v) ** 6, .003 - .0027 * a ** 8);
      }, { uv: (u, v) => [u * .11, v * .4] }));
      for (const t of [.30, .355, .41, .646, .696]) {
        const p = buckle(0, t, t < .46 ? .00325 : .0002);
        dark.push(new THREE.SphereGeometry(.00185, 7, 4).scale(1, 1, .42).translate(p.x, p.y, p.z));
      }
      const keeper = buckle(0, .38, .0044);
      welts.push(frame(.028, .011, .005, keeper.toArray()));
    }
    // Дугообразные ручки из свёрнутой кожи на подвижных латунных кольцах.
    for (const s of [-1, 1]) {
      const loop = [[-.078, .277], [-.069, .310], [-.047, .332], [0, .338], [.047, .332], [.069, .310], [.078, .277]];
      const handle = loop.map(([x, y]) => [x, y + s * .002, s * (.017 - .005 * smooth(.27, .34, y))]);
      straps.push(tube(handle, t => .0075 + .0033 * Math.sin(PI * t), 9, { steps: 22, uvScale: [.32, 5] }));
      welts.push(tube(handle.map(([x, y, z]) => [x, y - .003, z + s * .009]), .00135, 4, { steps: 20 }));
      for (const i of [-1, 1]) {
        brass.push(frame(.017, .009, .015, [i * .078, .259, s * .014]));
        brass.push(new THREE.TorusGeometry(.011, .0031, 7, 14).translate(i * .078, .270, s * .016));
        straps.push(frame(.016, .017, .011, [i * .078, .281, s * .016], .004));
        brass.push(ball(.0032, [i * .078, .281, s * .0215], 7));
      }
    }
    kit.add('seniHide', hide, C('#995634'));
    kit.add('seniHide', gussets);
    kit.add('seniHide', straps, C('#6c361f'));
    kit.add('hide', welts, C('#4b271b'));
    kit.add('cloth', stitches, C('#af8056'));
    kit.add('seniBrass', brass, C('#ab8955'));
    kit.add('seniBrass', worn, TARNISH);
    kit.add('hide', dark, C('#271810'));
  });
}

// Общие вершины для плоской середины, плетёной каймы и завернувшегося
// вниз края. UV следуют проекции сверху, на углах коса не растягивается.
function sisalMat(kit) {
  const w = .58, d = .92, radius = .035, pos = [], uv = [], idx = [], colors = [];
  const profile = [[0, .001, .40], [.001, .006, .76], [.004, .010, .98],
    [.012, .013, 1], [.023, .011, 1], [.029, .0095, 1], [.033, .010, 1]];
  const steps = 6, n = (steps + 1) * 4, sideSteps = 8;
  // Длинные стороны пересекают ходовую полосу поперёк двери.
  // Коса на этом участке примята вместе с серединой циновки.
  const ring = n + 2 * (sideSteps - 1);
  for (const [inset, y, shade] of profile) {
    const base = pos.length / 3;
    const point = (x, z) => {
      const p = pos.length / 3, q = base + (p - base + 1) % ring;
      const wear = 1 - smooth(.035, .30, Math.abs(z + x * .08));
      const lift = .0007 * Math.sin(x * 18 + z * 13) + .0005 * Math.cos(z * 49 - x * 23);
      pos.push(x, Math.max(.0004, y * (1 - .22 * wear) + lift), z);
      colors.push(shade, shade, shade);
      uv.push(.5 + x / w, .5 - z / d);
      if (base) idx.push(p - ring, p, q - ring, p, q, q - ring);
    };
    for (let k = 0; k < 4; k++) for (let j = 0; j <= steps; j++) {
      const a = (k + j / steps) * PI / 2 + PI;
      const x = (k === 0 || k === 3 ? -1 : 1) * (w / 2 - radius) + (radius - inset) * Math.cos(a);
      const z = (k < 2 ? -1 : 1) * (d / 2 - radius) + (radius - inset) * Math.sin(a);
      point(x, z);
      if (j === steps && k % 2 === 1)
        for (let i = 1; i < sideSteps; i++) point(x, lerp(z, -z, i / sideSteps));
    }
  }
  const center = pos.length / 3;
  pos.push(0, .007, 0); uv.push(.5, .5); colors.push(1, 1, 1);
  for (let j = 0; j < ring; j++) idx.push(center, center - ring + (j + 1) % ring, center - ring + j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  kit.add('seniMat', g);
}

// Неравномерная сборка на пяти колечках. Напуск и глубина складок
// растут независимо, свободные кромки открывают середину окна.
function muslin(kit, center, side) {
  const top = 2.464, bottom = .692, phase = side > 0 ? .65 : 3.3;
  const cols = 40, rows = 20;
  const cloth = sheet(cols, rows, (u, v) => {
    const drop = 1 - v, bend = Math.sin(PI * drop), hem = drop ** 3;
    const wave = TAU * 4 * u + drop * (.87 * Math.sin(u * 4 + phase) + .55 * Math.sin(4 * drop + u))
      + .36 * Math.sin(3 * PI * u + phase) * bend;
    const puff = .048 * bend * (.5 + .5 * u) + .027 * hem;
    const pleat = Math.sin(wave) + .19 * Math.sin(2 * wave + .4) + .39 * Math.sin(10 * u + phase);
    const x = center + side * (.677 - u * (.289 + .095 * drop) + .037 * bend * u + .011 * Math.sin(5 * drop + phase) * drop);
    const y = lerp(bottom, top, v) - .008 * Math.sin(4 * PI * u) ** 2 * v
      + hem * (.014 * Math.sin(6 * u + phase) + .007 * Math.cos(wave) - .013 * u);
    const z = .158 + puff + (.004 + .021 * Math.min(1, 4 * drop)) * pleat;
    return V(x, y, z);
  }, { uv: (u, v) => [u, v < .15 ? v * 1.6 : .24 + (v - .15) * .76 / .85] });
  const rings = [];
  for (let j = 0; j <= 4; j++) {
    const p = V().fromBufferAttribute(cloth.attributes.position, rows * (cols + 1) + j * cols / 4);
    rings.push(put(new THREE.TorusGeometry(.014, .0017, 4, 12), [p.x, 2.478, .158], [0, PI / 2, 0]));
    rings.push(bar(.009, .012, .003, [p.x, top - .002, p.z], [0, 0, 0], .0008));
  }
  kit.add('sheer', cloth);
  kit.add('metal', rings, BRASS);
}

// Невысокая банкетка у глухой стены. Свет проходит под царгами:
// у ножек четыре маленьких пятна контакта, у сиденья широкая полутень.
function hallBench(kit, x, z) {
  occupy(x, z, 1, .30, { y0: .31, y1: .46, walk: false, ao: true });
  kit.at([x, 0, z], 0, () => {
    const rails = [
      board(1, .028, .30, [0, .381, 0], .008, .62, .39),
      board(.974, .013, .279, [0, .363, 0], .004, .12, .73),
      board(.89, .054, .02, [0, .33, .109], .003, .52, .67),
      board(.89, .027, .024, [0, .114, 0], .005, .35, .30),
    ];
    // Неглубокий фигурный вырез на передней царге.
    const apron = new THREE.Shape();
    apron.moveTo(-.446, .36); apron.lineTo(-.446, .28);
    apron.bezierCurveTo(-.372, .28, -.407, .327, -.274, .321);
    apron.bezierCurveTo(-.084, .317, -.132, .296, 0, .296);
    apron.bezierCurveTo(.132, .296, .084, .317, .274, .321);
    apron.bezierCurveTo(.407, .327, .372, .28, .446, .28);
    apron.lineTo(.446, .36); apron.closePath();
    rails.push(sawn(apron, .023, 6, .003).translate(0, 0, -.11));
    const leg = [[.017, 0], [.022, .006], [.023, .014], [.018, .029], [.014, .034],
      [.015, .055], [.021, .077], [.021, .083], [.017, .09], [.019, .094],
      [.021, .142], [.016, .169], [.015, .214], [.019, .241], [.028, .255],
      [.029, .265], [.021, .279], [.024, .285], [.024, .36]];
    let cut = .19;
    for (const sx of [-.445, .445]) {
      rails.push(board(.022, .057, .218, [sx, .33, 0], .004, .45, cut),
        board(.026, .031, .22, [sx, .114, 0], .005, .78, cut));
      for (const sz of [-.11, .11]) {
        occupy(x + sx, z + sz, .045, .045, { y1: .31, walk: false, ao: true });
        rails.push(turnedWood(lathe(leg, 14), cut).translate(sx, 0, sz));
        cut += .23;
      }
    }
    kit.add('seniWood', rails, C('#e6dfdb'));

    // Три утяжки в льняной обивке. Край пласти и кантик идут по
    // одному контуру со скруглёнными углами.
    const linen = C('#b7bd9e'), shades = [];
    const seat = (u, v) => {
      const x = .9 * (u - .5), z = .234 * (v - .5);
      const pinch = Math.exp(-((Math.hypot(x - .225 * Math.round(x / .225), z) / .043) ** 2));
      const tuft = pinch * smooth(.40, .32, Math.abs(x)) * smooth(.117, .084, Math.abs(z));
      const crown = Math.sin(PI * u) * Math.sin(PI * v);
      shades.push(...linen.map(c => c * (1 - .53 * tuft)));
      return V(x, .445 + .020 * crown - .017 * tuft, z);
    };
    const cushion = sheet(32, 10, seat, { uv: (u, v) => [u * 4, v] });
    for (const i of [8, 16, 24]) {
      const p = V().fromBufferAttribute(cushion.attributes.position, 5 * 33 + i);
      kit.add('seniLinen', put(new THREE.SphereGeometry(.009, 10, 6), p.toArray(), [0, 0, 0], [1, .56, 1]), C('#697e72'));
    }
    kit.add('seniLinen', cushion.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3)));
    const edge = [[.012, .394], [.021, .400], [.025, .414], [.023, .431], [.014, .441], [0, .445]];
    const rim = (t, r, y) => {
      const side = Math.floor(t / 5) % 4, a = (side + t % 5 / 4) * PI / 2;
      return V((side === 0 || side === 3 ? .45 : -.45) + r * Math.cos(a),
        y, (side < 2 ? .117 : -.117) + r * Math.sin(a));
    };
    const cord = Array.from({ length: 21 }, (_, i) => rim(i, .024, .427));
    const arc = [0];
    for (let i = 1; i < cord.length; i++) arc.push(arc[i - 1] + cord[i].distanceTo(cord[i - 1]));
    const boxing = sheet(20, edge.length - 1, (u, v, i, j) => rim(i, ...edge[j]),
      { uv: (u, v) => [10 * arc[Math.round(20 * u)] / arc[20], v * .33] });
    // На верхнем ряду четыре дуги сходятся каждая в одну точку.
    const lastRow = boxing.index.count - 6 * (cord.length - 1);
    const indices = boxing.index.array.filter((_, i) =>
      i < lastRow || i % 6 < 3 || Math.floor(i / 6) % 5 === 4);
    boxing.setIndex(new THREE.BufferAttribute(indices, 1));
    kit.add('seniLinen', boxing, linen);
    kit.add('cloth', tube(cord, .0032, 6, { closed: true }), C('#ddd0b2'));
  });
}

export function buildSeni(kit) {
  const R = room('seni');

  // ── 1. Левая стена (Мелихово): ореховая консоль с вишнёвыми ветками, визитным подносиком, перчатками и овальным зеркалом (чисто выше вагонки!) ──
  walnutConsole(kit, R.x0 + .038, 3.26);
  ovalMirror(kit, R.x0 + .014, 1.78, 3.26);

  // ── 2. Окно на сад и зона под окном (Ясная Поляна): воздушные льняные шторы, дубовый дорожный сундук с пледом, шляпой и резиновыми калошами ──
  {
    const o = opening('seni'), w = o.w / 2 + .18;
    kit.at([0, 0, R.z0], 0, () => {
      const ends = [o.c - w - .05, o.c + w + .05];
      kit.add('seniWood', alongUV(tube(ends.map(x => [x, 2.48, .158]), .0085, 12)), C('#c2bcb7'));
      for (const x of ends) kit.add('metal', [
        ball(.017, [x, 2.48, .158], 8),
        tube([[x, 2.48, 0], [x, 2.48, .158]], .005, 8),
      ], BRASS);
      for (const side of [-1, 1]) muslin(kit, o.c, side);
    });
  }
  yasnayaTrunk(kit, 6.22, R.z0 + .042);
  // Старинные русские резиновые калоши «Треугольник» с бордовой подкладкой непринуждённо у сундука (0 мм провала в пол!)
  galoshes(kit, [[6.71, 3.25, -.08, 1], [6.85, 3.30, .12, -1]]);

  // ── 3. Правая стена (Ясная Поляна + Мелихово): дубовая вешалка с латунными крючками, настенный барометр, ореховая зонтовница и кожаный саквояж ──
  wallCoatRack(kit, R.x1 - .014, 3.74);
  wallBarometer(kit, R.x1 - .016, 1.68, 2.94);
  umbrellaStand(kit, 7.10, 2.90);
  gladstoneBag(kit, 7.12, 3.88, -PI / 2 - .12);

  // ── 4. Вытертая плетёная циновка у входа с крыльца ──
  occupy(6.92, 4.86, .58, .92, { y0: 0, y1: .03, walk: false, ao: true });
  kit.at([6.92, 0, 4.86], .02, () => {
    sisalMat(kit);
  });

  // Вид Москвы и два листа из одного ботанического атласа.
  const walnut = { bin: 'seniWood', gilt: C('#ded7d1'), lean: .015 };
  picture(kit, [R.x0 + .014, 1.64, 5.65], PI / 2, .42, .31, null,
    { ...walnut, art: 'seniEngraving', k: .25 });
  const center = (R.x0 + R.x1) / 2;
  hallBench(kit, center, R.z1 - .189);
  for (const [offset, art] of [[.207, 'seniCherry'], [-.207, 'seniRaspberry']])
    picture(kit, [center + offset, 1.70, R.z1 - .012], PI, .291, .411, null, { ...walnut, art, k: .19 });
}

/** Авторский усадебный шестигранный подвесной фонарь из патинированной латуни и стекла на цепи. */
export function buildLantern(kit, glow) {
  const [x, y, z] = LANTERN_AT, top = room('seni').h - .01;
  kit.at([x, 0, z], .35, () => {
    const b = y - .12, Rbot = .058, Rtop = .082, yBot = b + .035, yTop = b + .235;
    const brass = [], dark = [];
    dark.push(put(lathe([[.034, 0], [.030, -.010], [.014, -.020], [.007, -.028]], 16), [0, top, 0]));
    dark.push(...chain(V(0, top - .026, 0), V(0, b + .375, 0), .015));
    brass.push(put(new THREE.TorusGeometry(.014, .0028, 4, 12), [0, b + .362, 0]));
    brass.push(
      lathe([[Rtop + .008, yTop], [Rtop + .003, yTop + .016], [.062, yTop + .046], [.034, yTop + .072], [.022, yTop + .088], [.030, yTop + .098], [.018, yTop + .110], [.007, yTop + .118], [0, yTop + .120]], 6),
      lathe([[0, b - .020], [.007, b - .012], [.012, b - .004], [.009, b + .008], [.034, b + .016], [Rbot + .007, yBot], [Rbot + .002, yBot + .010], [Rbot - .007, yBot + .009]], 6),
      lathe([[0, yBot + .008], [.036, yBot + .010], [.041, yBot + .026], [.036, yBot + .044], [.020, yBot + .052], [.020, yBot + .068], [.026, yBot + .074]], 14),
      tube([[.018, yBot + .060, 0], [.038, yBot + .060, 0]], .0020, 5),
      put(lathe([[0, 0], [.0065, .001], [.0065, .003], [0, .004]], 10), [.038, yBot + .060, 0], [0, 0, -PI / 2]),
    );
    for (let i = 0; i < 6; i++) {
      const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      brass.push(
        tube([[s0 * Rbot, yBot, c0 * Rbot], [s0 * Rtop, yTop, c0 * Rtop]], .0040, 5, { caps: false }),
        tube([[s0 * (Rtop + .007), yTop, c0 * (Rtop + .007)], [s1 * (Rtop + .007), yTop, c1 * (Rtop + .007)]], .0046, 5, { caps: false }),
        tube([[s0 * (Rbot + .005), yBot, c0 * (Rbot + .005)], [s1 * (Rbot + .005), yBot, c1 * (Rbot + .005)]], .0042, 5, { caps: false }),
        tube([[s0 * (Rtop + .005), yTop + .005, c0 * (Rtop + .005)], [s0 * (Rtop + .018), yTop + .025, c0 * (Rtop + .018)], [s0 * (Rtop - .008), yTop + .060, c0 * (Rtop - .008)], [s0 * .026, yTop + .086, c0 * .026]], .0026, 4, { steps: 12, caps: false }),
        ball(.0048, [s0 * (Rbot + .005), yBot - .006, c0 * (Rbot + .005)], 5),
        ball(.0045, [s0 * (Rtop + .008), yTop + .005, c0 * (Rtop + .008)], 5),
      );
      const pane = sheet(1, 1, (u, v) => V(
        lerp(lerp(s0, s1, u) * (Rbot - .002), lerp(s0, s1, u) * (Rtop - .002), v),
        lerp(yBot + .006, yTop - .004, v),
        lerp(lerp(c0, c1, u) * (Rbot - .002), lerp(c0, c1, u) * (Rtop - .002), v),
      ));
      glow.pane.push(put(pane, [x, 0, z], [0, .35, 0]));
    }
    kit.add('metal', brass, BRASS);
    kit.add('metal', dark, TARNISH);
    kit.add('glass', chimney([0, yBot + .064, 0], .70));
    glow.flame.push(flameGeo([x, yBot + .078, z], 1.05));
  });
}
