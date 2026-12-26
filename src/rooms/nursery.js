// Детская — «комната, которая до сих пор называется детскою».
// Светлый шкаф-витрина медового ореха, уютная пуховая кровать с кружевными подушками и фарфоровой куклой,
// лошадка-качалка «в яблоках» в солнечном пятне, столик юного акварелиста, серсо, барабанчик, парусник
// и воздушные длинные кисейные шторы в эстетике главной занавески веранды.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, run, frame, fielded, plane, onSheet, V, put, lathe, tube, sheet, sawn, shelfOfBooks, lerp, TAU, Kit } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { BRASS, squircle, ball, plainChair, table, naturalCurtain, rod, picture, blossomBranch, flameGeo, chimney } from './furnish.js';
import { horseCoatMaterials } from './horse-coat.js';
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
export const HORSE_AT = [-3.08, 0, 3.88];
export const HORSE_RY = -.78;
export const TOP_AT = [-4.16, 0, 4.18];
export const YULA_AT = [-4.68, 0, 3.74];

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
        // Расписная деревянная игрушка-матрёшка на полке
        kit.at([-.26, 0, .035], .2, () => {
          kit.add('paint', lathe([[0, 0], [.024, 0], [.032, .028], [.030, .058], [.020, .076], [.023, .094], [.016, .112], [0, .118]], 18), C('#c85a4a'));
          kit.add('paint', ball(.014, [0, .095, .012], 10), C('#eddcc6'));
        });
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

/** Музейная деревянная лошадка-качалка XIX века (F. H. Ayres / русская усадебная детская):
 * благородная анатомия в галопе (плечо-запястье-пясть-путо-бабка / бедро-колено-голень-скакательный сустав-плюсна-путо-бабка),
 * цельная скульптурная многослойная льняная грива и пышный летящий хвост без ряби,
 * нежный антикварный окрас «серая в яблоках» (horseCoat), натуральная драпированная бархатная попона с золотым галуном и стёганое седло. */
