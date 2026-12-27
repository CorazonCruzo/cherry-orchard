// Сени (передняя): светлая чеховская передняя в духе Мелихова с дорожным сундуком и настенной вешалкой Ясной Поляны.
// Ореховая консоль с овальным зеркалом, кувшином с цветущей вишней и подносиком для визиток; кованый дорожный сундук
// с шерстяным клетчатым пледом и соломенной шляпой под окном; дубовая вешалка с льняным пыльником, кружевным зонтиком,
// ивовой корзинкой и шляпой-канотье; настенный барометр, латунная зонтовница, кожаный саквояж с дороги,
// старинные русские резиновые калоши с бордовой подкладкой и светлая плетёная циновка у крыльца.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, plane, onSheet, leg, V, put, tube, sheet, sawn, lerp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { lathe, trimPoles, WALNUT, OAK, BRASS, TARNISH, SILVER, ball, picture, naturalCurtain, rod, chain, chimney, flameGeo, blossomBranch } from './furnish.js';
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
      blossomBranch(kit, [0, .17, 0], 41, { h: .42, n: 6 });
    });

    // 2) Овальный патинированный латунный подносик для визиток + две визитные карточки
    kit.at([.18, h, d * .54], -.14, () => {
      const tray = lathe([[0, .002], [.082, .003], [.098, .012], [.104, .016], [.100, .017], [.093, .013], [.078, .005], [0, .004]], 56, { shape: a => 1 + .24 * Math.cos(a * 2) });
      kit.add('metal', tray, TARNISH);
      kit.add('cloth', [
        bar(.078, .0020, .048, [-.012, .0055, -.004], [0, .18, 0], .0006),
        bar(.078, .0020, .048, [.014, .0078, .008], [0, -.26, .008], .0006),
      ], C('#f2ead8'));
    });

    // 3) Пара мягких старинных дамских лайковых перчаток (цельная пластичная 3D-форма, скруглённые сужающиеся пальчики, строчки-стрелки и жемчужные пуговки!)
    const kidGlove = (side, liftFn) => {
      const skin = C('#e4d9c4'), stitch = C('#c7b99e'), inside = C('#6a5b4a'), pearl = C('#f4efe4');
      const parts = [], ribs = [];
      // Цельный мягко приплюснутый корпус от раструба манжеты (v=0, z=-.074) через узкое запястье (v=.36) к мягкой ладони (v=.78) и костяшкам (v=1, z=+.058)
      const palmGeo = sheet(16, 14, (u, v) => {
        const a = (1 - u) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const pz = lerp(-.074, .058, v);
        // Женственный силуэт лайковой перчатки: слегка расклёшенная манжета → приталенное запястье → мягкая ладонь → сужение к костяшкам
        const flare = .0075 * Math.pow(Math.max(0, 1 - v / .34), 1.8);
        const palmBulge = .0095 * Math.sin(clamp((v - .30) / .70, 0, 1) * PI * .92);
        const rx = .0285 + flare + palmBulge;
        const cap = v > .92 ? Math.sqrt(Math.max(.04, 1 - Math.pow((v - .92) / .08, 2))) : 1;
        // Мягкий объём пустой лайковой кожи: плоский низ прилегает к столу, верх чуть округлый со слабыми живыми складками
        const ry = (.0062 + .0024 * Math.sin(v * PI) + .0016 * Math.pow(Math.max(0, 1 - v / .25), 1.5)) * cap;
        const crease = .0013 * Math.sin(v * 11 + sa * 2.2 + side) * Math.max(0, ca);
        const px = sa * rx * (1 - .10 * Math.pow(Math.max(0, v - .85) / .15, 2));
        const lift = liftFn(px, pz);
        // Снизу мягко сплюснуто (прилегает к столешнице), сверху округлый силуэт
        const yOff = ca >= 0 ? ca * ry * 1.25 : ca * ry * .68;
        return V(px, lift + .0052 + yOff + crease, pz);
      });
      parts.push(palmGeo);
      // Тёмный овал внутри открытой манжеты (создаёт глубину надеваемой перчатки)
      const cuffL = liftFn(0, -.072);
      kit.add('cloth', put(new THREE.CircleGeometry(.026, 20), [0, cuffL + .0062, -.071], [0, PI, 0], [1.28, .26, 1]), inside);
      // 2 крошечные жемчужные пуговки у разреза на внешней стороне запястья
      for (const bz of [-.054, -.040]) {
        const bx = side * .027;
        kit.add('china', ball(.0024, [bx, liftFn(bx, bz) + .0115, bz], 5), pearl);
      }
      // 3 деликатные тонкие строчки-«стрелки» на тыльной стороне перчатки (чуть заметный рельеф в тон лайки!)
      for (const s of [-1, 0, 1]) {
        const rPts = [...Array(7)].map((_, k) => {
          const t = k / 6, px = s * lerp(.0068, .0122, t), pz = lerp(-.012, .038, t);
          return [px, liftFn(px, pz) + .0130 + .0014 * Math.sin(t * PI), pz];
        });
        ribs.push(tube(rPts, .00048, 3, { steps: 4, caps: false }));
      }
      // 5 плавно сужающихся, ЗАКРЫТЫХ на кончиках мягко изогнутых пальчиков (сужение до 0 на кончике — 0 открытых трубочек!)
      const addFinger = (pts, rBase, rTip, steps = 8) => {
        const crv = new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
        // Последние ряды собираем у закруглённого кончика пальца.
        const along = t => t <= .5 ? t * 1.56 : .78 + .22 * Math.sin((t - .5) * PI);
        const fg = sheet(8, steps, (u, t) => {
          const v = along(t);
          const a = (1 - u) * TAU, ca = Math.cos(a), sa = Math.sin(a);
          const c = crv.getPoint(v), tang = crv.getTangent(v).normalize();
          const right = V(0, 1, 0).cross(tang).normalize(), up = tang.clone().cross(right).normalize();
          const tipDome = v > .78 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - .78) / .22, 2))) : 1;
          const r = lerp(rBase, rTip, smooth(0, .82, v)) * tipDome;
          const rx = r * 1.02, ry = r * .68;
          const p = c.clone().addScaledVector(right, sa * rx).addScaledVector(up, ca * ry);
          return V(p.x, Math.max(liftFn(p.x, p.z) + .0012, p.y), p.z);
        }, { uv: (u, t) => [u, along(t)] });
        parts.push(trimPoles(fg, 8, false, true));
      };
      // Четыре пальца (мизинец, безымянный, средний, указательный) с естественным мягким изгибом и расслабленным веером
      const fSpecs = [
        { x0: -side * .0255, len: .043, splay: -side * .011, curl: .0035, r0: .0062, r1: .0045 },
        { x0: -side * .0090, len: .056, splay: -side * .004, curl: .0042, r0: .0068, r1: .0049 },
        { x0:  side * .0080, len: .062, splay:  side * .003, curl: .0048, r0: .0071, r1: .0051 },
        { x0:  side * .0245, len: .055, splay:  side * .011, curl: .0040, r0: .0069, r1: .0049 },
      ];
      for (const f of fSpecs) {
        const z0 = .048, z1 = z0 + f.len * .45, z2 = z0 + f.len * .80, z3 = z0 + f.len;
        const x1 = f.x0 + f.splay * .42, x2 = f.x0 + f.splay * .82, x3 = f.x0 + f.splay;
        addFinger([
          [f.x0, liftFn(f.x0, z0) + .0070, z0],
          [x1,   liftFn(x1, z1) + .0072 + f.curl, z1],
          [x2,   liftFn(x2, z2) + .0056 + f.curl * .4, z2],
          [x3,   liftFn(x3, z3) + .0038, z3],
        ], f.r0, f.r1);
      }
      // Большой палец, мягко выходящий сбоку от ладони и расслабленно загнутый вперёд
      const tx0 = side * .029, tx1 = side * .045, tx2 = side * .052, tx3 = side * .049;
      addFinger([
        [tx0, liftFn(tx0, .008) + .0068, .008],
        [tx1, liftFn(tx1, .026) + .0076, .026],
        [tx2, liftFn(tx2, .042) + .0058, .042],
        [tx3, liftFn(tx3, .054) + .0038, .054],
      ], .0072, .0051, 14);

      kit.add('hide', parts, skin);
      kit.add('cloth', ribs, C('#d8ceba'));
    };

    // Раскладываем пару лайковых перчаток аккуратно и непринуждённо рядом на ореховой столешнице (0 пересечений пальчиков и манжет!)
    kit.at([.03, h + .0008, d * .58], .14, () => {
      kit.at([-.032, 0, -.010], .12, () => kidGlove(-1, () => 0));
      kit.at([.046, 0, .016], -.16, () => kidGlove(1, () => 0));
    });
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
    kit.add('wood', frameGeo, C('#5c3922'));
    // Тонкий внутренний латунно-позолоченный ободок у самого стекла
    const giltPts = [...Array(N + 1)].map((_, i) => { const a = i / N * TAU; return [Math.cos(a) * (rx + .002), Math.sin(a) * (ry + .002), .022]; });
    kit.add('metal', tube(giltPts, .0045, 5, { closed: true }), BRASS);
    // Само овальное фацетное антикварное зеркальное стекло (нормаль строго в +z внутрь сеней!)
    // Плоскому стеклу достаточно одного веера по контуру рамы.
    const glass = new THREE.CircleGeometry(1, N);
    const uv = glass.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, .02 + .96 * uv.getX(i), .02 + .96 * uv.getY(i));
    glass.scale(rx, ry, 1).translate(0, 0, .018);
    kit.add('seniMirror', glass);
  });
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

    // ── Соломенная садовая шляпа с пыльно-розовой шёлковой лентой, небрежно оставленная на правой половине крышки ──
    kit.tilt([.21, lidY(d * .52) + .004, d * .52], [.08, -.35, -.05], () => {
      kit.add('straw', hatGeo([[0, .092], [.054, .090], [.076, .074], [.082, .026], [.088, .009], [.136, .004], [.178, .012]], .010, .15));
      const rose = C('#a87274');
      kit.add('cloth', [
        lathe([[.0846, .011], [.0836, .028], [.0824, .042]], 48),
        // Бант и мягкие концы пыльно-розовой ленты, сползающие по полям шляпы вперёд
        sheet(1, 10, (u, v) => V(.068 + v * .115 + (u - .5) * .008, .026 + .010 * Math.sin(v * 5) - v * v * .055, .045 + (u - .5) * .026 + .048 * v)),
        sheet(1, 10, (u, v) => V(.056 + v * .095 + (u - .5) * .006, .024 + .008 * Math.sin(v * 6) - v * v * .068, .062 + (u - .5) * .024 + .068 * v)),
      ], rose);
    });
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
    const w = 1.10, yRail = 1.72, tone = C('#5b3c24');
    // Изящная профилированная дубовая планка на штукатурке (щедрые интервалы между предметами — ноль тесноты!)
    kit.add('wood', [
      bar(w, .118, .022, [0, yRail, .011], [0, 0, 0], .005),
      bar(w + .024, .018, .028, [0, yRail + .056, .014], [0, 0, 0], .004),
      bar(w + .018, .014, .026, [0, yRail - .056, .013], [0, 0, 0], .004),
    ], tone);
    // 4 двойных изогнутых латунных крючка с щедрым шагом ~27 см
    const hooks = [-.40, -.14, .12, .40];
    for (const hx of hooks) {
      kit.add('metal', [
        bar(.024, .054, .006, [hx, yRail, .024], [0, 0, 0], .002),
        tube([[hx, yRail + .014, .024], [hx, yRail + .034, .062], [hx, yRail + .068, .082]], .0044, 5, { steps: 6, caps: false }),
        tube([[hx, yRail - .014, .024], [hx, yRail - .042, .054], [hx, yRail - .034, .076], [hx, yRail - .014, .080]], .0044, 5, { steps: 6, caps: false }),
        ball(.0076, [hx, yRail + .068, .082], 6),
        ball(.0072, [hx, yRail - .014, .080], 6),
      ], BRASS);
    }

    // Крючок 1 (-0.40): Лёгкий овсяно-льняной летний пыльник — мягкие расходящиеся складки ткани, плавные полы,
    // деликатный отложной воротник и мягкий свободно провисающий тканевый пояс (без жёстких «палочек»!)
    {
      const hx = hooks[0], coatCol = C('#cdc4b0'), innerCol = C('#bfb59f');
      // Задний слой ткани ближе к стене (придаёт пыльнику естественную глубину и объём)
      // Верхняя четверть задаёт силуэт плеч, ниже ткань идёт почти прямо.
      const coatV = t => t <= .5 ? .54 * t : .27 + (t - .5) * 1.46;
      const backDrape = sheet(14, 12, (u, t) => {
        const v = coatV(t), a = u * 2 - 1, flare = smooth(0, .28, v);
        const halfW = lerp(.018, .132, flare) + .022 * v;
        const fold = .012 * Math.sin(u * 12 + v * 1.4) * flare;
        return V(hx + a * halfW, lerp(yRail - .006, .89, v), .054 + .014 * Math.cos(a * PI * .5) * flare + fold);
      }, { uv: (u, t) => [u * 2, coatV(t) * 3] });
      // Левая и правая мягко распахнутые полочки пыльника с естественной глубокой сборкой от самого крючка
      const makeFrontPanel = side => sheet(16, 14, (u, t) => {
        const v = coatV(t), flare = smooth(0, .26, v);
        const innerX = side * (.004 + .012 * v + .005 * Math.sin(v * 5));
        const outerX = side * (lerp(.022, .148, flare) + .026 * v);
        const px = hx + lerp(innerX, outerX, u);
        const py = lerp(yRail - .008, .88, v) + .010 * Math.sin(u * PI) * v;
        const gather = (.014 * Math.sin(u * 8.5 + side * .6) + .007 * Math.cos(u * 15 - v * 2.0)) * (.25 + .75 * flare);
        const belly = .034 * Math.sin(u * PI * .85 + .15) * (.35 + .65 * flare) + .010 * v;
        return V(px, py, .076 + belly + gather);
      }, { uv: (u, t) => [u * 1.4, coatV(t) * 3] });
      // Мягко отвёрнутый воротник-шалька сверху у крючка
      const collar = sheet(8, 6, (u, v) => {
        const a = u * 2 - 1;
        return V(hx + a * lerp(.016, .068, v), lerp(yRail - .010, yRail - .21, v), .098 + .024 * Math.sin(v * PI * .85) + .006 * Math.cos(a * 3));
      });
      // Мягкий тканевый пояс-лента (чисто поверх складок ткани, с мягким узлом и свободно спадающими концами!)
      const sashBelt = sheet(14, 1, (u, v) => {
        const a = u * 2 - 1;
        const px = hx + a * .136;
        const sag = -.022 * (1 - a * a);
        const pz = .126 + .018 * Math.cos(a * PI * .5) + .004 * Math.sin(u * 11);
        return V(px, 1.29 + sag + (v - .5) * .030, pz);
      });
      const sashKnot = put(new THREE.SphereGeometry(.016, 10, 6), [hx + .005, 1.268, .145], [0, 0, 0], [1.25, .95, .75]);
      const sashEnd = (ox, len, curve) => sheet(1, 8, (u, v) => {
        const a = u * 2 - 1;
        return V(hx + ox + curve * v * v + a * .016, 1.265 - v * len, .148 + .006 * Math.sin(v * 5) - .006 * v);
      });
      kit.add('cloth', [backDrape], innerCol);
      kit.add('cloth', [makeFrontPanel(-1), makeFrontPanel(1), collar], coatCol);
      kit.add('cloth', [sashBelt, sashKnot, sashEnd(.016, .22, .018), sashEnd(-.006, .16, -.022)], C('#bdb29c'));
    }

    // Крючок 2 (-0.11): Сложенный светлый кружевной зонтик от солнца, подвешенный за изогнутую деревянную ручку!
    {
      const hx = hooks[1];
      kit.at([hx, yRail - .024, .078], 0, () => {
        // Изогнутая ручка-крюк, висящая прямо на латунном рожке
        kit.add('wood', tube([[0, .016, 0], [.024, .006, .004], [.028, -.026, .006], [.004, -.048, .006], [0, -.16, .008]], .0072, 6, { steps: 16 }), C('#845830'));
        // Сложенный кремово-экрю зонтик с аккуратными складками-клиньями и тонким ремешком
        kit.add('cloth', lathe([[.006, -.15], [.024, -.24], [.030, -.42], [.025, -.58], [.010, -.68], [.004, -.72]], 32, { smoothPts: 9, shape: a => 1 + .18 * Math.cos(a * 8) }), C('#e2dac6'));
        kit.add('cloth', put(new THREE.TorusGeometry(.029, .0034, 4, 18), [0, -.40, 0], [PI / 2, 0, 0]), C('#b8aa90'));
        kit.add('metal', tube([[0, -.71, 0], [0, -.78, 0]], .0032, 6), BRASS);
      });
    }

    // Крючок 3 (+0.12): Плетёная ивовая корзинка для вишни, подвешенная за свою витую ручку
    {
      const hx = hooks[2];
      kit.tilt([hx, yRail - .024, .084], [.14, .08, -.04], () => {
        const W = [], aX = 1.08, aZ = .76;
        // Витая ручка, накинутая точно на нижний крючок (верх ручки y = 0)
        const handle = tube([[-.098 * aX, -.16, .006], [-.104 * aX, -.07, .004], [-.052 * aX, -.006, 0], [0, .008, 0], [.052 * aX, -.006, 0], [.104 * aX, -.07, .004], [.098 * aX, -.16, .006]], .0062, 5, { steps: 24 });
        W.push(handle);
        const rad = t => .078 + .026 * Math.sin(t * 1.45);
        // Основа чаши корзинки (y = -.30 .. -.16)
        kit.add('raw', [
          sheet(28, 4, (u, v) => { const a = u * TAU, r = rad(v) - .008; return V(Math.sin(a) * r * aX, -.30 + v * .138, .022 + Math.cos(a) * r * aZ); }),
          trimPoles(sheet(24, 1, (u, v) => { const a = u * TAU, r = v * .076; return V(Math.sin(a) * r * aX, -.30, .022 + Math.cos(a) * r * aZ); }, { up: true }), 24, true, false),
        ], C('#7a5730'));
        for (let j = 0; j < 10; j++) {
          const t = j / 9, yy = -.30 + t * .138, R = rad(t), pts = [];
          for (let i = 0; i <= 32; i++) {
            const a = i / 32 * TAU, off = .0026 * ((i + j) & 1 ? 1 : -1);
            pts.push([Math.sin(a) * (R + off) * aX, yy, .022 + Math.cos(a) * (R + off) * aZ]);
          }
          W.push(tube(pts, .0054, 5, { closed: true }));
        }
        // Плетёная косичка по ободу корзинки
        const rimPts = [...Array(41)].map((_, i) => { const a = i / 40 * TAU; return [Math.sin(a) * (rad(1) + .004) * aX, -.158, .022 + Math.cos(a) * (rad(1) + .004) * aZ]; });
        W.push(tube(rimPts, .0072, 5, { closed: true }));
        kit.add('raw', W, C('#a47a44'));
      });
    }

    // Крючок 4 (+0.35): Классическая соломенная шляпа-канотье с чёрной репсовой лентой (чисто на верхнем рожке — 0 пробивания!)
    kit.tilt([hooks[3], yRail + .034, .096], [1.46, 0, -.05], () => {
      kit.add('straw', hatGeo([[0, .080], [.068, .079], [.080, .072], [.082, .012], [.090, .005], [.144, .004], [.162, .007]], 0, .04));
      kit.add('cloth', lathe([[.0838, .012], [.0834, .036]], 48), C('#232226'));
    });
  });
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

