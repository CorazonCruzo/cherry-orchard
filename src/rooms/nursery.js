// Детская — «комната, которая до сих пор называется детскою».
// Светлый шкаф-витрина медового ореха, уютная пуховая кровать с кружевными подушками и фарфоровой куклой,
// лошадка-качалка «в яблоках» в солнечном пятне, столик юного акварелиста, серсо, барабанчик, парусник
// и воздушные длинные кисейные шторы в эстетике главной занавески веранды.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, run, frame, fielded, plane, onSheet, V, put, lathe, tube, sheet, sawn, shelfOfBooks, lerp, TAU, Kit } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { BRASS, squircle, ball, plainChair, table, naturalCurtain, rod, picture, blossomBranch, flameGeo, chimney } from './furnish.js';
import { rng, smooth } from '../core/util.js';

const PI = Math.PI, r = rng(831);
export const NIGHT_AT = [-7.086, 1.08, 3.30];
export const HORSE_AT = [-3.08, 0, 3.88];
export const HORSE_RY = -.78;
export const TOP_AT = [-4.16, 0, 4.18];
export const YULA_AT = [-4.68, 0, 3.74];

/** «Дорогой, многоуважаемый шкаф!» — светлый усадебный шкаф-витрина карельской берёзы / медового ореха с кремовым фоном полок. */
function dearCupboard(kit, x, z) {
  occupy(x, z + .22, 1.44, .44, { y1: 2.42 });
  kit.at([x, 0, z], 0, () => {
    const w = 1.38, D = .40, H = 2.34, hb = .84, g = [];
    const tone = C('#96683d'), lightBack = C('#e4dcc8'), trimTone = C('#7d542f');
    for (const s of [-1, 1]) {
      g.push(
        bar(.028, H, D, [s * (w / 2 - .014), H / 2, D / 2], [0, 0, 0], .005),
        // Изящные полуколонки витрины
        put(lathe([[.024, 0], [.029, .018], [.018, .045], [.024, .085], [.022, .62], [.018, 1.12], [.026, 1.16], [.020, 1.21], [.028, 1.24]], 18), [s * (w / 2 - .044), hb + .055, D + .004]),
        put(lathe([[.038, 0], [.044, .02], [.028, .055], [.024, .082]], 18), [s * (w / 2 - .055), 0, D - .03]),
        bar(.072, .58, .026, [s * (w / 2 - .044), .46, D + .004], [0, 0, 0], .007),
      );
    }
    // Светлая кремовая внутренняя стенка витрины — книги и детские реликвии ясно и солнечно читаются сквозь стекло!
    kit.add('paint', plane(w - .06, H - hb - .10, 0, (H + hb) / 2, .018), lightBack);
    g.push(
      plane(w - .04, hb + .04, 0, hb / 2, .014),
      bar(w - .04, .02, D, [0, H + .018, D / 2]),
      bar(w + .04, .080, D + .02, [0, .120, D / 2 + .008], [0, 0, 0], .010),
      bar(w + .045, .040, D + .045, [0, hb, D / 2 + .012], [0, 0, 0], .012),
      bar(w - .18, .095, .020, [0, hb - .072, D], [0, 0, 0], .004),
      plane(w - .08, .64, 0, .48, D - .014),
      bar(w - .02, .14, .028, [0, H - .068, D - .008], [0, 0, 0], .005),
      bar(w - .06, .02, D - .02, [0, .185, D / 2]),
    );
    for (const s of [-1, 1]) {
      const cw = w / 2 - .108, cx = s * (cw / 2 + .006);
      for (const q of fielded(cw - .018, .50, cx, .46, D + .004, 1.05)) g.push(q);
      const y0 = hb + .050, y1 = H - .12;
      g.push(frame([[-.048, 0], [-.048, .016], [-.040, .022], [-.010, .022], [0, .014], [0, 0]], cw, y1 - y0, { x: cx, y: (y0 + y1) / 2, z: D - .012 }));
      g.push(bar(cw - .09, .014, .014, [cx, lerp(y0, y1, .36), D]), bar(cw - .09, .014, .014, [cx, lerp(y0, y1, .69), D]));
      const arch = new THREE.Shape(), a = cw / 2 - .046;
      arch.moveTo(-a, .115); arch.lineTo(-a, 0);
      arch.quadraticCurveTo(-a * .5, .012, 0, .068); arch.quadraticCurveTo(a * .5, .012, a, 0);
      arch.lineTo(a, .115);
      g.push(put(sawn(arch, .014, 10, .003), [cx, y1 - .162, D]));
      kit.add('glass', plane(cw - .095, y1 - y0 - .095, cx, (y0 + y1) / 2, D + .001));
      kit.add('metal', [
        ball(.010, [s * .028, hb + .58, D + .024], 10),
        put(lathe([[0, 0], [.014, 0], [.014, .002], [0, .003]], 14), [s * .028, .50, D + .012], [PI / 2, 0, 0]),
      ], BRASS);
    }
    for (let i = 0; i < 4; i++) g.push(bar(w - .07, .020, D - .05, [0, hb + .028 + i * .335, D / 2 - .008], [0, 0, 0], .003));
    // Изящный лёгкий карниз с точёным фронтоном и латунными шишечками-акротериями по углам
    g.push(run([[D, 0], [D + .016, .008], [D + .020, .034], [D + .056, .072], [D + .070, .076], [D + .070, .106], [0, .110]], -w / 2 - .040, w / 2 + .040, { y: H - .025 }));
    for (const s of [-1, 1]) g.push(bar(.024, .110, D + .070, [s * (w / 2 + .028), H + .030, (D + .070) / 2], [0, 0, 0], .004));
    const k = new THREE.Shape();
    k.moveTo(-.48, 0); k.quadraticCurveTo(-.32, .018, -.22, .075); k.quadraticCurveTo(-.10, .148, 0, .152);
    k.quadraticCurveTo(.10, .148, .22, .075); k.quadraticCurveTo(.32, .018, .48, 0);
    g.push(put(sawn(k, .026, 14, .005), [0, H + .082, D + .018]));
    kit.add('wood', g, tone);
    kit.add('wood', [bar(w - .08, .016, .016, [0, hb + .026, D + .018], [0, 0, 0], .003)], trimTone);
    kit.add('metal', [-1, 0, 1].map(s => put(lathe([[.006, 0], [.014, .010], [.010, .020], [.020, .038], [.014, .058], [0, .072]], 12), [s * (s ? w / 2 - .02 : 0), s ? H + .085 : H + .232, D + .022])), BRASS);

    // Полки витрины: старинные сказки, полосатые круглые шкатулки и детские сокровища
    const Y = i => hb + .040 + i * .335;
    function box(bw, bh, bd, bx, a = 0) {
      kit.at([bx, 0, -.015], a, () => {
        const q = [plane(bw, bh, 0, bh / 2, bd / 2, false), put(plane(bw, bd, 0, 0, 0, false), [0, bh, 0], [-PI / 2, 0, 0]), put(plane(bd, bh, 0, 0, 0, false), [bw / 2, bh / 2, 0], [0, PI / 2, 0]), put(plane(bd, bh, 0, 0, 0, false), [-bw / 2, bh / 2, 0], [0, -PI / 2, 0])];
        const s = r.range(.80, 1);
        kit.add('print', q.map(m => onSheet(m, AT.box)), [s, s * .98, s * .94]);
        kit.add('print', [onSheet(plane(bw + .006, .024, 0, bh - .012, bd / 2 + .002, false), AT.marble)]);
      });
    }
    const keepsakeRound = (bx, rad, bh, ribCol) => kit.at([bx, 0, .01], .2, () => {
      kit.add('print', onSheet(sheet(24, 2, (u, v) => V(Math.sin(u * TAU) * rad, v * bh, Math.cos(u * TAU) * rad)), AT.box));
      kit.add('cloth', [lathe([[rad + .004, bh - .022], [rad + .004, bh + .002], [0, bh + .002]], 24), bar(rad * 2 + .008, .003, .014, [0, bh + .003, 0])], C(ribCol));
    });
    for (let i = 0; i < 4; i++) kit.at([0, Y(i), D - .15], 0, () => {
      if (i === 0) {
        kit.at([-.26, 0, 0], 0, () => shelfOfBooks(kit, .68, r, { h: [.20, .27], AT, gap: .08 }));
        box(.34, .14, .21, .28); kit.at([.31, .141, .01], .18, () => box(.22, .08, .16, 0));
      }
      if (i === 1) {
        kit.at([.18, 0, 0], 0, () => shelfOfBooks(kit, .86, r, { h: [.18, .26], AT, gap: .10 }));
        keepsakeRound(-.44, .088, .115, '#9eaec0');
        // Расписная деревянная игрушка-матрёшка на полке
        kit.at([-.26, 0, .04], .2, () => {
          kit.add('paint', lathe([[0, 0], [.024, 0], [.032, .028], [.030, .058], [.020, .076], [.023, .094], [.016, .112], [0, .118]], 18), C('#c85a4a'));
          kit.add('paint', ball(.014, [0, .095, .012], 10), C('#eddcc6'));
        });
      }
      if (i === 2) {
        kit.at([-.06, 0, 0], 0, () => shelfOfBooks(kit, 1.04, r, { h: [.17, .26], AT, gap: .14, series: .55 }));
      }
      if (i === 3) {
        keepsakeRound(-.40, .095, .110, '#c89ca0');
        box(.28, .10, .19, -.12, -.08);
        kit.at([.32, 0, 0], 0, () => shelfOfBooks(kit, .52, r, { h: [.16, .21], AT, gap: .18 }));
      }
    });
  });
}