function rockingHorse(kit, x, z, ry) {
  occupy(x, z, .34, .92, { ry, y0: .05, y1: .6 });
  kit.at([x, 0, z], ry, () => {
    const ivory = C('#f0eae0'), velvetCol = C('#84242a'), goldTrim = C('#c79d4e'), leatherCol = C('#68351f'), tackCol = C('#5d331d');
    const curve = (K, t) => {
      const n = K.length; let i = 0;
      while (i < n - 2 && t > K[i + 1][0]) i++;
      const A = K[Math.max(0, i - 1)], B = K[i], C_ = K[i + 1], D = K[Math.min(n - 1, i + 2)], f = (t - B[0]) / (C_[0] - B[0]);
      return B.slice(1).map((v, k) => {
        const m0 = (C_[k + 1] - A[k + 1]) / (C_[0] - A[0]) * (C_[0] - B[0]);
        const m1 = (D[k + 1] - v) / (D[0] - B[0]) * (C_[0] - B[0]);
        const f2 = f * f, f3 = f2 * f;
        return v * (2 * f3 - 3 * f2 + 1) + m0 * (f3 - 2 * f2 + f) + C_[k + 1] * (-2 * f3 + 3 * f2) + m1 * (f3 - f2);
      });
    };
    const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    const bump = (v, w) => Math.exp(-(v * v) / (w * w));
    const seamSmooth = (g, cols) => {
      const n = g.attributes.normal, rows = n.count / (cols + 1);
      for (let i = 0; i < rows; i++) {
        const p = i * (cols + 1), q = p + cols;
        const v = V(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize();
        n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z);
      }
      return g;
    };
    const flipWinding = g => {
      const a = g.index.array;
      for (let i = 0; i < a.length; i += 3) { const tmp = a[i]; a[i] = a[i + 1]; a[i + 1] = tmp; }
      g.computeVertexNormals();
      return g;
    };

    // 1. Благородное анатомическое туловище: округлый круп, лёгкая седловина спины, гордая холка, глубокая грудь и подтянутый пах
    const bodyAt = (t, a, off = 0) => {
      const zPos = lerp(-.274, .276, t);
      const end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 4.4)));
      // Полнота крупа (t ~ 0.16), чуть стройнее поясница (t ~ 0.45), широкие мускулистые плечи/грудь (t ~ 0.78)
      const wHalf = (.104 + .018 * bump(t - .18, .22) - .009 * bump(t - .46, .18) + .016 * bump(t - .76, .20)) * end + off;
      // Линия верха (круп → мягкая ложбинка спины под седлом → приподнятая холка → спад в грудь)
      const yTop = .676 + .022 * bump(t - .17, .18) - .016 * bump(t - .47, .17) + .034 * bump(t - .77, .17) - .046 * smooth(.82, 1.0, t);
      // Линия низа (подтянутый пах сзади → глубокая грудная клетка под подпругой → плавный подъём к груди)
      const yBot = .458 + .022 * bump(t - .22, .18) - .018 * bump(t - .64, .24) + .052 * smooth(.82, 1.0, t);
      const yc = (yTop + yBot) * .5;
      const hHalf = (yTop - yBot) * .5 * end + off;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Лёгкая скульптурная полнота верхней части крупа и мягкое уплощение боков грудной клетки
      const croupRound = 1 + .05 * bump(t - .18, .20) * Math.max(0, ca);
      const ribShape = 1 + .03 * Math.sin(a * 2) * 0;
      void ribShape;
      return V(sa * wHalf * croupRound, yc + ca * hHalf, zPos);
    };
    const body = seamSmooth(sheet(44, 38, (u, v) => bodyAt(v, (u * 2 - 1) * PI), { uv: (u, v) => [v * .6, u * .5] }), 44);

    // 2. Лебединая изогнутая шея (мягко утоплена в грудь и холку без резкой складки спереди!) и точёная арабско-английская голова
    const NECK = [
      [0,    .612, .134, .092, .122, .108],
      [.22,  .692, .198, .073, .094, .096],
      [.48,  .784, .248, .055, .073, .074],
      [.72,  .868, .280, .043, .055, .053],
      [.90,  .920, .295, .035, .041, .039],
      [1,    .946, .300, .024, .022, .026],
    ];
    const neckAt = (t, a, off = 0) => {
      const [y, zz, w, up, dn] = curve(NECK, t);
      const [y1, z1] = curve(NECK, Math.min(1, t + .02)), [y0, z0] = curve(NECK, Math.max(0, t - .02));
      const L = Math.hypot(y1 - y0, z1 - z0) || 1, ty = (y1 - y0) / L, tz = (z1 - z0) / L;
      const c = Math.cos(a), r_ = c > 0 ? up : dn;
      const crestThin = 1 - .30 * Math.max(0, c) ** 2;
      return V(Math.sin(a) * (w * crestThin + off), y + c * (r_ + off) * tz, zz - c * (r_ + off) * ty);
    };
    const HEAD = [
      [0,   .021, .022, .025],
      [.08, .036, .034, .047],
      [.19, .044, .038, .065],
      [.31, .044, .036, .064],
      [.43, .036, .031, .049],
      [.58, .029, .025, .033],
      [.72, .026, .022, .028],
      [.84, .027, .021, .028],
      [.93, .026, .020, .028],
      [1,   .021, .016, .022],
    ];
    const H0 = [.932, .292], H1 = [.782, .494], hl = Math.hypot(H1[0] - H0[0], H1[1] - H0[1]), ay = (H1[0] - H0[0]) / hl, az = (H1[1] - H0[1]) / hl;
    const headAt = (t, a, off = 0) => {
      const q = Math.min(1, Math.max(0, t)), [w, up, dn] = curve(HEAD, q);
      const nose = q > .88 ? Math.sqrt(Math.max(0, 1 - ((q - .88) / .12) ** 2)) : 1;
      const poll = q < .10 ? Math.sqrt(Math.max(0, 1 - ((.10 - q) / .10) ** 2)) : 1;
      const end = Math.max(.02, nose * poll), s = Math.sin(a), c = Math.cos(a), A = Math.abs(a);
      const flat = c < 0 ? .86 : .94;
      const brow = .0045 * bump(q - .265, .055) * bump(A - .78, .30);
      const pit = -.0036 * bump(q - .305, .050) * bump(A - 1.20, .26);
      const crest = .0024 * bump(q - .47, .14) * bump(A - 1.24, .22);
      const jaw = .0062 * bump(q - .20, .088) * bump(A - 1.94, .44);
      const nostril = -.0062 * bump(q - .910, .025) * bump(A - 1.05, .23) + .0028 * bump(q - .910, .050) * bump(A - 1.05, .44);
      const lip = q > .75 ? -.0034 * bump(A - 2.02 - (q - .9) * .48, .080) * smooth(.75, .83, q) : 0;
      const chin = .0024 * bump(q - .90, .05) * bump(A - PI, .48);
      const k = off + (brow + pit + crest + jaw + nostril + lip + chin) * end;
      const x = pw(s, flat) * w * end + s * k, h = pw(c, flat) * (c > 0 ? up : dn) * end + c * k;
      // Благородный лёгкий арабский профиль переносицы
      const dish = .006 * bump(q - .24, .20) - .0055 * bump(q - .60, .20);
      return V(x, H0[0] + ay * hl * q + az * (h + dish), H0[1] + az * hl * q - ay * (h + dish));
    };
    const ang = u => (u * 2 - 1) * PI;
    const neck = seamSmooth(sheet(38, 32, (u, v) => neckAt(v, ang(u)), { uv: (u, v) => [v * .5, u * .5] }), 38);
    const head = seamSmooth(sheet(56, 60, (u, v) => headAt(v, ang(u)), { uv: (u, v) => [v * .4, u * .3] }), 56);

    // 3. НАСТОЯЩАЯ АНАТОМИЯ ЛОШАДИНЫХ НОГ В ГАЛОПЕ: независимые передний/задний профили (rf, rb) для локтя, запястья, колена, скакательного сустава, сухожилий и пута!
    const sculptedEquineLeg = (stations, radial = 24, steps = 54) => {
      // stations: [t, x, y, z, rx, rf, rb]
      const crv = new THREE.CatmullRomCurve3(stations.map(q => V(q[1], q[2], q[3])), false, 'centripetal');
      const pts = crv.getPoints(steps);
      const m = pts.length;
      const T = pts.map((p, i) => pts[Math.min(m - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
      const profK = stations.map(q => [q[0], q[4], q[5], q[6]]);
      const g = sheet(radial, steps, (u, v, _i, j) => {
        const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const [rx0, rf0, rb0] = curve(profK, v);
        const rx = Math.max(.006, rx0);
        const rz = Math.max(.006, ca >= 0 ? rf0 : rb0);
        const dir = T[j];
        const sideV = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
        const fwdV = V(0, 0, 1).addScaledVector(dir, -dir.z);
        if (fwdV.lengthSq() < 1e-4) fwdV.set(0, 1, 0);
        fwdV.addScaledVector(sideV, -fwdV.dot(sideV)).normalize();
        // Мягкое анатомическое сужение задней грани пясти (сухожилие-сгибатель)
        const tendon = ca < 0 ? 1 - .08 * Math.pow(Math.abs(sa), 1.5) * smooth(.50, .75, v) * smooth(.92, .80, v) : 1;
        return pts[j].clone().addScaledVector(sideV, sa * rx * tendon).addScaledVector(fwdV, ca * rz);
      });
      const midRow = Math.floor(steps * .45) * (radial + 1);
      const pa = g.attributes.position, na = g.attributes.normal;
      const dv = V(pa.getX(midRow) - pts[Math.floor(steps * .45)].x, pa.getY(midRow) - pts[Math.floor(steps * .45)].y, pa.getZ(midRow) - pts[Math.floor(steps * .45)].z);
      if (dv.x * na.getX(midRow) + dv.y * na.getY(midRow) + dv.z * na.getZ(midRow) < 0) flipWinding(g);
      return seamSmooth(g, radial);
    };

    // Координаты перекладин полозьев: y_rail_top(z) = .068 + .20 * z^2, перекладина h=.020, верх перекладины y_top(z) = .084 + .20 * z^2
    const Z_FRONT = .425, Z_REAR = -.405;
    const Y_HOOF_F = .084 + .20 * Z_FRONT * Z_FRONT - .0004; // .119725
    const Y_HOOF_R = .084 + .20 * Z_REAR * Z_REAR - .0004;   // .116405

    const hoofContour = (a, v) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const bx = sa * (.0205 + .0016 * ca - .0010 * Math.cos(2 * a));
      const bz = .0020 + .0208 * ca + .0008 * Math.cos(2 * a);
      const h = .0290 + .0072 * ca;
      const edgeBevel = .975 + .028 * smooth(0, .08, v);
      const wallTaper = lerp(1.0, .75, Math.pow(v, .92)) * (1 + .022 * Math.sin(v * PI));
      const tuck = 1 - .05 * smooth(.88, 1, v);
      const sc = edgeBevel * wallTaper * tuck;
      return V(bx * sc, h * v, bz * sc - .0145 * v);
    };
    const sculptedHoof = () => {
      const seg = 30;
      const wall = seamSmooth(sheet(seg, 12, (u, v) => hoofContour((1 - u) * TAU, v), { uv: (u, v) => [u, v] }), seg);
      const sole = sheet(seg, 1, (u, v) => { const p = hoofContour(u * TAU, 0); return V(p.x * (1 - v), 0, p.z * (1 - v)); });
      const cap = sheet(seg, 1, (u, v) => { const p = hoofContour((1 - u) * TAU, 1); return V(p.x * (1 - v), lerp(p.y, .0290, v), lerp(p.z, -.0132, v)); }, { up: true });
      return [wall, sole, cap];
    };
    const coronetBand = () => {
      const seg = 30;
      return seamSmooth(sheet(seg, 8, (u, v) => {
        const a = (1 - u) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const p0 = hoofContour(a, lerp(.80, 1.0, v));
        const roll = -.0009 * (1 - smooth(0, .24, v)) + .0013 * Math.sin(v * PI) - .0004 * smooth(.72, 1, v);
        const lift = smooth(.18, 1, v);
        return V(p0.x + sa * roll, p0.y + .0056 * lift, p0.z + ca * roll - .0029 * lift);
      }), seg);
    };

    const coatParts = [body, neck, head];
    const coronets = [];
    for (const s of [-1, 1]) {
      // Передняя нога: плечо плавно влито внутрь груди по касательной → локоть → стройное предплечье → высокое запястье («колено») → длинная тонкая пясть → путо → наклонённая бабка → копыто
      coatParts.push(sculptedEquineLeg([
        [0.00, s * .036, .600, .142, .036, .048, .044],
        [0.14, s * .058, .512, .186, .043, .049, .046],
        [0.27, s * .071, .446, .208, .031, .036, .041], // аккуратный мускулистый локоть
        [0.42, s * .072, .386, .254, .022, .025, .026], // стройное предплечье
        [0.54, s * .072, .336, .292, .0195, .0225, .0245], // чёткое высокое лошадиное запястье («колено»)
        [0.68, s * .072, .264, .344, .0138, .0156, .0185], // длинная стройная пясть с сухожилием
        [0.80, s * .072, .200, .386, .0160, .0168, .0235], // выраженный путовый сустав
        [0.90, s * .072, .162, .410, .0136, .0142, .0148], // изящно наклонённая бабка
        [1.00, s * .072, .136, .422, .0146, .0160, .0154], // венчик точно в ось копыта
      ], 24, 56));

      // Задняя нога: округлое бедро плавно влито в круп по касательной → колено (stifle) → диагональная голень → ВЫСОКИЙ ЧЁТКИЙ скакательный сустав с изгибом назад → длинная стройная плюсна → путо → бабка вперёд → копыто!
      coatParts.push(sculptedEquineLeg([
        [0.00, s * .038, .616, -.158, .040, .052, .058], // бедро глубоко и касательно влито в круп
        [0.16, s * .062, .506, -.175, .043, .050, .050], // благородное точёное бедро и колено (stifle)
        [0.32, s * .072, .422, -.254, .027, .031, .036], // диагональная мускулистая голень
        [0.45, s * .072, .374, -.328, .0195, .022, .027], // впадина над ахилловым сухожилием
        [0.54, s * .072, .340, -.372, .0190, .0215, .0335], // НАСТОЯЩИЙ ВЫСОКИЙ скакательный сустав (вровень с запястьем!)
        [0.67, s * .072, .266, -.398, .0140, .0158, .0188], // длинная стройная плюсна
        [0.80, s * .072, .198, -.412, .0162, .0168, .0238], // путовый сустав
        [0.90, s * .072, .160, -.402, .0138, .0144, .0150], // наклонённая вперёд бабка
        [1.00, s * .072, .134, -.394, .0148, .0160, .0154], // венчик точно в ось копыта
      ], 24, 58));

      coronets.push(
        put(coronetBand(), [s * .072, Y_HOOF_F, Z_FRONT]),
        put(coronetBand(), [s * .072, Y_HOOF_R, Z_REAR + .012]),
      );
      // Изящные точёные ушки с мягкой выемкой
      const e = headAt(.055, s * .74, -.004);
      coatParts.push(put(lathe(
        [[.0082, 0], [.0128, .009], [.0154, .022], [.0140, .038], [.0092, .054], [.0035, .066], [.0005, .072]],
        22,
        { shape: (a, t) => 1 - .64 * Math.exp(-((Math.min(a, TAU - a)) ** 2) / .52) * smooth(.03, .22, t) },
      ), [e.x, e.y, e.z], [.06, s * .52, -s * .14], [1.14, .95, .94]));
    }
    kit.add('horseCoat', coatParts, ivory);
    kit.add('horseCoat', coronets, C('#e2dad0'));

    // Живые тёмные глаза, мягкие веки, деликатные внутренние тени ноздрей и линия губ
    kit.add('china', [-1, 1].map(s => { const p = headAt(.300, s * 1.15, -.0046); return ball(.0104, [p.x, p.y, p.z], 18); }), C('#1a110c'));
    kit.add('china', [-1, 1].map(s => { const p = headAt(.288, s * 1.09, .0042); return ball(.0016, [p.x, p.y, p.z], 8); }), C('#f6f0e6'));
    for (const s of [-1, 1]) {
      kit.add('horseCoat', [
        tube([[.352, 1.20], [.338, 1.02], [.304, .945], [.268, 1.00], [.248, 1.17]].map(([t, a]) => headAt(t, s * a, .0010)), t => .0034 * Math.sin(PI * (.10 + .80 * t)), 8, { steps: 20 }),
        tube([[.350, 1.22], [.325, 1.36], [.295, 1.38], [.262, 1.30], [.250, 1.18]].map(([t, a]) => headAt(t, s * a, .0002)), t => .0022 * Math.sin(PI * (.10 + .80 * t)), 8, { steps: 18 }),
      ], C('#d8d0c4'));
      // Внутренняя мягкая выемка ноздри и деликатная улыбка губ
      const np = headAt(.912, s * 1.05, -.0032);
      kit.add('paint', [
        put(new THREE.SphereGeometry(.0046, 10, 8), [np.x, np.y, np.z], [0, s * .4, 0], [.65, .95, 1.25]),
        tube([.80, .84, .88, .92, .955].map(t => headAt(t, s * (2.02 + (t - .9) * .48), .0002)), t => .0010 * (.4 + .6 * t), 5, { steps: 12 }),
      ], C('#4c3d38'));
    }

    // Резные деревянные копыта в благородном тёмно-роговом тоне: плоская подошва строго НА перекладинах!
    kit.add('horseHoof', [-1, 1].flatMap(s => [
      ...sculptedHoof().map(g => put(g, [s * .072, Y_HOOF_F, Z_FRONT])),
      ...sculptedHoof().map(g => put(g, [s * .072, Y_HOOF_R, Z_REAR + .012])),
    ]), C('#47413c'));

    // 4. СКУЛЬПТУРНАЯ МНОГОСЛОЙНАЯ ЛЬНЯНАЯ ГРИВА, ЧЁЛКА И ПЫШНЫЙ ЛЕТЯЩИЙ ХВОСТ (0 ряби, 0 проволочек, 0 лысин!)
    const sculptLock = (points, widthFn, thickFn, outVec, { steps = 18, radial = 10 } = {}) => {
      const pts = new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : V(...p)), false, 'centripetal').getPoints(steps);
      const m = pts.length;
      const T = pts.map((p, i) => pts[Math.min(m - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
      const outDir = outVec.clone().normalize();
      const g = sheet(radial, steps, (u, v, _i, j) => {
        const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const w = widthFn(v), th = thickFn(v);
        const dir = T[j];
        let N = outDir.clone().addScaledVector(dir, -outDir.dot(dir));
        if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(dir, -dir.x);
        N.normalize();
        const B = dir.clone().cross(N).normalize();
        // Мягкое объёмное линзовидное сечение пряди с деликатным скульптурным гребешком снаружи
        const ridge = ca > 0 ? 1 + .18 * Math.pow(ca, 2) : .62;
        return pts[j].clone().addScaledVector(B, sa * w).addScaledVector(N, ca * th * ridge);
      }, { uv: (u, v) => [u, v] });
      const midRow = Math.floor(steps * .45) * (radial + 1);
      const pa = g.attributes.position, na = g.attributes.normal;
      const dv = V(pa.getX(midRow) - pts[Math.floor(steps * .45)].x, pa.getY(midRow) - pts[Math.floor(steps * .45)].y, pa.getZ(midRow) - pts[Math.floor(steps * .45)].z);
      if (dv.x * na.getX(midRow) + dv.y * na.getY(midRow) + dv.z * na.getZ(midRow) < 0) flipWinding(g);
      return seamSmooth(g, radial);
    };

    const hairDeep = [], hairMain = [], hairLight = [];
    // 4a. Цельная пышная скульптурная основа-гребень вдоль всей шеи и между ушками (мягкая единая шапка гривы без «ёлочки» сверху!)
    hairDeep.push(
      sheet(24, 36, (u, v) => {
        const s = u * 2 - 1, a = s * 1.12, t = lerp(.05, 1.0, v);
        // Мягкий асимметричный гребень — чуть полнее и плавнее переваливается на правую сторону (+x), как живая расчёсанная грива!
        const shift = .14 * Math.sin(v * PI);
        const ss = clamp01((s - shift + 1) * .5) * 2 - 1;
        const arch = Math.pow(Math.max(0, Math.cos(ss * PI * .5)), .62);
        const taper = smooth(0, .14, v) * (1 - .14 * smooth(.90, 1.0, v));
        const wave = .0030 * Math.sin(v * 14 + s * 2.2) * arch + .0018 * Math.cos(v * 8 - s * 1.4) * arch;
        const off = lerp(-.0025, (.0240 + .0060 * Math.sin(v * PI)) * taper, arch) + wave;
        return neckAt(t, a, off);
      }, { uv: (u, v) => [u * 1.8, v] }),
      // Скульптурный затылочный хохолок между ушек, мягко переходящий в чёлку
      sheet(16, 16, (u, v) => {
        const s = u * 2 - 1, arch = Math.cos(s * PI * .5);
        const zz = lerp(.270, .330, v);
        const halfW = lerp(.023, .0145, smooth(.2, .85, v));
        const baseY = lerp(.940, .948, v) + .007 * Math.sin(v * PI);
        const lift = (.0185 * Math.pow(arch, .68) + .0022 * Math.sin(v * 10 + s * 2.5) * arch) * smooth(0, .15, v) * smooth(1, .78, v);
        return V(s * halfW, baseY + lift - .005 * (1 - arch), zz);
      }, { uv: (u, v) => [u, v], up: true }),
    );

    // 4b. Широкие мягко перекрывающиеся волнистые скульптурные пряди-локоны гривы (уходят корнями ВНУТРЬ гребня — 0 «рёбер» и 0 «ёлочки»!)
    for (let i = 0; i < 14; i++) {
      const f = i / 13, t = lerp(.09, .95, f);
      const len = lerp(.170, .112, f) * (1 + .09 * Math.sin(i * 2.3));
      // Корни глубоко и мягко утоплены в правый склон гребня, а волна плавно стекает вдоль шеи назад-вниз!
      const p0 = neckAt(t, .16 + .06 * Math.sin(i * 1.7), .010);
      const p1 = neckAt(Math.max(.02, t - .05), .62 + .08 * Math.sin(i * 1.3), .019);
      const p2 = neckAt(Math.max(.01, t - len * .58), 1.12 + .06 * Math.cos(i * 1.9), .017);
      const p3 = neckAt(Math.max(0, t - len * 1.15), 1.46 + .05 * Math.sin(i * 2.4), .012);
      p1.y -= len * .06;
      p2.y -= len * .28; p2.z -= .014 + .006 * Math.sin(i * 1.5); p2.x += .008;
      p3.y -= len * .66; p3.z -= .022 - .007 * Math.cos(i * 1.8); p3.x += .011;
      const wMax = lerp(.022, .016, f);
      const g = sculptLock(
        [p0, p1, p2, p3],
        q => wMax * Math.sin(Math.pow(q, .52) * PI * .92 + .18) * (1 - .78 * Math.pow(q, 2.2)),
        q => .0082 * (1 - .74 * Math.pow(q, 1.5)),
        V(.88, .32, .12),
        { steps: 18, radial: 10 },
      );
      (i % 3 === 0 ? hairLight : hairMain).push(g);
    }
    // Верхний мягкий переливчатый каскад прядей вдоль правого склона гребня (плавно обтекает шею, не топорщась в стороны от 1-го лица!)
    for (let i = 0; i < 9; i++) {
      const f = i / 8, t = lerp(.14, .90, f);
      const len = lerp(.135, .090, f);
      const p0 = neckAt(t, .22, .011);
      const p1 = neckAt(Math.max(.02, t - .05), .56, .018);
      const p2 = neckAt(Math.max(.01, t - len * .58), 1.02, .018);
      const p3 = neckAt(Math.max(0, t - len * 1.10), 1.38, .013);
      p2.y -= len * .24; p2.x += .008; p2.z -= .014;
      p3.y -= len * .56; p3.x += .010; p3.z -= .020;
      const g = sculptLock(
        [p0, p1, p2, p3],
        q => .0180 * Math.sin(Math.pow(q, .52) * PI * .92 + .18) * (1 - .80 * Math.pow(q, 2.1)),
        q => .0062 * (1 - .76 * Math.pow(q, 1.5)),
        V(.80, .48, .06),
        { steps: 16, radial: 10 },
      );
      hairLight.push(g);
    }
    // Нежные боковые пряди на левой стороне (-x), мягко прилегающие вниз по шее (без торчащих «крылышек» сверху!)
    for (let i = 0; i < 6; i++) {
      const f = i / 5, t = lerp(.16, .84, f);
      const len = lerp(.095, .064, f);
      const p0 = neckAt(t, -.28, .007);
      const p1 = neckAt(Math.max(.02, t - .05), -.66, .013);
      const p2 = neckAt(Math.max(.01, t - len * .58), -1.08, .012);
      const p3 = neckAt(Math.max(0, t - len * 1.08), -1.36, .009);
      p2.y -= len * .22; p2.x -= .004; p2.z -= .012;
      p3.y -= len * .50; p3.x -= .006; p3.z -= .016;
      const g = sculptLock(
        [p0, p1, p2, p3],
        q => .0155 * Math.sin(Math.pow(q, .52) * PI * .92 + .18) * (1 - .82 * Math.pow(q, 2.1)),
        q => .0054 * (1 - .76 * Math.pow(q, 1.5)),
        V(-.88, .32, .08),
        { steps: 14, radial: 10 },
      );
      (i % 2 === 0 ? hairMain : hairLight).push(g);
    }
    // 4c. Нежная объёмная чёлка между ушками на лоб (5 мягких скульптурных прядей — без щелей и проволоки!)
    for (let i = 0; i < 5; i++) {
      const f = lerp(-.24, .28, i / 4);
      const a0 = V(f * .016, .948, .292);
      const a1 = headAt(.065, f * .38, .014);
      const a2 = headAt(.175, f * .70 + .06, .011);
      const a3 = headAt(.295 + (i % 2) * .045, f * .94 + .10, .005);
      const g = sculptLock(
        [a0, a1, a2, a3],
        q => .0105 * (1 - .78 * Math.pow(q, 1.8)),
        q => .0050 * (1 - .75 * Math.pow(q, 1.5)),
        V(f * .35, .75, .60),
        { steps: 12, radial: 8 },
      );
      (i % 2 === 0 ? hairLight : hairMain).push(g);
    }

    // 4d. ПЫШНЫЙ, ПОЛНЫЙ, СКУЛЬПТУРНО-ЛЕТЯЩИЙ ХВОСТ (репица плавно уходит внутрь крупа без зазора + 12 широких волнистых локонов!)
    hairDeep.push(sculptedEquineLeg([
      [0.00, 0, .636, -.222, .022, .024, .024],
      [0.14, 0, .640, -.284, .026, .028, .030],
      [0.32, 0, .592, -.342, .036, .037, .041],
      [0.54, 0, .498, -.378, .041, .041, .045],
      [0.74, 0, .392, -.392, .034, .033, .037],
      [0.90, 0, .306, -.384, .019, .019, .021],
      [1.00, 0, .252, -.374, .006, .006, .007],
    ], 22, 34));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + .26, sx = Math.sin(a), cz = Math.cos(a);
      const sway = .010 * Math.sin(i * 1.9);
      const pts = [
        V(sx * .012, .638 + cz * .010, -.238),
        V(sx * .025, .624 + cz * .018, -.312 - cz * .010),
        V(sx * .040 + sway * .5, .512 + cz * .017, -.368 - cz * .022),
        V(sx * .042 + sway, .388 + cz * .014, -.390 - cz * .024),
        V(sx * .024 + sway * 1.1, .282 - (i % 3) * .012, -.378 - cz * .014),
      ];
      const g = sculptLock(
        pts,
        q => .0195 * Math.sin(Math.pow(q, .52) * PI * .90 + .22) * (1 - .78 * Math.pow(q, 2.2)),
        q => .0088 * (1 - .72 * Math.pow(q, 1.5)),
        V(sx, .18, cz - .45),
        { steps: 18, radial: 10 },
      );
      (i % 3 === 0 ? hairLight : hairMain).push(g);
    }
    kit.add('horseHair', hairDeep, C('#d9ceb6'));
    kit.add('horseHair', hairMain, C('#e6dcc6'));
    kit.add('horseHair', hairLight, C('#f1e9d7'));

    // 5. НАТУРАЛЬНАЯ ДРАПИРОВАННАЯ БАРХАТНО-СУКОННАЯ ПОПОНА С ЗАКРУГЛЁННЫМИ УГЛАМИ, ЗОЛОТЫМ ГАЛУНОМ И СТЁГАНОЕ СЕДЛО!
    // Параметризация попоны: закруглённые нижние углы, мягкая толщина ткани 4.5 мм и естественный гравитационный свес вдоль боков
    const blanketPt = (u, v, thickOff = 0) => {
      // u ∈ [-1, 1] поперёк спины (a = u * 1.98), v ∈ [-1, 1] вдоль спины (t = 0.495 + v * 0.225)
      const au = Math.abs(u), av = Math.abs(v);
      // Закруглённые нижние углы попоны (мягкий антикварный овал углов)
      const cR = .30;
      const du = Math.max(0, au - (1 - cR)), dv = Math.max(0, av - (1 - cR));
      const cornerCut = Math.max(0, Math.hypot(du, dv) - cR);
      const shrink = 1 - Math.min(.22, cornerCut * .72);
      const uu = u * shrink, vv = v * shrink;
      const t = .495 + vv * .225;
      const a = uu * 1.98;
      const p0 = bodyAt(t, a, .006 + thickOff);
      // Естественный гравитационный свес нижней части попоны (ткань мягко отвесно ниспадает с деликатными живыми складками!)
      const hang = smooth(.62, 1.0, Math.abs(uu));
      const fold = (.0042 * Math.sin(vv * 11. + Math.sign(uu) * 1.3) + .0024 * Math.cos(vv * 19.)) * hang;
      p0.x += Math.sign(uu) * (.011 * hang * hang + fold);
      p0.y -= .008 * hang * hang;
      return p0;
    };
    // Верхний и нижний слои попоны + замкнутая кайма по периметру (настоящая осязаемая толщина сукна!)
    const blkNu = 34, blkNv = 26;
    const blkOut = sheet(blkNu, blkNv, (u, v) => blanketPt(u * 2 - 1, v * 2 - 1, .0045), { uv: (u, v) => [u * 2.2, v * 1.8], up: true });
    const blkIn = flipWinding(sheet(blkNu, blkNv, (u, v) => blanketPt(u * 2 - 1, v * 2 - 1, 0), { uv: (u, v) => [u * 2.2, v * 1.8], up: true }));
    const blkEdges = [];
    for (const edge of [
      t => [lerp(-1, 1, t), -1], t => [1, lerp(-1, 1, t)], t => [lerp(1, -1, t), 1], t => [-1, lerp(1, -1, t)],
    ]) {
      blkEdges.push(sheet(28, 1, (u, v) => { const [eu, ev] = edge(u); return blanketPt(eu, ev, v * .0045); }));
    }
    kit.add('saddleVelvet', [blkOut, blkIn, ...blkEdges], velvetCol);

    // Золотистая кайма-галун по всему закруглённому периметру попоны + тонкий внутренний золотой кант и кисточки по углам
    const borderLoop = (inset, rTube, lift = .0056) => {
      const pts = [];
      const perim = (t) => {
        const seg = t * 4;
        if (seg < 1) return [lerp(-inset, inset, seg), -inset];
        if (seg < 2) return [inset, lerp(-inset, inset, seg - 1)];
        if (seg < 3) return [lerp(inset, -inset, seg - 2), inset];
        return [-inset, lerp(inset, -inset, seg - 3)];
      };
      for (let i = 0; i < 96; i++) {
        const [eu, ev] = perim(i / 96);
        pts.push(blanketPt(eu, ev, lift));
      }
      return tube(pts, rTube, 6, { closed: true, uvScale: [1, 10] });
    };
    const tassels = [];
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const tp = blanketPt(su * .97, sv * .97, .0055);
      tassels.push(put(lathe([[.002, 0], [.0055, -.005], [.003, -.010], [.007, -.024], [.004, -.027], [0, -.027]], 10), [tp.x, tp.y, tp.z], [0, 0, su * .08]));
    }
    kit.add('saddleTrim', [borderLoop(.965, .0038, .0058), borderLoop(.885, .0018, .0054), ...tassels], goldTrim);

    // Стёганое объёмное кожаное седло с передней и задней луками, крыльями, латунными гвоздиками и аккуратными путлищами
    const saddleGeo = sheet(26, 20, (u, v) => {
      const su = u * 2 - 1, sv = v * 2 - 1;
      const t = lerp(.36, .64, v);
      const a = su * 1.44;
      const p = bodyAt(t, a, .0165);
      // Глубокая удобная посадка с приподнятыми передней (v→1) и задней (v→0) луками
      const seatCenter = smooth(1.05, .28, Math.abs(a));
      const cantle = .028 * Math.pow(Math.max(0, -sv), 2.4) * seatCenter;
      const pommel = .023 * Math.pow(Math.max(0, sv), 2.4) * seatCenter;
      const pad = .0075 * Math.sin(u * PI) * Math.sin(v * PI);
      // Закруглённые нижние крылья седла
      const flapRound = 1 - .12 * Math.pow(Math.max(0, Math.abs(su) - .65) * Math.abs(sv), 1.4);
      p.y += cantle + pommel + pad;
      p.z = lerp(p.z, bodyAt(.50, a, .0165).z, 1 - flapRound);
      return p;
    }, { uv: (u, v) => [u, v], up: true });
    // Толстый окантованный край седла (рант)
    const saddleWelt = [];
    for (let i = 0; i < 56; i++) {
      const ang0 = (i / 56) * TAU;
      const su = Math.cos(ang0), sv = Math.sin(ang0);
      const t = .50 + sv * .14, a = su * 1.44;
      const p = bodyAt(t, a, .0165);
      const seatCenter = smooth(1.05, .28, Math.abs(a));
      p.y += .028 * Math.pow(Math.max(0, -sv), 2.4) * seatCenter + .023 * Math.pow(Math.max(0, sv), 2.4) * seatCenter;
      saddleWelt.push(p);
    }
    kit.add('saddleLeather', [saddleGeo, tube(saddleWelt, .0048, 6, { closed: true })], leatherCol);

    // Латунные обойные гвоздики вдоль задней луки и крыльев седла
    const saddleStuds = [];
    for (let i = -5; i <= 5; i++) {
      const a = (i / 5) * .88;
      const p = bodyAt(.375, a, .0185);
      p.y += .026 * smooth(1.05, .28, Math.abs(a));
      saddleStuds.push(ball(.0034, [p.x, p.y, p.z], 7));
    }

    // Кожаная подпруга, аккуратные путлища, уздечка с мягкими линиями и поводья
    const girthPts = [...Array(29)].map((_, i) => {
      const a = (i / 28) * TAU;
      return bodyAt(.58, a, .0135);
    });
    kit.add('hide', [
      tube(girthPts, .0058, 7, { closed: true }),
      // Путлища выходят из-под крыльев седла и естественно ложатся вдоль бархатной попоны (аккуратная длина стремян!)
      ...[-1, 1].map(s => {
        const pTop = blanketPt(s * .55, .04, .009);
        const pMid = blanketPt(s * .88, .04, .008);
        const pBot = V(pMid.x * .97, .412, pMid.z);
        return tube([pTop, pMid, pBot], .0036, 6, { steps: 10 });
      }),
      // Уздечка: налобник, капсюль, нащёчные ремни, подбородный ремень и мягко лежащие на шее поводья
      ...[[.66, .0020], [.105, .0022]].map(([t0, o]) => tube([...Array(29)].map((_, i) => {
        const a = (i / 28) * TAU - PI;
        return headAt(t0 + (t0 < .3 ? .058 * smooth(.6, 2.6, Math.abs(a)) : .018 * Math.cos(a)), a, o);
      }), .0034, 6, { closed: true })),
      ...[-1, 1].map(s => tube([[.80, 1.72], [.66, 1.54], [.48, 1.50], [.30, 1.54], [.13, 1.40]].map(([t, a]) => headAt(t, s * a, .0020)), .0030, 6, { steps: 24 })),
      // Поводья чисто огибают скульптурную гриву поверх прядей (с правым запасом под пышную гриву!)
      tube([
        headAt(.80, 1.72, .003),
        neckAt(.64, 1.44, .027),
        neckAt(.38, 1.24, .029),
        neckAt(.20, .54, .031),
        neckAt(.16, 0, .030),
        neckAt(.20, -.52, .024),
        neckAt(.38, -1.18, .019),
        neckAt(.64, -1.38, .016),
        headAt(.80, -1.72, .003),
      ], .0032, 6, { steps: 56 }),
    ], tackCol);

    // Латунная фурнитура: гвоздики седла, пряжки подпруги, бляшки-розетки уздечки, трензельные кольца и стремена
    const stirrupMetals = [];
    for (const s of [-1, 1]) {
      const pMid = blanketPt(s * .88, .04, .008);
      const sx = pMid.x * .97, sz = pMid.z;
      stirrupMetals.push(
        put(new THREE.TorusGeometry(.021, .0028, 7, 20, PI), [sx, .392, sz], [0, PI / 2, 0]),
        bar(.009, .0045, .042, [sx, .390, sz], [0, 0, 0], .0015),
      );
      const bitP = headAt(.80, s * 1.72, .004);
      const browP = headAt(.145, s * 1.38, .0045);
      const buckP = bodyAt(.58, s * 1.78, .016);
      stirrupMetals.push(
        put(new THREE.TorusGeometry(.011, .0022, 8, 20), [bitP.x, bitP.y - .004, bitP.z], [0, PI / 2, 0]),
        ball(.0055, [browP.x, browP.y, browP.z], 8),
        bar(.005, .016, .014, [buckP.x, buckP.y, buckP.z], [0, 0, 0], .001),
      );
    }
    kit.add('metal', [...saddleStuds, ...stirrupMetals], BRASS);

    // 6. Полозья качалки в благородном усадебном зелёно-сером окрасе (строго сохраняют нижнюю параболу y_bot(z) = .012 + .20 * z^2!)
    const rail = [];
    const railH = zPos => .056 + .012 * Math.pow(Math.max(0, (Math.abs(zPos) - .46) / .10), 2);
    for (const s of [-1, 1]) {
      rail.push(
        sheet(1, 40, (u, v) => { const zz = (v - .5) * 1.12, y = .012 + zz * zz * .20; return V(s * .118 + (u - .5) * .034, y + railH(zz), zz); }, { up: true }),
        sheet(1, 40, (u, v) => { const zz = (v - .5) * 1.12, y = .012 + zz * zz * .20; return V(s * .118 + .017, y + u * railH(zz), zz); }),
        sheet(1, 40, (u, v) => { const zz = (.5 - v) * 1.12, y = .012 + zz * zz * .20; return V(s * .118 - .017, y + u * railH(zz), zz); }),
        sheet(1, 40, (u, v) => { const zz = (.5 - v) * 1.12, y = .012 + zz * zz * .20; return V(s * .118 + (u - .5) * .034, y, zz); }),
        // Закрытые профилированные торцы на концах полозьев
        put(plane(.034, railH(.56), s * .118, .012 + .56 * .56 * .20 + railH(.56) * .5, .56, false), [0, 0, 0]),
        put(plane(.034, railH(.56), -s * .118, .012 + .56 * .56 * .20 + railH(.56) * .5, .56, false), [0, 0, 0], [0, PI, 0]),
      );
    }
    for (const zz of [Z_REAR, -.13, .15, Z_FRONT]) {
      rail.push(bar(.276, .020, .064, [0, .074 + zz * zz * .20, zz], [0, 0, 0], .005));
    }
    kit.add('rockerWood', rail, C('#5b7466'));
  });
}