/** ── 7. Мелиховская высокая латунная подставка для зонтов и тростей в солнечном углу ── */
function umbrellaStand(kit, x, z) {
  occupy(x, z, .28, .28, { y0: 0, y1: .92, walk: false, ao: true });
  kit.at([x, 0, z], 0, () => {
    // Высокий цилиндрический сосуд из патинированной чеканной латуни с гладким вальцованным ободком и профилированным основанием
    kit.add('metal', [
      lathe([
        [0, 0], [.098, 0], [.104, .016], [.092, .032], [.086, .060], [.088, .44], [.094, .475],
        [.100, .486], [.096, .492], [.088, .491], [.084, .482], [.083, .44], [.082, .04], [0, .03],
      ], 32, { smoothPts: 19 }),
      put(new THREE.TorusGeometry(.090, .0042, 4, 32), [0, .14, 0], [PI / 2, 0, 0]),
      put(new THREE.TorusGeometry(.090, .0042, 4, 32), [0, .38, 0], [PI / 2, 0, 0]),
    ], TARNISH);
  });
  // Точный расчёт наклона (Euler YXZ) от точки на дне до точки на высоте горловины y = 0.486 (r_center + r_shaft <= 0.077 м < 0.084 м)
  const tiltTo = (base, rimXZ, ry) => {
    const dx = rimXZ[0] - base[0], dy = .486 - base[1], dz = rimXZ[1] - base[2];
    const len = Math.hypot(dx, dy, dz), ux = dx / len, uy = dy / len, uz = dz / len;
    const c = Math.cos(ry), s = Math.sin(ry);
    const lx = ux * c - uz * s, lz = ux * s + uz * c;
    return [Math.atan2(lz, uy), ry, Math.asin(-lx)];
  };
  // 1) Резная ореховая трость с серебряным колечком (центр на горловине r = 0.065 м, край 0.075 м — мягко у внутренней кромки латуни, 0 протыкания!)
  const caneBase = [.014, .036, .022];
  kit.tilt([x + caneBase[0], caneBase[1], z + caneBase[2]], tiltTo(caneBase, [.042, .050], 2.85), () => {
    kit.add('wood', tube([[0, 0, 0], [0, .84, 0], [.006, .886, 0], [.034, .916, 0], [.072, .904, 0], [.085, .868, 0]], t => .0092 + .0014 * t, 7, { steps: 18 }), C('#6e4425'));
    kit.add('metal', lathe([[.0102, .775], [.0112, .778], [.0112, .798], [.0102, .800]], 16), SILVER);
    kit.add('iron', lathe([[0, 0], [.008, 0], [.008, .030]], 10));
  });
  // 2) Сложенный тёмный мужской зонт (центр на горловине r = 0.041 м, край складок 0.077 м < 0.084 м)
  const darkBase = [.008, .036, -.022];
  kit.tilt([x + darkBase[0], darkBase[1], z + darkBase[2]], tiltTo(darkBase, [.022, -.035], .55), () => {
    kit.add('cloth', lathe([[.004, .06], [.012, .10], [.026, .30], [.030, .48], [.022, .62], [.010, .68]], 32, { smoothPts: 8, shape: a => 1 + .20 * Math.cos(a * 8) }), C('#282930'));
    kit.add('cloth', put(new THREE.TorusGeometry(.029, .0032, 4, 16), [0, .44, 0], [PI / 2, 0, 0]), C('#1a1b20'));
    kit.add('iron', tube([[0, 0, 0], [0, .74, 0]], .0038, 7));
    kit.add('wood', tube([[0, .68, 0], [0, .82, 0], [.010, .862, 0], [.040, .878, 0], [.062, .848, 0]], .0080, 6, { steps: 14 }), C('#724a24'));
  });
  // 3) Светлый дачный зонтик с деревянной ручкой (центр на горловине r = 0.043 м, край складок 0.075 м < 0.084 м)
  const lightBase = [-.026, .036, -.004];
  kit.tilt([x + lightBase[0], lightBase[1], z + lightBase[2]], tiltTo(lightBase, [-.041, .012], -2.35), () => {
    kit.add('cloth', lathe([[.004, .08], [.013, .12], [.025, .28], [.028, .44], [.020, .58], [.010, .64]], 32, { smoothPts: 8, shape: a => 1 + .18 * Math.cos(a * 8) }), C('#dfd6c2'));
    kit.add('wood', tube([[0, .60, 0], [0, .78, 0], [.010, .815, 0], [.032, .826, 0], [.048, .804, 0]], .0070, 6, { steps: 12 }), C('#8a5e36'));
  });
}

