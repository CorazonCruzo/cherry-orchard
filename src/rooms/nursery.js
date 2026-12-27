// Детская — «комната, которая до сих пор называется детскою».
// Светлый шкаф-витрина медового ореха, резная дореволюционная кровать с пуховыми подушками, мишкой, зайчиком и сказками,
// лошадка-качалка «в яблоках» в солнечном пятне, столик юного акварелиста, серсо, барабанчик, парусник
// и воздушные длинные кисейные шторы в эстетике главной занавески веранды.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, run, frame, fielded, plane, onSheet, V, put, lathe, tube, sheet, sawn, shelfOfBooks, lerp, TAU, Kit } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { BRASS, squircle, ball, plainChair, table, naturalCurtain, rod, picture, blossomBranch, flameGeo, chimney, trimPoles } from './furnish.js';
import { HORSE_AT, HORSE_RY, rockingHorseLive } from './rocking-horse.js';
export { HORSE_AT, HORSE_RY, rockingHorseLive };
import { buildNurseryBed } from './nursery-bed.js';
import { withBedMaterials } from './bed-materials.js';
import { rng, smooth } from '../core/util.js';

const PI = Math.PI, r = rng(831);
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
/** Классический многоступенчатый карниз с честными усовыми 45°-углами по фронту и боковым возвратам к стене (z = 0). */
function miterCornice(profile, halfW, depth, y0) {
  const pos = [], uv = [], idx = [];
  const pushQuad = (a, b, c, d, u0, u1, v0, v1) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  let l = 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const [o0, dy0] = profile[i], [o1, dy1] = profile[i + 1];
    const seg = Math.hypot(o1 - o0, dy1 - dy0);
    const ya = y0 + dy0, yb = y0 + dy1;
    const x0 = halfW + o0, x1 = halfW + o1;
    const z0 = depth + o0, z1 = depth + o1;
    // Передняя грань (лицом к +z)
    pushQuad([-x0, ya, z0], [x0, ya, z0], [x1, yb, z1], [-x1, yb, z1], -x0, x0, l, l + seg);
    // Правый боковой возврат (лицом к +x, от фронта до стены z = 0)
    pushQuad([x0, ya, z0], [x0, ya, 0], [x1, yb, 0], [x1, yb, z1], 0, z0, l, l + seg);
    // Левый боковой возврат (лицом к -x, от стены z = 0 до фронта)
    pushQuad([-x0, ya, 0], [-x0, ya, z0], [-x1, yb, z1], [-x1, yb, 0], 0, z0, l, l + seg);
    l += seg;
  }
  // Верхняя крышка карниза
  const [oTop, dyTop] = profile[profile.length - 1];
  const xt = halfW + oTop, zt = depth + oTop, yt = y0 + dyTop;
  pushQuad([-xt, yt, zt], [xt, yt, zt], [xt, yt, 0], [-xt, yt, 0], -xt, xt, 0, zt);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const NIGHT_AT = [-7.086, 1.08, 3.30];
export const TOP_AT = [-4.16, 0, 4.18];
export const YULA_AT = [-4.68, 0, 3.74];

/** Три сестры с вишнями и маками. Радиус и высота даны в долях роста куклы. */
function matryoshkas(kit) {
  const profile = [
    [0, 0], [.16, 0], [.178, .005], [.181, .018], [.207, .068], [.24, .16],
    [.255, .228], [.26, .294], [.256, .366], [.246, .43],
    [.244, .436], [.238, .441], [.244, .446], // проточка на стыке половинок
    [.241, .46], [.219, .523], [.188, .584], [.181, .607], [.182, .628],
    [.202, .68], [.214, .73], [.216, .787], [.205, .842], [.185, .892],
    [.152, .936], [.11, .97], [.056, .993], [0, 1],
  ];
  // У каждой своя круговая роспись. Шов за спиной, V привязан к высоте на токарном профиле.
  function doll(x, z, yaw, h, sides, [left, top, width, height]) {
    const g = trimPoles(lathe(profile, sides, { start: -PI }), sides, true, true);
    const { position, uv, normal } = g.attributes;
    for (let j = 0; j < uv.count; j++) {
      const y = position.getY(j);
      uv.setXY(j, (left + width * uv.getX(j)) / 512, 1 - (top + height * (1 - y)) / 512);
      if (y === 1) normal.setXYZ(j, 0, 1, 0);
    }
    // Верх 18-мм полки на 1 мм ниже отметки Y(1) для книг.
    kit.add('matryoshka', put(g.scale(h, h, h), [x, -.001, z], [0, yaw, 0]));
  }
  doll(-.305, .047, .10, .130, 28, [4, 4, 440, 272]);
  doll(-.245, .060, -.15, .088, 24, [4, 284, 248, 184]);
  doll(-.360, .089, .26, .056, 20, [260, 284, 168, 136]);
}

/** «Дорогой, многоуважаемый шкаф!» — благородный русский усадебный книжный шкаф-витрина XIX века
 * из тёплого ореха с глубокой тёмно-ореховой дощатой задней стенкой, правильными пропорциями,
 * 4 точёными ножками, вертикальным направлением волокон, усовым карнизом с сухариками и тонкими переплётами. */
