// Сени: усадебная вешалка с круглой шляпной картонкой, окованный сундук с пледом, резная скамья
// с плетёной ивовой корзинкой и садовыми ножницами, кокосовая циновка, калоши «Треугольникъ» на байке,
// домотканый половичок (ZORVED Таблица 30-1) и авторский шестигранный латунный фонарь на цепи.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, plane, onSheet, V, put, lathe, tube, sheet, sawn, lerp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { BRASS, TARNISH, ball, jug, picture, naturalCurtain, rod, chain, chimney, flameGeo, blossomBranch, rug } from './furnish.js';
import { smooth } from '../core/util.js';

const PI = Math.PI;
export const LANTERN_AT = [5.62, 2.02, 3.36];
const hatGeo = (crown, dent, brim) => {
  const g = lathe(crown, 56, { smoothPts: 50, uvScale: [5, 1.4] }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z);
    if (q > .10) p.setY(i, y + (q - .10) * brim * Math.cos(a * 2));
    else if (y > .06) p.setY(i, y - dent * Math.exp(-(x * x) / .0011) * smooth(.06, .11, y));
  }
  g.computeVertexNormals(); return g;
};

/** Старинная круглая русская шляпная картонка в полосатой бумаге с откинутой на миллиметр крышкой, бантом и наклейкой. */
function hatBox(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const r = .126, h = .148;
    // Цилиндрический корпус в полосатой бумаге (AT.box)
    const body = sheet(40, 2, (u, v) => {
      const a = u * TAU;
      return V(Math.sin(a) * r, v * h, Math.cos(a) * r);
    }, { uv: (u, v) => [u, v] });
    kit.add('print', onSheet(body, AT.box));
    kit.add('raw', put(new THREE.CircleGeometry(r, 32), [0, .002, 0], [PI / 2, 0, 0]), C('#b8a484'));
    // Овальная старинная бумажная наклейка модистки на лицевой стороне картонки
    const lbl = sheet(18, 6, (u, v) => {
      const a = (u - .5) * .68, yy = lerp(.044, .104, v);
      return V(Math.sin(a) * (r + .0016), yy, Math.cos(a) * (r + .0016));
    });
    kit.add('print', onSheet(lbl, AT.label));
    // Надвинутая чуть наискосок круглая крышка с контрастным кантом
    kit.tilt([0, h - .022, 0], [.025, .2, -.02], () => {
      const lr = r + .007, lh = .034;
      const rim = sheet(40, 2, (u, v) => {
        const a = u * TAU;
        return V(Math.sin(a) * lr, v * lh, Math.cos(a) * lr);
      });
      const lidTop = sheet(40, 2, (u, v) => {
        const a = u * TAU, q = v * lr;
        return V(Math.sin(a) * q, lh, Math.cos(a) * q);
      }, { up: true });
      kit.add('print', [onSheet(rim, AT.box), onSheet(lidTop, AT.box)]);
      kit.add('cloth', [
        put(new THREE.TorusGeometry(lr + .0008, .0022, 6, 38), [0, .002, 0], [PI / 2, 0, 0]),
        put(new THREE.TorusGeometry(lr + .0008, .0020, 6, 38), [0, lh, 0], [PI / 2, 0, 0]),
      ], C('#5e4c5a'));
      // Шёлковая дымчато-сиреневая лента (ZORVED I) крест-накрест и объёмный бант сверху
      const rib = C('#8f7fa6');
      for (const ang of [0, PI / 2]) {
        kit.at([0, 0, 0], ang, () => {
          kit.add('cloth', [
            bar(lr * 2 + .005, .0035, .022, [0, lh + .002, 0], [0, 0, 0], .001),
            bar(.0035, lh + .006, .022, [lr + .001, lh * .5, 0], [0, 0, 0], .001),
            bar(.0035, lh + .006, .022, [-lr - .001, lh * .5, 0], [0, 0, 0], .001),
          ], rib);
        });
      }
      // Бант: узелок, две живые петли и мягкие хвосты ленты
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.012, 10, 8), [0, lh + .009, 0], [0, 0, 0], [1.2, .75, 1.0]),
        ...[-1, 1].map(s => tube([
          [0, lh + .008, 0], [s * .026, lh + .028, .008], [s * .054, lh + .022, .004],
          [s * .048, lh + .006, -.006], [0, lh + .007, 0],
        ], .0065, 7, { steps: 14, flat: .42 })),
        ...[-1, 1].map(s => tube([
          [0, lh + .006, .004], [s * .024, lh + .005, .032], [s * .046, lh + .002, .072],
        ], .0062, 6, { steps: 10, flat: .35 })),
      ], rib);
    });
  });
}