/** ── 8. Мелиховский дорожный кожаный саквояж (Gladstone bag) у порога — цельный объёмный корпус с нормалями наружу! ── */
function gladstoneBag(kit, x, z, ry) {
  occupy(x, z, .44, .24, { ry, y0: 0, y1: .30, walk: false });
  kit.at([x, 0, z], ry, () => {
    const L = .42, D = .22, H = .24, leather = C('#764628'), strapCol = C('#532e18');
    // Объёмный кожаный корпус саквояжа: (1 - u)*TAU гарантирует строгие ВНЕШНИЕ нормали со всех сторон!
    const bagPt = (a, t) => {
      const sa = Math.sin(a), ca = Math.cos(a);
      const belly = 1 + .15 * Math.sin(t * PI);
      const taperZ = lerp(1.0, .28, Math.pow(t, 1.25));
      const taperX = lerp(1.0, .88, Math.pow(t, 1.55));
      const n = 3.6, rad = 1 / Math.pow(Math.pow(Math.abs(sa), n) + Math.pow(Math.abs(ca), n), 1 / n);
      const px = sa * rad * (L / 2) * taperX * belly;
      const pz = ca * rad * (D / 2) * taperZ * belly;
      const py = .012 + t * H + .004 * Math.sin(a * 2) * Math.sin(t * PI);
      return V(px, py, pz);
    };
    const body = sheet(40, 16, (u, v) => bagPt((1 - u) * TAU, v));
    // Верхнее глухое перекрытие под латунной рамкой (чтобы ни с какого ракурса не было пустоты внутри!)
    const topCap = trimPoles(sheet(40, 1, (u, v) => { const p = bagPt(u * TAU, 1); return V(p.x * v, p.y, p.z * v); }, { up: true }), 40, true, false);
    const bottom = bar(L * .94, .018, D * .92, [0, .010, 0], [0, 0, 0], .006);
    kit.add('hide', [body, topCap, bottom], leather);
    // Кожаные ремни-стяжки, уголки и две дугообразные кожаные ручки сверху
    const straps = [];
    for (const sx of [-.12, .12]) {
      straps.push(tube([[sx, .014, -D * .48], [sx, H * .50, -D * .54], [sx, H + .012, -D * .16], [sx, H + .016, 0], [sx, H + .012, D * .16], [sx, H * .50, D * .54], [sx, .014, D * .48]], .0075, 6, { steps: 20, flat: .35 }));
    }
    for (const sz of [-.022, .022]) {
      straps.push(tube([[-.078, H + .014, sz], [-.068, H + .078, sz * 1.1], [0, H + .098, sz * 1.1], [.068, H + .078, sz * 1.1], [.078, H + .014, sz]], .0085, 6, { steps: 20 }));
    }
    kit.add('hide', straps, strapCol);
    // Латунный рамочный замок-фермуар, пряжки и латунные ножки на дне
    const brass = [
      bar(L * .86, .018, .030, [0, H + .016, 0], [0, 0, 0], .005),
      bar(.034, .024, .038, [0, H + .020, 0], [0, 0, 0], .004),
      ball(.008, [0, H + .035, 0], 8),
    ];
    for (const sx of [-.16, .16]) for (const sz of [-.07, .07]) brass.push(ball(.0065, [sx, .005, sz], 6));
    kit.add('metal', brass, BRASS);
  });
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
      // Карниз вынесен на z = .156 (подоконник заканчивается на z = .088), штора на z = .126 — ни одного соприкосновения с деревом!
      rod(kit, o.c - w - .05, o.c + w + .05, 2.48, .156, C('#5e4028'), .0085, 'wood');
      for (const s of [-1, 1]) {
        kit.add('sheer', naturalCurtain(o.c + s * w, .24, .32, .72, 2.47, s, { folds: 5, depth: .012, seed: s * 3 + 2, nu: 40, nv: 10, billow: .020 }).translate(0, 0, .126));
      }
    });
  }
  yasnayaTrunk(kit, 6.22, R.z0 + .042);
  // Старинные русские резиновые калоши «Треугольник» с бордовой подкладкой непринуждённо у сундука (0 мм провала в пол!)
  galoshes(kit, [[6.71, 3.25, -.08, 1], [6.85, 3.30, .12, -1]]);

  // ── 3. Правая стена (Ясная Поляна + Мелихово): дубовая вешалка с латунными крючками, настенный барометр, латунная зонтовница и кожаный саквояж ──
  wallCoatRack(kit, R.x1 - .014, 3.74);
  wallBarometer(kit, R.x1 - .016, 1.68, 2.94);
  umbrellaStand(kit, 7.10, 2.90);
  gladstoneBag(kit, 7.12, 3.88, -PI / 2 - .12);

  // ── 4. Светлая плетёная циновка из сизаля прямо у входа с крыльца (чистый край, полностью свободна!) ──
  occupy(6.92, 4.86, .58, .92, { y0: 0, y1: .03, walk: false, ao: true });
  kit.at([6.92, 0, 4.86], .02, () => {
    const mw = .58, md = .92;
    kit.add('weave', onSheet(sheet(14, 18, (u, v) => {
      const e = Math.min(u, 1 - u, v, 1 - v);
      const crown = smooth(0, .09, e);
      return V((u - .5) * mw, .003 + .011 * crown + .0014 * Math.sin(u * 13 + v * 15), (v - .5) * md);
    }, { up: true }), CLOTH_AT.mat, { turn: true }));
    // Четыре прямых участка и дуги по углам. Последняя точка замыкает шов.
    const rim = [], r0 = .018, ox = mw / 2 + .001 - r0, oz = md / 2 + .001 - r0;
    for (let i = 0; i < 4; i++) {
      const x = i === 0 || i === 3 ? -ox : ox, z = i < 2 ? -oz : oz;
      for (let j = 0; j <= 4; j++) {
        const a = (i + j / 4) * PI / 2 + PI;
        rim.push([x + r0 * Math.cos(a), .006, z + r0 * Math.sin(a)]);
      }
    }
    rim.push(rim[0]);
    kit.add('raw', tube(rim, .0048, 5, { closed: true }), C('#6b5334'));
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