function dearCupboard(kit, x, z) {
  occupy(x, z + .22, 1.44, .44, { y1: 2.42 });
  kit.at([x, 0, z], 0, () => {
    const w = 1.38, wUp = 1.34, Dlo = .42, Dup = .34, H = 2.30, hb = .80;
    const tone = C('#8c5f37'), trimTone = C('#704827'), innerTone = C('#4b2e1b'), battenTone = C('#3e2414'), shelfTone = C('#674124');
    const outer = [], trim = [], inner = [], battens = [], shelves = [];

    // 1. Четыре устойчивые точёные ножки (передние и задние!) с вертикальным волокном + фигурный подзор
    const footProf = [[.016, 0], [.026, .014], [.033, .034], [.024, .058], [.035, .078], [.033, .098]];
    let fi = 0;
    for (const sx of [-1, 1]) for (const sz of [.056, Dlo - .056]) {
      outer.push(put(alongUV(lathe(footProf, 18), .12, V_WOOD, fi * .23, fi * .17), [sx * (w / 2 - .064), 0, sz]));
      fi++;
    }
    const apron = new THREE.Shape();
    apron.moveTo(-(w / 2 - .085), .096); apron.lineTo(w / 2 - .085, .096);
    apron.lineTo(w / 2 - .085, .056);
    apron.quadraticCurveTo(w * .28, .074, 0, .052);
    apron.quadraticCurveTo(-w * .28, .074, -(w / 2 - .085), .056);
    apron.closePath();
    trim.push(put(sawn(apron, .018, 14, .003), [0, 0, Dlo - .044]));

    // 2. Нижняя тумба (глубина Dlo = 0.42 м): цоколь, боковины, пилястры, глубокие филёнчатые дверцы без z-fighting, поясная полка
    outer.push(
      bar(w + .034, .052, Dlo + .020, [0, .118, Dlo / 2 + .004], [0, 0, 0], .007),
      bar(w - .02, .022, Dlo - .02, [0, .148, Dlo / 2]),
      // Профилированная поясная столешница с аккуратным ступенчатым обводом
      bar(w + .056, .030, Dlo + .042, [0, hb + .008, Dlo / 2 + .014], [0, 0, 0], .008),
    );
    trim.push(
      bar(w + .030, .020, Dlo + .022, [0, hb - .014, Dlo / 2 + .006], [0, 0, 0], .005),
      bar(.042, .572, .020, [0, .470, Dlo + .005], [0, 0, 0], .004), // центральный средник нижних створок
    );
    for (const s of [-1, 1]) {
      outer.push(bar(.028, hb - .140, Dlo, [s * (w / 2 - .014), (.140 + hb) / 2, Dlo / 2], [0, 0, 0], .004));
      // Угловые пилястры нижней тумбы с вертикальными волокнами, базой и капителью
      outer.push(bar(.062, .560, .020, [s * (w / 2 - .042), .470, Dlo + .006], [0, 0, 0], .004));
      trim.push(
        bar(.072, .028, .028, [s * (w / 2 - .042), .166, Dlo + .008], [0, 0, 0], .004),
        bar(.072, .028, .028, [s * (w / 2 - .042), .766, Dlo + .008], [0, 0, 0], .004),
      );
      // Глубокие нижние филёнчатые дверцы: вертикальное волокно на центральном щите и чистый разнос по Z!
      const cwLo = w / 2 - .102, cxLo = s * (cwLo / 2 + .022);
      const fld = fielded(cwLo, .520, cxLo, .470, Dlo + .004, .92);
      swapUV(fld[2], 1, 1, s * .19, .11);
      for (const q of fld) outer.push(q);
    }
    // Заглублённый фасадный щит позади нижних филёнок и задняя стенка тумбы
    trim.push(swapUV(plane(w - .08, hb - .19, 0, .470, Dlo - .014), 1, 1, .31, .07));
    inner.push(swapUV(plane(w - .04, hb - .14, 0, (.14 + hb) / 2, .016), 1, 1, .13, .21));

    // 3. Верхняя остеклённая витрина (ступенчато стройнее: Dup = 0.34 м, wUp = 1.34 м)
    const yUpBot = hb + .023, yUpTop = H - .072;
    for (const s of [-1, 1]) {
      outer.push(bar(.028, yUpTop - yUpBot + .018, Dup, [s * (wUp / 2 - .014), (yUpBot + yUpTop) / 2, Dup / 2], [0, 0, 0], .004));
      // Стройные точёные полуколонки с вертикальными волокнами (alongUV), базами и капителями
      outer.push(put(
        alongUV(lathe([[.018, 0], [.024, .018], [.016, .042], [.021, .078], [.019, .62], [.016, 1.14], [.023, 1.18], [.018, 1.22], [.024, 1.255]], 20), 1.26, V_WOOD, s * .23, .31),
        [s * (wUp / 2 - .036), yUpBot + .026, Dup + .005],
      ));
      trim.push(
        bar(.056, .028, .032, [s * (wUp / 2 - .036), yUpBot + .014, Dup + .004], [0, 0, 0], .003),
        bar(.056, .030, .032, [s * (wUp / 2 - .036), yUpBot + 1.295, Dup + .004], [0, 0, 0], .003),
      );
      // Внутренняя тёмно-ореховая обшивка боковин витрины
      shelves.push(bar(.008, yUpTop - yUpBot - .02, Dup - .044, [s * (wUp / 2 - .031), (yUpBot + yUpTop) / 2, Dup / 2 - .004], [0, 0, 0], .001));
    }
    // Глубокая благородная тёмно-ореховая дощато-филёнчатая задняя стенка (вместо режущего глаз светлого щита!)
    inner.push(swapUV(plane(wUp - .052, yUpTop - yUpBot - .01, 0, (yUpBot + yUpTop) / 2, .016), 1, 1, .17, .29));
    for (let i = -3; i <= 3; i++) {
      battens.push(bar(.012, yUpTop - yUpBot - .02, .007, [i * .168, (yUpBot + yUpTop) / 2, .020], [0, 0, 0], .0015));
    }
    // Верхняя крышка, подкарнизный фриз и нижнее донце витрины
    outer.push(
      bar(wUp - .02, .024, Dup, [0, yUpTop, Dup / 2]),
      bar(wUp - .02, .086, .024, [0, yUpTop - .040, Dup - .010], [0, 0, 0], .004),
    );
    shelves.push(bar(wUp - .060, .018, Dup - .036, [0, yUpBot + .008, Dup / 2 - .002], [0, 0, 0], .002));

    // 4. Четыре полки витрины из насыщенного ореха с деликатной передней калёвкой
    const shelfStep = .316, shelfBase = yUpBot + .018;
    for (let i = 1; i <= 3; i++) {
      const sy = shelfBase + i * shelfStep;
      shelves.push(bar(wUp - .064, .018, Dup - .046, [0, sy, Dup / 2 - .008], [0, 0, 0], .003));
      trim.push(bar(wUp - .064, .011, .009, [0, sy, Dup - .028], [0, 0, 0], .002));
    }

    // 5. Изящные остеклённые дверцы витрины с тонкими классическими переплётами (без грубых «козырьков» и без z-fighting!)
    const yDoor0 = yUpBot + .022, yDoor1 = yUpTop - .082, doorH = yDoor1 - yDoor0;
    const cwUp = wUp / 2 - .068;
    trim.push(bar(.016, doorH + .004, .010, [0, (yDoor0 + yDoor1) / 2, Dup + .007], [0, 0, 0], .002)); // притворная планка
    for (const s of [-1, 1]) {
      const cx = s * (cwUp / 2 + .004);
      outer.push(frame([[-.036, 0], [-.036, .016], [-.028, .021], [-.008, .021], [0, .014], [0, 0]], cwUp, doorH, { x: cx, y: (yDoor0 + yDoor1) / 2, z: Dup - .014 }));
      // Тонкие профилированные горизонтальные переплёты (10 мм) строго на уровне полок — книги и шкатулки открыты без перерезания!
      for (const sy of [shelfBase + shelfStep, shelfBase + 3 * shelfStep]) {
        outer.push(bar(cwUp - .070, .010, .011, [cx, sy, Dup + .001], [0, 0, 0], .002));
      }
      // Деликатные тонкие угловые четверть-дуги в верхней части переплёта (классика русской усадебной витрины)
      const sp = new THREE.Shape(), a = cwUp / 2 - .036;
      sp.moveTo(-a, .036); sp.lineTo(-a, 0); sp.quadraticCurveTo(-a + .018, .004, -a + .034, .036); sp.closePath();
      const spR = new THREE.Shape();
      spR.moveTo(a, .036); spR.lineTo(a, 0); spR.quadraticCurveTo(a - .018, .004, a - .034, .036); spR.closePath();
      outer.push(
        put(sawn(sp, .010, 8, .0015), [cx, yDoor1 - .072, Dup + .001]),
        put(sawn(spR, .010, 8, .0015), [cx, yDoor1 - .072, Dup + .001]),
      );
      // Чистое стекло утоплено строго ЗА переплётами (z = Dup - 0.007 — ноль z-fighting!)
      kit.add('glass', plane(cwUp - .072, doorH - .072, cx, (yDoor0 + yDoor1) / 2, Dup - .007));
      // Латунные ключевины-накладки и маленькие точёные ручки
      kit.add('metal', [
        bar(.012, .038, .003, [s * .026, yDoor0 + .54, Dup + .011], [0, 0, 0], .001),
        ball(.0085, [s * .026, yDoor0 + .54, Dup + .018], 10),
        bar(.014, .044, .003, [s * .048, .50, Dlo + .016], [0, 0, 0], .001),
        ball(.0085, [s * .048, .50, Dlo + .022], 10),
      ], BRASS);
    }

    // 6. Классический многоступенчатый усовой карниз с точными боковыми возвратами, зубчиками-сухариками и сдержанным резным гребнем
    const yCorn = yUpTop - .004;
    const cornProf = [[0, 0], [.012, .008], [.016, .028], [.048, .058], [.060, .064], [.060, .092], [.056, .095]];
    outer.push(miterCornice(cornProf, wUp / 2, Dup, yCorn));
    // Сухарики (дентикулы) под выносом карниза
    for (let i = -10; i <= 10; i++) {
      trim.push(bar(.022, .018, .016, [i * .060, yCorn + .016, Dup + .014], [0, 0, 0], .002));
    }
    // Сдержанный классический невысокий фронтон-корона и три изящные латунные шишечки
    const ped = new THREE.Shape();
    ped.moveTo(-.44, 0); ped.lineTo(-.40, .022); ped.quadraticCurveTo(-.24, .034, -.14, .070);
    ped.quadraticCurveTo(0, .112, .14, .070); ped.quadraticCurveTo(.24, .034, .40, .022); ped.lineTo(.44, 0); ped.closePath();
    outer.push(put(sawn(ped, .024, 14, .004), [0, yCorn + .094, Dup + .014]));
    kit.add('metal', [
      put(lathe([[.005, 0], [.012, .008], [.008, .016], [.016, .030], [.010, .048], [0, .060]], 12), [0, yCorn + .204, Dup + .016]),
      ...[-1, 1].map(s => put(lathe([[.005, 0], [.011, .007], [.008, .015], [.015, .028], [.009, .044], [0, .054]], 12), [s * (wUp / 2 + .004), yCorn + .095, Dup + .018])),
    ], BRASS);

    kit.add('wood', outer, tone);
    kit.add('wood', trim, trimTone);
    kit.add('wood', inner, innerTone);
    kit.add('wood', battens, battenTone);
    kit.add('wood', shelves, shelfTone);

    // 7. Бережно расставленные старинные книги, полосатые круглые шкатулки и детские сокровища (глубоко за стеклом — 0 пересечений!)
    const Y = i => shelfBase + i * shelfStep + (i === 0 ? 0 : .010);
    function box(bw, bh, bd, bx, a = 0) {
      kit.at([bx, 0, -.010], a, () => {
        const q = [plane(bw, bh, 0, bh / 2, bd / 2, false), put(plane(bw, bd, 0, 0, 0, false), [0, bh, 0], [-PI / 2, 0, 0]), put(plane(bd, bh, 0, 0, 0, false), [bw / 2, bh / 2, 0], [0, PI / 2, 0]), put(plane(bd, bh, 0, 0, 0, false), [-bw / 2, bh / 2, 0], [0, -PI / 2, 0])];
        const s = r.range(.80, 1);
        kit.add('print', q.map(m => onSheet(m, AT.box)), [s, s * .98, s * .94]);
        kit.add('print', [onSheet(plane(bw + .006, .024, 0, bh - .012, bd / 2 + .002, false), AT.marble)]);
      });
    }
    const keepsakeRound = (bx, rad, bh, ribCol) => kit.at([bx, 0, .008], .2, () => {
      kit.add('print', onSheet(sheet(24, 2, (u, v) => V(Math.sin(u * TAU) * rad, v * bh, Math.cos(u * TAU) * rad)), AT.box));
      kit.add('cloth', [lathe([[rad + .004, bh - .022], [rad + .004, bh + .002], [0, bh + .002]], 24), bar(rad * 2 + .008, .003, .014, [0, bh + .003, 0])], C(ribCol));
    });
    for (let i = 0; i < 4; i++) kit.at([0, Y(i), Dup - .138], 0, () => {
      if (i === 0) {
        kit.at([-.26, 0, 0], 0, () => shelfOfBooks(kit, .64, r, { h: [.19, .26], d: .155, AT, gap: .08 }));
        box(.32, .13, .19, .26); kit.at([.28, .131, .01], .16, () => box(.21, .075, .15, 0));
      }
      if (i === 1) {
        kit.at([.18, 0, 0], 0, () => shelfOfBooks(kit, .82, r, { h: [.18, .25], d: .155, AT, gap: .10 }));
        keepsakeRound(-.43, .084, .112, '#9eaec0');
        matryoshkas(kit);
      }
      if (i === 2) {
        kit.at([-.04, 0, 0], 0, () => shelfOfBooks(kit, 1.00, r, { h: [.17, .25], d: .155, AT, gap: .14, series: .55 }));
      }
      if (i === 3) {
        keepsakeRound(-.40, .090, .108, '#c89ca0');
        box(.26, .095, .17, -.12, -.08);
        kit.at([.30, 0, 0], 0, () => shelfOfBooks(kit, .52, r, { h: [.16, .21], d: .155, AT, gap: .18 }));
      }
    });
  });
}

