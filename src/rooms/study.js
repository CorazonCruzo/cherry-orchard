// Кабинет отца — в едином воздушном дачном духе дома: светлые выцветшие обои и панели,
// стройный ореховый письменный стол на точёных ножках, лёгкое резное кресло, живая кисея у приоткрытого окна,
// пыльный луч солнца, портрет, след проданной картины, часы и глобус.
import * as THREE from 'three';
import { occupy, room, opening, gapAt } from './plan.js';
import { C, bar, run, frame, fielded, plane, onSheet, leg, V, put, lathe, tube, sheet, sawn, mesh, merge, shelfOfBooks, book, lerp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { WALNUT, BRASS, TARNISH, cushion, ball, bookcase, picture, drape, rod, blossomBranch, flameGeo, chimney, rug } from './furnish.js';
import { rng, tint } from '../core/util.js';

const PI = Math.PI, r = rng(851);
export const DESK_AT = [-5.08, 9.08], DESK = [1.50, .80, .765], DESK_LAMP = [-4.58, 1.075, 9.10], CLOCK_AT = [-5.02, 1.44, room('study').z1 - .16];

/** Изящный усадебный письменный стол на точёных ножках: два подстольных ящика, выгоревшее зелёное сукно, бумаги и лампа. */
function desk(kit) {
  const [x, z] = DESK_AT, [w, d, h] = DESK; occupy(x, z, w, d, { y0: .62, y1: h }); kit.at([x, 0, z], 0, () => {
    const g = [], tone = C('#6f472b'), lx = w / 2 - .085, lz = d / 2 - .08;
    // столешница с мягкой калёвкой и подстолье с двумя невысокими ящиками
    g.push(bar(w, .030, d, [0, h - .015, 0], [0, 0, 0], .009), bar(w - .09, .125, d - .09, [0, h - .092, 0], [0, 0, 0], .005));
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.push(put(leg(h - .03, .027, 14), [a * lx, 0, b * lz]));
    // проножка-связка внизу для изящного силуэта
    for (const a of [-1, 1]) g.push(tube([[a * lx, .17, -lz], [a * lx, .17, lz]], .010, 7));
    g.push(tube([[-lx, .17, -lz * .45], [lx, .17, -lz * .45]], .011, 7));
    // фасады двух ящиков со стороны кресла и декоративная филёнка спереди
    for (const s of [-1, 1]) {
      const cx = s * (w * .23);
      for (const q of fielded(w * .40, .102, cx, h - .092, d / 2 - .044, .55)) g.push(q);
      kit.add('metal', [tube([[cx - .038, h - .090, d / 2 - .036], [cx - .032, h - .105, d / 2 - .020], [cx + .032, h - .105, d / 2 - .020], [cx + .038, h - .090, d / 2 - .036]], .0034, 5, { steps: 10 })], BRASS);
      for (const q of fielded(w * .40, .102, 0, 0, 0, .55)) g.push(put(q, [cx, h - .092, -(d / 2 - .044)], [0, PI, 0]));
    }
    kit.add('wood', g, tone);
    // выгоревшее сукно и латунная жилка по кромке
    kit.add('cloth', put(plane(w - .18, d - .18, 0, 0, 0), [0, h + .0012, 0], [-PI / 2, 0, 0]), C('#3e5e46'));
    kit.add('cloth', put(sheet(20, 1, (u, v) => { const a = u * TAU; return V(Math.sin(a) * .28 * v, 0, Math.cos(a) * .14 * v); }, { up: true, uv: (u, v) => [Math.sin(u * TAU) * v * .4, Math.cos(u * TAU) * v * .3] }), [-.06, h + .0020, .14]), C('#567354'));
    kit.add('metal', put(frame([[0, 0], [.004, .0020], [.008, 0]], w - .18, d - .18), [0, h + .0006, 0], [-PI / 2, 0, 0]), TARNISH);
    kit.at([0, h + .002, 0], 0, () => {
      // чернильный прибор: поднос, две чернильницы, перо
      kit.at([-.02, 0, -.18], 0, () => { kit.add('metal', [bar(.28, .011, .12, [0, .006, 0], [0, 0, 0], .005), bar(.25, .006, .020, [0, .013, .044], [0, 0, 0], .002), ...[-1, 1].flatMap(s => [lathe([[0, .012], [.028, .012], [.030, .020], [.026, .030], [.024, .050], [.017, .056], [.020, .060], [.018, .070], [.009, .082], [.006, .094], [0, .098]], 16).translate(s * .080, 0, -.016)]), lathe([[.006, .012], [.009, .020], [.006, .048], [.009, .064], [.004, .076]], 12).translate(0, 0, -.016)], BRASS); kit.add('crystal', [-1, 1].map(s => bar(.048, .028, .048, [s * .080, .028, -.016], [0, .78, 0], .006)), C('#9fb0b8')); });
      kit.tilt([.03, .024, -.12], [0, 1.42, .10], () => { kit.add('wood', tube([[0, 0, -.085], [0, .002, .09]], t => .0030 + .0014 * Math.sin(t * 3), 6), C('#3e281a')); kit.add('metal', tube([[0, -.001, -.085], [0, -.004, -.112]], t => .0028 - .0024 * t, 5), TARNISH); });
      // бумаги: стопки, счета, объявление о торгах
      const stack = (x, z, a, w, d, n, box) => kit.at([x, 0, z], a, () => { let y = 0; for (let i = 0; i < n; i++) { const t = r.range(.004, .012), b = r.range(-.05, .05), q = [put(plane(w, d, 0, 0, 0, false), [0, 0, 0], [-PI / 2, 0, 0])]; kit.at([r.gauss() * .008, y, r.gauss() * .008], b, () => { kit.add('print', onSheet(put(q[0], [0, t, 0]), i === n - 1 ? box : AT.script)); for (const [ry, l, o] of [[0, w, d / 2], [PI, w, d / 2], [PI / 2, d, w / 2], [-PI / 2, d, w / 2]]) kit.add('print', onSheet(put(plane(l, t, 0, t / 2, o, false), [0, 0, 0], [0, ry, 0]), AT.pages)); }); y += t; } });
      stack(-.48, -.14, .12, .21, .29, 5, AT.script); stack(-.50, .18, -.24, .21, .29, 3, AT.script); stack(.20, .20, .10, .195, .29, 1, AT.news); stack(-.06, .14, -.05, .205, .28, 1, AT.script);
      // письма, перевязанные бечёвкой
      kit.at([.24, 0, -.16], .42, () => { for (let i = 0; i < 6; i++) kit.at([r.gauss() * .003, i * .0052, r.gauss() * .003], r.range(-.03, .03), () => { kit.add('print', onSheet(put(plane(.165, .112, 0, 0, 0, false), [0, .005, 0], [-PI / 2, 0, 0]), AT.letter)); for (const [ry, l, o] of [[0, .165, .056], [PI, .165, .056], [PI / 2, .112, .0825], [-PI / 2, .112, .0825]]) kit.add('print', onSheet(put(plane(l, .0048, 0, .0025, o, false), [0, 0, 0], [0, ry, 0]), AT.pages)); }); const y = .0335; kit.add('raw', [tube([[-.0845, 0, .004], [-.0845, y, .004], [.0845, y, -.002], [.0845, 0, -.002]], .0014, 4), tube([[.006, 0, -.058], [.006, y, -.058], [.002, y, .058], [.002, 0, .058]], .0014, 4), tube([[.004, y, 0], [.026, y + .008, .014], [.030, y + .002, .026], [.004, y + .001, 0]], .0012, 4, { steps: 8 }), tube([[.004, y, 0], [-.020, y + .009, .016], [-.030, y + .002, .020], [.004, y + .001, 0]], .0012, 4, { steps: 8 }), tube([[.004, y, 0], [.030, y - .002, -.022], [.052, y - .003, -.020]], .0012, 4, { steps: 6 })], C('#a58a5c')); });
      // очки и лупа
      kit.at([.02, .009, .18], -.35, () => { const w = .0011; kit.add('metal', [...[-1, 1].map(s => put(new THREE.TorusGeometry(.0205, w, 5, 18), [s * .031, .010, 0], [-1.05, 0, 0], [1.12, 1, 1])), tube([[-.009, .016, 0], [0, .021, 0], [.009, .016, 0]], w, 4, { steps: 6 }), ...[-1, 1].map(s => tube([[s * .054, .014, .0], [s * .055, .006, -.05], [s * .050, .002, -.105], [s * .044, .001, -.118]], w, 4, { steps: 8 }))], BRASS); kit.add('glass', [-1, 1].map(s => put(new THREE.CircleGeometry(.020, 14), [s * .031, .010, 0], [-1.05, 0, 0], [1.12, 1, 1]))); });
      kit.at([.44, .010, .24], .8, () => { kit.add('metal', put(new THREE.TorusGeometry(.036, .0038, 6, 22), [0, 0, 0], [PI / 2, 0, 0]), BRASS); kit.add('glass', put(new THREE.CircleGeometry(.035, 18), [0, .001, 0], [-PI / 2, 0, 0])); kit.add('wood', tube([[.040, 0, 0], [.060, 0, 0], [.10, 0, 0], [.145, -.002, 0]], t => .0044 + .0038 * Math.sin(Math.min(1, t * 1.15) * PI * .85), 7, { steps: 10 }), C('#4a2d1b')); });
    });
    // лампа: латунная ножка и резервуар
    kit.at([DESK_LAMP[0] - x, h, DESK_LAMP[2] - z], 0, () => { const y = DESK_LAMP[1] - h; kit.add('metal', [lathe([[0, 0], [.074, 0], [.078, .006], [.070, .016], [.040, .028], [.020, .040], [.014, .060], [.021, .084], [.014, .106], [.017, .128], [.040, .146], [.056, .172], [.054, .198], [.034, .218], [.026, .226], [.026, .240]], 26, { smoothPts: 32 }), lathe([[.028, y - .058], [.032, y - .048], [.032, y - .030], [.024, y - .024]], 18), tube([[.030, y - .038, 0], [.052, y - .038, 0]], .0026, 5), lathe([[0, 0], [.010, .001], [.010, .004], [0, .005]], 10).rotateZ(-PI / 2).translate(.052, y - .038, 0), ...[0, 1, 2].map(i => { const a = i * TAU / 3 + .5; return tube([[Math.sin(a) * .030, y - .034, Math.cos(a) * .030], [Math.sin(a) * .088, y - .024, Math.cos(a) * .088], [Math.sin(a) * .128, y + .010, Math.cos(a) * .128]], .0026, 5, { steps: 10 }); }), put(new THREE.TorusGeometry(.131, .0032, 5, 30), [0, y + .012, 0], [PI / 2, 0, 0])], BRASS); kit.add('glass', chimney([0, y - .026, 0], 1.0)); });
  });
}

/** Лёгкое усадебное кабинетное полукресло: ореховая открытая рама, гнутые подлокотники, мягкая льняная обивка. Лицом к +z. */
function studyChair(kit, x, z, ry) {
  occupy(x, z, .64, .64, { ry, y0: .14, y1: .62 }); kit.at([x, 0, z], ry, () => {
    const w = [], wood = WALNUT, fabric = C('#7f8a76'), pipe = C('#626d5a');
    // передние точёные и задние слегка изогнутые ножки, переходящие в стойки спинки
    for (const s of [-1, 1]) {
      w.push(put(leg(.43, .022, 12), [s * .255, 0, .23]));
      w.push(tube([[s * .235, 0, -.27], [s * .240, .22, -.23], [s * .245, .44, -.215], [s * .250, .68, -.245], [s * .240, .93, -.285]], t => .0185 - .0035 * t, 7, { steps: 14, flat: 1.2 }));
      w.push(bar(.028, .056, .46, [s * .255, .42, 0], [0, s * .03, 0], .005));
      w.push(tube([[s * .250, .18, .22], [s * .240, .18, -.22]], .0085, 6));
      // открытый изогнутый подлокотник на изящной стойке
      w.push(tube([[s * .255, .44, .18], [s * .268, .54, .21], [s * .268, .635, .17]], t => .0135 - .002 * t, 7, { steps: 10 }));
      w.push(tube([[s * .246, .66, -.24], [s * .268, .665, -.05], [s * .270, .640, .16], [s * .262, .620, .23]], t => .015 + .004 * Math.sin(t * PI), 7, { steps: 12, flat: 1.4 }));
    }
    w.push(bar(.52, .058, .028, [0, .42, .235], [0, 0, 0], .005), bar(.48, .056, .028, [0, .42, -.215], [0, 0, 0], .005), tube([[-.245, .18, 0], [.245, .18, 0]], .009, 6));
    // плавная дуга верхней перекладины спинки
    w.push(tube([[-.242, .92, -.284], [-.13, .975, -.296], [0, .992, -.300], [.13, .975, -.296], [.242, .92, -.284]], .016, 7, { steps: 14, flat: 1.35 }));
    w.push(bar(.46, .028, .020, [0, .57, -.230], [.12, 0, 0], .005));
    kit.add('wood', w, wood);
    // мягкое сиденье и аккуратная обтянутая спинка
    kit.add('cloth', [put(cushion(.50, .47, .078, 5), [0, .442, .01]), put(cushion(.44, .34, .062, 4.5), [0, .765, -.245], [PI / 2 - .16, 0, 0])], fabric);
    kit.add('cloth', [bar(.46, .016, .016, [0, .455, .248], [0, 0, 0], .006)], pipe);
    const nails = []; for (let i = 0; i < 11; i++) nails.push(ball(.0042, [-.22 + i * .044, .445, .252], 5)); kit.add('metal', nails, BRASS);
  });
}

/** Напольные часы: тёплый орех, застеклённая дверца маятника, циферблат, карниз с шишками. */
function clock(kit) {
  const [x, y, z1] = CLOCK_AT; occupy(x, z1 - .02, .48, .30, { y1: 2.2 }); kit.at([x, 0, room('study').z1 - .046], PI, () => { const g = [], tone = C('#5d3921'); g.push(bar(.48, .09, .28, [0, .045, .140], [0, 0, 0], .010), bar(.43, .42, .24, [0, .30, .120], [0, 0, 0], .006), bar(.47, .035, .275, [0, .525, .138], [0, 0, 0], .010)); for (const q of fielded(.34, .34, 0, .295, .242)) g.push(q);
    for (const s of [-1, 1]) g.push(bar(.028, .95, .19, [s * .152, 1.015, .096], [0, 0, 0], .003)); g.push(bar(.31, .95, .022, [0, 1.015, .011], [0, 0, 0], .002), frame([[-.038, 0], [-.038, .018], [-.010, .022], [0, .012], [0, 0]], .328, .94, { y: 1.015, z: .180 }), bar(.45, .040, .265, [0, 1.505, .133], [0, 0, 0], .010)); kit.add('glass', plane(.256, .866, 0, 1.015, .189));
    for (const s of [-1, 1]) g.push(bar(.050, .44, .225, [s * .182, 1.742, .114], [0, 0, 0], .004), put(lathe([[.018, 0], [.022, .02], [.013, .04], [.016, .08], [.014, .34], [.021, .38], [.016, .42]], 12), [s * .180, 1.53, .244])); g.push(plane(.33, .44, 0, 1.742, .06), frame([[-.022, 0], [-.022, .014], [0, .006]], .328, .40, { y: 1.742, z: .218 }), run([[.225, 0], [.240, .008], [.248, .030], [.280, .052], [.288, .056], [.288, .078], [0, .082]], -.248, .248, { y: 1.955 })); for (const s of [-1, 1]) g.push(bar(.020, .080, .28, [s * .244, 1.995, .142], [0, 0, 0], .003)); const p = new THREE.Shape(); p.moveTo(-.23, 0); p.bezierCurveTo(-.19, .02, -.11, .04, -.05, .13); p.quadraticCurveTo(0, .155, .05, .13); p.bezierCurveTo(.11, .04, .19, .02, .23, 0); g.push(put(sawn(p, .026, 8, .005), [0, 2.036, .232])); kit.add('wood', g, tone);
    kit.add('print', onSheet(plane(.29, .29, 0, 1.742, .168, false), AT.clock)); kit.add('metal', [put(frame([[0, 0], [.004, .010], [.014, .010], [.018, 0]], .29, .29), [0, 1.742, .168]), ...[-1, 0, 1].map(s => put(lathe([[.004, 0], [.012, .010], [.008, .020], [.018, .040], [.012, .058], [0, .074]], 10), [s * .208, s ? 2.034 : 2.165, .232])), ball(.007, [.124, 1.015, .206], 6)], BRASS); kit.add('metal', [-1, 1].map(s => lathe([[0, 0], [.019, 0], [.019, .14], [0, .142]], 12).translate(s * .066, 1.02 + s * .07, .075)), TARNISH); kit.add('iron', [-1, 1].map(s => tube([[s * .066, 1.16 + s * .07, .075], [s * .066, 1.49, .075]], .0012, 4))); });
}
/** Живые части часов: маятник и стрелки. */
export function clockWorks(R) {
  const g = new THREE.Group(); g.position.set(CLOCK_AT[0], 0, room('study').z1 - .046); g.rotation.y = PI; g.name = 'ход часов'; const paint = (l, c) => tint(merge(l), ...c); const pend = mesh(paint([tube([[0, 0, 0], [0, -.60, 0]], .0035, 5), put(lathe([[0, -.007], [.050, -.006], [.058, 0], [.050, .006], [0, .008]], 22), [0, -.62, 0], [PI / 2, 0, 0]), ball(.008, [0, -.69, 0], 6)], BRASS), R.metal, { name: 'маятник' }); pend.position.set(0, 1.46, .112); g.add(pend);
  const hand = (l, w) => { const s = new THREE.Shape(); s.moveTo(-w * .5, -.022); s.lineTo(w * .5, -.022); s.lineTo(w * .55, l * .55); s.quadraticCurveTo(w * 2.1, l * .68, w * .4, l * .80); s.lineTo(0, l); s.lineTo(-w * .4, l * .80); s.quadraticCurveTo(-w * 2.1, l * .68, -w * .55, l * .55); return new THREE.ShapeGeometry(s, 5); }; const H = mesh(hand(.082, .008), R.iron, { cast: false }), M = mesh(hand(.122, .006), R.iron, { cast: false }); H.position.set(0, 1.742, .174); M.position.set(0, 1.742, .177); g.add(H, M);
  return { group: g, set(hour, t) { const h = ((hour % 24) + 24) % 24; M.rotation.z = -(h % 1) * TAU; H.rotation.z = -(h % 12) / 12 * TAU; pend.rotation.z = .062 * Math.sin(t * PI); } };
}
function globe(kit, x, z) {
  occupy(x, z, .46, .46, { y0: .1, y1: .9 }); kit.at([x, 0, z], .5, () => { const y = .86, R = .170, w = []; for (let i = 0; i < 3; i++) { const a = i * TAU / 3; w.push(tube([[0, .20, 0], [Math.sin(a) * .09, .165, Math.cos(a) * .09], [Math.sin(a) * .17, .055, Math.cos(a) * .17], [Math.sin(a) * .215, .018, Math.cos(a) * .215]], t => .021 - .007 * t, 7, { steps: 10 }), ball(.021, [Math.sin(a) * .222, .021, Math.cos(a) * .222], 8)); } w.push(lathe([[0, .14], [.030, .15], [.040, .19], [.028, .23], [.020, .27], [.034, .32], [.030, .38], [.018, .46], [.026, .50], [.034, .53], [.022, .56], [.030, .60], [.016, .625]], 16, { smoothPts: 30 })); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; w.push(tube([[0, .61, 0], [Math.sin(a) * .11, .645, Math.cos(a) * .11], [Math.sin(a) * .196, .74, Math.cos(a) * .196], [Math.sin(a) * .212, y - .01, Math.cos(a) * .212]], .0078, 6, { steps: 10 })); } w.push(lathe([[R + .012, y - .010], [R + .058, y - .010], [R + .060, y], [R + .058, y + .009], [R + .012, y + .009]], 32)); kit.add('wood', w, C('#644026'));
    kit.add('print', onSheet(put(new THREE.SphereGeometry(R, 30, 20), [0, y, 0], [0, 2.1, .41]), AT.globe), [.76, .70, .60]); kit.add('metal', [put(new THREE.TorusGeometry(R + .009, .0045, 5, 36), [0, y, 0], [0, 0, 0], [1, 1, 1.4]), ...[-1, 1].map(s => ball(.008, [-Math.sin(.41) * (R + .008) * s, y + Math.cos(.41) * (R + .008) * s, 0], 6))], TARNISH); });
}