/** Настоящая мягкая пуховая подушка: естественная просадка вниз под собственным весом, мягкие «ушки» по углам, простроченный кант и воздушное кружево. */
function plushPillow(kit, p, rot, { rx = .27, rz = .195, h = .074, tone = '#f2ede1', frill = true, seed = 0 } = {}) {
  kit.tilt(p, rot, () => {
    const col = C(tone);
    // Пышная мягкая пуховая подушка: естественные угловые «ушки», мягкая полнота в нижней половине (гравитация пуха),
    // тонкая складка-сборка у шва и плавная живая ложбинка посередине
    const cornerShape = a => {
      const base = squircle(3.0, rx, rz)(a);
      // 4 мягких слегка вытянутых уголка («ушки» настоящей пуховой наволочки)
      const diag = Math.pow(Math.abs(Math.sin(2 * a)), 3.2);
      return base * (1 + .055 * diag);
    };
    const puff = (u, v, top) => {
      const a = u * TAU, q = v, s = cornerShape(a);
      const px = Math.sin(a) * s * q, pz = Math.cos(a) * s * q;
      // Естественный купол: пышный в объёме, мягко сходящийся в тонкий прошитый шов на краю q = 1
      const dome = Math.pow(Math.max(0, 1 - Math.pow(q, 2.25)), .62);
      // Пух чуть оседает к нижнему краю (+z в локальных координатах наклонённой подушки)
      const slump = 1 + .14 * Math.cos(a) * q * (1 - q * .5);
      // Мягкая естественная вмятинка от головы и едва заметные радиальные складочки к уголкам
      const dimple = 1 - (top ? .11 : .04) * Math.exp(-q * q * 6.5);
      const crease = .0038 * Math.sin(a * 4 + seed) * Math.sin(q * PI) * (top ? 1 : .5);
      const yy = (top ? 1 : -1) * h * dome * slump * dimple + crease;
      return V(px, yy, pz);
    };
    kit.add('cloth', [
      sheet(48, 16, (u, v) => puff(u, v, true), { uv: (u, v) => [u * 2, v * 1.4], up: true }),
      sheet(48, 12, (u, v) => puff(u, v, false), { uv: (u, v) => [u * 2, v * 1.4] }),
    ], col);
    // Тонкий аккуратный прошитый кант по шву наволочки
    const pipePts = [...Array(49)].map((_, i) => {
      const a = i / 48 * TAU, s = cornerShape(a);
      return [Math.sin(a) * s, 0, Math.cos(a) * s];
    });
    kit.add('cloth', tube(pipePts, .0042, 6, { closed: true }), C('#ebe4d4'));
    if (frill) {
      // Воздушная ажурная кружевная оборка (настоящие резные фестоны и прошва из laceEdge: v=1 шов, v=0 кружевной край)
      const ruffle = sheet(76, 5, (u, v) => {
        const a = u * TAU, s = cornerShape(a);
        const w = v * .048;
        const wave = .0065 * Math.sin(a * 24 + seed) * v + .0030 * Math.cos(a * 11) * v;
        return V(Math.sin(a) * (s + w), wave - .002 * v, Math.cos(a) * (s + w));
      }, { uv: (u, v) => [u * 4.5, 1 - v], up: true });
      kit.add('pillowLace', ruffle);
    }
  });
}

