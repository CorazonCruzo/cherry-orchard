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
    for (const [g, m] of [[body, 36], [neck, 36], [head, 56]]) {
      const n = g.attributes.normal, rows = n.count / (m + 1);
      for (let i = 0; i < rows; i++) {
        const p = i * (m + 1), q = p + m, v = V(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize();
        n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z);
      }
    }
    const paint = [body, neck, head];
    for (const s of [-1, 1]) {
      // Ноги точно приходят в верх копыта над перекладинами полозьев (передняя перекладина y_top = .125, задняя = .122 — ноль утопления!)
      paint.push(
        tube([[s * .066, .545, .176], [s * .070, .49, .204], [s * .082, .37, .262], [s * .074, .26, .345], [s * .076, .148, .420]], t => (.046 - .027 * smooth(.05, .58, t) + .004 * smooth(.8, 1, t)) * Math.sqrt(smooth(-.05, .17, t)), 14, { steps: 30 }),
        tube([[s * .062, .585, -.168], [s * .070, .52, -.194], [s * .086, .39, -.230], [s * .076, .28, -.345], [s * .078, .145, -.400]], t => (.060 - .040 * smooth(.05, .58, t) + .003 * smooth(.8, 1, t)) * Math.sqrt(smooth(-.05, .19, t)), 14, { steps: 30 }),
      );
      const e = headAt(.055, s * .74, -.004);
      paint.push(put(lathe([[.0085, 0], [.0128, .008], [.0150, .020], [.0138, .036], [.0092, .052], [.0036, .064], [.0004, .069]], 20, { shape: (a, t) => 1 - .62 * Math.exp(-((Math.min(a, TAU - a)) ** 2) / .55) * smooth(.02, .22, t) }), [e.x, e.y, e.z], [.04, s * .55, -s * .16], [1.16, .92, .95]));
    }
    kit.add('dapple', paint, grey);
    // Тёмный живой глаз, веко, ноздри и линия губ
    kit.add('china', [-1, 1].map(s => { const p = headAt(.300, s * 1.16, -.0050); return ball(.0102, [p.x, p.y, p.z], 18); }), C('#1a100b'));
    kit.add('china', [-1, 1].map(s => { const p = headAt(.288, s * 1.10, .0040); return ball(.0014, [p.x, p.y, p.z], 8); }), C('#f5efe4'));
    for (const s of [-1, 1]) {
      kit.add('dapple', [tube([[.352, 1.20], [.338, 1.02], [.304, .945], [.268, 1.00], [.248, 1.17]].map(([t, a]) => headAt(t, s * a, .0010)), t => .0034 * Math.sin(Math.PI * (.10 + .80 * t)), 8, { steps: 20 }), tube([[.350, 1.22], [.325, 1.36], [.295, 1.38], [.262, 1.30], [.250, 1.18]].map(([t, a]) => headAt(t, s * a, .0002)), t => .0022 * Math.sin(Math.PI * (.10 + .80 * t)), 8, { steps: 18 })], C('#c6bfb2'));
      kit.add('paint', [tube([[.905, .98], [.922, 1.00], [.932, 1.10], [.924, 1.20]].map(([t, a]) => headAt(t, s * a, .0004)), t => .0021 * Math.sin(Math.PI * (.10 + .8 * t)), 6, { steps: 12 }), tube([.80, .84, .88, .92, .955].map(t => headAt(t, s * (2.02 + (t - .9) * .5), .0006)), t => .0011 * (.4 + .6 * t), 5, { steps: 12 })], C('#3a2a26'));
    }
    // Аккуратные копыта, стоящие ровно НА перекладинах полозьев (y = .126 спереди и y = .122 сзади — ни миллиметра в текстуре!)
    const hoofGeo = () => lathe([[0, 0], [.024, 0], [.025, .005], [.022, .024], [.018, .034], [0, .034]], 18, { shape: a => 1 + .16 * Math.cos(a) });
    kit.add('paint', [-1, 1].flatMap(s => [
      put(hoofGeo(), [s * .076, .1255, .422]),
      put(hoofGeo(), [s * .078, .1220, -.400]),
    ]), dark);
    // Пышная льняная грива, чёлка и хвост
    const hair = [];
    for (let i = 0; i < 116; i++) {
      const t = lerp(.16, .97, r()), p = neckAt(t, 0, -.004), s = r() < .72 ? 1 : -1, l = r.range(.07, .13) * (1.05 - .25 * t);
      const w1 = neckAt(t, s * 1.1, .007), w2 = neckAt(Math.max(0, t - l * 1.5), s * 1.5, .009);
      hair.push(tube([[r.gauss() * .006, p.y, p.z], [s * .020, p.y + .001, p.z + .006], [w1.x, w1.y - l * .10 + r.gauss() * .004, w1.z + r.gauss() * .008], [w2.x + s * .004 * r(), p.y - l * .85, lerp(w1.z, w2.z, .4) + .010 + r.gauss() * .014]], .0025, 4, { steps: 7, caps: false }));
    }
    for (let i = 0; i < 20; i++) {
      const f = r.gauss() * .34, a0 = headAt(.02, f * .5, .002), a1 = headAt(.12, f * .8, .006), a2 = headAt(r.range(.24, .33), f, .004);
      hair.push(tube([[a0.x, a0.y + .004, a0.z], [a1.x, a1.y, a1.z], [a2.x, a2.y, a2.z]], .0024, 4, { steps: 6, caps: false }));
    }
    for (let i = 0; i < 48; i++) {
      const a = r.gauss() * .022, b = r.gauss() * .020;
      hair.push(tube([[a * .3, .640, -.255], [a * .7, .625 + b * .3, -.315], [a, .52 + b, -.365 + b], [a * 1.5, .38 + r.gauss() * .03, -.372 + b]], .0026, 4, { steps: 9, caps: false }));
    }
    kit.add('cloth', hair, C('#dfd4bc'));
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
      tube([headAt(.80, 1.72, .003), neckAt(.62, 1.5, .020), neckAt(.34, 1.25, .010), neckAt(.20, .55, .006), neckAt(.17, 0, .006), neckAt(.20, -.55, .006), neckAt(.34, -1.25, .010), neckAt(.62, -1.5, .020), headAt(.80, -1.72, .003)], .0032, 6, { steps: 56 }),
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
  // Геометрия нижней дуги полозьев: y_bot(z) = y0 + K * z^2 (y0 = .012, K = .20, z ∈ [-.56, .56])
  const y0 = .012, K = .20, floorY = .0015, MAX_A = .195;
  const applyRoll = th => {
    const c = Math.cos(th), s = Math.sin(th), t = Math.tan(th);
    // Точка касания с полом на параболе полоза: dy'/dz = 2*K*z*cos(th) - sin(th) = 0 -> z* = tan(th) / (2*K)
    const zStar = Math.max(-.52, Math.min(.52, t / (2 * K)));
    const yBot = y0 + K * zStar * zStar;
    const yMin = yBot * c - zStar * s;
    const zRot = yBot * s + zStar * c;
    pivot.rotation.x = th;
    pivot.position.y = floorY - yMin; // нижняя касательная точка ВСЕГДА строго на y = floorY (0.000 мм провала!)
    pivot.position.z = zStar - zRot;  // честное качение без скольжения
  };
  let angle = 0, vel = 0, lean = 0, lastSign = 0, steppedThisFrame = false;
  const _eyeW = V(), _lookW = V();
  applyRoll(0);
  const stepPhysics = dt => {
    if (Math.abs(angle) < 1e-4 && Math.abs(vel) < 1e-4 && Math.abs(lean) < 1e-4) return;
    const step = Math.min(dt, .04);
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
    applyRoll(angle);
  };
  return {
    group: root,
    get angle() { return angle; },
    get velocity() { return vel; },
    get lean() { return lean; },
    setAngle(th) { angle = Math.max(-MAX_A, Math.min(MAX_A, th)); vel = 0; applyRoll(angle); },
    /** Минимальная мировая координата Y всей дуги полозьев (проверка: 0.000 мм провала под пол!). */
    rockerMinWorldY() {
      root.updateMatrixWorld(true);
      let m = 1e9; const p = V();
      for (let i = 0; i <= 40; i++) {
        const z = (i / 40 - .5) * 1.12, y = y0 + K * z * z;
        for (const s of [-.118, .118]) { p.set(s, y, z).applyMatrix4(pivot.matrixWorld); if (p.y < m) m = p.y; }
      }
      return m;
    },
    /** Мягкий живой толчок лошадки: упругий маятник с честным разворотом без залипания на упоре! */
    kick(v = .42) {
      const dir = Math.abs(vel) > .04 ? Math.sign(vel) : (angle > .02 ? -1 : 1);
      vel = Math.max(-.54, Math.min(.54, vel + dir * v));
    },
    /** Импульс таза / перенос веса верхом (dir: +1 вперёд ↑, −1 назад ↓): качается в резонанс, как настоящая деревянная качалка! */
    pump(dir, dt) {
      const targetLean = dir * .085;
      lean += (targetLean - lean) * Math.min(1, dt * 11);
      if (dir !== 0) {
        const inPhase = vel * dir >= -.03 ? 1.35 : .88;
        vel += dir * 1.55 * inPhase * dt;
        vel = Math.max(-.62, Math.min(.62, vel));
      }
      stepPhysics(dt);
      steppedThisFrame = true;
    },
    /** Точная мировая позиция и взгляд всадника в седле (прямо поверх ушек и гривы в комнату — синхронно кадр в кадр!). */
    riderPose(outEye = _eyeW, outLook = _lookW) {
      root.updateMatrixWorld(true);
      outEye.set(0, 1.135 - Math.abs(lean) * .14, -.12 + lean * .50).applyMatrix4(pivot.matrixWorld);
      outLook.set(0, .90 - lean * .30, 1.55).applyMatrix4(pivot.matrixWorld);
      const dx = outLook.x - outEye.x, dy = outLook.y - outEye.y, dz = outLook.z - outEye.z;
      const horiz = Math.hypot(dx, dz) || 1;
      return { eye: outEye, look: outLook, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, horiz) - angle * .35 };
    },
    update(dt) {
      if (steppedThisFrame) { steppedThisFrame = false; return; }
      stepPhysics(dt);
    },
  };
}