const clamp01 = x => Math.max(0, Math.min(1, x));

/** Открытая деревянная коробка акварели (12 цветных кюветок), баночка с голубой водой и две тонкие кисточки. */
function watercolorSet(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    // Открытая ореховая коробочка + откинутая крышка с белой фарфоровой палитрой
    kit.add('wood', [
      bar(.155, .016, .086, [0, .008, 0], [0, 0, 0], .002),
      bar(.155, .008, .084, [0, .052, -.058], [1.18, 0, 0], .002),
    ], C('#6b4426'));
    kit.add('china', bar(.142, .004, .072, [0, .050, -.054], [1.18, 0, 0], .001), C('#f4efe4'));
    // 12 цветных кюветок акварели в 2 ряда
    const pans = ['#c8483c', '#d88c38', '#e2c248', '#4d7c46', '#3e6d88', '#3c487c', '#7c4c70', '#8c5434', '#d49a96', '#82a8a4', '#b88644', '#2e2a28'];
    for (let row = 0; row < 2; row++) for (let col = 0; col < 6; col++) {
      kit.add('paint', bar(.019, .005, .026, [-.056 + col * .0224, .017, -.018 + row * .034], [0, 0, 0], .001), C(pans[row * 6 + col]));
    }
    // Фарфоровая баночка с голубоватой водой для кистей
    kit.at([.135, 0, -.018], 0, () => {
      kit.add('china', lathe([[0, 0], [.024, 0], [.028, .022], [.026, .050], [.022, .056], [.024, .056], [.020, .010], [0, .008]], 20), C('#f2ede2'));
      kit.add('china', put(new THREE.CircleGeometry(.023, 16), [0, .042, 0], [-PI / 2, 0, 0]), C('#a8c4d2'));
    });
    // Две тонкие деревянные кисточки рядом
    for (const [bx, bz, ba, col] of [[.07, .075, .28, '#8a4c28'], [.08, .094, .14, '#5a3a22']]) {
      kit.at([bx, .004, bz], ba, () => {
        kit.add('wood', tube([[-.075, 0, 0], [.055, 0, 0]], t => .0022 + .0016 * Math.sin(t * PI), 6), C(col));
        kit.add('metal', tube([[.055, 0, 0], [.072, 0, 0]], .0024, 6), C('#b5b0a6'));
        kit.add('cloth', tube([[.072, 0, 0], [.088, 0, 0]], t => .0024 * (1 - .8 * t), 5), C('#3e2d24'));
      });
    }
  });
}

/** Игра дворянских детей «Серсо»: два лёгких деревянных обруча с выцветшей лентой и палочки-шпажки у стены. */
function cersoGame(kit, x, z) {
  kit.at([x, 0, z], 0, () => {
    // Два обруча, естественно прислонённых к стене чуть под наклоном
    kit.tilt([0, .25, .055], [-.14, .18, .06], () => {
      kit.add('wood', put(new THREE.TorusGeometry(.245, .010, 8, 40), [0, 0, 0]), C('#a98456'));
      kit.add('cloth', put(new THREE.TorusGeometry(.246, .011, 6, 16, 1.3), [0, 0, 0], [0, 0, .9]), C('#9ab0be'));
    });
    kit.tilt([.07, .23, .082], [-.17, -.12, -.05], () => {
      kit.add('wood', put(new THREE.TorusGeometry(.225, .0095, 8, 38), [0, 0, 0]), C('#9c774c'));
      kit.add('cloth', put(new THREE.TorusGeometry(.226, .0105, 6, 16, 1.2), [0, 0, 0], [0, 0, 2.2]), C('#c69898'));
    });
    // Две точёные палочки-шпажки с рукоятью и латунным кольцом
    for (const [sx, ang] of [[-.14, -.16], [-.08, -.12]]) {
      kit.tilt([sx, 0, .095], [ang, .15, .08], () => {
        kit.add('wood', tube([[0, 0, 0], [0, .64, 0]], t => .009 - .0045 * t, 8), C('#7c5230'));
        kit.add('metal', put(new THREE.TorusGeometry(.016, .003, 6, 14), [0, .13, 0], [PI / 2, 0, 0]), BRASS);
      });
    }
  });
}