export function buildStudy(kit) {
  const R = room('study'), o = opening('study');
  rug(kit, -4.72, 8.86, 3.0, 2.10, null, { mat: 'rugStudy', ry: -.015, tone: [1.00, .98, .95] });
  desk(kit); studyChair(kit, DESK_AT[0] - .14, DESK_AT[1] + .84, PI - .18); clock(kit); globe(kit, -3.42, 10.18);
  // ── Книжные шкафы: тёплый орех, легче и ниже прежних — потолок «дышит» ──
  const fill = seed => { const q = rng(seed); return (i, L, H) => { const top = Math.min(.29, H - .045), thin = q(); if (i === 0 || thin > .30) shelfOfBooks(kit, L, q, { h: [Math.min(.20, top - .03), top], AT, gap: thin > .70 ? .32 : .10, series: .5 }); else { kit.at([-L * .22, 0, 0], 0, () => shelfOfBooks(kit, L * .5, q, { h: [Math.min(.20, top - .03), top], AT, gap: .15 })); let y = 0; for (let k = 0; k < 4; k++) { const w = q.range(.028, .042), hh = q.range(.21, .26); kit.tilt([L * .26 + q.gauss() * .012, y + w / 2, .0], [0, q.range(-.12, .12), PI / 2], () => kit.add('print', book(w, hh, .16, AT.spine(q.int(0, 23)), AT.pages, AT.hide).map(g => g.translate(0, -hh / 2, 0)), [.84, .82, .78])); y += w; } } }; };
  for (const [x, z, ry, s] of [[-6.42, R.z1 - .046, PI, 861], [-6.36, R.z0 + .046, 0, 871]]) { bookcase(kit, x, z, ry, { w: 1.66, h: 2.52, d: .34, shelves: 5, base: .62, tone: C('#6b4428') }, fill(s)); occupy(x, z + (ry ? -.2 : .2), 1.72, .40, { y1: 2.55 }); }
  // ── Портрет в благородной золочёной раме; рядом светлый след проданной картины и гвоздь ──
  picture(kit, [-4.12, 2.12, R.z1 - .016], PI, .60, .755, null, { art: 'portrait', k: 1.12, gilt: C('#9d7b40'), lean: .05 }); kit.add('iron', put(new THREE.CylinderGeometry(.004, .004, .05, 6), [-3.10, 2.475, R.z1 - .02], [PI / 2 - .3, 0, 0]));
  // ── Светлые льняные шторы на латунном карнизе (спереди) + живая дышащая кисея строго за гардинами (0 мм пересечений) ──
  kit.at([R.x0 + .052, 0, o.c], PI / 2, () => {
    const top = 2.74, y0 = .08, W = .92, tone = C('#cab59a'), gap = v => gapAt(lerp(y0, top, v));
    rod(kit, -W - .08, W + .08, top + .01, .154, BRASS, .011);
    // боковые льняные шторы: широко распахнуты, чтобы сад и свет свободно входили в кабинет
    for (const s of [-1, 1]) kit.add('drape', drape(v => { const [a, b] = gap(v), loose = .04 * Math.pow(1 - v, 2.4); return s > 0 ? [o.c - a - loose, W] : [-W, o.c - b + loose]; }, y0, top, { folds: 6, depth: .022, seed: s + 3, nu: 44, nv: 20, uvk: [1.5, 1] }).translate(0, 0, .116), tone);
    // лёгкая белая кисея ближе к проёму (z=14 мм против z=116 мм гардин) — воздушно надувается в световой проём без пересечений
    for (const s of [-1, 1]) kit.add('sheer', drape(v => { const t = 1 - v, k = .26 + .12 * Math.pow(Math.abs(t - .58) * 1.6, 1.5); return s < 0 ? [-.46, -.46 + k] : [.46 - k, .46]; }, .52, top - .04, { folds: 6, depth: .012, seed: s * 3 + 7, nu: 40, nv: 20, uvk: [.85, 1] }).translate(0, 0, .014));
  });
  // Стаканчик с цветущей веточкой вишни на залитом солнцем подоконнике кабинета
  kit.at([R.x0 - .02, o.y0 + .022, o.c + .30], .4, () => {
    kit.add('glass', lathe([[0, .003], [.026, .003], [.030, .092], [.0285, .092], [.0245, .008], [0, .007]], 18));
    blossomBranch(kit, [0, .03, 0], 77, { h: .28, n: 3 });
  });
}
/** Зелёный стеклянный абажур настольной лампы. */
export function deskLamp(glow) { const [x, y, z] = DESK_LAMP; glow.shade.push(put(lathe([[.134, .006], [.139, .010], [.136, .034], [.118, .070], [.086, .098], [.054, .114], [.036, .124], [.032, .136], [.036, .140]], 36, { smoothPts: 26 }), [x, y, z])); glow.flame.push(flameGeo([x, y - .018, z], 1.1)); }
