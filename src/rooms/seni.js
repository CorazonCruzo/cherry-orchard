// Сени (передняя): светлая чеховская передняя в духе Мелихова с дорожным сундуком и настенной вешалкой Ясной Поляны.
// Ореховая консоль с овальным зеркалом, кувшином с цветущей вишней и подносиком для визиток; кованый дорожный сундук
// с шерстяным клетчатым пледом и соломенной шляпой под окном; дубовая вешалка с льняным пыльником, кружевным зонтиком,
// ивовой корзинкой и шляпой-канотье; настенный барометр, ореховая зонтовница, кожаный саквояж с дороги,
// старинные русские резиновые калоши с бордовой подкладкой и светлая плетёная циновка у крыльца.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, leg, V, put, tube, sheet, sawn, lerp, TAU } from './kit.js';
import { AT } from './textures.js';
import { lathe, trimPoles, WALNUT, BRASS, TARNISH, SILVER, ball, picture, chain, chimney, flameGeo, blossomBranch } from './furnish.js';
import { smooth, clamp } from '../core/util.js';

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

// Ориентация волокон натурального дерева для консоли: U — вдоль оси древесины, V — бесшовный оборот (repeat = 1.15)
const V_WOOD = 1 / 1.15;
function alongUV(g, uScale = 1, vSpan = V_WOOD, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * uScale + uOff, uv.getX(i) * vSpan + vOff);
  return g;
}
function boardUV(g, uScale = .84, vScale = .88, uOff = 0, vOff = 0) {
  const uv = g.attributes.uv, pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    // На левом/правом торцах горизонтальной доски направляем волокна вдоль глубины Z (без вертикальных полос на торцах!)
    if (Math.abs(nor.getX(i)) > .65) uv.setXY(i, pos.getZ(i) * uScale + uOff, pos.getY(i) * vScale + vOff);
    else uv.setXY(i, uv.getX(i) * uScale + uOff, uv.getY(i) * vScale + vOff);
  }
  return g;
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
    const w = .82, d = .33, h = .78;
    // Живой, тёплый, натуральный антикварный орех в гармонии с шалфейной вагонкой и овальным зеркалом
    const tone = C('#966842'), drawerTone = C('#a3734a'), trimTone = C('#744b2d');
    const wood = [];
    // Столешница с мягкой двойной калёвкой (волокна строго вдоль длины столешницы и глубины торцов)
    wood.push(
      boardUV(bar(w + .032, .024, d + .026, [0, h - .012, d / 2], [0, 0, 0], .006), .78, .86, .13, .21),
      boardUV(bar(w + .008, .014, d + .006, [0, h - .030, d / 2], [0, 0, 0], .004), .80, .86, .47, .38),
      // Подстолье и боковые царги (горизонтальные волокна вдоль каждой стенки)
      boardUV(bar(w - .05, .105, .022, [0, h - .084, .028], [0, 0, 0], .003), .84, .88, .22, .64),
      ...[-1, 1].map((s, i) => boardUV(bar(.022, .105, d - .05, [s * (w / 2 - .036), h - .084, d / 2], [0, 0, 0], .003), .84, .88, .31 + i * .37, .19 + i * .28)),
      // Лицевая рама подстолья
      boardUV(bar(w - .05, .105, .020, [0, h - .084, d - .028], [0, 0, 0], .003), .82, .88, .58, .12),
    );
    // 4 стройные точёные конические ножки (волокна строго ВЕРТИКАЛЬНО вдоль ножки и бесшовно 1/1.15 по окружности!)
    let legIdx = 0;
    for (const sx of [-1, 1]) for (const sz of [.044, d - .044]) {
      const lGeo = alongUV(leg(h - .032, .022, 12), (h - .032) * .88, V_WOOD, legIdx * .23, legIdx * .19);
      wood.push(put(lGeo, [sx * (w / 2 - .048), 0, sz]));
      legIdx++;
    }
    kit.add('wood', wood, tone);
    // Утопленный выдвижной ящик с тёплым подобранным рисунком ореха и деликатным чуть более глубоким кантом
    kit.add('wood', boardUV(bar(w - .14, .078, .016, [0, h - .084, d - .018], [0, 0, 0], .004), .80, .86, .74, .45), drawerTone);
    kit.add('wood', boardUV(bar(w - .13, .084, .006, [0, h - .084, d - .022], [0, 0, 0], .002), .86, .88, .15, .82), trimTone);
    kit.add('metal', [
      put(new THREE.CylinderGeometry(.014, .014, .004, 10), [0, h - .084, d - .009], [PI / 2, 0, 0]),
      put(lathe([[.004, 0], [.005, .008], [.012, .014], [.011, .022], [0, .025]], 10), [0, h - .084, d - .007], [PI / 2, 0, 0]),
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
    kit.at([.235, h, d * .49], -.14, () => {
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
    const prof = [[0, 0], [.004, .022], [.015, .036], [.030, .042], [.044, .034], [.052, .022], [.054, .006], [.050, 0]];
    const frameGeo = sheet(N, prof.length - 1, (u, v) => {
      const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const pi = Math.min(prof.length - 1, Math.round(v * (prof.length - 1)));
      const [dr, dz] = prof[pi];
      return V(ca * (rx + dr), sa * (ry + dr), dz);
    });
    // Непрерывный рисунок ореха вдоль овала, в том числе у стыка UV.
    const { uv: ringUV, normal: normals } = frameGeo.attributes;
    for (let i = 0; i < ringUV.count; i++) ringUV.setXY(i, ringUV.getX(i) * 2 * V_WOOD, .2 + ringUV.getY(i) * .12);
    for (let i = 0; i < normals.count; i += N + 1) {
      const n = V().fromBufferAttribute(normals, i).add(V().fromBufferAttribute(normals, i + N)).normalize();
      for (const j of [i, i + N]) normals.setXYZ(j, n.x, n.y, n.z);
    }
    kit.add('wood', frameGeo, C('#5c3922'));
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
    const oakTone = C('#68462a'), trimTone = C('#4c311c');
    // Профиль мягкой выпуклой крышки сундука по глубине zz ∈ [0..d]
    const lidY = zz => {
      const u = clamp((zz / d) * 2 - 1, -1, 1);
      return bodyH + archH * Math.pow(Math.max(0, 1 - u * u), .72);
    };

    const wood = [], trim = [], iron = [];
    // Нижний цоколь и массивный корпус из тёмного дуба
    trim.push(
      bar(w + .022, .036, d + .022, [0, .018, d / 2], [0, 0, 0], .005),
      // Горизонтальные дубовые обвязки-рейки по корпусу
      bar(w + .014, .032, .014, [0, .14, d + .004], [0, 0, 0], .003),
      bar(w + .014, .032, .014, [0, .28, d + .004], [0, 0, 0], .003),
      bar(w + .024, .028, d + .024, [0, bodyH - .004, d / 2], [0, 0, 0], .005),
    );
    wood.push(bar(w, bodyH, d, [0, bodyH / 2, d / 2], [0, 0, 0], .005));

    // Выпуклая дугообразная крышка (свод + два торца в форме арки)
    const vault = sheet(1, 22, (u, v) => {
      const px = (u - .5) * (w + .012), zz = lerp(-.004, d + .004, v);
      return V(px, lidY(clamp(zz, 0, d)), zz);
    }, { up: true });
    wood.push(vault);
    const endCap = new THREE.Shape();
    endCap.moveTo(0, bodyH);
    for (let i = 0; i <= 20; i++) { const zz = i / 20 * d; endCap.lineTo(zz, lidY(zz)); }
    endCap.lineTo(d, bodyH); endCap.closePath();
    const capGeo = sawn(endCap, .016, 4, .003);
    wood.push(
      put(capGeo.clone(), [-w / 2 - .008, 0, 0], [0, -PI / 2, 0]),
      put(capGeo.clone(), [w / 2 + .008, 0, 0], [0, -PI / 2, 0]),
    );
    kit.add('oak', wood, oakTone);
    kit.add('wood', trim, trimTone);

    // 3 кованые железные обруча-полосы с клёпками, обхватывающие корпус и свод крышки (узнаваемая классика XIX века!)
    for (const sx of [-w / 2 + .045, 0, w / 2 - .045]) {
      // Вертикальные полосы по фасаду
      iron.push(bar(.034, bodyH + .006, .008, [sx, bodyH / 2, d + .008], [0, 0, 0], 0));
      // Изогнутая полоса по выпуклой крышке
      const strapPts = [...Array(19)].map((_, i) => {
        const zz = i / 18 * (d + .012) - .006;
        return [sx, lidY(clamp(zz, 0, d)) + .004, zz];
      });
      iron.push(tube(strapPts, .014, 5, { steps: 18, flat: .22 }));
      // Заклёпки на передней полосе и на своде крышки
      for (const ry of [.07, .21, .35]) iron.push(ball(.0052, [sx, ry, d + .013], 5));
      for (const t of [.20, .50, .80]) iron.push(ball(.0052, [sx, lidY(t * d) + .009, t * d], 5));
    }
    // Кованые уголки по бокам и накладной центральный замок с язычком-накладкой
    for (const s of [-1, 1]) {
      for (const y of [.06, bodyH - .03]) {
        iron.push(
          bar(.055, .030, .006, [s * (w / 2 - .022), y, d + .009], [0, 0, 0], 0),
          bar(.006, .030, .055, [s * (w / 2 + .009), y, d - .022], [0, 0, 0], 0),
        );
      }
      // Боковые кованые ручки на клёпаных накладках
      const px = s * (w / 2 + .007), hy = .245;
      iron.push(
        bar(.009, .056, .132, [px, hy, d / 2], [0, 0, 0], .002),
        ...[-.038, .038].map(dz => put(new THREE.TorusGeometry(.009, .0028, 4, 9), [px + s * .007, hy, d / 2 + dz], [0, PI / 2, 0])),
        tube([[px + s * .012, hy, d / 2 - .038], [px + s * .026, hy - .036, d / 2 - .032], [px + s * .028, hy - .044, d / 2], [px + s * .026, hy - .036, d / 2 + .032], [px + s * .012, hy, d / 2 + .038]], .0048, 5, { steps: 10, caps: false }),
      );
    }
    // Центральная стальная личинка замка и накидная проушина
    iron.push(
      bar(.064, .092, .010, [0, bodyH - .052, d + .011], [0, 0, 0], .003),
      bar(.024, .052, .012, [0, bodyH + .006, d + .016], [0, 0, 0], .002),
    );
    kit.add('iron', iron);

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
    // Тонкая мягкая шерстяная бахрома по нижнему свисающему краю пледа
    const fringe = [];
    for (let i = 1; i < 34; i++) {
      const u = i / 34, p0 = plaidPt(u, 1), len = .042 + .006 * Math.sin(i * 4.7);
      fringe.push(tube([[p0.x, p0.y + .002, p0.z], [p0.x + .002 * Math.sin(i * 3), p0.y - len * .5, p0.z + .002], [p0.x + .003 * Math.cos(i * 5), p0.y - len, p0.z + .003]], .0014, 3, { caps: false }));
    }
    kit.add('cloth', fringe, C('#d9cfba'));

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

/** ── 5. Яснополянская настенная дубовая вешалка с латунными крючками (льняной пыльник, зонтик, корзинка, канотье) ── */
function wallCoatRack(kit, x, z) {
  kit.at([x, 0, z], -PI / 2, () => {
    const w = 1.10, yRail = 1.72, tone = C('#684328');
    kit.add('wood', [
      bar(w, .118, .022, [0, yRail, .011], [0, 0, 0], .005),
      bar(w + .024, .018, .028, [0, yRail + .056, .014], [0, 0, 0], .004),
      bar(w + .018, .014, .026, [0, yRail - .056, .013], [0, 0, 0], .004),
    ], tone);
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
    kit.at([hooks[0], 1.664, 0], 0, () => linenDuster(kit));
    // Внутренняя дуга ручки опирается на седло нижнего рожка.
    kit.at([hooks[1] - .037, 1.692 - .815, .082], 0, () => foldedParasol(kit, .815, '#e7d9bc', '#a67e54'));
    kit.tilt([hooks[2], 1.680, .066], [-.155, .08, -.04], () => willowBasket(kit));
    kit.tilt([hooks[3], yRail - .002, .059], [1.46, 0, -.05], () => {
      kit.add('straw', hatGeo([[0, .080], [.068, .079], [.080, .072], [.082, .012], [.090, .005], [.144, .004], [.162, .007]], 0, .04));
      kit.add('cloth', lathe([[.0838, .012], [.0834, .036]], 48), C('#232226'));
    });
  });
}

// Развёртка льна в метрах. В глубине складок учитываем затенение соседними слоями.
function linenDuster(kit) {
  const { sin, cos, exp } = Math, flax = C('#e2cfaf'), facing = C('#f1dfbf'), belt = C('#c8b394');
  const panel = (nu, nv, point, width, height, color, shade = () => 1) => {
    const g = sheet(nu, nv, point, { uv: (u, v) => [u * width / .32, -v * height / .32] });
    const colors = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = shade(i / nu, j / nv);
      colors.push(k * color[0], k * color[1], k * color[2]);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    kit.add('seniLinen', g);
  };
  const edging = (n, fn, r = .0016, color = facing) => kit.add('seniLinen',
    tube(Array.from({ length: n + 1 }, (_, i) => fn(i / n)), r, 4, { caps: false }), color);
  const button = p => {
    kit.add('hide', put(new THREE.SphereGeometry(.0078, 8, 5), p.toArray(), [0, 0, 0], [1, 1, .4]), C('#614532'));
    kit.add('cloth', ball(.0015, [p.x, p.y, p.z + .003], 5), facing);
  };
  // Нагрузка от крючка расходится веером от петли на плечи. У пояса сборка
  // стягивается, ниже полы расходятся и поворачиваются каждая под своим весом.
  const waist = v => exp(-(((v - .354) / .055) ** 2));
  const flare = v => smooth(.34, .97, v);
  const gap = v => .021 + .39 * (1 - smooth(.01, .235, v)) + .143 * flare(v);
  const folds = (a, v) => {
    const wave = .74 * sin(6 * v + .4) + .55 * cos(11 * v + a * 2);
    return sin(8 * a + wave) * .018 + .011 * cos(13 * a - .72 + 1.2 * v) + .005 * sin(5 * a - 5 * v);
  };
  const body = (a, v) => {
    const sh = smooth(-.02, .106, v), w = waist(v), f = flare(v), s = sin(a), c = cos(a);
    const width = .042 + .094 * sh - .019 * w + .056 * f + .004 * sin(v * 19);
    const q = folds(a, v) * (.26 + .74 * sh) * (1 - .78 * w) * (.73 + .27 * f);
    const bend = .012 * sin(5 * v) - .006 * sh;
    const h = (.019 * sin(a - .6) + .012 * cos(4 * a) + .010 * sin(7 * a + .5)) * f;
    const depth = .031 + .028 * sh - .011 * w + .009 * f;
    return V(bend + s * (width + q * .56),
      -1.155 * v - .026 * (c + 1) * (1 - sh) + h + .006 * s * sin(9 * v),
      .091 + .022 * sh + c * (depth + q * (.64 + .36 * c)) + .006 * sin(v * 12 + a));
  };
  const angle = (u, v) => lerp(gap(v), TAU - gap(v), u);
  const fall = t => t < .25 ? t * .6 : .15 + (t - .25) * .85 / .75;
  const shell = (u, t) => body(angle(u, fall(t)), fall(t));
  panel(64, 32, shell, .86, 1.155, flax, (u, t) => {
    const v = fall(t), a = angle(u, v);
    const armShadow = .25 * smooth(.62, .92, Math.abs(sin(a))) * smooth(.05, .19, v) * (1 - smooth(.42, .65, v));
    return (.84 + 8.2 * folds(a, v) - armShadow) * (.44 + .56 * smooth(-.67, .24, cos(a))) *
      (1 - .31 * waist(v)) * (.56 + .44 * smooth(.03, .23, v));
  });
  edging(64, u => shell(u, 1), .0024);
  edging(64, u => shell(u, 0), .0021);
  edging(10, t => V(.021 * (2 * t - 1), .027 * sin(PI * t) - .005, .065), .0042, belt);
  for (const s of [-1, 1]) {
    // Подборт огибает край полы, по отвороту идёт узкий рант.
    const front = (u, v) => body(s * (gap(v) + .159 * u), v);
    const placket = (u, t) => front(u, fall(t)).add(V(0, 0, .002 + .0017 * sin(u * PI)));
    panel(3, 32, placket, .024, 1.155, facing);
    edging(32, t => placket(0, t), .0023);
    if (s < 0) for (const v of [.219, .296, .416, .501, .587, .674]) {
      button(front(.57, v).add(V(0, 0, .006)));
    }
    // Перекат от шеи к груди с вырезом между верхним и нижним лацканом.
    const lapel = (u, t) => {
      const v = .008 + .218 * t;
      const notch = 1 - .36 * Math.max(0, 1 - Math.abs(t * 16 - 5));
      const sweep = (.69 + .48 * sin(PI * t)) * (1 - t ** 1.2) * notch + .041;
      const p = body(s * (gap(v) + sweep * u), v);
      p.y += .027 * u * cos(t * PI) - .006 * sin(t * PI) + .008 * s * t;
      p.z += .003 + (.021 * sin(u * PI) + .014 * u) * (1 - t) + .012 * u + .004 * sin(PI * t);
      return p;
    };
    panel(9, 16, lapel, .094, .261, facing, u => .81 + .2 * sin(u * PI));
    panel(9, 3, (u, t) => lapel(u, 0).lerp(body(s * (gap(0) + .73 * u), 0), t), .094, .024, flax);
    edging(16, t => lapel(1, t), .0028, flax);
    edging(16, t => lapel(0, t), .0023, facing);
    edging(9, u => lapel(u, 0), .0025, flax);

    // Втачной рукав. К локтю заломы идут наискось, снизу рукав
    // сплющен, манжета открыта, с заворотом ткани внутрь.
    const sleeve = (u, t, extra = 0) => {
      const a = u * TAU, c = cos(a), b = sin(a), sh = smooth(-.023, .195 + .025 * s, t);
      const elbow = exp(-(((t - .58) / .145) ** 2));
      const crease = (.007 * sin(4 * a + t * 4 + s) + .008 * elbow * sin(47 * t + 2 * b + s)
        + .007 * (1 - smooth(.2, .46, t)) * sin(5 * a - 7 * s * t)) * smooth(0, .127, t);
      const rx = .016 + .043 * sh - .022 * t, rz = .016 + .047 * sh - .044 * t;
      return V(s * (.056 + .092 * sh + .008 * sin(t * PI) - (s > 0 ? .071 : .023) * t * t) + b * (rx + extra + crease),
        -.069 - .654 * t - .017 * s * b * t + (s > 0 ? .038 : 0) * t + .006 * c * sin(t * 6),
        .098 + .035 * sh + .086 * t + .010 * sin(8 * t + s) + c * (rz + extra + crease));
    };
    panel(24, 30, (u, t) => sleeve(u, t), .32, .655, flax, (u, v) => .82 + .1 * cos(u * TAU) + .13 * sin(4 * u * TAU + v * 4 + s));
    panel(24, 3, (u, t) => sleeve(u, .914 + .086 * t, .0032), .205, .057, facing);
    panel(24, 2, (u, t) => sleeve(u, 1 - .057 * t, .0032 - .01 * Math.sqrt(t)), .205, .037, C('#87755a'));
    for (const t of [.914, 1]) edging(24, u => sleeve(u, t, .0032), .0018, belt);
    button(sleeve(.966, .953, .0055));
  }

  // Мягкий кушак облегает каждый радиус, от узла свободно свисают два конца.
  const sash = (u, t) => {
    const a = u * TAU, v = .342 + .033 * t - .012 * (1 - cos(a)) + .006 * sin(2 * a);
    const p = body(a, v);
    return p.add(V(.005 * sin(a), 0, (.008 + .003 * sin(PI * t)) * cos(a)));
  };
  panel(48, 3, sash, .67, .038, belt);
  for (const t of [0, 1]) edging(48, u => sash(u, t), .0014, flax);
  const knot = sash(.029, .5).add(V(0, 0, .012));
  for (const s of [-1, 1]) {
    const tail = (u, t) => {
      const a = u - .5;
      return V(knot.x + .036 * a + s * (.009 + .029 * sin(2 * t) + .006 * sin(7 * t)) + .015 * t,
        knot.y - (s > 0 ? .233 : .309) * t + .02 * a * s * t,
        knot.z + .034 * smooth(0, .34, t) + .005 * sin(8 * t + s) + .007 * sin(PI * u + 4 * t));
    };
    panel(6, 12, tail, .037, .28, belt);
    edging(12, t => tail(1, t), .0012, flax);
  }
  kit.add('seniLinen', put(new THREE.SphereGeometry(.021, 12, 8), knot.toArray(), [0, .1, .44], [1.42, .98, .87]), belt);
}

function willowBasket(kit) {
  const { sin, cos } = Math;
  const reed = (a, t, d = 0) => {
    const r = .074 + .033 * sin(t * 1.52) + d;
    return V(1.08 * sin(a) * r, -.301 + t * .141, .018 + .78 * cos(a) * r);
  };
  // Изнутри видны донышко и тёплая тень стенок.
  kit.add('raw', [
    sheet(32, 4, (u, v) => reed(u * TAU, v, -.007)),
    put(new THREE.CylinderGeometry(1, .99, .007, 24), [0, -.301, .018], [0, 0, 0], [.08, 1, .06]),
  ], C('#755332'));
  const loop = (t, d, r, twist = 0) => tube(Array.from({ length: 33 }, (_, i) =>
    reed(TAU * i / 32, t, d + twist * cos(i * PI / 2))), r, 4, { closed: true, uvScale: [.034, 1] });
  const uprights = [];
  for (let j = 0; j < 16; j++) {
    uprights.push(tube(Array.from({ length: 6 }, (_, i) => reed(TAU * j / 16, i / 5)), .0037, 4,
      { caps: false, uvScale: [.025, 1] }));
  }
  kit.add('raw', uprights, C('#ae7843'));
  for (let j = 0; j < 12; j++) {
    kit.add('raw', loop((j + .5) / 12, 0, .0056, j % 2 ? .0044 : -.0044), C(j % 3 === 1 ? '#bc8a50' : '#a97941'));
  }
  const arch = t => V(-.116 * cos(PI * t), -.16 + .17 * sin(PI * t), .018 * cos(PI * t) ** 2);
  kit.add('raw', [
    loop(1, .001, .007), loop(.005, .001, .0058),
    tube(Array.from({ length: 25 }, (_, i) => arch(i / 24)), .006, 6, { uvScale: [.045, 1] }),
  ], C('#976634'));
  kit.add('raw', tube(Array.from({ length: 97 }, (_, i) => {
    const t = i / 96, a = 21 * TAU * t;
    return arch(t).add(V(-.0056 * cos(PI * t) * sin(a), .0056 * sin(PI * t) * sin(a), .0056 * cos(a)));
  }), .0017, 3, { caps: false }), C('#c09355'));
}

/** ── 6. Яснополянский круглый настенный барометр-анероид в ореховой и латунной оправе ── */
function wallBarometer(kit, x, y, z) {
  kit.at([x, y, z], -PI / 2, () => {
    const R = .118;
    // Ступенчатый точёный ореховый корпус
    kit.add('wood', put(lathe([[0, 0], [R + .022, 0], [R + .024, .014], [R + .014, .028], [R + .002, .034], [R - .004, .024]], 40), [0, 0, 0], [PI / 2, 0, 0]), WALNUT);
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
    const wood = (profile, tone, length, offset) => {
      const g = lathe(profile, 32);
      kit.add('wood', alongUV(g, length, V_WOOD, offset, .13), C(tone));
    };
    wood([
      [.101, .044], [.102, .075], [.104, .168], [.108, .381], [.110, .46],
    ], '#9a6039', .61, .17);
    wood([
      [0, .001], [.116, .001], [.12, .004], [.12, .012], [.119, .014],
      [.114, .016], [.114, .021], [.118, .025], [.118, .03], [.114, .034],
      [.109, .035], [.104, .042], [.102, .049], [.104, .052], [.104, .057], [.101, .061],
    ], '#66391e', .23, .34);
    wood([
      [.109, .439], [.113, .441], [.114, .445], [.113, .448], [.110, .450],
      [.111, .458], [.115, .465], [.120, .47], [.121, .476], [.12, .482],
      [.116, .486], [.109, .488], [.103, .487], [.099, .482], [.098, .472], [.098, .454],
    ], '#804826', .143, .53);
    wood([[.098, .454], [.091, .084], [.087, .036]], '#482718', .62, .15);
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
      kit.add('wood', alongUV(lathe([[.007, .024], [.009, .73], [.01, .767], [.01, .797]], 10), .76), WALNUT);
      kit.add('wood', alongUV(tube([
        [0, .795, 0], [0, .842, 0], [.009, .88, 0], [.035, .895, 0],
        [.063, .89, 0], [.082, .866, 0], [.083, .842, 0],
      ], t => .0103 + .0023 * Math.sin(PI * t), 9, { steps: 19 })), C('#593221'));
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
  const warm = C(dark ? '#593224' : '#90552b');
  const metal = [], handle = [[0, h - .118, 0], [0, h - .041, 0]];
  for (let i = 0; i <= 16; i++) {
    const a = i * PI / 16;
    handle.push([.037 * (1 - cos(a)), h - .037 + .037 * sin(a), 0]);
  }
  handle.push([.074, h - .051, 0], [.0715, h - .062, 0]);
  kit.add('wood', [
    alongUV(tube(handle, t => .0082 + .0014 * sin(t * PI), 8)),
    alongUV(lathe([[.0052, .073], [.0057, top + .014], [.0066, h - .139],
      [.0083, h - .128], [.0078, h - .111]], 10), h),
  ], warm);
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
  const n = 48;
  const fold = (u, v, radius, lift = 0) => {
    const theta = TAU * u, a = theta + .56 * v - .14 * sin(v * PI);
    const ripple = cos(8 * theta) - .48 * sin(16 * theta) + .23 * cos(3 * theta + 2 * v);
    const tight = 1 - .76 * (1 - smooth(.014, .095, Math.abs(v - strap)));
    const r = radius * (1 + .22 * ripple * tight * smooth(0, .2, v));
    const arc = (.009 * cos(8 * theta) + .004 * sin(3 * theta)) * smooth(.88, 1, v);
    return polar(a, r, lerp(crown, top, v) + arc + lift);
  };
  const cover = sheet(n, rows.length - 1, (u, _, i, j) => fold(u, ...rows[j]), {
    uv: (u, t) => [u * .26, rows[Math.round(t * (rows.length - 1))][0] * (top - crown)],
  });
  const colors = [], base = C(silk);
  for (const [v] of rows) for (let i = 0; i <= n; i++) {
    const a = TAU * 8 * i / n;
    const k = (.77 + .22 * cos(a) - .1 * sin(2 * a)) * (.74 + .26 * smooth(.01, .08, Math.abs(v - strap)));
    colors.push(base[0] * k, base[1] * k, base[2] * k);
  }
  cover.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  kit.add('cloth', cover);
  // Подгиб и торчащие из-под края латунные головки спиц.
  kit.add('cloth', sheet(n, 2, (u, t) => fold(u, 1, .035 - .026 * t, -.014 * t)), C(silk, .54));
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8, y = top + .011 + .004 * sin(3 * a);
    metal.push(tube([polar(a + .56, .039, y - .013), polar(a + .56, .044, y + .005)], .0015, 4, { caps: false }),
      ball(.0025, polar(a + .56, .044, y + .005).toArray(), 5));
  }
  kit.add('pillowLace', sheet(n, 3, (u, t) => {
    const flutter = .006 * cos(16 * TAU * u + .65) * t;
    return fold(u, 1, .035 + .008 * t + flutter, -.004 - (dark ? .016 : .029) * t);
  }, { uv: (u, t) => [u * 4, 1 - t] }), C(dark ? '#6c605a' : '#fff6df'));
  const y = lerp(crown, top, strap);
  kit.add('hide', lathe([
    [.0215, y - .011], [.024, y - .01], [.0242, y + .01], [.0215, y + .011],
  ], 24), C(binding));
  for (const t of [-1, 1]) kit.add('cloth', lathe([
    [.02435, y + t * .008 - .0007], [.02435, y + t * .008 + .0007],
  ], 24), C(dark ? '#8a7560' : '#e5c899'));
  const az = dark ? -.93 : h > .84 ? 2.88 : .42;
  metal.push(put(new THREE.SphereGeometry(.0056, 8, 5), polar(az, .0246, y).toArray(), [0, az, 0], [1, 1, .57]));
  kit.add('metal', metal, BRASS);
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
      const hinge = new THREE.TorusGeometry(.007, .002, 5, 12).rotateY(PI / 2);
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
      const buckle = (a, t, h) => belt(1, a, t, h);
      const outline = [[-1.35, .483], [-1.35, .577], [-1.14, .594], [1.14, .594], [1.35, .577],
        [1.35, .483], [1.14, .466], [-1.14, .466], [-1.35, .483]];
      brass.push(tube(outline.map(([a, t]) => buckle(a, t, .008)), .00245, 7, { closed: true }));
      brass.push(tube([buckle(-1.36, .521, .008), buckle(1.36, .521, .008)], .0016, 6));
      brass.push(tube([buckle(0, .52, .008), buckle(0, .566, .011), buckle(0, .605, .005)], .00155, 6));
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
        brass.push(new THREE.TorusGeometry(.011, .00245, 6, 14).translate(i * .078, .270, s * .016));
        straps.push(frame(.016, .017, .011, [i * .078, .281, s * .016], .004));
        brass.push(ball(.0032, [i * .078, .281, s * .0215], 7));
      }
    }
    kit.add('seniHide', hide, C('#995634'));
    kit.add('seniHide', gussets);
    kit.add('seniHide', straps, C('#6c361f'));
    kit.add('hide', welts, C('#4b271b'));
    kit.add('cloth', stitches, C('#cc955f'));
    kit.add('metal', brass, C('#d7aa60'));
    kit.add('metal', worn, TARNISH);
    kit.add('hide', dark, C('#271810'));
  });
}

// Общие вершины для плоской середины, плетёной каймы и завернувшегося
// вниз края. UV следуют проекции сверху, на углах коса не растягивается.
function sisalMat(kit) {
  const w = .58, d = .92, radius = .035, pos = [], uv = [], idx = [], colors = [];
  const profile = [[0, .001, .40], [.001, .006, .76], [.004, .010, .98],
    [.012, .013, 1], [.023, .011, 1], [.029, .0095, 1], [.033, .010, 1]];
  const steps = 6, n = (steps + 1) * 4;
  for (const [inset, y, shade] of profile) {
    const base = pos.length / 3;
    for (let k = 0; k < 4; k++) for (let j = 0; j <= steps; j++) {
      const a = (k + j / steps) * PI / 2 + PI;
      const x = (k === 0 || k === 3 ? -1 : 1) * (w / 2 - radius) + (radius - inset) * Math.cos(a);
      const z = (k < 2 ? -1 : 1) * (d / 2 - radius) + (radius - inset) * Math.sin(a);
      const p = pos.length / 3, q = base + (p - base + 1) % n;
      pos.push(x, y + .0007 * Math.sin(x * 18 + z * 13), z);
      colors.push(shade, shade, shade);
      uv.push(.5 + x / w, .5 - z / d);
      if (base) idx.push(p - n, p, q - n, p, q, q - n);
    }
  }
  const center = pos.length / 3;
  pos.push(0, .0088, 0); uv.push(.5, .5); colors.push(1, 1, 1);
  for (let j = 0; j < n; j++) idx.push(center, center - n + (j + 1) % n, center - n + j);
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
  kit.add('sheer', cloth);
  const rings = [];
  for (let j = 0; j <= 4; j++) {
    const p = V().fromBufferAttribute(cloth.attributes.position, rows * (cols + 1) + j * cols / 4);
    rings.push(put(new THREE.TorusGeometry(.014, .0017, 4, 12), [p.x, 2.478, .158], [0, PI / 2, 0]));
    rings.push(bar(.009, .012, .003, [p.x, top - .002, p.z], [0, 0, 0], .0008));
  }
  kit.add('metal', rings, BRASS);
}

export function buildSeni(kit) {
  const R = room('seni');

  // ── 1. Левая стена (Мелихово): ореховая консоль с вишнёвыми ветками, визитным подносиком, перчатками и овальным зеркалом (чисто выше вагонки!) ──
  walnutConsole(kit, R.x0 + .038, 3.26);
  ovalMirror(kit, R.x0 + .014, 1.78, 3.26);

  // ── 2. Окно на сад и зона под окном (Ясная Поляна): воздушные льняные шторы, кованый дорожный сундук с пледом, шляпой и резиновыми калошами ──
  {
    const o = opening('seni'), w = o.w / 2 + .18;
    kit.at([0, 0, R.z0], 0, () => {
      const ends = [o.c - w - .05, o.c + w + .05];
      kit.add('wood', tube(ends.map(x => [x, 2.48, .158]), .0085, 12), C('#5e4028'));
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

  // ── 4. Светлая плетёная циновка из сизаля прямо у входа с крыльца (чистый край, полностью свободна!) ──
  occupy(6.92, 4.86, .58, .92, { y0: 0, y1: .03, walk: false, ao: true });
  kit.at([6.92, 0, 4.86], .02, () => {
    sisalMat(kit);
  });

  // ── 5. Старинная ботаническая гравюра в тонкой ореховой раме на дальней части левой стены (за дверью в столовую) ──
  picture(kit, [R.x0 + .014, 1.64, 5.65], PI / 2, .34, .27, AT.engraving, { k: .24, gilt: C('#624228'), bin: 'wood', lean: .015 });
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