/** Старинный расписной детский барабанчик с натяжными шнурками и двумя палочками сверху. */
function toyDrum(kit, x, z, ry) {
  occupy(x, z, .30, .30, { y1: .22, walk: false });
  kit.at([x, 0, z], ry, () => {
    const R = .132, H = .185;
    // Корпус барабана: тёплый красный + полосы кобальта и золота
    kit.add('paint', [
      lathe([[R, .022], [R, H - .022]], 32),
      lathe([[R + .006, 0], [R + .006, .026], [R - .004, .026]], 32),
      lathe([[R + .006, H - .026], [R + .006, H], [R - .004, H]], 32),
    ], C('#9e3830'));
    kit.add('paint', [lathe([[R + .007, .004], [R + .007, .022]], 32), lathe([[R + .007, H - .022], [R + .007, H - .004]], 32)], C('#384d68'));
    // Светлая пергаментная мембрана сверху
    kit.add('cloth', put(new THREE.CircleGeometry(R - .002, 32), [0, H - .004, 0], [-PI / 2, 0, 0]), C('#ece2ca'));
    // Зигзаг натяжных латунных/пеньковых шнурков вокруг корпуса
    const cords = [];
    for (let i = 0; i < 10; i++) {
      const a0 = i / 10 * TAU, a1 = (i + .5) / 10 * TAU, a2 = (i + 1) / 10 * TAU, rOut = R + .008;
      cords.push(
        tube([[Math.sin(a0) * rOut, .022, Math.cos(a0) * rOut], [Math.sin(a1) * rOut, H - .022, Math.cos(a1) * rOut]], .0024, 5),
        tube([[Math.sin(a1) * rOut, H - .022, Math.cos(a1) * rOut], [Math.sin(a2) * rOut, .022, Math.cos(a2) * rOut]], .0024, 5),
      );
    }
    kit.add('metal', cords, BRASS);
    // Две маленькие точёные барабанные палочки крест-накрест на мембране
    for (const [ang, oy] of [[.35, 0], [-.42, .010]]) {
      kit.at([0, H + .004 + oy, 0], ang, () => {
        kit.add('wood', [tube([[-.11, 0, 0], [.10, 0, 0]], t => .0048 - .0016 * t, 7), ball(.0075, [.105, 0, 0], 8)], C('#8a623c'));
      });
    }
  });
}

/** Деревянный игрушечный парусник с полотняными парусами на комодике. */
function toySailboat(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    // Стройный корпус лодочки с килем и палубой
    const hull = sheet(22, 10, (u, v) => {
      const t = u * 2 - 1; // -1 корма .. +1 нос
      const halfW = .044 * Math.sin(clamp01((t + 1) * .5) * PI) * (t < -.6 ? .85 : 1);
      const side = (v * 2 - 1);
      const yDeck = .044 + .010 * t * t;
      const py = lerp(.006, yDeck, Math.abs(side));
      const pw = halfW * Math.pow(Math.abs(side), .55);
      return V(Math.sign(side) * pw, py, t * .135);
    });
    const deck = sheet(20, 4, (u, v) => {
      const t = u * 2 - 1, halfW = .043 * Math.sin(clamp01((t + 1) * .5) * PI);
      return V((v * 2 - 1) * halfW, .044 + .010 * t * t, t * .132);
    }, { up: true });
    kit.add('paint', hull, C('#4a6274'));
    kit.add('wood', [deck, bar(.016, .010, .14, [0, .005, 0], [0, 0, 0], .002), tube([[0, .046, .005], [0, .275, .005]], t => .0045 - .0018 * t, 7), tube([[0, .078, .005], [0, .078, -.105]], .0030, 6)], C('#8c623a'));
    // Надутые лёгким ветерком льняные грот и кливер
    const mainSail = sheet(10, 12, (u, v) => {
      const py = lerp(.084, .264, v), pz = lerp(.002, -.102 * (1 - v * .88), u);
      const belly = .016 * Math.sin(u * PI) * Math.sin(v * PI);
      return V(belly, py, pz);
    });
    const jib = sheet(8, 10, (u, v) => {
      const py = lerp(.076, .248, v), pz = lerp(.012, .122 * (1 - v * .92), u);
      const belly = .012 * Math.sin(u * PI) * Math.sin(v * PI);
      return V(belly, py, pz);
    });
    kit.add('cloth', [mainSail, jib], C('#f2ece0'));
  });
}

/** Старинный детский сачок для бабочек: прислонён естественно к боковине шкафа, обруч и лёгкая марлевая сетка целиком в свободном воздухе (0 контакта со стеной!). */
function butterflyNet(kit, x, z, ry) {
  kit.at([x, 0, z], ry, () => {
    // Мягкий естественный наклон (rz = +.075, rx = -.035): древко и весь обруч с марлевой сеткой целиком в свободном воздухе (ни стены, ни шкафа, ни шторы!)
    kit.tilt([0, 0, 0], [-.035, 0, .075], () => {
      // Древко из светлого ясеня с точёной ручкой внизу и латунной втулкой у обруча
      kit.add('wood', [
        tube([[0, 0, 0], [0, 1.14, 0]], t => .0085 + .0022 * smooth(.12, 0, t), 10, { steps: 14 }),
        put(lathe([[0, 0], [.0125, .006], [.0135, .016], [.010, .030]], 12), [0, 0, 0]),
      ], C('#a68052'));
      kit.add('metal', lathe([[.010, 1.10], [.0118, 1.115], [.0118, 1.165], [.009, 1.175]], 12), BRASS);
      // Гнутый тростниковый обруч с льняной обшивкой, открыто обращённый в комнату
      const rH = .136, cy = 1.165 + rH;
      kit.add('wood', put(new THREE.TorusGeometry(rH, .0062, 8, 36), [0, cy, 0], [0, .34, 0]), C('#b89260'));
      kit.add('cloth', put(new THREE.TorusGeometry(rH - .003, .0072, 6, 36), [0, cy, .003], [0, .34, 0]), C('#ede6d4'));
      // Воздушный полупрозрачный мешок из марли: естественно свисает вниз-вперёд колоколом под тяжестью ткани
      const bag = sheet(36, 18, (u, v) => {
        const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const rx = rH * ca, ry0 = rH * sa;
        const rimX = rx * Math.cos(.34), rimZ = -rx * Math.sin(.34);
        const taper = Math.pow(1 - v * .86, .68);
        const fold = .0085 * Math.sin(a * 6 + v * 3.5) * Math.sin(v * PI);
        const droopY = -.33 * Math.pow(v, 1.18) - .038 * (1 - sa) * v;
        const droopZ = .088 * Math.sin(v * PI * .78) + .038 * v;
        return V(rimX * taper + fold, cy + ry0 * taper * (1 - .45 * v) + droopY, rimZ * taper + droopZ);
      }, { uv: (u, v) => [u * 2, v * 2] });
      kit.add('gauze', bag);
    });
  });
}

/** Овальные деревянные пяльцы с настоящей детской вышивкой крестиком (веточка вишни в веночке) на стене над кроватью. */
function embroideryHoop(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const rH = .128;
    kit.add('wood', [
      put(new THREE.TorusGeometry(rH, .008, 10, 38), [0, 0, .007]),
      bar(.015, .022, .013, [0, rH + .010, .007], [0, 0, 0], .002),
    ], C('#9b7448'));
    kit.add('metal', bar(.026, .005, .005, [0, rH + .014, .007]), BRASS);
    // Круг белёного льна с полной вышивкой крестиком из CLOTH_AT.hoop
    const disc = new THREE.CircleGeometry(rH - .002, 36);
    kit.add('weave', onSheet(disc.translate(0, 0, .005), CLOTH_AT.hoop));
  });
}

/**
 * Интерактивный деревянный расписной волчок на гладких половицах детской:
 * — зажим + оттягивание назад (как рогатка/нитка) натягивают волчок, а отпускание выстреливает его вперёд строго против оттяга;
 * — честная физика деревянного волчка: устойчивое вертикальное вращение и плавное качение на высоких оборотах,
 *   физическое качение закруглённого острия при наклоне оси, нарастающая прецессия с нутацией,
 *   упругие отскоки от мебели с лёгким вздрагиванием оси и естественное заваливание на бок.
 */