/** Лошадка-качалка «в яблоках»: светлый атласный антикварный окрас, сглаженный шов спины, алая попона и латунные стремена. */
function rockingHorse(kit, x, z, ry) {
  occupy(x, z, .34, .92, { ry, y0: .05, y1: .6 });
  kit.at([x, 0, z], ry, () => {
    const grey = C('#f0eae0'), red = C('#8f342c'), dark = C('#4e4a46'); // морда к +z
    const bodyR = (t, a) => {
      const w = .098 + .022 * Math.sin(t * PI) - .012 * smooth(.42, .56, t) * smooth(.75, .56, t);
      const h = .118 + .020 * smooth(.6, 1, t) + .012 * smooth(.35, 0, t);
      const end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 5)));
      return [Math.sin(a) * w * end, Math.cos(a) * h * end];
    };
    const body = sheet(36, 30, (u, v) => {
      const [a, b] = bodyR(v, u * TAU);
      return V(a, .575 + b + .018 * Math.cos(v * PI) * -1 * .4 + .012 * smooth(.6, 1, v), lerp(-.265, .265, v));
    }, { uv: (u, v) => [v * .6, u * .5] });
    const curve = (K, t) => { const n = K.length; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const A = K[Math.max(0, i - 1)], B = K[i], C_ = K[i + 1], D = K[Math.min(n - 1, i + 2)], f = (t - B[0]) / (C_[0] - B[0]); return B.slice(1).map((v, k) => { const m0 = (C_[k + 1] - A[k + 1]) / (C_[0] - A[0]) * (C_[0] - B[0]), m1 = (D[k + 1] - v) / (D[0] - B[0]) * (C_[0] - B[0]), f2 = f * f, f3 = f2 * f; return v * (2 * f3 - 3 * f2 + 1) + m0 * (f3 - 2 * f2 + f) + C_[k + 1] * (-2 * f3 + 3 * f2) + m1 * (f3 - f2); }); };
    const pw = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e), bump = (x, w) => Math.exp(-x * x / (w * w));
    const NECK = [[0, .588, .120, .088, .120, .122], [.22, .668, .182, .068, .092, .104], [.45, .752, .232, .050, .072, .082], [.70, .842, .262, .040, .056, .062], [.88, .902, .272, .036, .044, .050], [1, .934, .272, .024, .022, .030]];
    const neckAt = (t, a, off = 0) => { const [y, z, w, up, dn] = curve(NECK, t), [y1, z1] = curve(NECK, Math.min(1, t + .02)), [y0, z0] = curve(NECK, Math.max(0, t - .02)), L = Math.hypot(y1 - y0, z1 - z0), ty = (y1 - y0) / L, tz = (z1 - z0) / L, c = Math.cos(a), r_ = c > 0 ? up : dn, thin = 1 - .34 * Math.max(0, c) ** 2; return V(Math.sin(a) * (w * thin + off), y + c * (r_ + off) * tz, z - c * (r_ + off) * ty); };
    const HEAD = [[0, .020, .022, .024], [.07, .0355, .0335, .046], [.18, .0435, .0375, .0640], [.30, .0440, .0360, .0650], [.42, .0375, .0315, .0510], [.56, .0300, .0260, .0350], [.70, .0265, .0225, .0285], [.82, .0275, .0215, .0290], [.92, .0270, .0205, .0290], [1, .0225, .0160, .0230]];
    const H0 = [.918, .266], H1 = [.777, .474], hl = Math.hypot(H1[0] - H0[0], H1[1] - H0[1]), ay = (H1[0] - H0[0]) / hl, az = (H1[1] - H0[1]) / hl;
    const headAt = (t, a, off = 0) => {
      const q = Math.min(1, Math.max(0, t)), [w, up, dn] = curve(HEAD, q), nose = q > .88 ? Math.sqrt(Math.max(0, 1 - ((q - .88) / .12) ** 2)) : 1, poll = q < .10 ? Math.sqrt(Math.max(0, 1 - ((.10 - q) / .10) ** 2)) : 1, end = Math.max(.02, nose * poll), s = Math.sin(a), c = Math.cos(a), A = Math.abs(a);
      const flat = c < 0 ? .86 : .94, brow = .0042 * bump(q - .265, .055) * bump(A - .78, .30), pit = -.0036 * bump(q - .305, .050) * bump(A - 1.20, .26), crest = .0022 * bump(q - .48, .14) * bump(A - 1.25, .22), jaw = .0055 * bump(q - .20, .085) * bump(A - 1.95, .42), nostril = -.0060 * bump(q - .915, .026) * bump(A - 1.06, .24) + .0026 * bump(q - .915, .052) * bump(A - 1.06, .46), lip = q > .74 ? -.0036 * bump(A - 2.02 - (q - .9) * .5, .085) * smooth(.74, .82, q) : 0, chin = .0022 * bump(q - .90, .05) * bump(A - Math.PI, .5), k = off + (brow + pit + crest + jaw + nostril + lip + chin) * end;
      const x = pw(s, flat) * w * end + s * k, h = pw(c, flat) * (c > 0 ? up : dn) * end + c * k, droop = .006 * bump(q - .24, .2) - .004 * bump(q - .62, .2);
      return V(x, H0[0] + ay * hl * q + az * (h + droop), H0[1] + az * hl * q - ay * (h + droop));
    };
    const ang = u => (u * 2 - 1) * PI;
    const neck = sheet(36, 30, (u, v) => neckAt(v, ang(u)), { uv: (u, v) => [v * .5, u * .5] });
    const head = sheet(56, 60, (u, v) => headAt(v, ang(u)), { uv: (u, v) => [v * .4, u * .3] });
    // Усредняем нормали по продольному шву на спине, шее и голове — свет мягко и ровно обнимает форму!
    const seamSmooth = (g, cols) => {
      const n = g.attributes.normal, rows = n.count / (cols + 1);
      for (let i = 0; i < rows; i++) {
        const p = i * (cols + 1), q = p + cols, v = V(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize();
        n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z);
      }
      return g;
    };
    const flipWinding = g => {
      const a = g.index.array;
      for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; }
      g.computeVertexNormals();
      return g;
    };
    // Цельная бесшовная скульптурная нога: единая гладкая оболочка вдоль сплайна с анатомическим уплощением пясти и округлым выступом путового сустава сзади
    const sculptedLeg = (points, radFn, backBulgeFn, sideFlatFn = () => 0, radial = 20, steps = 46) => {
      const pts = new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal').getPoints(steps);
      const m = pts.length;
      const T = pts.map((p, i) => pts[Math.min(m - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
      const g = sheet(radial, steps, (u, v, _i, j) => {
        const t = v, a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const r0 = radFn(t), flat = sideFlatFn(t);
        const bulge = backBulgeFn(t) * Math.pow(Math.max(0, -ca), 1.8);
        // Локальный ортонормированный базис: ось X вдоль ширины ноги, ось F — вперёд (+z в плоскости перпендикуляра к оси ноги)
        const dir = T[j];
        const sideV = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
        const fwdV = V(0, 0, 1).addScaledVector(dir, -dir.z);
        if (fwdV.lengthSq() < 1e-4) fwdV.set(0, 1, 0);
        fwdV.addScaledVector(sideV, -fwdV.dot(sideV)).normalize();
        const rx = r0 * (1 - flat), rz = r0 * (1 + flat * .7) + bulge;
        return pts[j].clone().addScaledVector(sideV, sa * rx).addScaledVector(fwdV, ca * rz);
      });
      // Гарантируем наружные нормали (проверяем радиальное направление в середине ноги)
      const midRow = Math.floor(steps * .45) * (radial + 1);
      const pa = g.attributes.position, na = g.attributes.normal;
      const dv = V(pa.getX(midRow) - pts[Math.floor(steps * .45)].x, pa.getY(midRow) - pts[Math.floor(steps * .45)].y, pa.getZ(midRow) - pts[Math.floor(steps * .45)].z);
      if (dv.x * na.getX(midRow) + dv.y * na.getY(midRow) + dv.z * na.getZ(midRow) < 0) flipWinding(g);
      return seamSmooth(g, radial);
    };
    for (const [g, m] of [[body, 36], [neck, 36], [head, 56]]) seamSmooth(g, m);
    // Анатомически изящные ноги (предплечье/голень → колено/скакательный сустав → тонкая пясть → округлый путовый сустав → наклонённая бабка → венчик)
    const FRONT_R = [[0, .022], [.08, .044], [.20, .037], [.34, .0255], [.42, .0185], [.54, .0154], [.66, .0186], [.76, .0142], [.85, .0134], [.93, .0148], [1, .0126]];
    const REAR_R  = [[0, .028], [.09, .056], [.22, .042], [.34, .0270], [.43, .0242], [.50, .0184], [.61, .0156], [.73, .0188], [.82, .0144], [.88, .0136], [.94, .0148], [1, .0126]];
    const hoofContour = (a, v) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      // Форма подошвы: округлый вытянутый зацеп (+z) и чуть суженная мягкая пятка (-z)
      const bx = sa * (.0202 + .0016 * ca - .0010 * Math.cos(2 * a));
      const bz = .0018 + .0204 * ca + .0008 * Math.cos(2 * a);
      const h = .0285 + .0070 * ca; // наклонная линия венчика: выше на зацепе (~35.5 мм), ниже на пятке (~21.5 мм)
      const edgeBevel = .975 + .028 * smooth(0, .08, v);
      const wallTaper = lerp(1.0, .75, Math.pow(v, .92)) * (1 + .022 * Math.sin(v * PI));
      const tuck = 1 - .05 * smooth(.88, 1, v);
      const sc = edgeBevel * wallTaper * tuck;
      const shiftZ = -.0145 * v;
      return V(bx * sc, h * v, bz * sc + shiftZ);
    };
    const sculptedHoof = () => {
      const seg = 30;
      // Наружный обход (1 - u) * TAU даёт строго внешние нормали стенки копыта!
      const wall = seamSmooth(sheet(seg, 12, (u, v) => hoofContour((1 - u) * TAU, v)), seg);
      // Плоская подошва строго на y = 0 (нормаль вниз) и мягкая верхняя заглушка внутри венчика (нормаль вверх)
      const sole = sheet(seg, 1, (u, v) => {
        const p = hoofContour(u * TAU, 0);
        return V(p.x * (1 - v), 0, p.z * (1 - v));
      });
      const cap = sheet(seg, 1, (u, v) => {
        const p = hoofContour((1 - u) * TAU, 1);
        return V(p.x * (1 - v), lerp(p.y, .0285, v), lerp(p.z, -.0132, v));
      }, { up: true });
      return [wall, sole, cap];
    };
    const coronetBand = () => {
      const seg = 30;
      // Наружный обход (1 - u) * TAU: деликатный, органичный ободок-венчик на границе бабки и копыта (чистый врез без копланарного z-fighting!)
      return seamSmooth(sheet(seg, 8, (u, v) => {
        const a = (1 - u) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const p0 = hoofContour(a, lerp(.80, 1.0, v));
        // Внизу (v = 0) уходит на -0.9 мм внутрь копыта под острым углом, мягко выгибается до +1.2 мм и плавно сходит в бабку
        const roll = -.0009 * (1 - smooth(0, .24, v)) + .0013 * Math.sin(v * PI) - .0004 * smooth(.72, 1, v);
        const lift = smooth(.18, 1, v);
        return V(p0.x + sa * roll, p0.y + .0056 * lift, p0.z + ca * roll - .0029 * lift);
      }), seg);
    };
    const paint = [body, neck, head];
    const coronets = [];
    for (const s of [-1, 1]) {
      // Передняя и задняя ноги: единый плавный скульптурный силуэт от плеча/крупа через колено/скакательный сустав, тонкую пясть, выраженный путовый сустав и бабку точно в ось копыта (~60°)
      paint.push(
        sculptedLeg(
          [[s * .065, .545, .176], [s * .071, .475, .210], [s * .079, .368, .266], [s * .075, .276, .326], [s * .075, .200, .374], [s * .075, .172, .392], [s * .075, .146, .407]],
          t => curve(FRONT_R, t)[0],
          t => .0058 * bump(t - .66, .062) + .0020 * bump(t - .34, .055),
          t => .065 * smooth(.38, .48, t) * smooth(.65, .56, t),
          20, 46,
        ),
        sculptedLeg(
          [[s * .062, .585, -.168], [s * .072, .505, -.202], [s * .082, .412, -.254], [s * .078, .332, -.342], [s * .077, .264, -.394], [s * .077, .196, -.438], [s * .077, .169, -.424], [s * .077, .142, -.411]],
          t => curve(REAR_R, t)[0],
          t => .0062 * bump(t - .73, .058) + .0048 * bump(t - .43, .052),
          t => .065 * smooth(.48, .56, t) * smooth(.72, .64, t),
          20, 48,
        ),
      );
      coronets.push(
        put(coronetBand(), [s * .075, .12515, .420]),
        put(coronetBand(), [s * .077, .12188, -.400]),
      );
      const e = headAt(.055, s * .74, -.004);
      paint.push(put(lathe([[.0085, 0], [.0128, .008], [.0150, .020], [.0138, .036], [.0092, .052], [.0036, .064], [.0004, .069]], 20, { shape: (a, t) => 1 - .62 * Math.exp(-((Math.min(a, TAU - a)) ** 2) / .55) * smooth(.02, .22, t) }), [e.x, e.y, e.z], [.04, s * .55, -s * .16], [1.16, .92, .95]));
    }
    kit.add('dapple', paint, grey);
    kit.add('dapple', coronets, C('#e6dfd4'));
    // Тёмный живой глаз, веко, ноздри и линия губ
    kit.add('china', [-1, 1].map(s => { const p = headAt(.300, s * 1.16, -.0050); return ball(.0102, [p.x, p.y, p.z], 18); }), C('#1a100b'));
    kit.add('china', [-1, 1].map(s => { const p = headAt(.288, s * 1.10, .0040); return ball(.0014, [p.x, p.y, p.z], 8); }), C('#f5efe4'));
    for (const s of [-1, 1]) {
      kit.add('dapple', [tube([[.352, 1.20], [.338, 1.02], [.304, .945], [.268, 1.00], [.248, 1.17]].map(([t, a]) => headAt(t, s * a, .0010)), t => .0034 * Math.sin(Math.PI * (.10 + .80 * t)), 8, { steps: 20 }), tube([[.350, 1.22], [.325, 1.36], [.295, 1.38], [.262, 1.30], [.250, 1.18]].map(([t, a]) => headAt(t, s * a, .0002)), t => .0022 * Math.sin(Math.PI * (.10 + .80 * t)), 8, { steps: 18 })], C('#c6bfb2'));
      kit.add('paint', [tube([[.905, .98], [.922, 1.00], [.932, 1.10], [.924, 1.20]].map(([t, a]) => headAt(t, s * a, .0004)), t => .0021 * Math.sin(Math.PI * (.10 + .8 * t)), 6, { steps: 12 }), tube([.80, .84, .88, .92, .955].map(t => headAt(t, s * (2.02 + (t - .9) * .5), .0006)), t => .0011 * (.4 + .6 * t), 5, { steps: 12 })], C('#3a2a26'));
    }
    // Скульптурные деревянные копыта в тёплом графитово-роговом матовом тоне: плоская подошва стоит точно НА верхних гранях перекладин (.12528 и .12200)
    const hoofTone = C('#504a44');
    kit.add('paint', [-1, 1].flatMap(s => [
      ...sculptedHoof().map(g => put(g, [s * .075, .12515, .420])),
      ...sculptedHoof().map(g => put(g, [s * .077, .12188, -.400])),
    ]), hoofTone);
    // Пышная, шелковистая, плотно посаженная льняная грива: густой гребень-основание + тонкие плавно сходящие на нет расчёсанные пряди и мягкая чёлка
    const hairRoot = [], hairMain = [], hairLight = [];
    // 1. Плотная тонко-волокнистая подложка-гребень вдоль всей шеи и затылка до самого пространства между ушками (ноль лысины под любым углом!)
    hairRoot.push(
      sheet(20, 28, (u, v) => {
        const s = u * 2 - 1, a = s * .78, t = lerp(.08, 1.0, v);
        const arch = Math.pow(Math.max(0, Math.cos(s * PI * .5)), .70);
        const taper = smooth(0, .12, v);
        const ridge = .0015 * Math.sin(u * 40 + v * 5) * arch;
        const off = lerp(-.0022, (.0128 + .0036 * Math.sin(v * PI)) * taper, arch) + ridge;
        return neckAt(t, a, off);
      }),
      // Плавный затылочный гребешок между ушек, переходящий прямо в основание чёлки
      sheet(14, 14, (u, v) => {
        const s = u * 2 - 1, arch = Math.cos(s * PI * .5);
        const z = lerp(.244, .300, v);
        const halfW = lerp(.020, .0122, smooth(.18, .85, v));
        const baseY = lerp(.928, .936, v) + .0065 * Math.sin(v * PI);
        const lift = (.0128 * Math.pow(arch, .75) + .0013 * Math.sin(u * 30 + v * 4) * arch) * smooth(0, .14, v) * smooth(1, .80, v);
        return V(s * halfW, baseY + lift - .0045 * (1 - arch), z);
      }, { up: true }),
    );
    // 2. Тонкие шелковистые пряди прямо вдоль центра гребня шеи — мягко перекрывают центр без прямого пробора!
    for (let i = 0; i < 96; i++) {
      const t = lerp(.09, .995, (i + r.range(.10, .90)) / 96);
      const s = i % 3 === 0 ? -1 : 1;
      // Часть прядей начинается чуть по ту сторону гребня (-s) и мягко перекидывается через центр — живой естественный гребень без линии пробора
      const a0 = i % 4 === 0 ? -s * r.range(.08, .20) : r.gauss() * .14;
      const l = r.range(.050, .098) * (1.04 - .24 * t);
      const p0 = neckAt(t, a0, r.range(.007, .011));
      const p1 = neckAt(Math.min(1, t + .005), i % 4 === 0 ? s * r.range(.12, .28) : a0 + s * r.range(.22, .42), r.range(.013, .017));
      const p2 = neckAt(Math.max(.02, t - l * .62), s * r.range(.86, 1.18), r.range(.009, .013));
      const p3 = neckAt(Math.max(0, t - l * 1.25), s * r.range(1.26, 1.54), r.range(.007, .011));
      p2.y -= l * .16; p3.y -= l * .50; p3.z += r.gauss() * .007;
      const g = tube([p0, p1, p2, p3], q => lerp(.0024, .0007, Math.pow(q, 1.35)), 5, { steps: 7, caps: false });
      (i % 3 === 1 ? hairLight : hairMain).push(g);
    }
    // 3. Многослойные длинные шелковистые пряди гривы по обеим сторонам шеи с мягко сходящими на нет кончиками
    for (let i = 0; i < 130; i++) {
      const t = lerp(.09, .988, (i + r.range(.10, .90)) / 130);
      const s = r() < .68 ? 1 : -1;
      const l = r.range(.072, .135) * (1.06 - .26 * t);
      const p0 = neckAt(t, s * r.range(-.06, .24), r.range(.005, .009));
      const p1 = neckAt(t, s * r.range(.50, .80), r.range(.010, .015));
      const p2 = neckAt(Math.max(.01, t - l * .72), s * r.range(1.08, 1.34), r.range(.008, .013));
      const p3 = neckAt(Math.max(0, t - l * 1.48), s * r.range(1.42, 1.66), r.range(.006, .011));
      p1.y -= l * .04; p2.y -= l * .22 + r.gauss() * .003; p2.z += r.gauss() * .006;
      p3.y -= l * .62 + r.gauss() * .005; p3.z += .007 + r.gauss() * .010;
      const g = tube([p0, p1, p2, p3], q => lerp(.0026, .0007, Math.pow(q, 1.3)), 5, { steps: 7, caps: false });
      (i % 4 === 0 ? hairLight : hairMain).push(g);
    }
    // 4. Аккуратные затылочные пряди — шелковисто перетекают через затылок между ушками в чёлку и верх гривы
    for (let i = 0; i < 22; i++) {
      const s = i % 2 ? 1 : -1, t0 = lerp(.88, .998, (i + r.range(.1, .9)) / 22);
      const p0 = neckAt(t0, r.gauss() * .16, .006);
      const p1 = V(r.gauss() * .005 + s * .003, .944 + r.range(0, .005), lerp(.252, .278, i / 22));
      const p2 = headAt(r.range(.035, .080), s * r.range(.05, .28), r.range(.007, .011));
      const p3 = i % 2 === 0 ? headAt(r.range(.17, .27), s * r.range(.12, .38), .005) : neckAt(t0 - .14, s * 1.02, .010);
      if (i % 2 !== 0) p3.y -= .030;
      (i % 3 === 0 ? hairLight : hairMain).push(tube([p0, p1, p2, p3], q => lerp(.0022, .0007, Math.pow(q, 1.3)), 5, { steps: 7, caps: false }));
    }
    // 5. Нежная пышная чёлка между ушками на лоб (шелковистые пряди мягко расходятся надо лбом, не закрывая глаз)
    for (let i = 0; i < 36; i++) {
      const f = lerp(-.34, .34, (i + r.range(.1, .9)) / 36) + r.gauss() * .05;
      const a0 = V(f * .022, .941 + r.range(-.002, .004), .268 + r.range(-.006, .010));
      const a1 = headAt(.055, f * .42, r.range(.007, .011));
      const a2 = headAt(.165, f * .76, r.range(.005, .009));
      const a3 = headAt(r.range(.26, .37), f * 1.02, .002);
      (i % 3 === 0 ? hairLight : hairMain).push(tube([a0, a1, a2, a3], q => lerp(.0022, .0007, q), 5, { steps: 7, caps: false }));
    }
    // 6. Пышный хвост из мягко сужающихся льняных прядей
    for (let i = 0; i < 64; i++) {
      const a = r.gauss() * .022, b = r.gauss() * .020;
      const g = tube([[a * .3, .640, -.255], [a * .7, .625 + b * .3, -.315], [a, .52 + b, -.365 + b], [a * 1.45, .37 + r.gauss() * .03, -.372 + b]], q => lerp(.0025, .0008, Math.pow(q, 1.2)), 4, { steps: 9, caps: false });
      (i % 4 === 0 ? hairLight : hairMain).push(g);
    }
    kit.add('cloth', hairRoot, C('#d5c8ad'));
    kit.add('cloth', hairMain, C('#e2d7bf'));
    kit.add('cloth', hairLight, C('#ede4d0'));
    // Алая суконная попона с золотым кантом, кожаное седло, уздечка и латунные стремена
    kit.add('cloth', [sheet(20, 12, (u, v) => {
      const a = (u * 2 - 1) * 1.92, k = 1.055, t = lerp(.31, .71, v), [w, h] = bodyR(t, a);
      return V(w * k, .576 + h * k, lerp(-.265, .265, t));
    }, { up: true })], C('#a04038'));
    kit.add('hide', [sheet(18, 12, (u, v) => {
      const a = (u * 2 - 1) * 1.52, k = 1.095 - .02 * Math.cos(a), t = lerp(.37, .65, v), [w, h] = bodyR(t, a);
      return V(w * k, .578 + h * k + .020 * Math.pow(v * 2 - 1, 4) * smooth(1, .3, Math.abs(a)), lerp(-.265, .265, t));
    }, { up: true })], red);
    kit.add('hide', [
      tube([...Array(25)].map((_, i) => { const a = i / 24 * TAU, [w, h] = bodyR(.58, a); return [w * 1.07, .578 + h * 1.07, .042]; }), .0058, 6, { closed: true }),
      // Путлища для стремян: аккуратно прилегают вдоль попоны и не топорщатся в стороны
      ...[-1, 1].map(s => tube([[s * .118, .58, .01], [s * .120, .48, .01], [s * .114, .39, .01]], .0030, 5, { steps: 8 })),
      ...[[.655, .0016], [.105, .0016]].map(([t0, o]) => tube([...Array(29)].map((_, i) => { const a = i / 28 * TAU - PI; return headAt(t0 + (t0 < .3 ? .06 * smooth(.6, 2.6, Math.abs(a)) : .02 * Math.cos(a)), a, o); }), .0034, 6, { closed: true })),
      ...[-1, 1].map(s => tube([[.80, 1.72], [.655, 1.55], [.48, 1.52], [.30, 1.56], [.13, 1.42]].map(([t, a]) => headAt(t, s * a, .0018)), .0030, 6, { steps: 26 })),
      tube([headAt(.80, 1.72, .003), neckAt(.62, 1.5, .024), neckAt(.34, 1.25, .022), neckAt(.20, .55, .024), neckAt(.17, 0, .028), neckAt(.20, -.55, .024), neckAt(.34, -1.25, .022), neckAt(.62, -1.5, .024), headAt(.80, -1.72, .003)], .0032, 6, { steps: 56 }),
    ], C('#56331e'));
    // Латунные трензельные кольца и стремена
    kit.add('metal', [
      ...[-1, 1].map(s => { const p = headAt(.80, s * 1.72, .003); return put(new THREE.TorusGeometry(.0105, .0020, 8, 20), [p.x, p.y - .004, p.z], [0, PI / 2, 0]); }),
      ...[-1, 1].flatMap(s => [
        put(new THREE.TorusGeometry(.020, .0026, 6, 18, PI), [s * .114, .372, .01], [0, PI / 2, 0]),
        bar(.007, .004, .040, [s * .114, .370, .01], [0, 0, 0], .001),
      ]),
    ], BRASS);
    // Полозья в спокойном усадебном зелёно-сером матовом тоне (с закрытыми торцами на обоих концах полоза — монолитный брусок!)
    const rail = [];
    for (const s of [-1, 1]) {
      rail.push(
        sheet(1, 36, (u, v) => { const z = (v - .5) * 1.12, y = .012 + z * z * .20; return V(s * .118 + (u - .5) * .034, y + .062, z); }, { up: true }),
        sheet(1, 36, (u, v) => { const z = (v - .5) * 1.12, y = .012 + z * z * .20; return V(s * .118 + .017, y + u * .062, z); }),
        sheet(1, 36, (u, v) => { const z = (.5 - v) * 1.12, y = .012 + z * z * .20; return V(s * .118 - .017, y + u * .062, z); }),
        sheet(1, 36, (u, v) => { const z = (.5 - v) * 1.12, y = .012 + z * z * .20; return V(s * .118 + (u - .5) * .034, y, z); }),
        // Закрытые торцы переднего (+0.56) и заднего (-0.56) концов полоза
        put(plane(.034, .062, s * .118, .012 + .56 * .56 * .20 + .031, .56, false), [0, 0, 0]),
        put(plane(.034, .062, -s * .118, .012 + .56 * .56 * .20 + .031, .56, false), [0, 0, 0], [0, PI, 0]),
      );
    }
    for (const z of [-.40, -.13, .16, .42]) rail.push(bar(.27, .020, .058, [0, .080 + z * z * .20, z], [0, 0, 0], .006));
    kit.add('paint', rail, C('#4f665a'));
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

/** Антикварная бисквитная фарфоровая кукла в нежно-розовом платьице, переднике и чепчике (сидит у подушек). */
function bisqueDoll(kit, p, rot) {
  kit.tilt(p, rot, () => {
    const skin = C('#f1dfd0'), dress = C('#c89292'), apron = C('#f4efe4'), hair = C('#7d512e'), shoe = C('#3a251c');
    // Пышная розовая юбочка и белый кружевной передничек
    kit.add('cloth', [
      lathe([[.088, 0], [.092, .022], [.076, .085], [.044, .145], [.032, .178], [.038, .212], [.026, .232], [0, .236]], 30, { smoothPts: 22, shape: (a, t) => 1 + .12 * (1 - t) * Math.cos(a * 8) }),
      // Пышные рукава-фонарики
      ...[-1, 1].map(s => put(new THREE.SphereGeometry(.024, 12, 10), [s * .044, .210, .008], [0, 0, 0], [1.1, .88, 1.0])),
      // Чепчик-капор
      put(new THREE.SphereGeometry(.044, 16, 12, 0, TAU, 0, PI * .62), [0, .282, -.008], [-.55, 0, 0]),
    ], dress);
    kit.add('cloth', [
      // Белый кружевной передничек с чистым запасом поверх складок юбки (0 проступания платья!) и воротничок-оборка
      lathe([[.098, .016], [.085, .078], [.054, .144]], 28, { arc: PI * .82, start: -PI * .41, shape: (a, t) => 1 + .11 * (1 - t) * Math.cos(a * 8) }),
      put(new THREE.TorusGeometry(.032, .009, 6, 18), [0, .234, .002], [PI / 2, 0, 0]),
      put(new THREE.TorusGeometry(.043, .007, 6, 20), [0, .276, .012], [-.18, 0, 0]),
    ], apron);
    // Бисквитная фарфоровая головка, ручки и сидящие вперёд ножки в аккуратных башмачках
    kit.add('china', [
      ball(.038, [0, .276, .004], 18),
      ...[-1, 1].map(s => tube([[s * .048, .204, .012], [s * .068, .165, .042], [s * .058, .142, .070]], .0095, 8, { steps: 8 })),
      ...[-1, 1].map(s => tube([[s * .030, .046, .040], [s * .036, .040, .102], [s * .038, .034, .148]], .012, 8, { steps: 8 })),
    ], skin);
    // Каштановые кудряшки и маленькие глазёнки
    kit.add('cloth', [-1, 1].flatMap(s => [ball(.016, [s * .032, .270, .004], 8), ball(.014, [s * .035, .250, .008], 8), ball(.013, [s * .033, .232, .010], 8)]), hair);
    kit.add('china', [-1, 1].map(s => ball(.0042, [s * .014, .279, .038], 8)), C('#2d3a4a'));
    kit.add('hide', [-1, 1].map(s => put(new THREE.SphereGeometry(.016, 10, 8), [s * .038, .031, .158], [0, 0, 0], [.9, .75, 1.45])), shoe);
  });
}

/** Уютная белая железная детская кровать изголовьем в кадр: пуховое одеяло, две пышные подушки с оборкой, кружевной подзор и кукла. */
function bed(kit, x, z, ry) {
  occupy(x, z, .92, 1.76, { ry, y0: .24, y1: .62 });
  kit.at([x, 0, z], ry, () => {
    const w = .88, L = 1.72, W = C('#e4e0d4'), t = [];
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
      kit.add('metal', [-1, 1].map(s => put(lathe([[.009, 0], [.019, .008], [.015, .018], [.026, .038], [.020, .060], [0, .068]], 16), [s * w / 2, h - .004, zz])), BRASS);
    };
    end(-L / 2, 1.06); // высокое нарядное изголовье в кадре!
    end(L / 2, .76);   // изящное невысокое изножье
    for (const s of [-1, 1]) t.push(bar(.024, .048, L, [s * (w / 2 - .01), .335, 0], [0, 0, 0], .004));
    kit.add('enamel', t, W);

    // 1. Высокий мягкий пружинный тюфяк + хрустящая белая простыня
    kit.add('cloth', bar(w - .05, .17, L - .06, [0, .435, 0], [0, 0, 0], .055), C('#f0ebe0'));
    // 2. Ажурный кружевной подзор (юбочка кровати со складками почти до самого пола)
    const drop = .33, skirt = sheet(42, 34, (u, v) => {
      const X = w / 2 + .004, s = (u - .5) * (w + drop * 2), a = Math.abs(s) - X, k = Math.sign(s);
      const zz = lerp(-L / 2 + .04, L / 2 - .04, v);
      const pleat = Math.sin(v * 38 + k * 1.4) * .017 + Math.sin(v * 16 + .6) * .011;
      return a < 0 ? V(s, .512 - .010 * Math.pow(Math.abs(s) / X, 6), zz)
        : V(k * (X + .012 + pleat * Math.min(1, a * 7)), .498 - a + .006 * Math.sin(v * 25) * (a / drop), zz);
    }, { uv: (u, v) => [u, v], up: true });
    kit.add('weave', onSheet(skirt, CLOTH_AT.spread));

    // 3. По-настоящему пышное, мягкое пуховое одеяло (начинается ниже подушек и башмачков куклы, zz = -L/2 + .70..L/2 - .04 — 0 пересечений!)
    const duvet = sheet(40, 38, (u, v) => {
      const s = u * 2 - 1;
      const zz = lerp(-L / 2 + .70, L / 2 - .04, v);
      const over = Math.max(0, Math.abs(s) - .84) / .16;
      const X = (w / 2 + .022) * Math.min(1, Math.abs(s) / .84) * Math.sign(s);
      const puff = .082 * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(s) / .88), 3.6)), .45) * Math.sin(clamp01(v) * PI * .92 + .12);
      const tuft = .011 * Math.sin(u * 14 * PI) * Math.sin(v * 12 * PI) * (1 - over);
      const billow = .014 * Math.sin(v * 6.5 + .4) * Math.cos(s * 2.2);
      if (over <= 0) return V(X, .518 + puff + tuft + billow, zz);
      const edgeY = .524 - over * .185 + .010 * Math.sin(v * 19 + Math.sign(s)) * over;
      return V(Math.sign(s) * (w / 2 + .034 + .012 * Math.sin(v * 15) * over), edgeY, zz);
    }, { uv: (u, v) => [u * 1.4, v * 1.8], up: true });
    kit.add('cloth', duvet, C('#f3eee3'));
    // Мягкий белоснежный отворот простыни у верхнего края одеяла
    const turndown = sheet(30, 12, (u, v) => {
      const s = u * 2 - 1, over = Math.max(0, Math.abs(s) - .84) / .16;
      const zz = lerp(-L / 2 + .67, -L / 2 + .84, v) + .016 * Math.sin(s * 2.6) * v;
      const x0 = Math.sign(s) * Math.min(w / 2 + .028, Math.abs(s) * (w / 2 + .042));
      const crest = .018 * Math.sin(v * PI) + .074 * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(s) / .88), 3.4)), .45);
      const y = over > 0 ? .530 - over * .14 : .526 + crest + .006 * Math.sin(u * 18);
      return V(x0, y, zz);
    }, { up: true });
    kit.add('cloth', turndown, C('#f8f5ec'));

    // 4. ДВЕ мягкие скульптурные пуховые подушки: полностью в свободной зоне изголовья (0 пересечений друг с другом, с прутьями и с куклой!)
    plushPillow(kit, [0, .692, -L / 2 + .18], [.80, .01, 0], { rx: .305, rz: .192, h: .076, tone: '#f7f2e8', frill: true, seed: .4 });
    plushPillow(kit, [.17, .638, -L / 2 + .39], [.54, -.24, .03], { rx: .172, rz: .124, h: .062, tone: '#cdd7db', frill: true, seed: 2.1 });
    // Бисквитная кукла сидит СВОБОДНО на простыне перед белой подушкой слева от голубой думки (0 утопления спины, капора, передника или башмачков!)
    bisqueDoll(kit, [-.24, .522, -L / 2 + .44], [.02, .38, .01]);

    // 5. Небрежно и мягко накинутый лоскутный плед в ногах кровати (чисто поверх одеяла и свешивается с запасом — без прорезания одеялом!)
    const throwFold = sheet(36, 22, (u, v) => {
      const s = u * 2 - 1, zz = lerp(.36, .74, v) + .022 * Math.sin(s * 3.1 + .5);
      const over = Math.max(0, Math.abs(s) - .80) / .20;
      const puff = .062 * Math.sin(v * PI) * (1 - over);
      const pleat = .011 * Math.sin(v * 11 + s * 4) + .007 * Math.cos(s * 9);
      if (over <= 0) return V(s * (w / 2 + .046) / .80, .592 + puff + pleat, zz);
      return V(Math.sign(s) * (w / 2 + .062 + .014 * Math.sin(v * 13) * over), .582 - over * .24 + .008 * Math.sin(v * 16), zz);
    }, { uv: (u, v) => [u, v * .55], up: true });
    kit.add('weave', onSheet(throwFold, CLOTH_AT.quilt));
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