/** Окованный усадебный сундук с выпуклой клепочной крышкой, латунными заклёпками, замком и сложенным пледом. */
function estateTrunk(kit, x, z) {
  occupy(x + .28, z, .54, .98, { y1: .56 });
  kit.at([x, 0, z], PI / 2, () => {
    const w = .96, d = .52, baseY = .044, h = .42, woodTone = C('#7d5634'), trimTone = C('#624024');
    // 4 точёные ножки-луковицы + профилированный цоколь (тень под сундуком сразу даёт реальный объём)
    const wood = [], trim = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      trim.push(put(lathe([[.018, 0], [.032, .014], [.034, .028], [.024, .042], [.030, .048]], 16), [sx * (w / 2 - .065), 0, d / 2 + sz * (d / 2 - .065)]));
    }
    trim.push(
      bar(w + .032, .036, d + .032, [0, baseY + .018, d / 2], [0, 0, 0], .008),
      bar(w + .024, .026, d + .024, [0, baseY + h - .004, d / 2], [0, 0, 0], .006),
    );
    // Наборный корпус из 4 горизонтальных дубово-сосновых досок с угловыми стойками
    for (let i = 0; i < 4; i++) {
      const py = baseY + .068 + i * .086;
      wood.push(
        bar(w - .016, .082, .026, [0, py, d - .013], [0, 0, 0], .004),
        bar(w - .016, .082, .022, [0, py, .012], [0, 0, 0], .003),
      );
      for (const s of [-1, 1]) wood.push(bar(.026, .082, d - .044, [s * (w / 2 - .013), py, d / 2], [0, 0, 0], .004));
    }
    for (const sx of [-1, 1]) for (const sz of [0, 1]) {
      trim.push(bar(.038, h, .038, [sx * (w / 2 - .014), baseY + h / 2, sz ? d - .014 : .014], [0, 0, 0], .005));
    }
    // Сводчатая крышка: 7 настоящих изогнутых досок-клепок + цельные арочные торцы (sawn) без сплющенных плоскостей!
    const lidY = baseY + h + .010, rise = .128, halfD = d / 2 + .014, archA = 1.62;
    const lidAt = t => {
      const a = (t - .5) * archA;
      return [lidY + (Math.cos(a) - Math.cos(archA / 2)) / (1 - Math.cos(archA / 2)) * rise, d / 2 + Math.sin(a) / Math.sin(archA / 2) * halfD];
    };
    const slats = 7;
    for (let i = 0; i < slats; i++) {
      const t0 = i / slats, t1 = (i + 1) / slats;
      wood.push(sheet(2, 3, (u, v) => {
        const [yy, zz] = lidAt(lerp(t0 + .006, t1 - .006, v));
        return V((u - .5) * (w + .026), yy, zz);
      }, { uv: (u, v) => [u * w, v * .12], up: true }));
    }
    // Цельные резные торцевые полуарки крышки
    const endArc = new THREE.Shape();
    endArc.moveTo(-halfD, 0);
    for (let i = 0; i <= 20; i++) {
      const [yy, zz] = lidAt(i / 20);
      endArc.lineTo(zz - d / 2, yy - lidY);
    }
    endArc.lineTo(halfD, 0); endArc.closePath();
    const endGeo = sawn(endArc, .026, 12, .004);
    for (const s of [-1, 1]) trim.push(put(endGeo.clone(), [s * (w / 2 + .004), lidY, d / 2], [0, -PI / 2, 0]));
    // Карниз крышки по передней и задней кромкам
    trim.push(
      bar(w + .034, .032, .022, [0, lidY + .004, d + .010], [0, 0, 0], .005),
      bar(w + .034, .032, .020, [0, lidY + .004, -.008], [0, 0, 0], .004),
    );
    kit.add('oak', wood, woodTone);
    kit.add('wood', trim, trimTone);

    // Кованая оковка (iron) + латунные шляпки заклёпок и замочная накладка (BRASS)
    const iron = [], brass = [];
    for (const bx of [-.35, 0, .35]) {
      // Вертикальные полосы по фасаду + изогнутые полосы через весь свод крышки
      iron.push(bar(.048, h - .02, .007, [bx, baseY + h / 2, d + .004], [0, 0, 0], .0015));
      iron.push(sheet(1, 18, (u, v) => {
        const [yy, zz] = lidAt(v);
        return V(bx + (u - .5) * .048, yy + .0045, zz + (v - .5) * .006);
      }, { up: true }));
      for (let i = 0; i < 4; i++) brass.push(ball(.0058, [bx, baseY + .072 + i * .098, d + .009], 7));
      for (let i = 1; i <= 5; i++) {
        const [yy, zz] = lidAt(i / 6);
        brass.push(ball(.0055, [bx, yy + .007, zz], 7));
      }
    }
    // Горизонтальная нижняя и верхняя оковка + угловые ажурные накладки с заклёпками
    iron.push(bar(w + .018, .032, .008, [0, baseY + .046, d + .004], [0, 0, 0], .002));
    for (const s of [-1, 1]) {
      for (const y of [baseY + .048, baseY + h - .028]) {
        iron.push(
          bar(.088, .058, .010, [s * (w / 2 - .036), y, d + .005], [0, 0, 0], .002),
          bar(.010, .058, .088, [s * (w / 2 + .005), y, d - .036], [0, 0, 0], .002),
        );
        brass.push(ball(.0055, [s * (w / 2 - .058), y, d + .011], 6), ball(.0055, [s * (w / 2 + .011), y, d - .058], 6));
      }
      // Боковые кованые розетки и массивные откидные ручки-скобы на торцах
      iron.push(
        bar(.010, .082, .185, [s * (w / 2 + .005), baseY + .245, d / 2], [0, 0, 0], .003),
        tube([
          [s * (w / 2 + .012), baseY + .255, d / 2 - .062],
          [s * (w / 2 + .044), baseY + .210, d / 2 - .052],
          [s * (w / 2 + .046), baseY + .198, d / 2],
          [s * (w / 2 + .044), baseY + .210, d / 2 + .052],
          [s * (w / 2 + .012), baseY + .255, d / 2 + .062],
        ], .0075, 8, { steps: 18 }),
      );
      for (const dz of [-.072, .072]) brass.push(ball(.006, [s * (w / 2 + .012), baseY + .245, d / 2 + dz], 7));
    }
    // Центральный замок: фигурная латунная личина, накладная петля-накидка и подвесной амбарный замочек
    const lockY = baseY + h - .068;
    iron.push(
      bar(.096, .118, .010, [0, lockY, d + .008], [0, 0, 0], .004),
      bar(.034, .115, .009, [0, lidY - .012, d + .018], [-.10, 0, 0], .003),
      // Амбарный замок на пробое
      put(lathe([[0, 0], [.022, .004], [.028, .018], [.026, .042], [.018, .052], [0, .054]], 14), [0, lockY - .056, d + .024], [0, 0, 0], [1, 1, .52]),
      tube([[-.012, lockY - .008, d + .024], [-.013, lockY + .016, d + .024], [0, lockY + .024, d + .024], [.013, lockY + .016, d + .024], [.012, lockY - .008, d + .024]], .0042, 6, { steps: 12 }),
    );
    brass.push(
      put(lathe([[0, 0], [.015, 0], [.015, .004], [0, .005]], 16), [0, lockY + .006, d + .014], [PI / 2, 0, 0]),
      ball(.0055, [-.034, lockY + .042, d + .014], 6), ball(.0055, [.034, lockY + .042, d + .014], 6),
      ball(.0055, [-.034, lockY - .042, d + .014], 6), ball(.0055, [.034, lockY - .042, d + .014], 6),
    );
    kit.add('iron', iron);
    kit.add('metal', brass, BRASS);

    // Мягкий сложенный в несколько слоёв дорожный шерстяной плед на дальней половине крышки сундука (без торчащих «частоколом» палочек)
    const plaid = sheet(24, 22, (u, v) => {
      const px = lerp(-.43, -.04, u);
      const t = lerp(-.08, 1.08, v);
      if (t >= 0 && t <= 1) {
        const [yy, zz] = lidAt(t);
        const bulge = .012 * Math.sin(u * PI) * Math.sin(v * PI) + .005 * Math.sin(u * 13 + v * 7);
        return V(px, yy + .010 + bulge, zz);
      }
      const over = t < 0 ? -t : t - 1;
      const [yEdge, zEdge] = lidAt(t < 0 ? 0 : 1);
      const sgn = t < 0 ? -1 : 1;
      const wave = .008 * Math.sin(u * 14 + .5) * over;
      return V(px, yEdge + .008 - over * .82, zEdge + sgn * (.018 + wave));
    }, { uv: (u, v) => [u * .55, v * .55], up: true });
    // Используем фактуру тканого домотканого полотна с благородным сливово-сиреневым оттенком (ZORVED I)
    kit.add('weave', onSheet(plaid, CLOTH_AT.runner), [.74, .64, .78]);
    // Мягкий подвёрнутый рубчик-кайма по переднему краю пледа
    kit.add('cloth', tube([...Array(15)].map((_, i) => {
      const u = i / 14, px = lerp(-.43, -.04, u);
      return [px, lidY - .056 + .004 * Math.sin(u * 11), d + .031 + .003 * Math.cos(u * 13)];
    }), .0055, 6, { steps: 16 }), C('#a89ab2'));
  });
}