export function spinningTopLive(R, { onBounce = null } = {}) {
  const k = new Kit();
  k.add('metal', lathe([[0, 0], [.003, .004], [.0055, .009]], 16), BRASS);
  k.add('paint', lathe([[.0055, .009], [.024, .026], [.043, .045], [.046, .051]], 36), C('#9e342a'));
  k.add('paint', lathe([[.046, .051], [.047, .057], [.045, .063]], 36), C('#e4cf92'));
  k.add('paint', lathe([[.045, .063], [.029, .072], [.010, .076]], 36), C('#3c5772'));
  k.add('wood', lathe([[.010, .076], [.007, .081], [.0065, .103], [.0095, .109], [.006, .113], [0, .114]], 24), C('#ba8f58'));
  // Тонкий золотой ободок и 4 декоративные точки, чтобы вращение было живо видно вблизи
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2;
    k.add('paint', put(new THREE.SphereGeometry(.0042, 8, 6), [Math.sin(a) * .045, .057, Math.cos(a) * .045], [0, 0, 0], [1, .7, .5]), C('#3a5572'));
  }
  const meshG = k.build('волчок', R);

  const root = new THREE.Group(); root.name = 'волчок';
  const baseY = .002; // гладкие деревянные половицы детской
  const REST_TILT = .86; // естественный угол покоя на боку (касание и латунным остриём, и расписным бочком без утопления в пол!)
  let px = TOP_AT[0], pz = TOP_AT[2], vx = 0, vz = 0;
  root.position.set(px, baseY, pz);
  const prec = new THREE.Group();
  const tiltG = new THREE.Group();
  const spinG = new THREE.Group();
  spinG.add(meshG); tiltG.add(spinG); prec.add(tiltG); root.add(prec);

  // Препятствия в детской, от которых волчок упруго отскакивает на полу (стены + мебель + игрушки)
  const bounds = { x0: -6.28, x1: -1.85, z0: 3.16, z1: 6.18 };
  const boxes = [
    { x0: -7.36, x1: -6.36, z0: 4.65, z1: 6.56 }, // кровать
    { x0: -5.18, x1: -3.58, z0: 2.60, z1: 3.14 }, // шкаф
    { x0: -6.68, x1: -5.68, z0: 2.92, z1: 3.64 }, // столик
    { x0: -3.65, x1: -2.52, z0: 3.32, z1: 4.44 }, // лошадка
    { x0: YULA_AT[0] - .11, x1: YULA_AT[0] + .11, z0: YULA_AT[2] - .11, z1: YULA_AT[2] + .11 }, // юла
  ];

  let omega = 0, spinAng = .4, precAng = .8, tilt = REST_TILT, nutAmp = 0, nutPh = 0;
  let aiming = false, aimPow = 0, aimPullX = 0, aimPullZ = 0, bounceCD = 0;
  const apply = () => {
    const visTilt = Math.max(.004, Math.min(REST_TILT, tilt + (aiming ? 0 : nutAmp * Math.sin(nutPh))));
    // Точный подъём, чтобы при заваливании на бок расписной ободок ложился прямо на половицы, а не проваливался в пол
    const rimClear = Math.max(0, .046 * Math.sin(visTilt) - .051 * Math.cos(visTilt), .043 * Math.sin(visTilt) - .045 * Math.cos(visTilt));
    root.position.set(px, baseY, pz);
    spinG.rotation.y = spinAng;
    tiltG.rotation.z = visTilt;
    prec.rotation.y = precAng;
    prec.position.set(aiming ? aimPullX : 0, rimClear, aiming ? aimPullZ : 0);
  };
  apply();
  return {
    group: root,
    get pos() { return [px, baseY, pz]; },
    get vel() { return [vx, vz]; },
    get omega() { return omega; },
    get spinning() { return omega > 1.2; },
    /** Натяг при зажатии и оттягивании назад (pullX, pullZ — вектор оттяга по полу): волчок чуть подаётся и наклоняется в сторону оттяга, готовясь сорваться вперёд. */
    aim(power, pullX = 0, pullZ = 0) {
      aiming = true;
      aimPow = Math.max(0, Math.min(1, power));
      const len = Math.hypot(pullX, pullZ);
      if (len > 1e-4) {
        const nx = pullX / len, nz = pullZ / len;
        precAng = Math.atan2(nx, nz) + PI / 2;
        tilt = .06 + .20 * aimPow;
        const recoil = .018 * aimPow;
        aimPullX = nx * recoil; aimPullZ = nz * recoil;
      } else {
        tilt = .04 + .04 * aimPow;
        aimPullX = 0; aimPullZ = 0;
      }
      nutAmp = 0;
      spinAng += .22 * (.45 + aimPow);
      apply();
    },
    cancelAim() { aiming = false; aimPullX = 0; aimPullZ = 0; apply(); },
    /** Честный физический запуск: сила (0.2..1.0) и вектор направления выстрела на полу (dirX, dirZ). */
    launch(power = .6, dirX = 0, dirZ = 0) {
      aiming = false; aimPullX = 0; aimPullZ = 0;
      const p = Math.max(.18, Math.min(1, power));
      const len = Math.hypot(dirX, dirZ);
      const ang = len > .05 ? Math.atan2(dirZ, dirX) : (Math.random() * TAU);
      const nx = len > .05 ? dirX / len : Math.cos(ang);
      const nz = len > .05 ? dirZ / len : Math.sin(ang);
      omega = Math.min(78, Math.max(24 + p * 52, omega * .35 + 24 + p * 52));
      const speed = .24 + p * 1.15;
      vx = nx * speed;
      vz = nz * speed;
      // На высоких оборотах волчок выпрямляется с коротким стартовым импульсом нутации, быстро переходя в устойчивое «спящее» вращение
      tilt = .028 + .055 * (1 - p);
      nutAmp = .022 + .026 * (1 - p);
      nutPh = 0;
      precAng = Math.atan2(nx, nz) + PI / 2;
      apply();
    },
    spin() {
      const a = Math.random() * TAU;
      this.launch(.55, Math.cos(a), Math.sin(a));
    },
    update(dt) {
      if (bounceCD > 0) bounceCD = Math.max(0, bounceCD - dt);
      if (aiming) {
        spinAng += (3.0 + 9.0 * aimPow) * dt;
        apply();
        return;
      }
      if (omega <= .05 && Math.abs(tilt - REST_TILT) < .004 && Math.hypot(vx, vz) < .004) return;
      const step = Math.min(dt, .04);
      if (omega > .05) {
        const sinT = Math.sin(tilt);
        // Трение острия о половицы (усиливается при большом наклоне, когда волчок начинает чиркать краем)
        omega = Math.max(0, omega - (1.42 + omega * .138 + 1.85 * sinT * sinT) * step);
        spinAng += omega * step;
        // Гироскопическое равновесие: чем выше omega, тем вертикальнее ось и тем медленнее прецессия (ω_p ~ mgl / Iω)
        const slow = 1 - Math.min(1, omega / 26);
        const drop = omega < 4.5 ? (1 - omega / 4.5) : 0;
        const eqTilt = .016 + Math.pow(slow, 2.15) * .46 + drop * drop * (REST_TILT - .476);
        tilt += (eqTilt - tilt) * Math.min(1, step * (omega > 12 ? 4.8 : 6.2));
        // Скорость прецессии в сторону вращения (+Y) растёт при падении оборотов и мягко затухает в самом конце
        const omegaP = Math.min(8.4, Math.max(1.25, 24 / Math.max(omega, 2.8))) * Math.min(1, omega / 1.4);
        precAng += omegaP * step;
        // Нутация (быстрое тонкое подрагивание оси): затухает на высоких оборотах и оживает на среднем излёте
        const targetNut = omega > 22 ? .004 : .026 * Math.sin(Math.min(1, slow) * PI) * Math.min(1, omega / 3.5);
        nutAmp += (targetNut - nutAmp) * Math.min(1, step * 3.8);
        nutPh += (omega * .55 + omegaP * 2.4) * step;
        // Качение закруглённого латунного острия по доске: вектор v_roll строго перпендикулярен наклону и пропорционален ω * sin(θ)
        const visSin = Math.sin(Math.max(.004, Math.min(REST_TILT, tilt + nutAmp * Math.sin(nutPh))));
        const tipSpeed = omega * .0115 * visSin * Math.min(1, omega / 4.2);
        const rollX = -Math.sin(precAng) * tipSpeed;
        const rollZ = -Math.cos(precAng) * tipSpeed;
        // Плавное скольжение по направлению запуска + физическое сцепление наклонённого острия с половицами (естественная спираль на излёте!)
        const drag = Math.exp(-(.86 + .85 * visSin * visSin) * step);
        const grip = 1 - Math.exp(-3.4 * visSin * step);
        vx = vx * drag + (rollX - vx * .18) * grip;
        vz = vz * drag + (rollZ - vz * .18) * grip;
        let nx = px + vx * step, nz = pz + vz * step, hitWall = false;
        // Упругий отскок от границ открытого пола детской
        if (nx < bounds.x0) { nx = bounds.x0; vx = Math.abs(vx) * .72; hitWall = true; }
        if (nx > bounds.x1) { nx = bounds.x1; vx = -Math.abs(vx) * .72; hitWall = true; }
        if (nz < bounds.z0) { nz = bounds.z0; vz = Math.abs(vz) * .72; hitWall = true; }
        if (nz > bounds.z1) { nz = bounds.z1; vz = -Math.abs(vz) * .72; hitWall = true; }
        // Отскок от ножек мебели, кровати, шкафа, лошадки и юлы
        for (const b of boxes) {
          if (nx > b.x0 && nx < b.x1 && nz > b.z0 && nz < b.z1) {
            const dl = Math.abs(nx - b.x0), dr = Math.abs(b.x1 - nx), dt0 = Math.abs(nz - b.z0), db = Math.abs(b.z1 - nz);
            const m = Math.min(dl, dr, dt0, db);
            if (m === dl) { nx = b.x0 - .005; vx = -Math.abs(vx) * .72; }
            else if (m === dr) { nx = b.x1 + .005; vx = Math.abs(vx) * .72; }
            else if (m === dt0) { nz = b.z0 - .005; vz = -Math.abs(vz) * .72; }
            else { nz = b.z1 + .005; vz = Math.abs(vz) * .72; }
            hitWall = true;
          }
        }
        px = nx; pz = nz;
        if (hitWall) {
          // Удар о препятствие чуть вздрагивает ось волчка (реалистичный импульс нутации)
          nutAmp = Math.min(.11, nutAmp + .035);
          tilt = Math.min(REST_TILT * .85, tilt + .03);
          if (bounceCD <= 0 && Math.hypot(vx, vz) > .14) {
            bounceCD = .16;
            onBounce?.(Math.min(1, Math.hypot(vx, vz)));
          }
        }
      } else {
        omega = 0; vx *= Math.exp(-8 * step); vz *= Math.exp(-8 * step);
        nutAmp *= Math.exp(-9 * step);
        tilt += (REST_TILT - tilt) * Math.min(1, step * 7.2);
        precAng += (REST_TILT - tilt) * 2.4 * step;
        px = Math.max(bounds.x0, Math.min(bounds.x1, px + vx * step));
        pz = Math.max(bounds.z0, Math.min(bounds.z1, pz + vz * step));
      }
      apply();
    },
  };
}