/** Антикварная бисквитная фарфоровая кукла в нежно-розовом платьице, передничке и чепчике:
 * небрежно полулёжа-на-спине/боку поверх пухового одеяла (подальше от подушек, расслабленные ручки и ножки, мягкие складки платья!). */
function bisqueDoll(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const skin = C('#f1dfd0'), dress = C('#c88e90'), apron = C('#f5f0e5'), hair = C('#7c502d'), shoe = C('#3a251c'), blush = C('#dfa8a2');
    // Локальная система куклы: лежит вдоль оси Z (голова к -z, ножки к +z), спина к -y (прижата к одеялу), лицо/животик к +y!
    // Мягко распластанное на складках одеяла платьице (приплюснуто снизу по -y, чтобы 0 мм проваливалось в одеяло!)
    const skirtGeo = sheet(32, 18, (u, v) => {
      const a = u * TAU, sa = Math.sin(a), ca = Math.cos(a);
      // v = 0 — плечи/лиф (z = -.085), v = 0.35 — талия (z = -.025), v = 1.0 — подол юбки (z = +.108)
      const zz = lerp(-.086, .112, v);
      const rx = v < .34 ? lerp(.026, .036, Math.sin((v / .34) * PI)) : lerp(.032, .096, Math.pow((v - .34) / .66, .75));
      const ryTop = v < .34 ? lerp(.022, .028, Math.sin((v / .34) * PI)) : lerp(.026, .052, Math.pow((v - .34) / .66, .82));
      const ryBot = v < .34 ? .015 : lerp(.016, .012, (v - .34) / .66);
      const pleat = 1 + .10 * smooth(.32, 1.0, v) * Math.cos(a * 7 + .4);
      const x = sa * rx * pleat;
      const y = (ca >= 0 ? ca * ryTop * pleat : ca * ryBot) + .020;
      return V(x, y, zz);
    });
    // Белый кружевной передничек лежит мягко сверху поверх платья (чистый +4 мм запас над складками!)
    const apronGeo = sheet(22, 12, (u, v) => {
      const a = lerp(-PI * .42, PI * .42, u), sa = Math.sin(a), ca = Math.cos(a);
      const zz = lerp(-.024, .098, v);
      const rx = lerp(.036, .096, Math.pow(v, .78)) + .004;
      const ryTop = lerp(.030, .056, Math.pow(v, .82)) + .004;
      const pleat = 1 + .09 * v * Math.cos(a * 7 + .4);
      return V(sa * rx * pleat, ca * ryTop * pleat + .021, zz);
    }, { up: true });

    kit.add('cloth', [
      skirtGeo,
      // Пышные рукава-фонарики у плеч
      put(new THREE.SphereGeometry(.021, 12, 10), [-.040, .028, -.066], [0, 0, 0], [1.08, .85, 1.05]),
      put(new THREE.SphereGeometry(.021, 12, 10), [.040, .026, -.062], [0, 0, 0], [1.08, .85, 1.05]),
      // Розовый чепчик-капор, мягко сидящий на слегка повёрнутой головке
      put(new THREE.SphereGeometry(.041, 16, 12, 0, TAU, 0, PI * .60), [-.008, .036, -.136], [-PI * .52, -.28, .12]),
    ], dress);
    kit.add('cloth', [
      apronGeo,
      // Кружевной воротничок, нижняя белая оборка-подъюбник у подола и белая оборка чепчика
      put(new THREE.TorusGeometry(.027, .0075, 6, 18), [-.002, .026, -.088], [.12, 0, 0]),
      put(new THREE.TorusGeometry(.040, .0065, 6, 20), [-.005, .042, -.124], [-.18, -.28, .10]),
      sheet(24, 4, (u, v) => {
        const a = u * TAU, sa = Math.sin(a), ca = Math.cos(a);
        const pleat = 1 + .14 * Math.cos(a * 11);
        return V(sa * (.090 + v * .014) * pleat, (ca >= 0 ? ca * (.048 + v * .006) : ca * .010) + .020, .106 + v * .016);
      }, { up: true }),
    ], apron);

    // Фарфоровая головка (слегка повёрнута к комнате!), расслабленные асимметричные ручки и естественно раскинутые ножки ПОВЕРХ одеяла
    kit.add('china', [
      ball(.036, [-.006, .038, -.128], 18),
      // Левая ручка свободно отведена на одеяло, чуть согнута в локте
      tube([[-.044, .028, -.064], [-.084, .020, -.036], [-.108, .017, .012]], .0088, 8, { steps: 10 }),
      ball(.010, [-.110, .017, .016], 8),
      // Правая ручка небрежно лежит согнутой ближе к животику/пояску
      tube([[.044, .028, -.058], [.074, .034, -.016], [.046, .052, .026]], .0088, 8, { steps: 10 }),
      ball(.010, [.043, .053, .029], 8),
      // Левая ножка свободно вытянута по диагонали прямо по верху одеяла
      tube([[-.026, .024, .078], [-.044, .025, .148], [-.064, .022, .210]], .0112, 8, { steps: 10 }),
      // Правая ножка расслабленно слегка присогнута в колене вверх и лежит поверх одеяла (0 утопления!)
      tube([[.026, .026, .076], [.054, .042, .138], [.042, .026, .196]], .0112, 8, { steps: 10 }),
    ], skin);
    // Каштановые локоны, рассыпанные у щёчек на одеяле
    kit.add('cloth', [
      ball(.014, [-.038, .032, -.122], 8), ball(.013, [-.044, .024, -.104], 8), ball(.012, [-.040, .018, -.088], 8),
      ball(.014, [.026, .036, -.126], 8), ball(.013, [.034, .026, -.110], 8), ball(.012, [.032, .020, -.092], 8),
    ], hair);
    // Глазёнки и нежный румянец на щёчках
    kit.add('china', [ball(.0038, [-.020, .070, -.124], 8), ball(.0038, [.004, .071, -.130], 8)], C('#2c3c4e'));
    kit.add('china', [ball(.0052, [-.024, .064, -.112], 8), ball(.0052, [.008, .066, -.118], 8)], blush);
    // Аккуратные тёмные кожаные башмачки, спокойно лежащие ПОВЕРХ одеяла
    kit.add('hide', [
      put(new THREE.SphereGeometry(.015, 10, 8), [-.068, .024, .220], [.22, -.35, -.18], [.9, 1.35, .80]),
      put(new THREE.SphereGeometry(.015, 10, 8), [.044, .028, .206], [.15, .42, .24], [.9, 1.35, .80]),
    ], shoe);
  });
}