/** Живая лошадка-качалка: математически точное качение параболических полозьев по полу БЕЗ проскальзывания и БЕЗ единого миллиметра провала в пол! */
export function rockingHorseLive(R, { onCreak } = {}) {
  const k = new Kit();
  rockingHorse(k, 0, 0, 0);
  const g = k.build('лошадка', R);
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
      outEye.set(-leanSide * .25, 1.135 - Math.abs(lean) * .14, -.12 + lean * .50).applyMatrix4(pivot.matrixWorld);
      outLook.set(0, .90 - lean * .30, 1.55).applyMatrix4(pivot.matrixWorld);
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

export function buildNursery(kit) {
  const R = room('nursery');
  dearCupboard(kit, -4.38, R.z0 + .025);
  // Кровать возвращена в исходное положение (изголовьем к задней стене R.z1, боком к левой стене R.x0, изножьем вперёд к окну!)
  bed(kit, -6.88, 5.58, PI);
  // Контактная тень в карте floorAO под полозьями лошадки и игрушками
  occupy(HORSE_AT[0], HORSE_AT[2], .34, .92, { ry: HORSE_RY, y0: .004, y1: .62, walk: false });
  occupy(TOP_AT[0], TOP_AT[2], .12, .12, { y0: .003, y1: .12, walk: false });
  occupy(YULA_AT[0], YULA_AT[2], .16, .16, { y0: .003, y1: .16, walk: false });

  // ── Антикварный плетёный овальный шерстяной коврик (ручная косичка Astra) + мягкая контактная тень на половицах ──
  kit.at([-4.96, 0, 4.94], .12, () => {
    const rx = 1.16, rz = .84; // точная пропорция 1280×926 (1.38) плетёного коврика!
    const rugMesh = sheet(24, 18, (u, v) => {
      const px = (u - .5) * rx * 2, pz = (v - .5) * rz * 2;
      const dEdge = Math.min(u, 1 - u, v, 1 - v);
      const lift = .003 + .0065 * smooth(0, .09, dEdge) + .0010 * Math.sin(u * 9 + v * 7);
      return V(px, lift, pz);
    }, { uv: (u, v) => [u, 1 - v], up: true });
    kit.add('rugNursery', rugMesh);
    // Мягкая контактная тень под внешним контуром стадиона-коврика
    const rimSh = sheet(48, 4, (u, v) => {
      const a = u * TAU, rad = lerp(.93, 1.05, v);
      const s = squircle(2.35, rx, rz)(a);
      return V(Math.sin(a) * s * rad, .0016, Math.cos(a) * s * rad);
    }, { uv: (u, v) => [u, v], up: true });
    kit.add('rugShadow', rimSh);
  });

  // ── Живые, непричёсанные детские следы эпохи (игрушки разбросаны естественно на половицах, а не выложены по линейке на ковре!) ──
  cersoGame(kit, -5.24, R.z0 + .04);
  // Сачок стоит естественно справа от шкафа, полностью в свободном пространстве (0 касаний стены, шкафа и шторы!)
  butterflyNet(kit, -3.32, R.z0 + .34, .24);
  // Расписной барабанчик у края кровати в углу
  toyDrum(kit, -6.12, 4.46, .62);

  // Деревянные кубики Азбуки небрежно рассыпаны по солнечному пятачку половиц (кривая парочка + три рассыпанных кубика)
  {
    const s = .054;
    const floorBlock = (bx, by, bz, a, faces, tilt = [0, 0]) => {
      if (by < .01) occupy(bx, bz, s * 1.3, s * 1.3, { y0: .002, y1: s, walk: false });
      kit.tilt([bx, by + s / 2, bz], [tilt[0], a, tilt[1]], () => {
        const f = [[0, 0, 0], [0, PI / 2, 0], [0, PI, 0], [0, -PI / 2, 0], [-PI / 2, 0, 0]];
        kit.add('print', f.map((q, i) => onSheet(put(plane(s, s, 0, 0, s / 2, false), [0, 0, 0], q), AT.block(faces[i % faces.length]))));
      });
    };
    floorBlock(-5.76, 0, 4.10, .34, [1, 4, 2, 5, 0]);
    floorBlock(-5.74, s, 4.11, .78, [0, 3, 1, 4, 2]);        // чуть криво поставленный верхний кубик
    floorBlock(-5.58, 0, 4.26, -.52, [2, 5, 0, 3, 1]);       // отлетевший в сторону
    floorBlock(-5.42, 0, 3.94, 1.18, [3, 0, 5, 2, 4]);       // одиночный ближе к столику
    floorBlock(-5.94, 0, 4.34, -.18, [4, 1, 3, 0, 5]);       // ближе к барабанчику
  }

  // ── Столик юного акварелиста у окна в сад: акварель, баночка, кисти, детский рисунок сада и раскрытая «СКАЗКА» ──
  const o = opening('nursery-1'), X = o.c + .02, Z = 3.26;
  occupy(X, Z, .86, .56, { y0: .48, y1: .58 });
  table(kit, X, Z, .86, .56, { h: .575, tone: C('#d4cab0'), bin: 'paint', r: .03, legR: .024, apron: .07 });
  plainChair(kit, X + .32, Z + .52, PI - .5, .70, C('#b9ad90'));
  occupy(X + .32, Z + .52, .30, .30, { y0: .28, y1: .33 });
  kit.at([X, .5765, Z], 0, () => {
    // Раскрытая книга «СКАЗКА»
    kit.at([-.20, .001, .09], .14, () => {
      const page = sd => sheet(14, 4, (u, v) => {
        const q = sd < 0 ? 1 - u : u;
        return V(sd * q * .145, .004 + .020 * Math.sin(Math.min(1, q * 1.9) * PI * .56) * (1 - q * .72), (v - .5) * .190);
      }, { uv: (u, v) => [sd < 0 ? u * .5 : .5 + u * .5, 1 - v], up: true });
      kit.add('print', [page(-1), page(1)].map(g => onSheet(g, AT.spread)));
      kit.add('hide', bar(.304, .004, .200, [0, .002, 0], [0, 0, 0], .001), C('#5a3322'));
    });
    // Детский акварельный рисунок вишнёвого сада (AT.shade) + открытая коробка акварели и баночка с водой!
    kit.at([.12, .0015, -.04], -.12, () => kit.add('print', onSheet(put(plane(.22, .19, 0, 0, 0, false), [0, 0, 0], [-PI / 2, 0, 0]), AT.shade)));
    watercolorSet(kit, -.20, 0, -.14, .22);
  });

  // ── Изящный усадебный комодик на 4 точёных ножках: светлая карельская берёза / медовый орех, резной подзор, латунные ручки-скобки ──
  occupy(R.x0 + .234, 3.30, .44, .78, { y0: .02, y1: .84 });
  kit.at([R.x0 + .026, 0, 3.30], PI / 2, () => {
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
      body.push(put(lathe(legProf, 16), [sx * (w / 2 - .052), 0, sz]));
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
    kit.add('wood', body, C('#a6784b'));
    // Тонкая тёмная окантовка между ящиками для изящества
    kit.add('wood', [0, 1].map(i => bar(w - .04, .010, .012, [0, .362 + i * .202, d - .010], [0, 0, 0], .002)), C('#78502e'));
    // Антикварные латунные ручки-скобки на овальных накладках и замочные скважины по центру ящиков
    const pulls = [];
    for (let i = 0; i < 3; i++) {
      const py = .262 + i * .202;
      // Центральная накладка замочной скважины
      pulls.push(put(new THREE.CylinderGeometry(.010, .010, .004, 12), [0, py, d - .002], [PI / 2, 0, 0], [.72, 1, 1.35]));
      for (const s of [-1, 1]) {
        const px = s * .205;
        // Овальная розетка + висячая полукруглая скобка
        pulls.push(
          put(new THREE.CylinderGeometry(.016, .016, .004, 14), [px, py + .004, d - .001], [PI / 2, 0, 0], [1.25, 1, .80]),
          put(new THREE.TorusGeometry(.017, .0028, 6, 16, PI), [px, py + .002, d + .008], [PI, 0, 0]),
        );
      }
    }
    kit.add('metal', pulls, BRASS);
    kit.add('cloth', sheet(24, 14, (u, v) => { const a = u * 2 - 1, s = v * .46, z = d + .022 - s; return s < 0 ? V(0, 0, 0) : V(a * .30, .8175 + .001 * Math.sin(u * 20), Math.max(z, .03)); }, { up: true }), C('#ece5d4'));
    // Игрушечный парусник
    toySailboat(kit, -.22, .816, .21, .92);
    // Фарфоровая пастушка
    kit.at([.21, .816, .22], .5, () => {
      const wv = C('#eee8dc');
      kit.add('china', [lathe([[0, 0], [.040, 0], [.042, .008], [.036, .014], [.034, .020], [0, .020]], 26), lathe([[.034, .018], [.036, .034], [.028, .070], [.013, .100], [.016, .122], [.018, .136], [.007, .148], [0, .150]], 26, { smoothPts: 26, shape: (a, t) => 1 + .09 * (1 - t) * Math.cos(a * 9) }), ball(.0135, [0, .162, .001], 14), tube([[.014, .134, 0], [.030, .112, .012], [.022, .096, .026]], .0046, 7, { steps: 10 }), tube([[-.014, .134, 0], [-.032, .116, .004], [-.036, .098, .016]], .0046, 7, { steps: 10 })], wv);
      kit.add('china', [lathe([[.0355, .036], [.0325, .052]], 26), put(lathe([[.030, 0], [.018, .003], [.012, .010], [0, .012]], 20), [0, .172, -.002], [-.25, 0, 0])], C('#7f98b0'));
      kit.add('china', put(lathe([[.0142, 0], [.0125, .008], [0, .012]], 16), [0, .164, -.003], [-.4, 0, 0]), C('#6a4526'));
      kit.add('china', [ball(.010, [.040, .030, .016], 10), ball(.007, [.044, .042, .024], 8)], C('#e8e2d4'));
    });
  });
  kit.add('glass', chimney([NIGHT_AT[0], .915, NIGHT_AT[2]], .62));
  kit.at([NIGHT_AT[0], .818, NIGHT_AT[2]], 0, () => kit.add('metal', [lathe([[0, 0], [.044, 0], [.046, .005], [.030, .012], [.016, .022], [.018, .030]], 26), lathe([[.022, .082], [.020, .092], [.018, .098]], 22), tube([[.040, .010, 0], [.066, .022, 0], [.060, .044, 0], [.036, .040, 0]], .0034, 7, { steps: 14 })], BRASS));

  // ── Воздушные длинные до пола кисейные шторы на окнах в эстетике главной шторы веранды (мягкие широкие складки без резких полос!) ──
  for (const id of ['nursery-1', 'nursery-2']) {
    const ow = opening(id), Z = .118, hw = ow.w / 2 + .22;
    kit.at([0, 0, R.z0], 0, () => {
      rod(kit, ow.c - hw - .07, ow.c + hw + .07, 2.64, Z, C('#ece6d8'), .010, 'paint');
      for (const s of [-1, 1]) {
        kit.add('sheer', naturalCurtain(ow.c + s * hw, .31, .40, .05, 2.63, s, { folds: 5.5, depth: .015, seed: s * 2 + ow.c, nu: 56, nv: 28, billow: .028 }).translate(0, 0, Z - .034));
      }
    });
  }
  // Букетик цветущей вишни на солнечном подоконнике
  {
    const ow = opening('nursery-1');
    kit.at([ow.c + .28, ow.y0 + .022, R.z0 - .02], -.5, () => {
      kit.add('china', lathe([[0, .002], [.028, .002], [.033, .022], [.032, .062], [.025, .086], [.028, .095], [.026, .095], [.022, .084]], 18), C('#cfd6d2'));
      blossomBranch(kit, [0, .04, 0], 93, { h: .24, n: 3 });
    });
  }

  // ── Картина нашей усадьбы (акварель Astra) и вышивка в пяльцах в изящном тонком старинном багете ──
  picture(kit, [R.x0 + .012, 1.66, 4.96], PI / 2, .48, .36, null, { art: 'estateArt', k: .24, gilt: C('#88603c'), bin: 'wood', slip: BRASS, lean: .015 });
  embroideryHoop(kit, R.x0 + .012, 1.60, 5.64, PI / 2);
  picture(kit, [-5.75, 1.62, R.z1 - .010], PI, .34, .27, AT.engraving, { k: .22, gilt: C('#785232'), bin: 'wood', slip: BRASS, lean: .015 });
}

export function nightLight(glow) {
  const [x, , z] = NIGHT_AT;
  glow.shade.push(put(lathe([[.018, 0], [.030, .012], [.036, .034], [.030, .056], [.020, .064]], 26, { smoothPts: 22 }), [x, .840, z]));
  glow.flame.push(flameGeo([x, .912, z], .8));
}