/**
 * Интерактивный деревянный расписной волчок на гладких половицах детской:
 * — зажим + оттягивание в сторону задают реальную силу (длительность/длину потяга) и направление запуска;
 * — живой физический бег по половицам с гироскопическим закручиванием, упругим отскоком от мебели и стен,
 *   прецессией при замедлении и естественным заваливанием на бок там, где остановился!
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

  let omega = 0, spinAng = .4, precAng = .8, tilt = 1.04, aiming = false, aimPow = 0, aimDirX = 0, aimDirZ = 0, bounceCD = 0;
  const apply = () => {
    root.position.set(px, baseY, pz);
    spinG.rotation.y = spinAng;
    tiltG.rotation.z = tilt;
    prec.rotation.y = precAng;
    prec.position.y = Math.sin(tilt) * .005;
  };
  apply();
  return {
    group: root,
    get pos() { return [px, baseY, pz]; },
    get vel() { return [vx, vz]; },
    get omega() { return omega; },
    get spinning() { return omega > 1.2; },
    /** Прицеливание при зажатии: волчок приподнимается вертикально, чуть наклоняется в сторону запуска и мелко дрожит от напряжения. */
    aim(power, dx = 0, dz = 0) {
      aiming = true;
      aimPow = Math.max(0, Math.min(1, power));
      aimDirX = dx; aimDirZ = dz;
      const a = Math.atan2(dx, dz);
      tilt = .05 + .14 * aimPow;
      precAng = a + PI / 2;
      spinAng += .16 * (.4 + aimPow);
      apply();
    },
    cancelAim() { aiming = false; },
    /** Честный физический запуск: сила (0.2..1.0) и вектор направления на полу (dirX, dirZ). */
    launch(power = .6, dirX = 0, dirZ = 0) {
      aiming = false;
      const p = Math.max(.18, Math.min(1, power));
      const len = Math.hypot(dirX, dirZ);
      const ang = len > .05 ? Math.atan2(dirZ, dirX) : (Math.random() * TAU);
      const nx = len > .05 ? dirX / len : Math.cos(ang);
      const nz = len > .05 ? dirZ / len : Math.sin(ang);
      omega = Math.min(76, Math.max(22 + p * 52, omega * .35 + 22 + p * 52));
      const speed = .20 + p * 1.18;
      vx = nx * speed;
      vz = nz * speed;
      tilt = .04 + .06 * (1 - p);
      precAng = Math.atan2(nx, nz);
      apply();
    },
    spin() {
      const a = Math.random() * TAU;
      this.launch(.55, Math.cos(a), Math.sin(a));
    },
    update(dt) {
      if (bounceCD > 0) bounceCD = Math.max(0, bounceCD - dt);
      if (aiming) {
        spinAng += (2.5 + 8.0 * aimPow) * dt;
        apply();
        return;
      }
      if (omega <= .05 && Math.abs(tilt - 1.04) < .004 && Math.hypot(vx, vz) < .004) return;
      if (omega > .05) {
        // Плавное затухание вращения (слабый запуск ~3.5 с, полный бросок ~12 с)
        omega = Math.max(0, omega - (1.85 + omega * .145) * dt);
        spinAng += omega * dt;
        const slow = 1 - Math.min(1, omega / 26);
        const targetTilt = .025 + slow * slow * .52 + (omega < 4 ? (1 - omega / 4) * .54 : 0);
        tilt += (targetTilt - tilt) * Math.min(1, dt * 5.8);
        precAng += (1.9 + 8.8 * slow) * dt;
        // Реальное движение по полу + лёгкое гироскопическое закручивание траектории (эффект Магнуса/прецессии)
        const spd = Math.hypot(vx, vz);
        if (spd > .005) {
          const curve = .34 * (1 - slow * .4) * dt;
          const nvx = vx * Math.cos(curve) - vz * Math.sin(curve);
          const nvz = vx * Math.sin(curve) + vz * Math.cos(curve);
          const drag = Math.exp(-.95 * dt);
          vx = nvx * drag; vz = nvz * drag;
        } else {
          // На излёте волчок слегка описывает маленькую спираль от наклона оси
          const drift = .085 * slow * Math.min(1, omega / 5);
          vx = Math.cos(precAng) * drift;
          vz = Math.sin(precAng) * drift;
        }
        let nx = px + vx * dt, nz = pz + vz * dt, hitWall = false;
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
        if (hitWall && bounceCD <= 0 && Math.hypot(vx, vz) > .14) {
          bounceCD = .16;
          onBounce?.(Math.min(1, Math.hypot(vx, vz)));
        }
      } else {
        omega = 0; vx *= .82; vz *= .82;
        tilt += (1.04 - tilt) * Math.min(1, dt * 7);
        precAng += (1.04 - tilt) * 2.2 * dt;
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