/** Классические русские резиновые калоши фабрики «Треугольникъ»: анатомический носок, рант с каблучком, малиновая байка внутри. */
function galoshes(kit, pairs) {
  for (const [x, z, ry, side] of pairs) {
    kit.at([x, 0, z], ry, () => {
      // Анатомический контур стопы (асимметричный для левой и правой калоши: side = -1 / +1)
      const foot = (a, k = 1) => {
        const cz = Math.cos(a), sx = Math.sin(a);
        const z0 = cz * .142;
        // Пятка уже, подъём с изящной талией, передняя часть округлая (классический русский тупоносый силуэт калоши, без заострённого «клюва»)
        const heelW = .035, archW = .033, ballW = .050;
        const t = (z0 + .142) / .284; // 0 — пятка, 1 — носок
        let w = t < .32 ? lerp(heelW, archW, smooth(.05, .32, t))
          : t < .72 ? lerp(archW, ballW, smooth(.32, .68, t))
          : ballW * Math.pow(Math.max(.04, 1 - Math.pow((t - .72) / .28, 2.2)), .42);
        const curve = side * (.006 * Math.sin(t * PI) - .003 * smooth(.68, 1, t));
        return [sx * w * k + curve, z0 * (k * .45 + .55)];
      };
      const N = 48;
      // 1. Подошва с выраженным каблучком и рельефным рантом
      const soleEdge = sheet(N, 3, (u, v) => {
        const a = u * TAU, [px, pz] = foot(a, 1.05 - .03 * v);
        const heel = pz < -.045 ? .012 : .008;
        const archLift = pz > -.055 && pz < .02 ? .003 * Math.sin((pz + .055) / .075 * PI) : 0;
        return V(px, archLift + v * heel, pz);
      });
      const soleBot = sheet(N, 2, (u, v) => {
        const a = u * TAU, [px, pz] = foot(a, v * 1.04);
        const archLift = pz > -.055 && pz < .02 ? .003 * Math.sin((pz + .055) / .075 * PI) : 0;
        return V(px, archLift + .001, pz);
      });
      // 2. Борт калоши: сзади выше (задник), по бокам изящный вырез, спереди плавно переходит в округлый носок
      const collarH = pz => {
        const t = (pz + .142) / .284;
        if (t < .25) return lerp(.068, .054, smooth(0, .25, t));
        if (t < .56) return lerp(.054, .062, smooth(.25, .56, t));
        return lerp(.062, .036, smooth(.56, 1, t));
      };
      const upper = sheet(N, 12, (u, v) => {
        const a = u * TAU, [px, pz] = foot(a, 1.0);
        const t = (pz + .142) / .284;
        const baseH = pz < -.045 ? .012 : .008;
        const topH = collarH(pz);
        const dome = t > .52 ? 1 - .14 * smooth(.52, 1, t) * Math.pow(v, 1.4) : 1 + .05 * Math.sin(v * PI) - .05 * v;
        const [ox, oz] = foot(a, dome);
        return V(ox, lerp(baseH, topH, v), oz);
      });
      // 3. Передний купол-союзка (плотно и бесшовно закрывает весь носок вплоть до самого ранта подошвы)
      const vamp = sheet(24, 18, (u, v) => {
        const t = lerp(.46, 1.0, v), pz = t * .284 - .142;
        const archW = .033, ballW = .050;
        const halfW = (t < .72 ? lerp(archW, ballW, smooth(.32, .68, t))
          : ballW * Math.pow(Math.max(0, 1 - Math.pow((t - .72) / .28, 2.2)), .42));
        const curve = side * (.006 * Math.sin(t * PI) - .003 * smooth(.68, 1, t));
        const s = u * 2 - 1;
        const across = Math.cos(s * PI * .5);
        const tipDown = 1 - Math.pow(smooth(.88, 1, t), 1.8);
        const ridge = .008 + (.050 + .020 * Math.sin(smooth(.46, .70, t) * PI * .5) - .034 * Math.pow(smooth(.58, 1, t), 1.6)) * tipDown;
        const y = lerp(.008, ridge, Math.pow(Math.max(0, across), .50)) + .004 * across * (1 - v);
        return V(curve + s * halfW * 1.01, y, pz);
      }, { up: true });
      // 4. Закатанный резиновый валик-кант вдоль выреза калоши + маленькая пяточная шпора
      const rimPts = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, ang = lerp(.42, TAU - .42, t);
        const [px, pz] = foot(ang, .94);
        if (pz > .005) continue;
        rimPts.push([px, collarH(pz) + .001, pz]);
      }
      // Перемычка-язычок над подъёмом
      const lipPts = [];
      for (let i = 0; i <= 14; i++) {
        const s = i / 14 * 2 - 1, t = .48 + .04 * (1 - s * s), pz = t * .284 - .142;
        const hw = .042, curve = side * .006;
        lipPts.push([curve + s * hw, .057 + .018 * Math.cos(s * PI * .5), pz]);
      }
      const heelSpur = bar(.016, .009, .014, [0, .026, -.144], [.12, 0, 0], .003);
      kit.add('rubber', [soleEdge, soleBot, upper, vamp, heelSpur,
        rimPts.length > 3 ? tube(rimPts, .0036, 7, { steps: 26 }) : null,
        tube(lipPts, .0038, 7, { steps: 14 }),
      ]);
      // 5. Тёплая тёмно-малиновая байковая подкладка и стелька внутри калоши
      const lining = sheet(N, 8, (u, v) => {
        const a = u * TAU, [px, pz] = foot(a, .89 - .03 * v);
        const topH = collarH(pz) - .003;
        return V(px, lerp(.016, topH, v), pz);
      });
      const insole = sheet(24, 14, (u, v) => {
        const a = u * TAU, q = Math.max(.02, v * .88), [px, pz] = foot(a, q);
        return V(px, .016 + .003 * (1 - q), pz);
      }, { up: true });
      kit.add('cloth', [lining, insole], C('#7a242a'));
    });
  }
}