/** Уютная белая железная детская кровать: объёмное пуховое одеяло с чистым боковым свесом (рама и матрас нигде не проступают!),
 * две пышные подушки с оборкой, кружевной подзор и небрежно лежащая на одеяле фарфоровая кукла. */
function bed(kit, x, z, ry, part = null) {
  occupy(x, z, .92, 1.76, { ry, y0: .24, y1: .62 });
  const w = .88, L = 1.72, W = C('#e4e0d4');
  const DOLL_X = -.06, DOLL_Z = .15;
  const Z_DUV0 = -L / 2 + .62, Z_DUV1 = L / 2 - .015;
  // Единая функция высоты верха пухового одеяла — и одеяло, и плед, и лежащая кукла опираются на неё точно до миллиметра!
  const duvetTopY = (px, pz) => {
    const v = clamp01((pz - Z_DUV0) / (Z_DUV1 - Z_DUV0));
    const sx = clamp01(Math.abs(px) / .435);
    const endEnv = Math.sin(v * PI * .86 + .18);
    const puff = .086 * (1 - .38 * Math.pow(sx, 2.6)) * endEnv;
    const tuft = .008 * Math.sin((px / .435 + 1) * 6 * PI) * Math.sin(v * 11 * PI) * (1 - .35 * sx);
    const billow = .011 * Math.sin(v * 6.0 + .4) * Math.cos(sx * 2.0);
    // Уютная естественная вмятинка в пухе под телом куклы
    const ddx = (px - DOLL_X) / .13, ddz = (pz - DOLL_Z) / .19;
    const dent = -.010 * Math.exp(-(ddx * ddx + ddz * ddz));
    const footTuck = -.046 * smooth(.90, 1.0, v);
    return .528 + puff + tuft + billow + dent + footTuck;
  };
  const runPart = (name, fn) => (part ? part(name, fn) : fn(kit));

  runPart('Bed', k => k.at([x, 0, z], ry, () => {
    const t = [];
    const end = (zz, h) => {
      for (const s of [-1, 1]) t.push(tube([[s * w / 2, 0, zz], [s * w / 2, h, zz]], .015, 12));
      t.push(
        tube([[-w / 2, h - .02, zz], [-w * .32, h + .060, zz], [0, h + .125, zz], [w * .32, h + .060, zz], [w / 2, h - .02, zz]], .011, 10, { steps: 34 }),
        tube([[-w / 2, .35, zz], [w / 2, .35, zz]], .0095, 8),
        tube([[-w / 2, h - .17, zz], [w / 2, h - .17, zz]], .008, 8),
      );
      for (let i = 1; i < 8; i++) {
        const px = -w / 2 + i * w / 8, top = h - .02 + .132 * Math.sin(i / 8 * PI);
        t.push(tube([[px, .35, zz], [px, top, zz]], .0058, 7));
      }
      for (const s of [-1, 1]) t.push(put(new THREE.TorusGeometry(.056, .0055, 6, 22), [s * .155, h - .082, zz]));
      t.push(put(new THREE.TorusGeometry(.040, .0052, 6, 18), [0, h - .062, zz]));
      k.add('metal', [-1, 1].map(s => put(lathe([[.009, 0], [.019, .008], [.015, .018], [.026, .038], [.020, .060], [0, .068]], 16), [s * w / 2, h - .004, zz])), BRASS);
    };
    end(-L / 2, 1.06); // изголовье
    end(L / 2, .76);   // изножье
    // Боковые эмалевые царги аккуратно утоплены внутрь под матрас и подзор (x = ±0.414, внешняя грань ±0.425 — 0 проступания!)
    for (const s of [-1, 1]) t.push(bar(.022, .044, L - .02, [s * (w / 2 - .026), .335, 0], [0, 0, 0], .004));
    k.add('enamel', t, W);

    // 1. Высокий мягкий пружинный тюфяк + белая простыня (аккуратно внутри границ одеяла и изножья — 0 проступания углов!)
    k.add('cloth', bar(w - .06, .165, L - .10, [0, .432, 0], [0, 0, 0], .050), C('#f0ebe0'));
    // 2. Ажурный кружевной подзор со складками строго снаружи рамы (x = ±(.458 ± .012) > .425 — рама никогда не режет подзор!)
    const drop = .33, skirt = sheet(44, 36, (u, v) => {
      const X = w / 2 + .008, s = (u - .5) * (w + drop * 2 + .02), a = Math.abs(s) - X, sg = Math.sign(s);
      const zz = lerp(-L / 2 + .04, L / 2 - .04, v);
      const pleat = Math.sin(v * 38 + sg * 1.4) * .010 + Math.sin(v * 16 + .6) * .006;
      return a < 0 ? V(s, .512 - .008 * Math.pow(Math.abs(s) / X, 6), zz)
        : V(sg * (X + .012 + pleat * Math.min(1, a * 7)), .500 - a + .005 * Math.sin(v * 25) * (a / drop), zz);
    }, { uv: (u, v) => [u, v], up: true });
    k.add('weave', onSheet(skirt, CLOTH_AT.spread));

    // 3. По-настоящему пышное пуховое одеяло со скруглёнными пухлыми плечами (x до ±0.502..0.516, свес до y = 0.272 — ни матрас, ни рама, ни подзор не проступают!)
    const duvetPt = (s, zz, radExtra = 0, dropY = .254) => {
      const au = Math.abs(s), sg = Math.sign(s);
      const v = clamp01((zz - Z_DUV0) / (Z_DUV1 - Z_DUV0));
      if (au <= .72) {
        const px = (s / .72) * .435;
        return V(px, duvetTopY(px, zz) + radExtra, zz);
      }
      const yTopEdge = duvetTopY(sg * .435, zz) + radExtra;
      const yShldr = .524;
      const xOut = w / 2 + .058 + radExtra; // .498 + radExtra (> .470 подзора и > .425 рамы!)
      if (au <= .86) {
        const th = ((au - .72) / .14) * (PI * .5);
        return V(sg * (.435 + (xOut - .435) * Math.sin(th)), yShldr + (yTopEdge - yShldr) * Math.cos(th), zz);
      }
      const td = (au - .86) / .14;
      const waveX = (.008 * td + .008 * Math.sin(v * 15 + sg) * td);
      const waveY = .006 * Math.sin(v * 18 + sg) * td;
      return V(sg * (xOut + waveX), yShldr - td * dropY + waveY, zz);
    };
    const duvet = sheet(52, 42, (u, v) => duvetPt(u * 2 - 1, lerp(Z_DUV0, Z_DUV1, v), 0, .254), { uv: (u, v) => [u * 1.4, v * 1.8], up: true });
    k.add('cloth', duvet, C('#f3eee3'));

    // Мягкий белоснежный отворот простыни у верхнего края одеяла (с тем же плавным пухлым плечом!)
    const turndown = sheet(44, 14, (u, v) => {
      const s = u * 2 - 1;
      const zz = lerp(Z_DUV0 - .03, Z_DUV0 + .15, v) + .014 * Math.sin(s * 2.5) * v;
      const p = duvetPt(s, Math.max(Z_DUV0, zz), .007 + .009 * Math.sin(v * PI), .190);
      p.z = zz;
      return p;
    }, { up: true });
    k.add('cloth', turndown, C('#f8f5ec'));

    // 4. Небрежно и мягко накинутый лоскутный плед в ногах кровати (плавно повторяет контур пухового одеяла поверх него — без «палатки» и без прорезания!)
    const throwFold = sheet(48, 22, (u, v) => {
      const s = u * 2 - 1;
      const zz = lerp(.44, .76, v) + .018 * Math.sin(s * 3.0 + .5);
      const p = duvetPt(s, zz, .016, .268);
      const au = Math.abs(s);
      if (au < .74) p.y += .008 * Math.sin(v * PI) + .006 * Math.sin(v * 10 + s * 3.5);
      else p.x += Math.sign(s) * .005 * Math.sin(v * 12);
      return p;
    }, { uv: (u, v) => [u, v * .55], up: true });
    k.add('weave', onSheet(throwFold, CLOTH_AT.quilt));
  }));

  // 5. Две мягкие скульптурные пуховые подушки в изголовье
  runPart('Pillows', k => k.at([x, 0, z], ry, () => {
    plushPillow(k, [0, .692, -L / 2 + .18], [.80, .01, 0], { rx: .305, rz: .192, h: .076, tone: '#f7f2e8', frill: true, seed: .4 });
    plushPillow(k, [.17, .638, -L / 2 + .39], [.54, -.24, .03], { rx: .172, rz: .124, h: .062, tone: '#cdd7db', frill: true, seed: 2.1 });
  }));

  // 6. Бисквитная кукла лежит естественно и небрежно полулёжа на пуховом одеяле подальше от подушек!
  runPart('Bisque_Doll', k => k.at([x, 0, z], ry, () => {
    bisqueDoll(k, [DOLL_X, duvetTopY(DOLL_X, DOLL_Z) + .005, DOLL_Z], [.03, .44, -.16]);
  }));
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

/** Живая лошадка-качалка: математически точное качение параболических полозьев по полу БЕЗ проскальзывания и БЕЗ единого миллиметра провала в пол! */
export function rockingHorseLive(R, { onCreak, materials = null } = {}) {
  const k = new Kit();
  rockingHorse(k, 0, 0, 0);
  const horseMats = materials ?? new Proxy(horseCoatMaterials(), { get: (t, key) => t[key] ?? R[key] });
  const g = k.build('лошадка', horseMats);
  const root = new THREE.Group(); root.name = 'лошадка-качалка';
  root.position.set(...HORSE_AT); root.rotation.y = HORSE_RY;
  const pivot = new THREE.Group(); pivot.add(g); root.add(pivot);
  // Геометрия нижней дуги полозьев: y_bot(z) = y0 + K * z^2 (y0 = .012, K = .20, z ∈ [-.56, .56], внешняя кромка полоза |x| = .135)
  const y0 = .012, K = .20, floorY = .0015, HALF_W = .135, MAX_A = .195, MAX_STEER = .35, MAX_SIDE = .032;
  const applyPose = (th, phi, sy) => {
    const c = Math.cos(th), s = Math.sin(th), cp = Math.cos(phi), sp = Math.sin(phi);
    // Аналитический минимум высоты по всей ширине полозьев x ∈ [-.135, +.135] и длине z ∈ [-.56, +.56] при повороте XYZ(th, 0, phi)
    const zStar = Math.max(-.56, Math.min(.56, Math.tan(th) / (2 * K * cp)));
    const yBot = y0 + K * zStar * zStar;
    const yMin = -HALF_W * Math.abs(sp) * c + yBot * cp * c - zStar * s;
    const zRot = yBot * cp * s + zStar * c;
    root.rotation.y = HORSE_RY + sy;
    pivot.rotation.set(th, 0, phi);
    pivot.position.y = floorY - yMin; // нижняя кромка полозьев ВСЕГДА строго на y = floorY (0.000 мм провала при любом крене и развороте!)
    pivot.position.z = zStar - zRot;  // честное качение без скольжения
  };
  let angle = 0, vel = 0, lean = 0, steerYaw = 0, steerVel = 0, leanSide = 0, leanSideVel = 0;
  let lastSign = 0, steerCreakAcc = 0, steerCreakCD = 0, steppedThisFrame = false;
  const _eyeW = V(), _lookW = V();
  applyPose(0, 0, 0);
  const stepPhysics = (dt, steerInput = 0) => {
    const step = Math.min(dt, .04);
    if (steerCreakCD > 0) steerCreakCD = Math.max(0, steerCreakCD - step);
    if (steerInput === 0 && Math.abs(angle) < 1e-4 && Math.abs(vel) < 1e-4 && Math.abs(lean) < 1e-4
        && Math.abs(steerVel) < 1e-4 && Math.abs(leanSide) < 1e-4 && Math.abs(leanSideVel) < 1e-4) return;
    // Продольное качание-маятник
    const edgePush = Math.abs(angle) > MAX_A * .78 ? -Math.sign(angle) * (Math.abs(angle) - MAX_A * .78) * 28 : 0;
    const acc = -7.2 * angle - .62 * vel + edgePush;
    vel += acc * step;
    angle += vel * step;
    if (angle > MAX_A) { angle = MAX_A; if (vel > 0) vel = -vel * .42; }
    else if (angle < -MAX_A) { angle = -MAX_A; if (vel < 0) vel = -vel * .42; }
    const s = Math.sign(vel);
    if (s !== 0 && s !== lastSign && Math.abs(angle) > .055) { onCreak?.(Math.min(1, Math.abs(angle) / MAX_A)); }
    if (s !== 0) lastSign = s;
    lean *= Math.max(0, 1 - step * 6.5);
    // Мягкий разворот деревянной качалки влево/вправо на половицах + деликатное боковое переваливание на полозьях
    const atStop = steerInput !== 0 && ((-steerInput > 0 && steerYaw >= MAX_STEER - .005) || (-steerInput < 0 && steerYaw <= -MAX_STEER + .005));
    const rockBoost = 1 + .28 * Math.min(1, Math.abs(vel) / .35);
    const goalSteerVel = atStop ? 0 : -steerInput * .56 * rockBoost;
    steerVel += (goalSteerVel - steerVel) * Math.min(1, step * (steerInput ? 7.5 : 9.0));
    const prevSteer = steerYaw;
    steerYaw += steerVel * step;
    if (steerYaw > MAX_STEER) { steerYaw = MAX_STEER; if (steerVel > 0) steerVel = 0; }
    else if (steerYaw < -MAX_STEER) { steerYaw = -MAX_STEER; if (steerVel < 0) steerVel = 0; }
    const dSteer = Math.abs(steerYaw - prevSteer);
    if (dSteer > 1e-5) {
      steerCreakAcc += dSteer;
      if (steerCreakAcc > .095 && steerCreakCD <= 0) {
        onCreak?.(.48);
        steerCreakAcc = 0;
        steerCreakCD = .58;
      }
    } else if (steerInput === 0) {
      steerCreakAcc *= Math.max(0, 1 - step * 2.5);
    }
    const targetSide = steerInput * (atStop ? .014 : MAX_SIDE * .94);
    const accSide = 54 * (targetSide - leanSide) - 10.5 * leanSideVel;
    leanSideVel += accSide * step;
    leanSide = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, leanSide + leanSideVel * step));
    applyPose(angle, leanSide, steerYaw);
  };
  return {
    group: root,
    get angle() { return angle; },
    get velocity() { return vel; },
    get lean() { return lean; },
    get steerYaw() { return steerYaw; },
    get yaw() { return HORSE_RY + steerYaw; },
    get leanSide() { return leanSide; },
    setAngle(th) { angle = Math.max(-MAX_A, Math.min(MAX_A, th)); vel = 0; applyPose(angle, leanSide, steerYaw); },
    setSteer(sy, side = 0) {
      steerYaw = Math.max(-MAX_STEER, Math.min(MAX_STEER, sy));
      leanSide = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, side));
      steerVel = 0; leanSideVel = 0;
      applyPose(angle, leanSide, steerYaw);
    },
    /** Минимальная мировая координата Y всей дуги полозьев (включая внешние кромки ±.135 при любом наклоне и повороте). */
    rockerMinWorldY() {
      root.updateMatrixWorld(true);
      let m = 1e9; const p = V();
      for (let i = 0; i <= 40; i++) {
        const z = (i / 40 - .5) * 1.12, y = y0 + K * z * z;
        for (const s of [-.135, -.118, -.101, .101, .118, .135]) { p.set(s, y, z).applyMatrix4(pivot.matrixWorld); if (p.y < m) m = p.y; }
      }
      return m;
    },
    /** Мягкий живой толчок лошадки: упругий маятник с честным разворотом без залипания на упоре! */
    kick(v = .42) {
      const dir = Math.abs(vel) > .04 ? Math.sign(vel) : (angle > .02 ? -1 : 1);
      vel = Math.max(-.54, Math.min(.54, vel + dir * v));
    },
    /** Импульс таза верхом (dir: +1 вперёд ↑, −1 назад ↓) и мягкий разворот/переваливание на полозьях (steer: −1 ←, +1 →). */
    pump(dir, dt, steer = 0) {
      const targetLean = dir * .085;
      lean += (targetLean - lean) * Math.min(1, dt * 11);
      if (dir !== 0) {
        const inPhase = vel * dir >= -.03 ? 1.35 : .88;
        vel += dir * 1.55 * inPhase * dt;
        vel = Math.max(-.62, Math.min(.62, vel));
      } else if (steer !== 0 && Math.abs(vel) < .06 && Math.abs(angle) < .025) {
        // Лёгкий живой отклик полозьев, когда ребёнок подворачивает лошадку с места
        vel += .18 * dt * (angle <= 0 ? 1 : -1);
      }
      stepPhysics(dt, steer);
      steppedThisFrame = true;
    },
    /** Точная мировая позиция и взгляд всадника в седле (прямо поверх ушек и гривы в комнату — синхронно кадр в кадр!). */
    riderPose(outEye = _eyeW, outLook = _lookW) {
      root.updateMatrixWorld(true);
      outEye.set(-leanSide * .25, 1.155 - Math.abs(lean) * .14, -.11 + lean * .50).applyMatrix4(pivot.matrixWorld);
      outLook.set(0, .92 - lean * .30, 1.55).applyMatrix4(pivot.matrixWorld);
      const dx = outLook.x - outEye.x, dy = outLook.y - outEye.y, dz = outLook.z - outEye.z;
      const horiz = Math.hypot(dx, dz) || 1;
      return { eye: outEye, look: outLook, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, horiz) - angle * .35 };
    },
    update(dt) {
      if (steppedThisFrame) { steppedThisFrame = false; return; }
      stepPhysics(dt, 0);
    },
  };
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
  const R = room('nursery');
  const part = (name, fn) => (onPart ? onPart(name, fn) : fn(kit));

  part('Cupboard', k => dearCupboard(k, -4.38, R.z0 + .025));
  // Кровать возвращена в исходное положение (изголовьем к задней стене R.z1, боком к левой стене R.x0, изножьем вперёд к окну!)
  bed(kit, -6.88, 5.58, PI, onPart ? part : null);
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

  // ── Картина нашей усадьбы (акварель Astra) и вышивка в пяльцах в изящном тонком старинном багете ──
  part('Wall_Pictures', k => {
    picture(k, [R.x0 + .012, 1.66, 4.96], PI / 2, .48, .36, null, { art: 'estateArt', k: .24, gilt: C('#88603c'), bin: 'wood', slip: BRASS, lean: .015 });
    embroideryHoop(k, R.x0 + .012, 1.60, 5.64, PI / 2);
    picture(k, [-5.75, 1.62, R.z1 - .010], PI, .34, .27, AT.engraving, { k: .22, gilt: C('#785232'), bin: 'wood', slip: BRASS, lean: .015 });
  });
}

export function nightLight(glow) {
  const [x, , z] = NIGHT_AT;
  glow.shade.push(put(lathe([[.018, 0], [.030, .012], [.036, .034], [.030, .056], [.020, .064]], 26, { smoothPts: 22 }), [x, .840, z]));
  glow.flame.push(flameGeo([x, .912, z], .8));
}
