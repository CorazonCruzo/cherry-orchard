// Сени: вешалка, сундук, скамья, калоши у половика, фонарь на крюке. Всё, что берут в руки, выходя из дома.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, plane, onSheet, V, put, lathe, tube, sheet, sawn, lerp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { BRASS, COPPER, ball, jug, picture, drape, rod, flameGeo, blossomBranch, rug } from './furnish.js';
import { smooth } from '../core/util.js';

const PI = Math.PI;
export const LANTERN_AT = [5.62, 1.93, 3.70];
const hatGeo = (crown, dent, brim) => { const g = lathe(crown, 56, { smoothPts: 50, uvScale: [5, 1.4] }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z); if (q > .10) p.setY(i, y + (q - .10) * brim * Math.cos(a * 2)); else if (y > .06) p.setY(i, y - dent * Math.exp(-(x * x) / .0011) * smooth(.06, .11, y)); } g.computeVertexNormals(); return g; };

export function buildSeni(kit) {
  const R = room('seni');
  // ── Вешалка на правой стене: полка, доска с крючками ──
  kit.at([R.x1 - .020, 0, 3.50], -PI / 2, () => { const w = 1.46, tone = C('#5c3c24'); kit.add('wood', [bar(w, .13, .024, [0, 1.70, .012], [0, 0, 0], .006), bar(w + .06, .024, .27, [0, 1.93, .135], [0, 0, 0], .006), bar(w, .05, .018, [0, 1.905, .256], [0, 0, 0], .004), ...[-1, 1].map(s => { const k = new THREE.Shape(); k.moveTo(0, 0); k.lineTo(.23, 0); k.bezierCurveTo(.20, -.07, .10, -.06, .07, -.14); k.quadraticCurveTo(.05, -.20, 0, -.22); return put(sawn(k, .024, 8, .004), [s * (w / 2 - .08), 1.918, .010], [0, -PI / 2, 0]); })], tone); for (const x of [-.58, -.29, 0, .29, .58]) kit.add('iron', [tube([[x, 1.735, .024], [x, 1.755, .070], [x, 1.79, .088]], .0055, 7, { steps: 10 }), tube([[x, 1.700, .024], [x, 1.665, .055], [x, 1.675, .085], [x, 1.700, .090]], .0055, 7, { steps: 12 }), ball(.0095, [x, 1.79, .088], 8), ball(.0095, [x, 1.702, .090], 8)]);
    // льняной пыльник на крючке: мягкие складки, отложной воротник, лацканы, карман и пуговицы
    const cloth = C('#cfc2a2'), coat = (u, v) => { const a = u * TAU, sh = smooth(0, .13, v), s = Math.sin(a), c = Math.cos(a), hem = .032 * Math.sin(a * 2 + .6) + .018 * Math.sin(a * 5 - .9), y = lerp(1.66, .56 + hem, v), w0 = lerp(.048, .185, sh) + .064 * v, d = lerp(.026, .070, sh) + .052 * v, fold = 1 + (.24 * Math.sin(a * 5 + .8 + v * .9) + .12 * Math.sin(a * 9 - v * 1.6) + .06 * Math.sin(a * 13 + 1.2)) * smooth(.05, .9, v); return V(-.29 + s * w0 * fold + .018 * Math.sin(v * 4.2 + .4) * v, y - Math.abs(s) * .044 * sh * (1 - v), .110 + c * d * fold); }; kit.add('cloth', sheet(48, 22, coat, { uv: (u, v) => [u * 3, v * 4] }), cloth);
    for (const s of [-1, 1]) kit.add('cloth', tube([[-.29 + s * .146, 1.580, .110], [-.29 + s * .214, 1.43, .120], [-.29 + s * .222, 1.21, .134], [-.29 + s * .206, 1.02, .156]], t => .050 - .009 * t + .005 * Math.sin(t * 17), 10, { steps: 16, flat: .72, caps: false }), C('#c5b797'));
    kit.add('cloth', [sheet(14, 6, (u, v) => { const a = (u - .5) * 3.9; return V(-.29 + Math.sin(a) * (.062 + .044 * v), 1.674 - .082 * v + .022 * Math.cos(a), .110 + Math.cos(a) * (.042 + .048 * v)); }), sheet(2, 14, (u, v) => V(-.29 + (u - .5) * .018 + .004 * Math.sin(v * 9), lerp(1.58, .58, v), .196 + .038 * v + .006 * Math.sin(v * 11))), ...[-1, 1].map(s => bar(.095, .028, .012, [-.29 + s * .115, 1.08, .206], [0, s * .22, s * .06], .004))], C('#b4a482')); for (let i = 0; i < 5; i++) kit.add('china', put(lathe([[0, 0], [.0095, 0], [.0095, .003], [0, .004]], 10), [-.262, 1.46 - i * .15, .203 + i * .007], [PI / 2, 0, 0]), C('#6a5238'));
    // мягкая бордово-терракотовая шерстяная шаль с глубокими живыми складками и бахромой (вместо жёсткой коричневой дощечки)
    const shawlCol = C('#7c3834'), shawlFringe = C('#9c6e58');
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
    // Мягкие кисти бахромы по нижнему краю шали
    for (let i = 0; i < 15; i++) {
      const u = (i + .5) / 15, a = (u - .5) * 2, hem = .095 * Math.cos(a * 1.35) + .028 * Math.sin(a * 5.2 + .6);
      const fx = .58 + a * .198, fy = 1.02 - hem, fz = .114 + Math.cos(a * 1.2) * .036;
      kit.add('cloth', tube([[fx, fy, fz], [fx + a * .008, fy - .042, fz + .005], [fx + a * .012, fy - .075, fz + .002]], .0024, 5, { steps: 6 }), shawlFringe);
    }
    // шляпы: соломенная на свободном крючке правее пыльника (без пересечения), фетровая на полке
    kit.tilt([.16, 1.61, .125], [1.28, 0, .12], () => { kit.add('straw', hatGeo([[0, .098], [.060, .095], [.082, .080], [.0865, .030], [.092, .008], [.140, .004], [.196, .010]], .014, .16)); kit.add('cloth', lathe([[.0882, .012], [.0872, .030], [.0860, .040]], 48), C('#2b2a34')); }); kit.at([.40, 1.944, .130], .5, () => { kit.add('cloth', hatGeo([[0, .112], [.052, .114], [.080, .104], [.090, .060], [.094, .012], [.104, .004], [.138, .004], [.158, .014], [.156, .017]], .030, .26), C('#6b5f50')); kit.add('cloth', lathe([[.0962, .010], [.0945, .036]], 48), C('#2a241f')); });
    // аккуратная картонная коробка на верхней полке (убран врезавшийся в неё плоский лист)
    kit.at([-.44, 1.944, .135], .1, () => kit.add('raw', [bar(.36, .115, .21, [0, .058, 0], [0, 0, 0], .006), bar(.374, .022, .224, [0, .110, 0], [0, 0, 0], .004)], C('#a58d68'))); });
  // керамический кувшин-подставка в углу, в нём трость и сложенный зонт
  kit.at([7.10, 0, 2.84], 0, () => {
    kit.add('china', lathe([[0, 0], [.096, 0], [.108, .06], [.126, .22], [.118, .38], [.104, .44], [.116, .47], [.108, .47], [.096, .43], [.104, .22], [.088, .02], [0, .02]], 28, { smoothPts: 24 }), C('#687872'));
    kit.add('china', lathe([[.122, .30], [.120, .34]], 28), C('#3e4e4a'));
  });
  kit.tilt([7.13, .03, 2.86], [.08, .3, .11], () => { kit.add('wood', [tube([[0, 0, 0], [0, .84, 0], [.006, .885, 0], [.032, .915, 0], [.070, .905, 0], [.084, .870, 0]], t => .0095 + .0015 * t, 10, { steps: 34 })], C('#6a3f20')); kit.add('metal', lathe([[.0105, .78], [.0115, .782], [.0115, .800], [.0105, .802]], 14), C('#a5a094')); kit.add('iron', lathe([[0, 0], [.0085, 0], [.0085, .03]], 10)); }); kit.tilt([7.06, .03, 2.81], [.07, .1, -.08], () => { kit.add('cloth', lathe([[.004, .05], [.013, .09], [.030, .30], [.034, .48], [.026, .62], [.012, .68]], 48, { smoothPts: 26, shape: a => 1 + .20 * Math.cos(a * 8) }), C('#25262c')); kit.add('cloth', put(new THREE.TorusGeometry(.033, .0035, 5, 22), [0, .44, 0], [PI / 2, 0, 0]), C('#17181c')); kit.add('iron', tube([[0, 0, 0], [0, .76, 0]], .0042, 7)); kit.add('wood', tube([[0, .70, 0], [0, .84, 0], [.010, .880, 0], [.040, .896, 0], [.062, .866, 0]], .0088, 9, { steps: 24 }), C('#7a5028')); }); occupy(7.1, 2.84, .34, .34, { y1: .9, ao: false });

  // ── Медная садовая лейка с латунным ситечком у сундука ──
  kit.at([5.46, 0, 4.02], .65, () => {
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
  }); occupy(5.46, 4.02, .38, .26, { y1: .35 });

  // ── Деревенский тканый половичок поперёк сосновых досок сеней (от двери столовой к крыльцу и скамье) ──
  rug(kit, 6.14, 4.18, 1.98, .66, CLOTH_AT.runner, { ry: PI / 2 - .03, fringe: true, lift: .007 });

  // ── Сундук: сосна, полосы потемневшего железа, замок (выдвинут за плинтус сеней +4.2 см — без врезания в панель) ──
  occupy(5.39, 3.30, .54, .98, { y1: .54 }); kit.at([5.102, 0, 3.30], PI / 2, () => { const w = .96, d = .52, h = .40, k = C('#6b4a2c'); for (let i = 0; i < 3; i++) kit.add('raw', bar(w, .128, .026, [0, .075 + i * .130, d - .013], [0, 0, 0], .005), k); for (const s of [-1, 1]) kit.add('raw', bar(.026, .39, d - .05, [s * (w / 2 - .013), .205, d / 2], [0, 0, 0], .005), k); kit.add('raw', bar(w, .39, .02, [0, .205, .015]), k); kit.add('raw', sheet(2, 12, (u, v) => { const a = (v - .5) * 1.7; return V((u - .5) * (w + .03), h + .024 + (Math.cos(a) - Math.cos(.85)) * .20, d / 2 + Math.sin(a) / Math.sin(.85) * (d / 2 + .014)); }, { uv: (u, v) => [u * w, v * .6], up: true }), C('#74502f')); for (const s of [-1, 1]) kit.add('raw', put(lathe([[0, 0], [1, 0]], 24, { arc: PI, start: PI / 2 }), [s * (w / 2 + .014), h + .010, d / 2], [0, 0, 0], [.001, 1, 1]), k); kit.add('raw', [bar(w + .03, .038, .018, [0, h + .026, d + .006], [0, 0, 0], .004), ...[-1, 1].map(s => bar(.018, .10, d + .01, [s * (w / 2 + .006), h + .036, d / 2], [0, 0, 0], .004))], C('#5e3f25'));
    const iron = []; for (const x of [-.36, 0, .36]) { iron.push(bar(.052, h - .01, .006, [x, h / 2 + .01, d + .004], [0, 0, 0], .001)); iron.push(sheet(1, 12, (u, v) => { const a = (v - .5) * 1.72; return V(x + (u - .5) * .052, h + .029 + (Math.cos(a) - Math.cos(.85)) * .20, d / 2 + Math.sin(a) / Math.sin(.85) * (d / 2 + .016)); }, { up: true })); for (let i = 0; i < 4; i++) iron.push(ball(.006, [x, .06 + i * .105, d + .008], 6)); } iron.push(bar(w + .012, .040, .007, [0, .035, d + .004], [0, 0, 0], .001)); for (const s of [-1, 1]) for (const y of [.035, .37]) iron.push(bar(.09, .06, .008, [s * (w / 2 - .038), y, d + .004], [0, 0, 0], .002)); iron.push(bar(.105, .125, .010, [0, h - .045, d + .009], [0, 0, 0], .004)); for (const s of [-1, 1]) iron.push(tube([[s * (w / 2 + .006), .27, d / 2 - .07], [s * (w / 2 + .034), .245, d / 2 - .06], [s * (w / 2 + .034), .245, d / 2 + .06], [s * (w / 2 + .006), .27, d / 2 + .07]], .0065, 7, { steps: 16 })); kit.add('iron', iron); kit.add('metal', put(lathe([[0, 0], [.013, 0], [.013, .003], [0, .004]], 14), [0, h - .05, d + .014], [PI / 2, 0, 0]), BRASS); });
  // ── Скамья под окном, на ней корзина и глиняный кувшин ──
  occupy(6.27, 2.90, 1.06, .36, { y0: .40, y1: .46 }); kit.at([6.27, 0, 2.90], 0, () => { const k = C('#8d7350'); kit.add('raw', [bar(1.08, .040, .165, [0, .445, -.085], [0, 0, 0], .009), bar(1.06, .040, .165, [.004, .444, .087], [0, .004, 0], .009), bar(.80, .070, .026, [0, .20, 0], [0, 0, 0], .005), ...[-1, 1].flatMap(s => [bar(.042, .43, .30, [s * .41, .213, 0], [0, 0, s * .03], .008)])], k); });
  jug(kit, [6.56, .466, 2.89], .92, '#9a623c', -.8);
  // ── Небольшая старинная гравюра ровно по центру простенка слева от окна (без захода на наличник) и живая занавеска ──
  picture(kit, [5.33, 1.84, R.z0 + .018], 0, .34, .26, AT.engraving, { k: .34, gilt: C('#6b482c'), bin: 'wood' });
  { const o = opening('seni'), w = o.w / 2 + .14; kit.at([0, 0, R.z0], 0, () => { rod(kit, o.c - w - .04, o.c + w + .04, 2.46, .112, C('#6a4a2e'), .008, 'wood'); for (const s of [-1, 1]) kit.add('sheer', drape(v => { const t = 1 - v, k = .20 + .14 * Math.pow(Math.abs(t - .55) * 1.6, 1.6); return s < 0 ? [o.c - w, o.c - w + k] : [o.c + w - k, o.c + w]; }, .76, 2.45, { folds: 5, depth: .014, seed: s * 4 + 2, nu: 32, nv: 16, uvk: [.75, 1] }).translate(0, 0, .078)); }); }
  kit.at([6.06, .468, 2.90], .3, () => { const k = 18, w = []; for (let j = 0; j < 7; j++) { const y = .012 + j * .022, R = .112 + .032 * Math.sin(j / 7 * 1.5), p = []; for (let i = 0; i <= k * 2; i++) { const a = i / (k * 2) * TAU, q = R + .0026 * (i + j & 1 ? 1 : -1); p.push([Math.sin(a) * q * 1.25, y, Math.cos(a) * q]); } w.push(tube(p, .0076, 6, { closed: true })); } for (let i = 0; i < k; i++) { const a = i / k * TAU; w.push(tube([[Math.sin(a) * .137, 0, Math.cos(a) * .110], [Math.sin(a) * .180, .155, Math.cos(a) * .144]], .0048, 5)); } const rim = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; rim.push([Math.sin(a) * .181, .160, Math.cos(a) * .145]); } w.push(tube(rim, .0092, 7, { closed: true }), tube([[-.180, .158, 0], [-.150, .27, .004], [0, .335, .006], [.150, .27, .004], [.180, .158, 0]], .0075, 7, { steps: 30 }), lathe([[0, .012], [.12, .012]], 20)); kit.add('raw', w, C('#a07c48')); kit.add('cloth', sheet(22, 16, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, q = Math.max(Math.abs(a), Math.abs(b)); return V(a * .165 + .01 * Math.sin(b * 7), .150 + .018 * Math.sin(a * 5 + b * 3) - .055 * smooth(.62, 1, q) * (q === Math.abs(a) ? 1 : .8), b * .125 + .008 * Math.sin(a * 9)); }, { uv: (u, v) => [u * 1.5, v * 1.2], up: true }), C('#d9d0b8')); blossomBranch(kit, [-.02, .12, .01], 83, { h: .34, n: 4 }); });
  // ── Половик, калоши, ведро ──
  kit.at([6.86, 0, 4.86], .06, () => { kit.add('weave', onSheet(sheet(10, 16, (u, v) => V((u - .5) * .52, .013 + .0015 * Math.sin(u * 9 + v * 13), (v - .5) * .84), { up: true }), CLOTH_AT.mat, { turn: true })); kit.add('raw', [bar(.52, .012, .014, [0, .006, -.42]), bar(.52, .012, .014, [0, .006, .42]), bar(.014, .012, .84, [-.26, .006, 0]), bar(.014, .012, .84, [.26, .006, 0])], C('#7a6038')); });
  for (const [x, z, a] of [[6.42, 4.62, -PI / 2 + .16], [6.44, 4.77, -PI / 2 - .05]]) kit.at([x, 0, z], a, () => { const N = 46, sole = (u, k = 1) => { const a = u * TAU, z = Math.cos(a) * .143, w = (.047 + .008 * Math.sin((z + .14) * 11) - .010 * smooth(.02, -.10, z)) * k; return [Math.sin(a) * w * (1 - .12 * smooth(.09, .143, Math.abs(z))), z * (k * .5 + .5)]; }; kit.add('rubber', [sheet(N, 10, (u, v) => { const [x, z] = sole(u, 1 + .10 * Math.sin(v * PI) - .16 * smooth(.6, 1, v)), top = z > .02 ? .078 : .064 + .034 * smooth(-.04, -.12, z); return V(x, .006 + v * top, z); }), sheet(16, 12, (u, v) => { const t = v, z = lerp(.012, .138, t), w = (.050 + .006 * Math.sin((z + .14) * 11)) * (1 - .30 * smooth(.09, .14, z)); return V((u * 2 - 1) * w, .084 + .020 * Math.cos((u - .5) * PI) * (1 - .6 * t) - .034 * smooth(.6, 1, t) - .02 * Math.pow(Math.abs(u * 2 - 1), 3), z); }, { up: true }), lathe([[0, 0], [1, 0], [1.02, .004], [1, .010]], N).scale(.052, 1, .145)]); kit.add('cloth', sheet(14, 14, (u, v) => { const [x, z] = sole(u, .92 * Math.max(v, .02)); return V(x, .016, z * Math.max(v, .02)); }), C('#6a1e1c')); });
}
/** Керосиновый фонарь «летучая мышь»: жестяной бак, дуги, стекло. Висит на крюке балки. */
export function buildLantern(kit, glow) {
  const [x, y, z] = LANTERN_AT, top = room('seni').h - .15; kit.at([x, 0, z], .5, () => { const b = y - .10; kit.add('iron', [lathe([[0, b], [.066, b], [.070, b + .008], [.070, b + .042], [.060, b + .056], [.030, b + .064], [.030, b + .086], [.044, b + .092], [.044, b + .100]], 34), lathe([[.052, b + .236], [.046, b + .246], [.030, b + .254], [.030, b + .276], [.046, b + .284], [.040, b + .300], [.014, b + .310], [0, b + .311]], 30), ...[-1, 1].map(s => tube([[s * .062, b + .040, 0], [s * .094, b + .075, 0], [s * .098, b + .17, 0], [s * .088, b + .255, 0], [s * .036, b + .282, 0]], .0078, 9, { steps: 30 })), tube([[-.092, b + .20, 0], [-.090, b + .32, 0], [0, b + .420, 0], [.090, b + .32, 0], [.092, b + .20, 0]], .0024, 6, { steps: 34 }), ...[0, 1, 2, 3].map(i => { const a = i * TAU / 4 + .78; return tube([[Math.sin(a) * .047, b + .098, Math.cos(a) * .047], [Math.sin(a) * .064, b + .165, Math.cos(a) * .064], [Math.sin(a) * .050, b + .238, Math.cos(a) * .050]], .0016, 5, { steps: 12 }); }), tube([[0, top, 0], [0, top - .05, 0], [.012, b + .425, 0], [0, b + .408, 0], [-.012, b + .424, 0]], .0040, 7, { steps: 20 }), tube([[0, b + .422, 0], [0, top - .05, 0]], .0022, 5)]); glow.pane.push(put(lathe([[.040, .098], [.058, .125], [.061, .165], [.054, .210], [.045, .238]], 30, { smoothPts: 24 }), [x, b, z])); glow.flame.push(flameGeo([x, b + .108, z], 1.1)); });
}