/** Плотная плетёная ивовая корзина с двойной косичкой-ободом, витой ручкой, мягкой льняной салфеткой и вишнёвыми ветками. */
function willowBasket(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const W = [], aX = 1.24, aZ = 1.0;
    const rad = t => .112 + .046 * Math.sin(t * 1.48);
    // 1. Плотный внутренний плетёный корпус и донышко (чтобы сквозь прутья не было дырок)
    const core = sheet(44, 10, (u, v) => {
      const a = u * TAU, r = rad(v) - .004;
      return V(Math.sin(a) * r * aX, .010 + v * .152, Math.cos(a) * r * aZ);
    });
    const base = sheet(32, 3, (u, v) => {
      const a = u * TAU, r = v * .110;
      return V(Math.sin(a) * r * aX, .012, Math.cos(a) * r * aZ);
    }, { up: true });
    kit.add('raw', [core, base], C('#8e6a3c'));
    // 2. 13 плотных переплетающихся горизонтальных рядов ивовой лозы
    const ribs = 22;
    for (let j = 0; j < 13; j++) {
      const t = j / 12, yy = .012 + t * .148, R = rad(t), pts = [];
      for (let i = 0; i <= ribs * 2; i++) {
        const a = i / (ribs * 2) * TAU;
        const weaveOff = .0034 * ((i + j) & 1 ? 1 : -1);
        pts.push([Math.sin(a) * (R + weaveOff) * aX, yy, Math.cos(a) * (R + weaveOff) * aZ]);
      }
      W.push(tube(pts, .0068, 6, { closed: true }));
    }
    // Вертикальные стояки лозы
    for (let i = 0; i < ribs; i++) {
      const a = i / ribs * TAU;
      W.push(tube([
        [Math.sin(a) * .110 * aX, .008, Math.cos(a) * .110 * aZ],
        [Math.sin(a) * rad(.5) * aX, .086, Math.cos(a) * rad(.5) * aZ],
        [Math.sin(a) * rad(1) * aX, .162, Math.cos(a) * rad(1) * aZ],
      ], .0046, 5, { steps: 8 }));
    }
    // 3. Двойная перевитая косичка-загибка по верхнему краю (обод корзины)
    const rimR = rad(1) + .002;
    for (let ph = 0; ph < 2; ph++) {
      const pts = [];
      for (let i = 0; i <= 56; i++) {
        const a = i / 56 * TAU, twist = a * 18 + ph * PI;
        const rr = rimR + .0055 * Math.cos(twist);
        pts.push([Math.sin(a) * rr * aX, .164 + .0052 * Math.sin(twist), Math.cos(a) * rr * aZ]);
      }
      W.push(tube(pts, .0068, 6, { closed: true }));
    }
    // 4. Витая двухпрядная дугообразная ручка с оплёткой креплений
    const archPt = t => {
      const th = (t - .5) * PI;
      return V(Math.sin(th) * rimR * aX, .162 + Math.cos(th) * .178, .004 * Math.sin(t * PI));
    };
    for (let ph = 0; ph < 2; ph++) {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, p = archPt(t), tw = t * TAU * 7 + ph * PI;
        pts.push([p.x + .0045 * Math.cos(tw) * Math.cos((t - .5) * PI), p.y + .0045 * Math.sin(tw), p.z + .0048 * Math.cos(tw)]);
      }
      W.push(tube(pts, .0058, 6, { steps: 32 }));
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) W.push(put(new THREE.TorusGeometry(.012, .0032, 5, 12), [s * rimR * aX, .156 + k * .006, 0], [0, PI / 2, 0]));
    }
    kit.add('raw', W, C('#a9824c'));
    // 5. Мягкая небрежно смятая льняная салфетка внутри корзины: оставляет открытой красивую косичку обода и мягко свешивается лишь одним уголком слева
    const cloth = sheet(30, 16, (u, v) => {
      const a = u * TAU;
      // Лишь на одном уголке (слева-спереди, a ≈ -0.65) салфетка мягко перевешивается наружу, остальной обод чистый и открытый
      const corner = Math.exp(-Math.pow(Math.sin((a + .65) * .5), 2) / .16);
      const over = smooth(.72, 1, v) * corner;
      const rIn = lerp(.008, rimR - .018, Math.min(1, v / .78));
      const r = rIn + over * .044;
      const rumple = .016 * Math.sin(a * 4 + v * 5) * v * (1 - .5 * over) + .008 * Math.cos(a * 7 - .8) * v;
      const y = lerp(.088, .138, Math.min(1, v / .76)) + rumple + over * (.032 - .078 * smooth(.78, 1, v));
      return V(Math.sin(a) * r * aX, y, Math.cos(a) * r * aZ);
    }, { uv: (u, v) => [u * 1.6, v * 1.2], up: true });
    kit.add('cloth', cloth, C('#dfd6c0'));
    // Свежесрезанная охапка цветущей вишни, непринуждённо уложенная по диагонали в корзине (а не стоящая вертикально как в вазе!)
    kit.tilt([-.03, .11, .00], [.18, .25, -.52], () => blossomBranch(kit, [0, 0, 0], 83, { h: .34, n: 4 }));
    kit.tilt([.04, .11, .02], [-.14, -.4, .46], () => blossomBranch(kit, [0, 0, 0], 91, { h: .28, n: 3 }));
  });
}