/**
 * Детальная старинная русская поющая юла XIX века:
 * — тяжёлая ступенчатая подставка с латунным кольцом;
 * — жестяной расписной корпус с вальцованным экваторным бортиком, золотыми отводками, 8 фестончатыми медальонами,
 *   4 тёмными акустическими звуковыми прорезями в верхнем плече (гудит от воздуха при вращении!);
 * — точёная латунная горловина, настоящий винтовой стальной шток со спиральной нарезкой и красная точёная деревянная ручка с латунной шляпкой!
 */
export function yulaLive(R) {
  // Неподвижная утяжелённая подставка с латунным ободком и внутренней направляющей осью
  const baseK = new Kit();
  baseK.add('rubber', lathe([[0, 0], [.030, 0], [.031, .005], [.026, .012], [.016, .018], [0, .018]], 28));
  baseK.add('metal', [
    lathe([[.0295, .003], [.0315, .006], [.029, .010]], 28),
    lathe([[.0042, .016], [.0042, .118]], 12),
  ], BRASS);
  const baseG = baseK.build('юла-основа', R);

  // Нажимной винтовой стальной шток с настоящей двойной спиралью + точёная деревянная ручка-грибок с латунным колпачком
  const handleK = new Kit();
  handleK.add('metal', [
    lathe([[.0052, .086], [.0052, .148]], 12),
    // Настоящая двойная винтовая нарезка штока юлы!
    ...[0, PI].map(off => tube([...Array(26)].map((_, i) => {
      const t = i / 25, a = off + t * TAU * 2.6;
      return [Math.cos(a) * .0064, .092 + t * .050, Math.sin(a) * .0064];
    }), .0016, 5, { steps: 24 })),
  ], C('#d4cfc4'));
  handleK.add('paint', lathe([[0, .144], [.012, .146], [.022, .154], [.024, .163], [.020, .171], [.010, .175], [0, .176]], 24), C('#a6322b'));
  handleK.add('metal', [
    lathe([[.009, .142], [.012, .145], [.009, .148]], 18),
    ball(.0055, [0, .176, 0], 10),
  ], BRASS);
  const handleG = handleK.build('юла-ручка', R);

  // Вращающийся расписной жестяной купол с вальцованным пояском, медальонами и звуковыми прорезями
  const bodyK = new Kit();
  // Нижняя чаша (глубокий вишнёво-алый лак)
  bodyK.add('paint', lathe([[.012, .018], [.034, .027], [.058, .044], [.070, .057]], 44), C('#a8352d'));
  // Кремово-золотистая экваторная полоса
  bodyK.add('paint', lathe([[.070, .057], [.072, .063], [.069, .072]], 44), C('#eee0bc'));
  // Верхнее кобальтовое плечо + охристо-золотой купол
  bodyK.add('paint', lathe([[.069, .072], [.056, .088], [.036, .099]], 44), C('#385370'));
  bodyK.add('paint', lathe([[.036, .099], [.020, .106], [.011, .109]], 44), C('#cca04a'));
  // Вальцованный латунный экваторный бортик, тонкие золотые отводки и точёная латунная горловина
  bodyK.add('metal', [
    put(new THREE.TorusGeometry(.0725, .0028, 8, 44), [0, .0625, 0], [PI / 2, 0, 0]),
    put(new THREE.TorusGeometry(.0695, .0016, 6, 44), [0, .0725, 0], [PI / 2, 0, 0]),
    put(new THREE.TorusGeometry(.0365, .0016, 6, 36), [0, .099, 0], [PI / 2, 0, 0]),
    lathe([[.013, .107], [.015, .112], [.012, .118], [.009, .120]], 20),
  ], BRASS);
  // 8 чередующихся расписных медальонов с латунными звёздочками по экватору (живо считывается вращение!)
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    bodyK.add('paint', put(new THREE.SphereGeometry(.0095, 10, 8), [Math.sin(a) * .0695, .064, Math.cos(a) * .0695], [0, a, 0], [1.15, .62, .25]), C(i % 2 ? '#b83c34' : '#345270'));
    bodyK.add('metal', put(new THREE.SphereGeometry(.0032, 6, 5), [Math.sin(a) * .0716, .064, Math.cos(a) * .0716]), BRASS);
  }
  // 4 характерные тёмные акустические звуковые прорези-окошки по верхнему кобальтовому плечу (фирменный признак поющей юлы!)
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4;
    bodyK.add('iron', put(bar(.024, .0085, .004, [0, 0, 0], [0, 0, 0], .0015), [Math.sin(a) * .055, .086, Math.cos(a) * .055], [-.56, a, 0]));
    bodyK.add('metal', put(frame([[0, 0], [.002, .002], [.004, 0]], .025, .0095), [Math.sin(a) * .056, .0865, Math.cos(a) * .056], [-.56, a, 0]), BRASS);
  }
  const bodyG = bodyK.build('юла-корпус', R);

  const root = new THREE.Group(); root.name = 'юла';
  root.position.set(YULA_AT[0], .002, YULA_AT[2]);
  const wobble = new THREE.Group();
  const bodySpin = new THREE.Group();
  bodySpin.add(bodyG);
  wobble.add(baseG, bodySpin, handleG);
  root.add(wobble);

  let omega = 0, ang = 0, pumpT = 0, wobPh = 0;
  return {
    group: root,
    get spinning() { return omega > 1.2; },
    spin() {
      pumpT = 1.0;
      omega = Math.min(64, Math.max(52, omega + 34));
    },
    update(dt) {
      if (pumpT > 0) {
        pumpT = Math.max(0, pumpT - dt * 2.8);
        const stroke = Math.sin(pumpT * PI);
        handleG.position.y = -.042 * stroke;
      } else {
        handleG.position.y = 0;
      }
      if (omega <= .05) {
        wobble.rotation.x *= .88; wobble.rotation.z *= .88;
        return;
      }
      omega = Math.max(0, omega - (2.0 + omega * .15) * dt);
      ang += omega * dt;
      bodySpin.rotation.y = ang;
      const slow = 1 - Math.min(1, omega / 24);
      wobPh += (4.5 + slow * 6.5) * dt;
      const amp = .018 + .078 * slow * (omega > 1.5 ? 1 : omega / 1.5);
      wobble.rotation.x = Math.sin(wobPh) * amp;
      wobble.rotation.z = Math.cos(wobPh) * amp;
    },
  };
}