/** Кованые усадебные садовые ножницы с латунным винтиком на скамье рядом с корзинкой. */
function gardenShears(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const iron = [];
    for (const s of [-1, 1]) {
      // Лезвие и фигурная кованая ручка-кольцо
      iron.push(
        bar(.012, .004, .095, [s * .008, .005 + s * .001, .042], [0, -s * .14, 0], .001),
        tube([[s * .006, .005, -.002], [s * .018, .006, -.055], [s * .032, .008, -.092], [s * .014, .008, -.106], [s * .004, .007, -.072], [s * .012, .006, -.044]], .0038, 6, { steps: 16 }),
      );
    }
    kit.add('iron', iron);
    kit.add('metal', ball(.0055, [0, .008, .004], 8), BRASS);
  });
}

export function buildSeni(kit) {
  const R = room('seni');
  // ── Вешалка на правой стене: полка, крючки, круглая шляпная картонка, фетровая и соломенная шляпы, пыльник и сливово-сиреневая шаль (ZORVED I) ──
  kit.at([R.x1 - .020, 0, 3.50], -PI / 2, () => {
    const w = 1.46, tone = C('#5c3c24');
    kit.add('wood', [
      bar(w, .13, .024, [0, 1.70, .012], [0, 0, 0], .006),
      bar(w + .06, .024, .27, [0, 1.93, .135], [0, 0, 0], .006),
      bar(w, .05, .018, [0, 1.905, .256], [0, 0, 0], .004),
      ...[-1, 1].map(s => {
        const k = new THREE.Shape(); k.moveTo(0, 0); k.lineTo(.23, 0);
        k.bezierCurveTo(.20, -.07, .10, -.06, .07, -.14); k.quadraticCurveTo(.05, -.20, 0, -.22);
        return put(sawn(k, .024, 8, .004), [s * (w / 2 - .08), 1.918, .010], [0, -PI / 2, 0]);
      }),
    ], tone);
    for (const x of [-.58, -.29, 0, .29, .58]) {
      kit.add('iron', [
        tube([[x, 1.735, .024], [x, 1.755, .070], [x, 1.79, .088]], .0055, 7, { steps: 10 }),
        tube([[x, 1.700, .024], [x, 1.665, .055], [x, 1.675, .085], [x, 1.700, .090]], .0055, 7, { steps: 12 }),
        ball(.0095, [x, 1.79, .088], 8), ball(.0095, [x, 1.702, .090], 8),
      ]);
    }
    // Льняной пыльник на крючке
    const cloth = C('#cfc2a2'), coat = (u, v) => {
      const a = u * TAU, sh = smooth(0, .13, v), s = Math.sin(a), c = Math.cos(a);
      const hem = .032 * Math.sin(a * 2 + .6) + .018 * Math.sin(a * 5 - .9), y = lerp(1.66, .56 + hem, v);
      const w0 = lerp(.048, .185, sh) + .064 * v, d = lerp(.026, .070, sh) + .052 * v;
      const fold = 1 + (.24 * Math.sin(a * 5 + .8 + v * .9) + .12 * Math.sin(a * 9 - v * 1.6) + .06 * Math.sin(a * 13 + 1.2)) * smooth(.05, .9, v);
      return V(-.29 + s * w0 * fold + .018 * Math.sin(v * 4.2 + .4) * v, y - Math.abs(s) * .044 * sh * (1 - v), .110 + c * d * fold);
    };
    kit.add('cloth', sheet(48, 22, coat, { uv: (u, v) => [u * 3, v * 4] }), cloth);
    for (const s of [-1, 1]) kit.add('cloth', tube([[-.29 + s * .146, 1.580, .110], [-.29 + s * .214, 1.43, .120], [-.29 + s * .222, 1.21, .134], [-.29 + s * .206, 1.02, .156]], t => .050 - .009 * t + .005 * Math.sin(t * 17), 10, { steps: 16, flat: .72, caps: false }), C('#c5b797'));
    kit.add('cloth', [sheet(14, 6, (u, v) => { const a = (u - .5) * 3.9; return V(-.29 + Math.sin(a) * (.062 + .044 * v), 1.674 - .082 * v + .022 * Math.cos(a), .110 + Math.cos(a) * (.042 + .048 * v)); }), sheet(2, 14, (u, v) => V(-.29 + (u - .5) * .018 + .004 * Math.sin(v * 9), lerp(1.58, .58, v), .196 + .038 * v + .006 * Math.sin(v * 11))), ...[-1, 1].map(s => bar(.095, .028, .012, [-.29 + s * .115, 1.08, .206], [0, s * .22, s * .06], .004))], C('#b4a482'));
    for (let i = 0; i < 5; i++) kit.add('china', put(lathe([[0, 0], [.0095, 0], [.0095, .003], [0, .004]], 10), [-.262, 1.46 - i * .15, .203 + i * .007], [PI / 2, 0, 0]), C('#6a5238'));
    // Благородная сливово-сиреневая кашемировая шаль (сцепляющий тон I из ZORVED Таблицы 30-1) с мягкой бахромой
    const shawlCol = C('#79607a'), shawlFringe = C('#a89ab4');
    kit.add('cloth', sheet(40, 24, (u, v) => {
      const a = (u - .5) * 2, pinch = smooth(0, .36, v);
      const sway = .018 * Math.sin(v * 4.5 + a * 1.4) * v;
      const spread = lerp(.022, .165, pinch) * (1 + .22 * v);
      const hem = .095 * Math.cos(a * 1.35) + .028 * Math.sin(a * 5.2 + .6);
      const y = lerp(1.69, 1.02 - hem, v);
      const pleat = (.036 * Math.sin(u * 26 + v * 2.2) + .016 * Math.cos(u * 44 - v * 1.8)) * pinch;
      const z = .098 + Math.cos(a * 1.2) * .038 * pinch + pleat + .016 * v;
      return V(.58 + a * spread + sway, y, z);
    }, { uv: (u, v) => [u * 2.2, v * 3.4] }), shawlCol);
    for (let i = 0; i < 15; i++) {
      const u = (i + .5) / 15, a = (u - .5) * 2, hem = .095 * Math.cos(a * 1.35) + .028 * Math.sin(a * 5.2 + .6);
      const fx = .58 + a * .198, fy = 1.02 - hem, fz = .114 + Math.cos(a * 1.2) * .036;
      kit.add('cloth', tube([[fx, fy, fz], [fx + a * .008, fy - .042, fz + .005], [fx + a * .012, fy - .075, fz + .002]], .0024, 5, { steps: 6 }), shawlFringe);
    }
    // Соломенная шляпа на крючке и фетровая шляпа на полке
    kit.tilt([.16, 1.61, .125], [1.28, 0, .12], () => { kit.add('straw', hatGeo([[0, .098], [.060, .095], [.082, .080], [.0865, .030], [.092, .008], [.140, .004], [.196, .010]], .014, .16)); kit.add('cloth', lathe([[.0882, .012], [.0872, .030], [.0860, .040]], 48), C('#383a4c')); });
    kit.at([.42, 1.944, .135], .5, () => { kit.add('cloth', hatGeo([[0, .112], [.052, .114], [.080, .104], [.090, .060], [.094, .012], [.104, .004], [.138, .004], [.158, .014], [.156, .017]], .030, .26), C('#6b6258')); kit.add('cloth', lathe([[.0962, .010], [.0945, .036]], 48), C('#342e38')); });
    // Настоящая круглая русская полосатая шляпная картонка с бантом (вместо прежнего прямоугольного кирпича)
    hatBox(kit, -.40, 1.942, .148, .28);
    // Небольшая перевязанная перчаточная коробочка рядом
    kit.at([-.04, 1.942, .142], -.16, () => {
      kit.add('print', onSheet(bar(.22, .058, .125, [0, .029, 0], [0, 0, 0], .004), AT.box));
      kit.add('cloth', bar(.228, .014, .133, [0, .054, 0], [0, 0, 0], .003), C('#8f7fa6'));
    });
  });

  // ── Глазурованная сизо-голубая керамическая подставка для зонтов и трости в углу (отголосок ZORVED 30-2) ──
  kit.at([7.10, 0, 2.84], 0, () => {
    kit.add('china', lathe([[0, 0], [.096, 0], [.108, .06], [.126, .22], [.118, .38], [.104, .44], [.118, .47], [.108, .47], [.096, .43], [.104, .22], [.088, .02], [0, .02]], 30, { smoothPts: 24 }), C('#647e88'));
    kit.add('china', [lathe([[.122, .30], [.120, .335]], 30), lathe([[.125, .21], [.125, .225]], 30)], C('#3c525c'));
  });
  kit.tilt([7.13, .03, 2.86], [.08, .3, .11], () => { kit.add('wood', [tube([[0, 0, 0], [0, .84, 0], [.006, .885, 0], [.032, .915, 0], [.070, .905, 0], [.084, .870, 0]], t => .0095 + .0015 * t, 10, { steps: 34 })], C('#6a3f20')); kit.add('metal', lathe([[.0105, .78], [.0115, .782], [.0115, .800], [.0105, .802]], 14), C('#a5a094')); kit.add('iron', lathe([[0, 0], [.0085, 0], [.0085, .03]], 10)); });
  kit.tilt([7.06, .03, 2.81], [.07, .1, -.08], () => { kit.add('cloth', lathe([[.004, .05], [.013, .09], [.030, .30], [.034, .48], [.026, .62], [.012, .68]], 48, { smoothPts: 26, shape: a => 1 + .20 * Math.cos(a * 8) }), C('#25262c')); kit.add('cloth', put(new THREE.TorusGeometry(.033, .0035, 5, 22), [0, .44, 0], [PI / 2, 0, 0]), C('#17181c')); kit.add('iron', tube([[0, 0, 0], [0, .76, 0]], .0042, 7)); kit.add('wood', tube([[0, .70, 0], [0, .84, 0], [.010, .880, 0], [.040, .896, 0], [.062, .866, 0]], .0088, 9, { steps: 24 }), C('#7a5028')); });
  occupy(7.1, 2.84, .34, .34, { y1: .9, ao: false });

  // ── Медная садовая лейка у сундука (сдвинута к сундуку, чтобы проход из столовой в сени был полностью свободным) ──
  kit.at([5.46, 0, 3.92], .72, () => {
    const can = [
      lathe([[0, 0], [.105, 0], [.108, .012], [.100, .24], [.088, .258], [.058, .265], [.058, .272]], 28),
      tube([[.092, .052, 0], [.22, .165, 0], [.31, .265, 0]], t => .022 - .011 * t, 10, { steps: 14 }),
      tube([[-.095, .048, 0], [-.172, .085, 0], [-.178, .205, 0], [-.125, .285, 0], [-.020, .330, 0], [.062, .258, 0]], .0085, 8, { steps: 26 }),
    ];
    kit.add('metal', can, C('#8c532e'));
    kit.add('metal', [
      put(lathe([[.010, 0], [.036, .038], [.042, .048], [0, .050]], 16), [.31, .265, 0], [0, 0, -.78]),
      lathe([[.104, .016], [.106, .024]], 28),
      lathe([[.096, .232], [.098, .240]], 28),
    ], BRASS);
  });
  occupy(5.46, 3.92, .28, .22, { y1: .35, walk: false });

  // ── Домотканый половичок в палитре ZORVED (Таблица 30-1) и кованый усадебный сундук ──
  rug(kit, 6.14, 4.24, 2.04, .68, CLOTH_AT.runner, { ry: PI / 2 - .025, fringe: true, lift: .008 });
  estateTrunk(kit, 5.102, 3.30);

  // ── Резная усадебная скамья под окном, на ней плотная ивовая корзинка, садовые ножницы и глиняный кувшин ──
  occupy(6.27, 2.90, 1.08, .36, { y0: .40, y1: .46 });
  kit.at([6.27, 0, 2.90], 0, () => {
    const k = C('#92744e');
    // Профилированные ножки-стойки с арочным вырезом и расклиненной проножкой
    const legS = new THREE.Shape();
    legS.moveTo(-.15, 0); legS.lineTo(-.095, 0); legS.quadraticCurveTo(0, .14, .095, 0);
    legS.lineTo(.15, 0); legS.lineTo(.14, .43); legS.lineTo(-.14, .43); legS.closePath();
    const legG = sawn(legS, .038, 10, .006);
    kit.add('oak', [
      bar(1.10, .042, .168, [0, .445, -.086], [0, 0, 0], .009),
      bar(1.08, .042, .168, [.004, .444, .088], [0, .003, 0], .009),
      bar(.96, .062, .024, [0, .21, 0], [0, 0, 0], .005),
      ...[-1, 1].flatMap(s => [
        put(legG.clone(), [s * .40, 0, 0], [0, PI / 2, s * .025]),
        bar(.024, .052, .016, [s * .46, .21, 0], [0, 0, s * .14], .003), // деревянный клин
      ]),
    ], k);
  });
  willowBasket(kit, 6.02, .466, 2.90, .26);
  gardenShears(kit, 6.33, .467, 2.94, .65);
  jug(kit, [6.58, .466, 2.89], .92, '#9a623c', -.8);

  // ── Старинная гравюра в простенке и воздушные естественные шторы в эстетике веранды (без перетяжки) ──
  picture(kit, [5.33, 1.84, R.z0 + .018], 0, .34, .26, AT.engraving, { k: .34, gilt: C('#624228'), bin: 'wood' });
  {
    const o = opening('seni'), w = o.w / 2 + .16;
    kit.at([0, 0, R.z0], 0, () => {
      rod(kit, o.c - w - .05, o.c + w + .05, 2.46, .112, C('#64462c'), .009, 'wood');
      for (const s of [-1, 1]) {
        kit.add('sheer', naturalCurtain(o.c + s * w, .23, .29, .68, 2.45, s, { folds: 5, depth: .015, seed: s * 3 + 2, billow: .022 }).translate(0, 0, .076));
      }
    });
  }

  // ── Плетёная кокосовая циновка с кручёным канатом-кантом и пара классических калош «Треугольникъ» ──
  kit.at([6.86, 0, 4.86], .04, () => {
    const mw = .54, md = .86;
    kit.add('weave', onSheet(sheet(14, 20, (u, v) => {
      const e = Math.min(u, 1 - u, v, 1 - v);
      const crown = smooth(0, .07, e);
      return V((u - .5) * mw, .004 + .011 * crown + .0014 * Math.sin(u * 11 + v * 13), (v - .5) * md);
    }, { up: true }), CLOTH_AT.mat, { turn: true }));
    // Кручёный пеньковый кант по всему периметру циновки (вместо плоских дощечек)
    const rim = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48 * 4, r0 = .024;
      let px, pz;
      if (t < 1) { px = lerp(-mw / 2 + r0, mw / 2 - r0, t); pz = -md / 2; }
      else if (t < 2) { px = mw / 2; pz = lerp(-md / 2 + r0, md / 2 - r0, t - 1); }
      else if (t < 3) { px = lerp(mw / 2 - r0, -mw / 2 + r0, t - 2); pz = md / 2; }
      else { px = -mw / 2; pz = lerp(md / 2 - r0, -md / 2 + r0, t - 3); }
      rim.push([px, .009, pz]);
    }
    kit.add('raw', tube(rim, .0085, 7, { closed: true, steps: 64 }), C('#6d5330'));
  });
  galoshes(kit, [[6.46, 4.16, -PI / 2 + .24, -1], [6.52, 4.34, -PI / 2 - .08, 1]]);
}

/** Авторский усадебный шестигранный подвесной фонарь из патинированной латуни и стекла на кованой цепи. */
export function buildLantern(kit, glow) {
  const [x, y, z] = LANTERN_AT, top = room('seni').h - .185;
  kit.at([x, 0, z], .35, () => {
    const b = y - .12, Rbot = .062, Rtop = .088, yBot = b + .035, yTop = b + .245;
    const brass = [], dark = [];
    // Потолочная розетка + настоящая звеньевая цепь до верхнего кольца фонаря
    dark.push(put(lathe([[.036, 0], [.032, -.012], [.016, -.022], [.008, -.032]], 16), [0, top, 0]));
    dark.push(...chain(V(0, top - .030, 0), V(0, b + .395, 0), .016));
    brass.push(put(new THREE.TorusGeometry(.016, .0032, 6, 18), [0, b + .382, 0]));
    // Шестигранный патинированный латунный купол-колокол с дымоотводным грибком и шишечкой
    brass.push(
      lathe([[Rtop + .010, yTop], [Rtop + .004, yTop + .018], [.066, yTop + .050], [.036, yTop + .078], [.024, yTop + .094], [.034, yTop + .104], [.020, yTop + .118], [.008, yTop + .126], [0, yTop + .128]], 6),
      // Нижнее профилированное шестигранное донце с литой подвесной шишечкой
      lathe([[0, b - .022], [.008, b - .014], [.014, b - .004], [.010, b + .008], [.036, b + .016], [Rbot + .008, yBot], [Rbot + .002, yBot + .012], [Rbot - .008, yBot + .010]], 6),
      // Внутренний латунный керосиновый резервуар и горелка с колёсиком
      lathe([[0, yBot + .008], [.038, yBot + .010], [.044, yBot + .028], [.038, yBot + .048], [.022, yBot + .056], [.022, yBot + .072], [.028, yBot + .078]], 20),
      tube([[.020, yBot + .064, 0], [.040, yBot + .064, 0]], .0022, 5),
      put(lathe([[0, 0], [.007, .001], [.007, .003], [0, .004]], 10), [.040, yBot + .064, 0], [0, 0, -PI / 2]),
    );
    // 6 угловых стоек, верхний и нижний шестигранные пояски + ажурные латунные волюты по рёбрам купола
    for (let i = 0; i < 6; i++) {
      const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      brass.push(
        tube([[s0 * Rbot, yBot, c0 * Rbot], [s0 * Rtop, yTop, c0 * Rtop]], .0045, 6),
        tube([[s0 * (Rtop + .008), yTop, c0 * (Rtop + .008)], [s1 * (Rtop + .008), yTop, c1 * (Rtop + .008)]], .0052, 6),
        tube([[s0 * (Rbot + .006), yBot, c0 * (Rbot + .006)], [s1 * (Rbot + .006), yBot, c1 * (Rbot + .006)]], .0048, 6),
        // Ажурный завиток на каждом верхнем ребре купола + маленькая капля-шишечка внизу
        tube([
          [s0 * (Rtop + .006), yTop + .006, c0 * (Rtop + .006)],
          [s0 * (Rtop + .022), yTop + .028, c0 * (Rtop + .022)],
          [s0 * (Rtop - .010), yTop + .066, c0 * (Rtop - .010)],
          [s0 * .028, yTop + .092, c0 * .028],
        ], .0030, 5, { steps: 12 }),
        ball(.0055, [s0 * (Rbot + .006), yBot - .007, c0 * (Rbot + .006)], 6),
        ball(.0050, [s0 * (Rtop + .010), yTop + .006, c0 * (Rtop + .010)], 6),
      );
      // 6 плоских фацетных стеклянных граней корпуса
      const pane = sheet(1, 1, (u, v) => V(
        lerp(lerp(s0, s1, u) * (Rbot - .002), lerp(s0, s1, u) * (Rtop - .002), v),
        lerp(yBot + .006, yTop - .004, v),
        lerp(lerp(c0, c1, u) * (Rbot - .002), lerp(c0, c1, u) * (Rtop - .002), v),
      ));
      glow.pane.push(put(pane, [x, 0, z], [0, .35, 0]));
    }
    kit.add('metal', brass, BRASS);
    kit.add('metal', dark, TARNISH);
    kit.add('glass', chimney([0, yBot + .068, 0], .72));
    glow.flame.push(flameGeo([x, yBot + .082, z], 1.05));
  });
}