export function buildNursery(kit, onPart = null) {
  if (onPart) return withBedMaterials(() => assembleNursery(kit, onPart));
  assembleNursery(kit);
}

function assembleNursery(kit, onPart) {
  const R = room('nursery');
  const part = onPart ?? ((name, fn) => fn(kit));

  part('Cupboard', k => dearCupboard(k, -4.38, R.z0 + .025));
  // Резная дореволюционная деревянная детская кровать с пухлыми подушками, текстилем Зорвед и старинными игрушками (0 врезания в стены!)
  buildNurseryBed(kit, onPart);
  // Контактная тень в карте floorAO под полозьями лошадки и игрушками
  occupy(HORSE_AT[0], HORSE_AT[2], .34, .92, { ry: HORSE_RY, y0: .004, y1: .62, walk: false });
  occupy(TOP_AT[0], TOP_AT[2], .12, .12, { y0: .003, y1: .12, walk: false });
  occupy(YULA_AT[0], YULA_AT[2], .16, .16, { y0: .003, y1: .16, walk: false });

  // ── Антикварный плетёный овальный шерстяной коврик (ручная косичка Astra) + мягкая контактная тень на половицах ──
  part('Braided_Rug', k => k.at([-4.96, 0, 4.94], .12, () => {
    const rx = 1.16, rz = .84; // точная пропорция 1280×926 (1.38) плетёного коврика!
    const rugMesh = sheet(24, 18, (u, v) => {
      const px = (u - .5) * rx * 2, pz = (v - .5) * rz * 2;
      const dEdge = Math.min(u, 1 - u, v, 1 - v);
      const lift = .003 + .0065 * smooth(0, .09, dEdge) + .0010 * Math.sin(u * 9 + v * 7);
      return V(px, lift, pz);
    }, { uv: (u, v) => [u, 1 - v], up: true });
    k.add('rugNursery', rugMesh);
    // Мягкая контактная тень под внешним контуром стадиона-коврика
    const rimSh = sheet(48, 4, (u, v) => {
      const a = u * TAU, rad = lerp(.93, 1.05, v);
      const s = squircle(2.35, rx, rz)(a);
      return V(Math.sin(a) * s * rad, .0016, Math.cos(a) * s * rad);
    }, { uv: (u, v) => [u, v], up: true });
    k.add('rugShadow', rimSh);
  }));

  // ── Живые, непричёсанные детские следы эпохи (игрушки разбросаны естественно на половицах, а не выложены по линейке на ковре!) ──
  part('Cerso_Game', k => cersoGame(k, -5.24, R.z0 + .04));
  // Сачок стоит естественно справа от шкафа, полностью в свободном пространстве (0 касаний стены, шкафа и шторы!)
  part('Butterfly_Net', k => butterflyNet(k, -3.32, R.z0 + .34, .24));
  // Расписной барабанчик у края кровати в углу
  part('Toy_Drum', k => toyDrum(k, -6.12, 4.46, .62));

  // Деревянные кубики Азбуки небрежно рассыпаны по солнечному пятачку половиц (кривая парочка + три рассыпанных кубика)
  part('Alphabet_Blocks', k => {
    const s = .054;
    const floorBlock = (bx, by, bz, a, faces, tilt = [0, 0]) => {
      if (by < .01) occupy(bx, bz, s * 1.3, s * 1.3, { y0: .002, y1: s, walk: false });
      k.tilt([bx, by + s / 2, bz], [tilt[0], a, tilt[1]], () => {
        const f = [[0, 0, 0], [0, PI / 2, 0], [0, PI, 0], [0, -PI / 2, 0], [-PI / 2, 0, 0]];
        k.add('print', f.map((q, i) => onSheet(put(plane(s, s, 0, 0, s / 2, false), [0, 0, 0], q), AT.block(faces[i % faces.length]))));
      });
    };
    floorBlock(-5.76, 0, 4.10, .34, [1, 4, 2, 5, 0]);
    floorBlock(-5.74, s, 4.11, .78, [0, 3, 1, 4, 2]);        // чуть криво поставленный верхний кубик
    floorBlock(-5.58, 0, 4.26, -.52, [2, 5, 0, 3, 1]);       // отлетевший в сторону
    floorBlock(-5.42, 0, 3.94, 1.18, [3, 0, 5, 2, 4]);       // одиночный ближе к столику
    floorBlock(-5.94, 0, 4.34, -.18, [4, 1, 3, 0, 5]);       // ближе к барабанчику
  });

  // ── Столик юного акварелиста у окна в сад: акварель, баночка, кисти, детский рисунок сада и раскрытая «СКАЗКА» ──
  const o = opening('nursery-1'), X = o.c + .02, Z = 3.26;
  occupy(X, Z, .86, .56, { y0: .48, y1: .58 });
  part('Watercolor_Table', k => {
    table(k, X, Z, .86, .56, { h: .575, tone: C('#d4cab0'), bin: 'paint', r: .03, legR: .024, apron: .07 });
    k.at([X, .5765, Z], 0, () => {
      // Раскрытая книга «СКАЗКА»
      k.at([-.20, .001, .09], .14, () => {
        const page = sd => sheet(14, 4, (u, v) => {
          const q = sd < 0 ? 1 - u : u;
          return V(sd * q * .145, .004 + .020 * Math.sin(Math.min(1, q * 1.9) * PI * .56) * (1 - q * .72), (v - .5) * .190);
        }, { uv: (u, v) => [sd < 0 ? u * .5 : .5 + u * .5, 1 - v], up: true });
        k.add('print', [page(-1), page(1)].map(g => onSheet(g, AT.spread)));
        k.add('hide', bar(.304, .004, .200, [0, .002, 0], [0, 0, 0], .001), C('#5a3322'));
      });
      // Детский акварельный рисунок вишнёвого сада (AT.shade) + открытая коробка акварели и баночка с водой!
      k.at([.12, .0015, -.04], -.12, () => k.add('print', onSheet(put(plane(.22, .19, 0, 0, 0, false), [0, 0, 0], [-PI / 2, 0, 0]), AT.shade)));
      watercolorSet(k, -.20, 0, -.14, .22);
    });
  });
  part('Nursery_Chair', k => {
    plainChair(k, X + .32, Z + .52, PI - .5, .70, C('#b9ad90'));
    occupy(X + .32, Z + .52, .30, .30, { y0: .28, y1: .33 });
  });

  // ── Изящный усадебный комодик на 4 точёных ножках: светлая карельская берёза / медовый орех, резной подзор, латунные ручки-скобки ──
  occupy(R.x0 + .234, 3.30, .44, .78, { y0: .02, y1: .84 });
  part('Chest_Of_Drawers', k => {
    k.at([R.x0 + .026, 0, 3.30], PI / 2, () => {
      const w = .74, d = .40;
      const body = [
        // Корпус стоит строго на ножках (y = .145..0.785), столешница с изящным профилем на y = .802
        bar(w, .64, d - .02, [0, .465, d / 2 - .01], [0, 0, 0], .007),
        bar(w + .024, .022, d + .006, [0, .155, d / 2 - .002], [0, 0, 0], .005), // нижний цокольный обвод
        bar(w + .052, .026, d + .032, [0, .802, d / 2 + .006], [0, 0, 0], .009), // профилированная крышка
      ];
      // Все 4 точёные антикварные ножки (передние И задние!), плотно уходящие в корпус (y = 0..0.155)
      const legProf = [[.009, 0], [.016, .012], [.011, .028], [.019, .056], [.015, .092], [.024, .126], [.026, .158]];
      for (const sx of [-1, 1]) for (const sz of [.052, d - .052]) {
        body.push(put(alongUV(lathe(legProf, 16), .16, V_WOOD, sx * .17, sz), [sx * (w / 2 - .052), 0, sz]));
      }
      // Фигурная волнистая передняя царга между передними ножками
      const apron = new THREE.Shape();
      apron.moveTo(-(w / 2 - .06), .148); apron.lineTo(w / 2 - .06, .148);
      apron.lineTo(w / 2 - .06, .096);
      apron.quadraticCurveTo(w * .24, .106, 0, .084);
      apron.quadraticCurveTo(-w * .24, .106, -(w / 2 - .06), .096);
      apron.closePath();
      body.push(put(sawn(apron, .016, 12, .003), [0, 0, d - .042]));
      // 3 ящика с деликатными утопленными филёнками
      for (let i = 0; i < 3; i++) for (const q of fielded(w - .072, .178, 0, .262 + i * .202, d - .010, .62)) body.push(q);
      // Благородный светлый медовый орех / карельская берёза (в гармонии со шкафом и ситцевыми обоями!)
      k.add('wood', body, C('#a6784b'));
      // Тонкая тёмная окантовка между ящиками для изящества
      k.add('wood', [0, 1].map(i => bar(w - .04, .010, .012, [0, .362 + i * .202, d - .010], [0, 0, 0], .002)), C('#78502e'));
      // Антикварные латунные ручки-скобки на овальных накладках и замочные скважины по центру ящиков
      const pulls = [];
      for (let i = 0; i < 3; i++) {
        const py = .262 + i * .202;
        pulls.push(put(new THREE.CylinderGeometry(.010, .010, .004, 12), [0, py, d - .002], [PI / 2, 0, 0], [.72, 1, 1.35]));
        for (const s of [-1, 1]) {
          const px = s * .205;
          pulls.push(
            put(new THREE.CylinderGeometry(.016, .016, .004, 14), [px, py + .004, d - .001], [PI / 2, 0, 0], [1.25, 1, .80]),
            put(new THREE.TorusGeometry(.017, .0028, 6, 16, PI), [px, py + .002, d + .008], [PI, 0, 0]),
          );
        }
      }
      k.add('metal', pulls, BRASS);
      k.add('cloth', sheet(24, 14, (u, v) => { const a = u * 2 - 1, s = v * .46, zz = d + .022 - s; return s < 0 ? V(0, 0, 0) : V(a * .30, .8175 + .001 * Math.sin(u * 20), Math.max(zz, .03)); }, { up: true }), C('#ece5d4'));
    });
    k.add('glass', chimney([NIGHT_AT[0], .915, NIGHT_AT[2]], .62));
    k.at([NIGHT_AT[0], .818, NIGHT_AT[2]], 0, () => k.add('metal', [lathe([[0, 0], [.044, 0], [.046, .005], [.030, .012], [.016, .022], [.018, .030]], 26), lathe([[.022, .082], [.020, .092], [.018, .098]], 22), tube([[.040, .010, 0], [.066, .022, 0], [.060, .044, 0], [.036, .040, 0]], .0034, 7, { steps: 14 })], BRASS));
  });
  // Игрушечный парусник на комодике
  part('Toy_Sailboat', k => k.at([R.x0 + .026, 0, 3.30], PI / 2, () => toySailboat(k, -.22, .816, .21, .92)));
  // Фарфоровая пастушка на комодике
  part('Porcelain_Shepherdess', k => k.at([R.x0 + .026, 0, 3.30], PI / 2, () => {
    k.at([.21, .816, .22], .5, () => {
      const wv = C('#eee8dc');
      k.add('china', [lathe([[0, 0], [.040, 0], [.042, .008], [.036, .014], [.034, .020], [0, .020]], 26), lathe([[.034, .018], [.036, .034], [.028, .070], [.013, .100], [.016, .122], [.018, .136], [.007, .148], [0, .150]], 26, { smoothPts: 26, shape: (a, t) => 1 + .09 * (1 - t) * Math.cos(a * 9) }), ball(.0135, [0, .162, .001], 14), tube([[.014, .134, 0], [.030, .112, .012], [.022, .096, .026]], .0046, 7, { steps: 10 }), tube([[-.014, .134, 0], [-.032, .116, .004], [-.036, .098, .016]], .0046, 7, { steps: 10 })], wv);
      k.add('china', [lathe([[.0355, .036], [.0325, .052]], 26), put(lathe([[.030, 0], [.018, .003], [.012, .010], [0, .012]], 20), [0, .172, -.002], [-.25, 0, 0])], C('#7f98b0'));
      k.add('china', put(lathe([[.0142, 0], [.0125, .008], [0, .012]], 16), [0, .164, -.003], [-.4, 0, 0]), C('#6a4526'));
      k.add('china', [ball(.010, [.040, .030, .016], 10), ball(.007, [.044, .042, .024], 8)], C('#e8e2d4'));
    });
  }));

  // ── Воздушные длинные до пола кисейные шторы на окнах в эстетике главной шторы веранды (мягкие широкие складки без резких полос!) ──
  part('Curtains', k => {
    for (const id of ['nursery-1', 'nursery-2']) {
      const ow = opening(id), Z = .118, hw = ow.w / 2 + .22;
      k.at([0, 0, R.z0], 0, () => {
        rod(k, ow.c - hw - .07, ow.c + hw + .07, 2.64, Z, C('#ece6d8'), .010, 'paint');
        for (const s of [-1, 1]) {
          k.add('sheer', naturalCurtain(ow.c + s * hw, .31, .40, .05, 2.63, s, { folds: 5.5, depth: .015, seed: s * 2 + ow.c, nu: 56, nv: 28, billow: .028 }).translate(0, 0, Z - .034));
        }
      });
    }
    // Букетик цветущей вишни на солнечном подоконнике
    const ow = opening('nursery-1');
    k.at([ow.c + .28, ow.y0 + .022, R.z0 - .02], -.5, () => {
      k.add('china', lathe([[0, .002], [.028, .002], [.033, .022], [.032, .062], [.025, .086], [.028, .095], [.026, .095], [.022, .084]], 18), C('#cfd6d2'));
      blossomBranch(k, [0, .04, 0], 93, { h: .24, n: 3 });
    });
  });

  // Акварели усадьбы и лазоревок на цветущей вишне, вышивка в пяльцах.
  part('Wall_Pictures', k => {
    picture(k, [R.x0 + .012, 1.66, 4.96], PI / 2, .48, .36, null, { art: 'estateArt', k: .24, gilt: C('#88603c'), bin: 'wood', slip: BRASS, lean: .015 });
    embroideryHoop(k, R.x0 + .012, 1.60, 5.64, PI / 2);
    picture(k, [-5.75, 1.62, R.z1 - .010], PI, .34, .27, null, { art: 'nurseryArt2', k: .22, gilt: C('#785232'), bin: 'wood', slip: BRASS, lean: .015 });
  });
}

export function nightLight(glow) {
  const [x, , z] = NIGHT_AT;
  glow.shade.push(put(lathe([[.018, 0], [.030, .012], [.036, .034], [.030, .056], [.020, .064]], 26, { smoothPts: 22 }), [x, .840, z]));
  glow.flame.push(flameGeo([x, .912, z], .8));
}
