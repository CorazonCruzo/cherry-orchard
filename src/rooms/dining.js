// Столовая и край кухни за приоткрытой дверью. Буфет помнит полный сервиз; на столе осталась одна чашка.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, run, frame, fielded, plane, onSheet, leg, V, put, tube, sheet, sawn, TAU, Kit, merge, mesh } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { lathe, joinery, turnedWood, GILT, BRASS, TARNISH, COPPER, ball, diningChair, plainChair, table, tableRunner, picture, plate, plateStack, ovalPlatter, cup, teapot, decanter, glassware, jar, jug, blossomBranch, wildflowerBouquet, pottedMint, naturalCurtain, manorPortiere, manorRod, chain, flameGeo, rug } from './furnish.js';
import { rng, damp, smooth, tint } from '../core/util.js';

const PI = Math.PI, r = rng(811);
export const TABLE_AT = [2.62, 5.02], LAMP_AT = [2.35, 1.86, 5.05];
export const STOVE_AT = [4.46, 7.66];
export const FIREWOOD_AT = [4.37, .28, 6.935];

function buffet(kit, x, z) { // старый четвертной дуб, строгий архитектурный карниз, заглублённая тёмная витрина, тонкие переплёты
  occupy(x, z - .26, 1.52, .54, { y1: 2.4 }); kit.at([x, 0, z], PI, () => {
    const g = [], lo = [], inner = [], w = 1.46, D = .50, d = .35, H = 2.28, hb = .93, tone = C('#7a5b44'), deep = C('#503a2d');
    // Профилированные боковины, нижние филёнчатые стойки и стройные каннелированные пилястры (без «мультяшных» толстых балясин)
    for (const s of [-1, 1]) {
      lo.push(bar(.032, hb, D, [s * (w / 2 - .016), hb / 2, D / 2], [0, 0, 0], .004));
      g.push(bar(.030, H - hb, d, [s * (w / 2 - .034), (H + hb) / 2, d / 2], [0, 0, 0], .004));
      // Стройные архитектурные пилястры с базой и капителью
      lo.push(
        bar(.064, .62, .022, [s * (w / 2 - .052), .44, D + .008], [0, 0, 0], .004),
        bar(.074, .036, .030, [s * (w / 2 - .052), .14, D + .010], [0, 0, 0], .004),
        bar(.074, .034, .030, [s * (w / 2 - .052), .75, D + .010], [0, 0, 0], .004),
      );
      g.push(
        bar(.052, 1.12, .018, [s * (w / 2 - .062), hb + .64, d + .006], [0, 0, 0], .004),
        bar(.062, .032, .026, [s * (w / 2 - .062), hb + .08, d + .008], [0, 0, 0], .004),
        bar(.062, .034, .026, [s * (w / 2 - .062), H - .14, d + .008], [0, 0, 0], .004),
      );
    }
    // Заглублённая тёмная задняя стенка и внутренняя обшивка витрины — сразу дают настоящую музейную глубину
    inner.push(plane(w - .09, H - hb - .06, 0, (H + hb) / 2, .018));
    for (let i = 1; i < 4; i++) inner.push(bar(w - .11, .018, d - .06, [0, hb + .02 + i * (H - hb - .06) / 4, d / 2 - .015], [0, 0, 0], .003));
    g.push(bar(w - .06, .11, .026, [0, H - .058, d - .010], [0, 0, 0], .004), bar(w - .04, .022, d, [0, H, d / 2]));
    // Нижний буфет: цоколь на профилированных ножках, столешница с фаской, 2 ящика и 2 глубоких филёнчатых створки
    lo.push(
      bar(w + .05, .105, D + .035, [0, .055, D / 2 + .008], [0, 0, 0], .009),
      bar(w + .075, .038, D + .075, [0, hb, D / 2 + .024], [0, 0, 0], .010),
      plane(w - .04, hb - .06, 0, hb / 2, D - .006),
      bar(w - .08, .020, .026, [0, hb - .162, D + .004], [0, 0, 0], .004), // планка между ящиками и дверцами
      bar(.042, .60, .020, [0, .44, D + .006], [0, 0, 0], .004),          // центральный средник
    );
    // У створок волокно идёт вверх, у выдвижных ящиков — вдоль фасада.
    for (const s of [-1, 1]) {
      const [rim, bevel, panel] = fielded(w / 2 - .12, .52, s * (w / 4 - .014), .44, D + .002);
      lo.push(rim, bevel, turnedWood(panel, s * .19));
    }
    for (const s of [-1, 1]) for (const q of fielded(w / 2 - .13, .102, s * (w / 4 - .014), hb - .090, D + .005, .45)) lo.push(q);
    // Стеклянные дверцы витрины с тонкой благородной раскладкой (10 мм) и чистым стеклом
    for (const s of [-1, 1]) {
      const cx = s * (w / 4 - .036), cw = w / 2 - .10, y0 = hb + .052, y1 = H - .108;
      g.push(
        frame([[-.038, .0], [-.038, .018], [-.010, .022], [0, .016], [0, 0]], cw, y1 - y0, { x: cx, y: (y0 + y1) / 2, z: d - .010 }),
        bar(.010, y1 - y0 - .05, .012, [cx, (y0 + y1) / 2, d]),
        bar(cw - .06, .010, .012, [cx, y0 + (y1 - y0) * .68, d]),
      );
      kit.add('glass', plane(cw - .07, y1 - y0 - .07, cx, (y0 + y1) / 2, d + .003));
    }
    // Строгий многоступенчатый классический карниз с зубчиками-сухариками и невысоким точёным навершием (без «мультяшного» полукруглого блина!)
    const cornProf = [[d, 0], [d + .018, .010], [d + .024, .034], [d + .064, .072], [d + .078, .080], [d + .078, .108], [0, .112]];
    g.push(run(cornProf, -w / 2 - .036, w / 2 + .036, { y: H - .025 }));
    // Точные боковые возвраты карниза вровень с фронтом на обеих сторонах (без свисающего угла!)
    const retProf = [[0, 0], [.018, .010], [.024, .034], [.064, .072], [.078, .080], [.078, .108], [0, .112]];
    g.push(
      put(run(retProf, -d - .045, 0, { y: H - .025 }), [w / 2 - .034, 0, 0], [0, PI / 2, 0]),
      put(run(retProf, 0, d + .045, { y: H - .025 }), [-(w / 2 - .034), 0, 0], [0, -PI / 2, 0]),
    );
    // Сухарики (дентикулы) под выносом карниза — сразу дают подлинное столярное качество XIX века
    for (let i = -11; i <= 11; i++) g.push(bar(.024, .022, .018, [i * .060, H - .002, d + .024], [0, 0, 0], 0));
    // Сдержанный классический низкий фронтон-корона с резной центральной розеткой
    const ped = new THREE.Shape();
    ped.moveTo(-.58, 0); ped.lineTo(-.54, .036); ped.lineTo(-.16, .052); ped.quadraticCurveTo(0, .105, .16, .052); ped.lineTo(.54, .036); ped.lineTo(.58, 0); ped.closePath();
    g.push(put(sawn(ped, .024, 12, .004), [0, H + .085, d + .012]));
    joinery(kit, 'buffetWood', lo, tone, 93);
    joinery(kit, 'oak', g, tone, 94);
    kit.add('oak', inner, deep);
    // Латунные ключевины-личинки и откидные ручки-скобы на ящиках
    kit.add('metal', [
      ...[-1, 1].flatMap(s => [
        bar(.016, .048, .004, [s * .058, .50, D + .016], [0, 0, 0], 0),
        ball(.007, [s * .058, .50, D + .022], 6),
        bar(.012, .038, .004, [s * .026, hb + .52, d + .014], [0, 0, 0], 0),
        ball(.0065, [s * .026, hb + .52, d + .020], 6),
        bar(.11, .024, .004, [s * .34, hb - .090, D + .012], [0, 0, 0], 0),
        tube([[s * .34 - .042, hb - .090, D + .014], [s * .34 - .036, hb - .110, D + .030], [s * .34 + .036, hb - .110, D + .030], [s * .34 + .042, hb - .090, D + .014]], .0042, 5, { steps: 8, caps: false }),
      ]),
    ], TARNISH);
    // живой усадебный сервиз в буфете: фестончатые расписные тарелки, супница, чайник, хрусталь
    const Y = i => hb + .030 + i * (H - hb - .06) / 4;
    const displayPlate = (x, i, R, yaw = 0, lean = .32, zOff = .088) => {
      kit.add('oak', bar(.08, .012, .016, [x, Y(i) + .005, zOff + .022], [0, yaw, 0], 0), deep);
      plate(kit, [x, Y(i) + R * Math.cos(lean) + .006, zOff], [PI / 2 - lean, yaw, 0], R);
    };
    displayPlate(-.45, 3, .130, .24, .34, .092);
    displayPlate(.46, 3, .130, -.26, .34, .092);
    plateStack(kit, [.24, Y(3), .175], 3, .096);
    plateStack(kit, [-.46, Y(2), .175], 5, .116);
    displayPlate(-.18, 2, .120, .18, .30, .086);
    teapot(kit, [.06, Y(2), .185], .55, 1.05);
    displayPlate(.36, 2, .120, -.22, .32, .088);
    cup(kit, [.56, Y(2), .20]);
    displayPlate(-.48, 1, .110, .22, .30, .082);
    displayPlate(.16, 1, .112, -.16, .32, .084);
    plateStack(kit, [-.16, Y(1), .175], 4, .110);
    plateStack(kit, [.48, Y(1), .175], 4, .104);
    for (const [a, b] of [[-.56, 1], [-.38, 1], [.28, 1]]) cup(kit, [a, Y(b), .228]);
    kit.at([-.04, Y(3), .165], 0, () => {
      kit.add('china', [lathe([[0, 0], [.06, 0], [.052, .02], [.050, .03], [.094, .058], [.118, .100], [.122, .118], [.116, .118]], 28, { smoothPts: 14 }), lathe([[.120, .120], [.104, .146], [.050, .170], [.014, .180], [.012, .188], [.018, .200], [0, .208]], 28, { smoothPts: 12 }), ...[-1, 1].map(s => tube([[s * .112, .112, 0], [s * .150, .118, 0], [s * .152, .080, 0], [s * .108, .078, 0]], .006, 5, { steps: 9, caps: false }))], C('#e7e1d3'));
      kit.add('china', lathe([[.1205, .104], [.1228, .115]], 28), C('#27356e'));
      kit.add('metal', [lathe([[.1208, .098], [.1222, .103]], 28), ball(.012, [0, .210, 0], 7)], GILT);
    });
    decanter(kit, [-.42, Y(0), .20]); for (const q of [-.24, -.14, -.04]) glassware(kit, [q, Y(0), .21]);
    ovalPlatter(kit, [.32, Y(0) + .126, .105], [PI / 2 - .34, -.24, 0], .134, 1.32);
    plateStack(kit, [.54, Y(0), .20], 3, .088);
    // на столешнице: старинный латунный подсвечник
    kit.add('metal', lathe([[0, 0], [.048, 0], [.050, .006], [.020, .014], [.011, .030], [.015, .060], [.010, .10], [.012, .16], [.024, .170], [.024, .176], [.011, .178], [.011, .172]], 14).translate(.60, hb + .020, .42), TARNISH); kit.add('china', lathe([[.0095, 0], [.0095, .085], [.006, .094], [0, .094]], 12).translate(.60, hb + .19, .42), C('#e2d6b8'));
  });
}
/**
 * Каноническая русская усадебная голландская печь XIX века:
 * — цельное изразцовое зеркало с fwidth-фильтрованной раскладкой глазурованных белых изразцов (0 ряби при повороте!),
 * — уходящая прямо В ПОТОЛОК оштукатуренная шейка-дымоход с противопожарной разделкой (переходит в печную трубу на крыше!),
 * — латунный предтопочный лист на паркете, поддувало, верхняя вьюшка,
 * — кованая дровница с колотыми берёзовыми поленьями и кочергой рядом у стены!
 */
function stove(kit, x, z, w, d, ceilH) {
  occupy(x, z, w + .04, d + .04, { y1: ceilH });
  kit.at([x, 0, z], 0, () => {
    const tile = C('#ebe6d8'), plaster = C('#ded8c8'), bodyH = 2.58;
    // Цельное тело печи с нишей топки со стороны столовой (-x): ноль мелких накладных квадратиков → ноль ряби!
    kit.add('stoveTile', [
      // Цоколь и нижняя тумба до пода топки (0..0.45)
      bar(w + .04, .28, d + .04, [0, .14, 0], [0, 0, 0], .012),
      bar(w + .062, .050, d + .062, [0, .305, 0], [0, 0, 0], .014),
      bar(w, .14, d, [0, .39, 0], [0, 0, 0], .006),
      // Глубина камеры 33 см. За кирпичами остаётся место для швов.
      bar(w - .33, .30, d, [.165, .595, 0], [0, 0, 0], .005),
      ...[-1, 1].map(s => bar(.335, .30, (d - .316) / 2, [-w / 2 + .1675, .595, s * (d + .316) / 4], [0, 0, 0], .005)),
      // Основной верхний изразцовый массив от топки до карниза (0.73..2.58)
      bar(w, bodyH - .73, d, [0, (.73 + bodyH) / 2, 0], [0, 0, 0], .008),
      // Средний ордерный поясок и богатый ступенчатый изразцовый карниз (корона голландки)
      bar(w + .034, .036, d + .034, [0, 1.62, 0], [0, 0, 0], .010),
      bar(w + .048, .048, d + .048, [0, bodyH + .020, 0], [0, 0, 0], .012),
      bar(w + .092, .058, d + .092, [0, bodyH + .072, 0], [0, 0, 0], .016),
      bar(w + .040, .055, d + .040, [0, bodyH + .126, 0], [0, 0, 0], .012),
    ], tile);
    // Оштукатуренная белёная дымоходная шейка-стояк с потолочной противопожарной разделкой — идёт ВПЛОТНУЮ В ПОТОЛОК (y = 2.71..ceilH + .04)!
    const neckH = ceilH - (bodyH + .14) + .04;
    kit.add('plaster', [
      bar(w * .74, neckH, d * .74, [.03, bodyH + .14 + neckH / 2, .03], [0, 0, 0], .010),
      // Потолочная противопожарная распушка (утолщение у входа трубы в перекрытие)
      bar(w * .88, .075, d * .88, [.03, ceilH - .038, .03], [0, 0, 0], .012),
    ], plaster);
    kit.add('iron', [
      // Дверца поддувала в цоколе с рельефной филёнкой
      put(bar(.16, .10, .012, [0, 0, 0], [0, 0, 0], .003), [-w / 2 - .022, .20, 0], [0, -PI / 2, 0]),
      put(bar(.11, .062, .006, [0, 0, .008], [0, 0, 0], .002), [-w / 2 - .022, .20, 0], [0, -PI / 2, 0]),
      // Верхняя вьюшечная дверца (для закрывания тяги после протопки)
      put(bar(.13, .13, .010, [0, 0, 0], [0, 0, 0], .003), [-w / 2 - .008, 2.04, 0], [0, -PI / 2, 0]),
      put(bar(.088, .088, .006, [0, 0, .007], [0, 0, 0], .002), [-w / 2 - .008, 2.04, 0], [0, -PI / 2, 0]),
    ]);
    // Латунный предтопочный лист на паркете + изящные латунные рамки топки, поддувала и вьюшки с ручками
    const px = -w / 2 - .24;
    kit.add('metal', [
      bar(.44, .0035, .64, [px, .0022, 0], [0, 0, 0], .001),
      put(frame([[0, 0], [.008, .003], [.016, 0]], .42, .62), [px, .0032, 0], [-PI / 2, 0, 0]),
      put(frame([[-.018, .002], [-.018, .012], [0, .014], [.008, 0]], .175, .115), [-w / 2 - .020, .20, 0], [0, -PI / 2, 0]),
      put(frame([[-.018, .002], [-.018, .012], [0, .014], [.008, 0]], .145, .145), [-w / 2 - .006, 2.04, 0], [0, -PI / 2, 0]),
      ball(.0095, [-w / 2 - .036, .20, .052], 8),
      ball(.0095, [-w / 2 - .022, 2.04, .044], 8),
    ], TARNISH);
  });
  woodBasket(kit);
  fireTools(kit);
}

// Ось полена — Z. Соседние грани и торцы делят один неровный контур,
// но имеют собственные нормали. V всегда идёт вдоль волокон.
function splitLog(radius, length, arc, seed, taper = 0) {
  const rand = rng(seed), n = Math.ceil(arc * 3.6), du = rand(), dv = rand();
  const offset = radius * (arc > 2.5 ? .44 : .59);
  const profile = Array.from({ length: n + 1 }, (_, i) => {
    const a = (PI - arc) / 2 + i * arc / n, r = radius * rand.range(.965, 1.025);
    return [Math.cos(a) * r, Math.sin(a) * r, rand.range(-.002, .002)];
  });
  const rows = [0, .34, .69, 1].map(v => {
    const width = 1 - taper * v;
    const line = ([x, y, chip]) => V(
      (x * (1 - .04 * v) + .002 * Math.sin(v * 5 + seed)) * width,
      (y * (1 + .036 * v) - offset + rand.range(-.0009, .0009)) * width,
      length * (.5 - v) + chip + x * .052
    );
    return { heart: line([.001, .001, 0]), edge: profile.map(line) };
  });
  const strip = (count, width, pos) => sheet(count, 3, (u, v, i, j) => pos(rows[j], i), {
    uv: (u, v) => [du + u * width / .40, dv + (1 - v) * length / .40],
  });
  const bark = strip(n, arc * radius, (row, i) => row.edge[i]);
  const split = [
    strip(1, radius, (row, i) => i ? row.edge[0] : row.heart),
    strip(1, radius, (row, i) => i ? row.heart : row.edge[n]),
  ];
  for (const j of [0, 3]) {
    const row = rows[j], pts = [row.heart, ...row.edge], face = new THREE.BufferGeometry().setFromPoints(pts);
    const idx = [];
    for (let i = 1; i <= n; i++) idx.push(...(j ? [0, i + 1, i] : [0, i, i + 1]));
    face.setIndex(idx);
    face.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(p =>
      [-3 + (p.x - row.heart.x) / radius, (p.y - row.heart.y) / radius]), 2));
    face.computeVertexNormals();
    split.push(face);
  }
  return { bark, split: merge(split) };
}

const IRON = C('#6e6a69'), EDGE = C('#91877d'), SOOT = C('#393432');
function woodBasket(kit) {
  const [x, , z] = FIREWOOD_AT;
  occupy(x, z, .38, .46, { y1: .48 });
  kit.at([x, 0, z], -PI / 2, () => {
    const iron = [], pins = [];
    // Две кованые полосы образуют люльку с отогнутыми наружу ножками.
    for (const d of [-.119, .119]) {
      iron.push(bar(.34, .021, .026, [0, .065, d]));
      for (const s of [-1, 1]) {
        const bow = pts => pts.map(([u, v]) => [s * u, v, d]);
        iron.push(
          tube(bow([[.10, .063], [.136, .05], [.161, .013], [.181, .009]]), .010, 6, { steps: 6 }),
          tube(bow([[.125, .064], [.177, .094], [.208, .204], [.223, .301], [.245, .325], [.267, .314], [.265, .293], [.25, .296]]),
            t => .011 - .006 * t, 6, { steps: 17 }),
          tube(bow([[.177, .091], [.217, .116], [.249, .152], [.238, .184], [.213, .181], [.217, .163]]),
            t => .007 - .003 * t, 5, { steps: 11 }),
          bar(.039, .007, .034, [s * .178, .004, d], [0, 0, 0], .002)
        );
        pins.push(ball(.009, [s * .146, .065, d + .011], 6));
      }
    }
    for (const s of [-1, 1]) {
      iron.push(bar(.017, .014, .272, [s * .221, .290, 0]), bar(.018, .024, .269, [s * .155, .064, 0]));
      pins.push(ball(.010, [s * .221, .290, .134], 6));
    }
    iron.push(tube([[-.215, .29, -.109], [-.191, .418, -.109], [-.104, .511, -.109], [0, .535, -.109],
      [.104, .511, -.109], [.191, .418, -.109], [.215, .29, -.109]], .008, 7, { steps: 22 }));
    kit.add('castIron', iron, IRON);
    kit.add('castIron', bar(.321, .011, .267, [0, .079, 0]), SOOT);
    kit.add('metal', pins, BRASS);
    // Половинки чурбака лежат на плоскости раскола, выше идут четверти вразбежку.
    const random = rng(471);
    // X и Y подобраны по огибающим сколов. Наклон и длина зависят от seed выше.
    const stack = [
      [-.110, .109, .050, 3.10, .05], [-.001, .110, .055, 3.09, -.02], [.113, .112, .053, 3.12, -.05],
      [-.147, .167, .062, 1.66, -1.7], [-.057, .165, .059, 2.66, -.21],
      [.043, .160, .069, 1.76, 2.82], [.142, .191, .068, 1.67, 1.55],
      [-.153, .230, .054, 2.98, .38], [-.024, .217, .061, 1.78, 2.29],
      [.053, .233, .063, 2.28, -.55], [.156, .256, .055, 1.73, 2.24],
      [-.088, .275, .066, 1.83, -.28], [-.009, .289, .063, 1.59, 2.96], [.092, .290, .062, 2.03, .40],
      [-.048, .338, .056, 2.84, .19], [.046, .317, .048, 1.66, 1.22],
    ];
    for (const [lx, ly, rad, span, roll] of stack) {
      const log = splitLog(rad, random.range(.308, .376), span, random.int(0, 999));
      kit.tilt([lx, ly, random.range(-.03, .03)], [random.range(-.019, .019), random.range(-.025, .025), roll], () => {
        const k = random.range(.86, 1.07) * (.80 + ly * 1.20);
        kit.add('birchBark', log.bark, [k, k, k]);
        kit.add('birchSplit', log.split, [k, k, k]);
      });
    }
  });
}

// Стойка у левого края предтопочного листа. Щипцы, совок и кочерга висят на крюках.
function fireTools(kit) {
  kit.at([4.002, 0, 7.143], -PI / 2, () => {
    const metal = [lathe([[0, 0], [.088, 0], [.093, .009], [.084, .016], [.041, .022], [.027, .038],
      [.011, .053], [.009, .563], [.016, .574], [.009, .589], [0, .60]], 16), bar(.167, .012, .014, [0, .515, .026])];
    const brass = [ball(.015, [0, .59, 0], 8)];
    for (const x of [-.064, 0, .064]) {
      metal.push(tube([[x, .516, .024], [x, .51, .055], [x, .519, .076], [x, .534, .078]], .004, 5),
        put(new THREE.TorusGeometry(.017, .004, 5, 12), [x, .497, .060]));
      brass.push(lathe([[.005, .395], [.009, .402], [.007, .417], [.007, .46], [.010, .472], [.005, .485]], 8).translate(x, 0, .060));
    }
    metal.push(
      tube([[.064, .414, .060], [.064, .056, .060], [.050, .045, .059], [.034, .048, .058]], .005, 6),
      tube([[.064, .11, .060], [.048, .093, .060], [.039, .094, .061]], .004, 5),
      tube([[0, .412, .06], [0, .126, .06], [0, .087, .05]], .005, 6),
      bar(.065, .083, .004, [0, .082, .054], [.22, 0, 0], .001),
      bar(.065, .004, .027, [0, .04, .057]),
      ...[-1, 1].flatMap(s => [
        bar(.004, .083, .019, [s * .031, .082, .063], [.22, 0, 0], .001),
        tube([[-.064, .409, .06], [-.064 + s * .011, .32, .06], [-.064, .245, .06], [-.064 - s * .018, .078, .06], [-.064 - s * .009, .051, .06]], .004, 5),
      ])
    );
    brass.push(ball(.006, [-.064, .245, .062], 6));
    kit.add('castIron', metal, EDGE);
    kit.add('metal', brass, BRASS);
  });
  kit.at([4.08, .004, 7.66], -PI / 2, () => {
    for (const [x, z, a] of [[-.212, .19, .7], [-.188, .21, -.18], [.111, .34, 1.2]]) {
      const chip = splitLog(.008, .067, .94, Math.round(z * 100));
      kit.tilt([x, .004, z], [0, a, PI], () => {
        kit.add('birchBark', chip.bark);
        kit.add('birchSplit', chip.split);
      });
    }
    // Завиток бересты.
    kit.add('birchBark', put(sheet(7, 1, (u, v) => V(.013 * Math.sin(u * 4.6), .013 * (1 - Math.cos(u * 4.6)), (v - .5) * .046),
      { uv: (u, v) => [.32 + u * .16, .28 + v * .115] }), [-.236, .001, .253], [0, .54, 0]));
  });
}

// Все детали топки смотрят вдоль местной оси +Z в комнату.
// Ноль по высоте — середина устья на 59 см от пола.
function ironDoor(root, R) {
  const jamb = new Kit(), panel = new Kit(), handle = new Kit();
  const pinX = .161, pinZ = .036;
  jamb.add('castIron', frame([[0, -.008], [0, .016], [.009, .023], [.014, .021],
    [.020, .015], [.036, .016], [.040, .023], [.047, .024], [.053, .016], [.053, -.003]],
    .262, .244), IRON);
  jamb.add('castIron', frame([[0, .024], [.003, .026], [.006, .023]], .343, .326), EDGE);
  jamb.add('metal', frame([[0, .024], [.002, .025], [.003, .024]], .35, .331), TARNISH);
  for (const s of [-1, 1]) {
    const y = s * .096;
    // Два неподвижных ушка и средняя поворотная втулка на общем пальце.
    for (const sign of [-1, 1]) jamb.add('castIron', [
      bar(.032, .017, .025, [.17, y + sign * .024, .023]),
      tube([[pinX, y + sign * .016, pinZ], [pinX, y + sign * .032, pinZ]], .011, 10)
    ], EDGE);
    jamb.add('metal', ball(.009, [pinX, y + .036, pinZ], 8), BRASS);
    panel.add('castIron', [
      tube([[pinX, y - .015, 0], [pinX, y + .015, 0]], .012, 10),
      bar(.047, .021, .012, [.138, y, .004])
    ], EDGE);
    jamb.add('metal', ball(.005, [-.173, s * .15, .024], 6), TARNISH);
  }
  // Литая филёнка с фасками, изнаночной отбортовкой и рельефным ромбом.
  panel.add('castIron', [
    bar(.302, .281, .017, [0, 0, -.003], [0, 0, 0], .006),
    frame([[0, .005], [.004, .011], [.010, .014], [.017, .012], [.023, .005]], .244, .224),
    put(frame([[0, .011], [.006, .017], [.013, .014], [.017, .009]], .205, .185), [0, 0, 0], [0, PI, 0])
  ], IRON);
  panel.add('castIron', frame([[0, .008], [.004, .012], [.006, .009]], .235, .215), EDGE);
  const diamond = (size, depth, z) => put(bar(size, size, depth, [0, 0, 0], [0, 0, 0], .003),
    [0, .023, z], [0, 0, PI / 4]);
  panel.add('castIron', diamond(.111, .008, .008), EDGE);
  panel.add('castIron', diamond(.093, .007, .012), SOOT);
  panel.add('metal', diamond(.085, .003, .015), TARNISH);
  panel.add('castIron', diamond(.078, .006, .018), IRON);
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, l = i % 2 ? .012 : .018;
    panel.add('castIron', put(new THREE.SphereGeometry(1, 7, 4),
      [Math.sin(a) * l * 1.25, .023 + Math.cos(a) * l * 1.25, .021], [0, 0, -a], [.006, .98 * l, .005]), EDGE);
  }
  panel.add('metal', ball(.010, [0, .023, .025], 9), BRASS);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    panel.add('metal', ball(.005, [s * .111, t * .100, .009], 6), BRASS);
    panel.add('castIron', tube([[s * .067, .021, .007], [s * .088, .021, .009], [s * .101, .035, .009],
      [s * .093, .052, .009], [s * .081, .047, .009], [s * .084, .040, .009]].map(([a, b, c]) => [a, .021 + t * (b - .021), c]),
      f => .004 - .002 * f, 5, { steps: 10 }), EDGE);
  }
  // Прорезная накладка нижнего воздухозаборника над тёмным углублением.
  const vent = new THREE.Shape();
  vent.moveTo(-.079, -.094); vent.lineTo(.079, -.094); vent.lineTo(.079, -.064);
  vent.lineTo(-.079, -.064); vent.closePath();
  for (let i = -4; i <= 4; i++) {
    const x = .016 * i, hole = new THREE.Path();
    hole.moveTo(x - .004, -.088); hole.lineTo(x - .004, -.072);
    hole.quadraticCurveTo(x, -.067, x + .004, -.072); hole.lineTo(x + .004, -.088); hole.closePath();
    vent.holes.push(hole);
  }
  panel.add('castIron', bar(.163, .034, .003, [0, -.079, .007]), C('#180f0e'));
  panel.add('castIron', sawn(vent, .006, 3, .0008).translate(0, 0, .011), EDGE);
  // Поворотная рукоять входит под вынос неподвижного крюка слева.
  jamb.add('castIron', [bar(.013, .042, .052, [-.185, .002, .039]), bar(.025, .010, .016, [-.178, .014, .063])], EDGE);
  handle.add('castIron', bar(.092, .013, .012, [-.015, 0, .017]), EDGE);
  handle.add('metal', [
    tube([[0, 0, .003], [0, 0, .024]], .010, 10),
    tube([[.025, 0, .019], [.025, 0, .045]], .006, 8),
    put(lathe([[0, 0], [.012, .004], [.014, .014], [.009, .024], [0, .027]], 12), [.025, 0, .04], [PI / 2, 0, 0])
  ], BRASS);
  const hinge = new THREE.Group(), door = panel.build('дверца топки', R);
  const latch = handle.build('защёлка дверцы топки', R);
  hinge.position.set(pinX, 0, pinZ);
  door.position.x = -pinX;
  latch.position.set(-.119, 0, 0);
  door.add(latch); hinge.add(door);
  root.add(jamb.build('рама дверцы топки', R), hinge);
  return { hinge, latch };
}

// Поленья, угли и кладка меняют оттенок вместе с тягой. Параметры жара
// запекаются в цвета вершин до объединения в одну сетку.
function firebox(root, R, uFire) {
  const rand = rng(311), hot = [], grate = [];
  const brick = g => hot.push(tint(g, rand.range(.49, 1), 0, 1));
  for (let i = 0; i < 5; i++) {
    const y = -.104 + i * .053;
    for (let j = 0; j < 3 + (i % 2); j++) {
      const a = Math.max(0, j - .5 * (i % 2)), b = Math.min(3, j + 1 - .5 * (i % 2));
      brick(bar(.100 * (b - a) - .002, .051, .019, [(a + b - 3) * .05, y, -.304], [0, 0, 0], .002));
      for (const s of [-1, 1]) {
        brick(bar(.018, .051, .098 * (b - a) - .002, [s * .145, y, -(a + b) * .049], [0, 0, 0], .002));
      }
    }
  }
  // Под и свод, перевязка кладки. Тёмные швы не просвечивают белым изразцом.
  for (const y of [-.128, .135]) grate.push(bar(.3, .014, .312, [0, y, -.155]));
  for (const s of [-1, 1]) grate.push(bar(.008, .27, .312, [s * .154, 0, -.155]));
  grate.push(bar(.304, .27, .010, [0, 0, -.317]));
  for (let j = -5; j <= 5; j++) grate.push(bar(.014, .018, .28, [j * .024, -.101, -.146], [0, 0, 0], .002));
  for (const z of [-.259, -.028]) grate.push(bar(.27, .016, .023, [0, -.114, z]));
  root.add(mesh(merge(grate), R.iron, { name: 'колосник', cast: false }));
  for (let j = 0; j < 7; j++) for (let i = -3; i <= 3; i++) {
    const x = i * .035 + rand.range(-.007, .007), z = -.026 - j * .038 + rand.range(-.006, .006);
    const coal = put(new THREE.IcosahedronGeometry(rand.range(.020, .029), 0), [x, rand.range(-.091, -.078), z],
      [rand(), rand(), rand()], [1.08, rand.range(.52, .85), 1.18]);
    hot.push(tint(coal, rand.range(.45, 1.45), 0, 0));
  }
  // Подгоревшие плахи лежат поперёк колосника, краями в углях.
  for (const [x, y, z, span, pitch, yaw, roll] of [
    [-.004, -.059, -.057, .244, -.025, 1.54, .21],
    [ .005, -.062, -.145, .238,  .018, 1.60, -.32],
    [-.001, -.056, -.231, .247,  .031, 1.52, .08]
  ]) {
    const log = splitLog(.038, span, 2.9, rand.int(1, 1000));
    const p = [x, y, z], angles = [pitch, yaw, roll];
    hot.push(tint(put(log.bark, p, angles), .61, 1, 0),
      tint(put(log.split, p, angles), .87, 1, 0));
    // Узкая яркая кайма в месте, где тлеющая кора отходит от древесины.
    hot.push(tint(put(tube([[-.036, -.012, -span * .49], [-.035, -.011, 0], [-.035, -.012, span * .48]], .0022, 4),
      p, angles), 1.72, 0, 0));
  }
  root.add(mesh(merge(hot), R.stoveEmber(uFire), { name: 'угли печи', cast: false }));

  const tongues = [];
  function layer(x, y, z, w, h, yaw, id) {
    const g = put(new THREE.PlaneGeometry(w, h, 1, id > 9 ? 1 : 6), [x, y + h / 2, z], [0, yaw, 0]);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, id + .001 + .998 * uv.getX(i));
    tongues.push(g);
  }
  layer(-.055, -.078, -.178, .147, .185, .35, 1);
  layer( .040, -.078, -.225, .171, .193, -.53, 2);
  layer( .006, -.073, -.119, .129, .174, .98, 3);
  layer( .073, -.074, -.107, .107, .146, -.72, 4);
  layer(-.073, -.067, -.066, .106, .144, .42, 5);
  layer( .020, -.075, -.059, .155, .124, -.06, 6);
  for (let i = 0; i < 18; i++) {
    layer(rand.range(-.105, .105), -.061, rand.range(-.18, -.024), rand.range(.002, .005), rand.range(.004, .009), 0, 10 + i);
  }
  const fire = mesh(merge(tongues), R.stoveFlame(uFire), { name: 'огонь печи', cast: false, receive: false });
  fire.renderOrder = 7;
  root.add(fire);
}

// Неровный свет у порога топки с тенью от нижнего края дверцы.
function hearthLight() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uGlow: { value: 0 }, uTime: { value: 0 } },
    vertexShader:'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec2 vU; uniform float uGlow, uTime;
      void main(){
        float z = 1. - vU.y;
        vec2 p = vec2((vU.x - .5) * 2.1 / (.55 + .49*z), z);
        float d = length(p);
        float a = (1.-smoothstep(.03,1.,d)) * smoothstep(.015,.16,z);
        float flick = .86 + .11*sin(uTime*11.3) + .06*sin(uTime*19.7 + p.x*4.);
        vec3 col = mix(vec3(.92,.18,.02),vec3(1.3,.48,.09),1.-smoothstep(.08,.77,d));
        gl_FragColor = vec4(col * a * uGlow * .24 * flick,1.);
      }`,
  });
  const glow = mesh(put(new THREE.PlaneGeometry(1.14, 1.05), [0, -.582, .525], [-PI / 2, 0, 0]),
    material, { name: 'отсвет печи', cast: false, receive: false });
  glow.renderOrder = 6;
  return glow;
}

// Для каждого скола — его собственная посадка на поверхности дров (углы YXZ).
// 1 на двух поперечинах, 2 на первой берёзе и ближней поперечине,
// 3 мостиком между ними, 4 у левой щёчки на ближней и средней поперечинах.
const LOG_STACK = [
  [[.039, .227, 2.22, 139], [ .013, -.018281, -.141], [ .003445, -.325,  .43515]],
  [[.038, .209, 2.30,  10], [ .054,  .008488, -.139], [ .166476,  .156, -.76226]],
  [[.034, .203, 2.58,  17], [ .004,  .029150, -.132], [-.027803,  .040, 1.07000]],
  [[.035, .193, 2.14,   3], [-.093, -.021149, -.118], [ .007609, -.008, -.46842]],
];

function stoveLog(R, start, [shape, point, angles], i) {
  // В топку вперёд идёт более узкий торец.
  const { bark, split } = splitLog(...shape, .14);
  const kit = new Kit();
  kit.add('birchBark', bark); kit.add('birchSplit', split);
  const log = kit.build(`берёзовое полено ${i + 1}`, R, { quiet: ['birchBark', 'birchSplit'] });
  const ember = log.clone(), rest = V(...point);
  ember.position.copy(rest);
  ember.rotation.set(...angles, 'YXZ');
  log.visible = ember.visible = false;
  // У каждого полена свой возраст. Геометрия, карты и программы общие с летящим.
  for (const m of ember.children) {
    const source = m.material;
    m.material = source.clone();
    m.material.onBeforeCompile = source.onBeforeCompile;
    m.material.customProgramCacheKey = source.customProgramCacheKey;
  }
  const axis = V(0, 0, shape[1]).applyQuaternion(ember.quaternion);
  const along = k => rest.clone().addScaledVector(axis, k);
  // Сначала поверх щипцов, затем разворот между консолью и печью.
  // Справа оставляем место для открывающейся навстречу чугунной дверцы.
  const approach = along(1.37);
  approach.x = Math.min(.052, approach.x);
  const path = new THREE.CatmullRomCurve3([start, V(-.725, .079, -.057), V(-.50, .195, .225),
    V(-.215, .182, .266), V(approach.x * .56, .069, .235), approach, along(1), along(.65), rest]);
  return { log, ember, rest, axis, angles, path, age: 0 };
}

export function diningStoveLive(R) {
  const [sx, sz] = STOVE_AT, front = sx - .38;
  const root = new THREE.Group(); root.name = 'топка печи';
  root.position.set(front, .59, sz); root.rotation.y = -PI / 2;
  const { hinge, latch } = ironDoor(root, R);
  const spill = R.castIron.userData.uniforms.uHearth.value;
  spill.set(front + .04, .57, sz, 0);
  const uFire = { value: .22 }, hearth = hearthLight(), inside = new THREE.Group();
  firebox(inside, R, uFire);
  const start = V(FIREWOOD_AT[2] - sz + .014, -.220, front - FIREWOOD_AT[0] + .046);
  const logs = LOG_STACK.map((spec, i) => stoveLog(R, start, spec, i));
  for (const { log, ember } of logs) { root.add(log); inside.add(ember); }
  const flightTime = 1.19, burnTime = 13;
  let next = 0;
  root.add(inside, hearth);
  inside.visible = hearth.visible = false;
  let open = false, door = 0, bolt = 0, flight = 0, heat = 0;
  return {
    group: root,
    get isOpen() { return open; },
    get level() { return uFire.value; },
    get throwing() { return flight > 0; },
    toggle() { this.setOpen(!open); return open; },
    setOpen(v) { if (!flight || v) open = !!v; },
    addLog() {
      if (flight) return false;
      open = true;
      flight = flightTime;
      const { log } = logs[next];
      log.position.copy(start);
      log.rotation.set(0, 0, -.22);
      log.visible = true;
      return true;
    },
    update(dt, t) {
      bolt = damp(bolt, open || door > .04 ? 1 : 0, 16, dt);
      latch.rotation.z = 1.27 * bolt;
      door = damp(door, open && bolt > .77 ? 1 : 0, 6.7, dt);
      hinge.rotation.y = 1.47 * door;
      heat = Math.max(0, heat - dt);
      if (flight) {
        flight = Math.max(0, flight - dt);
        const slot = logs[next], { log, ember, path, angles, rest, axis } = slot;
        const k = smooth(0, 1, 1 - flight / flightTime);
        path.getPoint(k, log.position);
        const turn = smooth(.06, .70, k), swing = Math.sin(k * TAU) * (1 - turn);
        log.rotation.set(.29 * swing + angles[0] * turn, .42 * swing + angles[1] * turn,
          -.22 + (angles[2] + .22) * turn, 'YXZ');
        // При новом круге старый уголёк убывает от устья вглубь по мере
        // продвижения свежей берёзы. Остальные поленья сохраняют опору.
        if (ember.visible && k > .75) {
          const left = Math.min(1, (log.position.z - rest.z) / axis.z);
          ember.scale.z = left;
          ember.position.copy(rest).addScaledVector(axis, (left - 1) * .5);
        }
        if (!flight) {
          log.visible = false;
          ember.visible = true;
          ember.scale.z = 1;
          ember.position.copy(rest);
          slot.age = 0;
          next = (next + 1) % logs.length;
          heat = burnTime;
          this.onLogLand?.();
        }
      }
      const draft = smooth(0, burnTime - .85, heat);
      const level = open ? 1 + .72 * draft : .22;
      uFire.value = damp(uFire.value, level, heat > burnTime - .45 ? 12 : 2.9, dt);
      for (const slot of logs) {
        if (!slot.ember.visible) continue;
        slot.age += dt;
        const char = smooth(.12, burnTime, slot.age);
        for (const m of slot.ember.children) {
          m.material.color.setScalar(.06 + .94 * (1 - char) ** 2);
          m.material.emissive.setRGB(.087, .019, .002).multiplyScalar(uFire.value * (1 - .66 * char));
        }
      }
      inside.visible = hearth.visible = door > .007;
      spill.w = uFire.value * Math.min(1, door * 1.6);
      hearth.material.uniforms.uGlow.value = spill.w;
      hearth.material.uniforms.uTime.value = t;
    },
  };
}

export function buildDining(kit) {
  const R = room('dining'), [tx, tz] = TABLE_AT;
  rug(kit, 2.56, 5.05, 3.0, 2.16, null, { mat: 'rugDining', ry: .012 });
  buffet(kit, .30, R.z1 - .045);
  stove(kit, STOVE_AT[0], STOVE_AT[1], .76, .76, R.h);
  // Орех гарнитура чуть светлее на натёртой столешнице, темнее на резных спинках.
  occupy(tx, tz, 1.56, 1.0, { y0: .64, y1: .77 });
  table(kit, tx, tz, 1.56, 1.0, { bin: 'wood', tone: C('#8b674b') });
  kit.at([tx, 0, tz], 0, () => {
    kit.add('tableRunner', tableRunner(1.56, .54, .26, .766, .02, { raw: true }));
    // Деликатная льняная бахрома-кисточки по нижним свисающим торцам дорожки
    const fr = [];
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) {
      const fz = -.255 + (i + .5) / 22 * .510, sway = .011 * Math.sin((i / 22) * 13 + s);
      const q = .26 - .012 * PI / 2, x0 = s * (.78 + .012 + sway + .02 * q), y0 = .766 - .012 - q;
      fr.push(sheet(1, 1, (u, v) => V(x0 + s * .002 * v, y0 - v * .026, fz + (u - .5) * .0045), { up: false }));
    }
    kit.add('cloth', fr, C('#dfd6c0'));
    kit.at([.02, .769, .01], 0, () => {
      // Сизая глазурь, слегка отогнутый венчик и узкая золотая отводка.
      kit.add('china', lathe([[0, 0], [.042, 0], [.044, .004], [.043, .010], [.055, .030],
        [.066, .066], [.065, .102], [.058, .130], [.039, .156], [.034, .172], [.036, .190],
        [.047, .200], [.048, .204], [.044, .205], [.032, .192], [.030, .170], [.041, .142]],
        36, { smoothPts: 24 }), C('#829fae'));
      kit.add('metal', lathe([[.0476, .200], [.0486, .202], [.0482, .204]], 36), GILT);
      kit.add('china', put(new THREE.CircleGeometry(.034, 24), [0, .159, 0], [-PI / 2, 0, 0]), C('#394d50'));
      wildflowerBouquet(kit, [0, .205, 0], 41);
    });
    cup(kit, [-.46, .772, .10], { tea: 1, spoon: true }); kit.tilt([.36, .7745, -.12], [0, .5, 0], () => kit.add('print', onSheet(put(plane(.20, .145, 0, 0, 0, false), [0, 0, 0], [-PI / 2, 0, 0]), AT.letter))); kit.add('china', [[.12, .05], [.20, -.06], [-.10, .09], [.16, .13]].map(([x, z], i) => put(sheet(3, 3, (u, v) => V((u - .5) * .016 * Math.sin(v * 2.6 + .3), .002 * (u - .5) ** 2, (v - .5) * .018), { up: true }), [x, .7735, z], [0, i * 1.7, 0])), C('#f2e8e4')); });
  for (const [x, z, a] of [[-.42, -.80, .10], [.46, -.74, -.08], [.30, .86, PI + .12], [-1.13, .02, PI / 2 + .34]]) { diningChair(kit, tx + x, tz + z, a); occupy(tx + x, tz + z, .44, .46, { ry: a, y0: .36, y1: .48, walk: false }); } diningChair(kit, 4.38, 6.26, -PI / 2 + .05); occupy(4.38, 6.26, .46, .44, { y0: .36, y1: .48, walk: false });
  // Ореховая консоль под зеркалом, с местом для распахнутой дверцы печи.
  kit.at([3.22, 0, R.z1 - .048], PI, () => {
    const g = [], W = .88, D = .36, h = .785, rC = .048;
    // Столешница с мягко скруглёнными передними углами и профилированной кромкой
    const topS = new THREE.Shape(), X = W / 2;
    topS.moveTo(-X, 0); topS.lineTo(X, 0); topS.lineTo(X, D - rC);
    topS.quadraticCurveTo(X, D, X - rC, D); topS.lineTo(-X + rC, D);
    topS.quadraticCurveTo(-X, D, -X, D - rC); topS.closePath();
    g.push(put(sawn(topS, .028, 6, .006), [0, h - .014, 0], [PI / 2, 0, 0]));
    // Прочная подстольная царга с выдвижным ящиком
    const aw = W - .08, ad = D - .055, ah = .094;
    g.push(
      bar(aw, ah, .022, [0, h - .028 - ah / 2, ad - .006], [0, 0, 0], .004),
      bar(aw, ah, .020, [0, h - .028 - ah / 2, .036], [0, 0, 0], .003),
      ...[-1, 1].map(s => bar(.022, ah, ad - .03, [s * (aw / 2 - .011), h - .028 - ah / 2, ad / 2 + .015], [0, 0, 0], .004)),
      ...fielded(aw - .16, ah - .026, 0, h - .028 - ah / 2, ad + .004, .45),
    );
    // Четыре устойчивые точёные ножки по всем 4 углам (передние и задние строго до пола y = 0)
    const lx = W / 2 - .072, zBack = .052, zFront = D - .056;
    for (const sx of [-1, 1]) for (const sz of [zBack, zFront]) {
      g.push(put(turnedWood(leg(h - .028, .024, 12), sx * .32 + sz), [sx * lx, 0, sz]));
    }
    // Нижняя проножка-полка, крепко врезанная между всеми 4 ножками (полная физическая устойчивость)
    g.push(
      bar(lx * 2 + .02, .022, zFront - zBack + .02, [0, .185, (zBack + zFront) / 2], [0, 0, 0], .005),
      bar(lx * 2 - .02, .024, .022, [0, .168, zFront], [0, 0, 0], .003),
      bar(lx * 2 - .02, .024, .022, [0, .168, zBack], [0, 0, 0], .003),
    );
    joinery(kit, 'wood', g, C('#806047'), 191);
    // Латунная ручка-кольцо ящика и подсвечник на консоли
    kit.add('metal', [
      put(new THREE.TorusGeometry(.016, .0032, 4, 12), [0, h - .078, ad + .018]),
      ball(.0075, [0, h - .064, ad + .012], 6),
      lathe([[0, 0], [.050, 0], [.054, .008], [.024, .018], [.013, .036], [.018, .080], [.012, .13], [.014, .20], [.028, .214], [.028, .220], [.012, .222]], 14).translate(-.26, h, .18),
    ], BRASS);
    kit.add('china', lathe([[.0105, 0], [.0105, .11], [.007, .12], [0, .12]], 12).translate(-.26, h + .218, .18), C('#e4d9bd'));
    jug(kit, [.24, h, .18], .62, '#56707c', 2.2);
  }); occupy(3.22, R.z1 - .24, .88, .40, { y0: .66, y1: .80 });
  kit.tilt([3.22, 1.66, R.z1 - .030], [.045, PI, 0], () => { const w = .74, h = 1.20, g = [frame([[0, .010], [0, .020], [.014, .026], [.024, .018], [.060, .044], [.080, .050], [.094, .040], [.104, .046], [.112, .028], [.114, 0]], w, h, {})]; for (let i = -5; i <= 5; i++) g.push(put(lathe([[.004, 0], [.020, .026], [.014, .082], [0, .102]], 6), [i * .012, h / 2 + .075, .036], [0, 0, -i * .27], [1, 1, .5])); for (const s of [-1, 1]) g.push(put(new THREE.TorusGeometry(.046, .013, 5, 15, 5.2), [s * .125, h / 2 + .115, .034], [0, 0, s > 0 ? 2.6 : -.6]), tube([[s * .17, h / 2 + .10, .034], [s * .26, h / 2 + .13, .034], [s * .34, h / 2 + .075, .034], [s * .40, h / 2 + .09, .034]], t => .013 - .008 * t, 5, { steps: 10 })); kit.add('metal', g, GILT); kit.add('mirror', plane(w, h, 0, 0, .014, false)); });
  // натюрморт у печи, акварель нашей усадьбы у окна
  picture(kit, [R.x1 - .014, 1.78, 5.86], -PI / 2, .66, .46, AT.still, { k: .9 }); picture(kit, [2.36, 1.72, R.z0 + .012], 0, .44, .33, null, { art: 'estateArt', k: .34, gilt: C('#6b4426'), bin: 'wood', slip: BRASS });
  // Тяжёлые льняные усадебные портьеры в пол (y = 0.016..2.605, z ≈ 178 мм, чисто перед подоконником z = 110 мм) с мягким напуском и шнуровыми подхватами с кисточкой,
  // а за ними — лёгкая воздушная кисея до самого подоконника (y = 0.818..2.49, z ≈ 24 мм): 0 мм пересечений даже при сильном ветре!
  {
    const o = opening('dining');
    kit.at([0, 0, R.z0], 0, () => {
      const yRod = 2.62, zRod = .188;
      manorRod(kit, o.c - .87, o.c + .87, yRod, zRod, [[o.c - .82, o.c - .28], [o.c + .28, o.c + .82]]);
      // Тонкая внутренняя струна-карниз для кисеи
      kit.add('metal', tube([[o.c - .64, 2.50, .030], [o.c + .64, 2.50, .030]], .0048, 8), TARNISH);
      for (const s of [-1, 1]) {
        manorPortiere(kit, {
          xCenter: o.c, side: s, outerOff: .82, topW: .54, tieW: .22, botW: .37,
          y0: .016, y1: 2.605, vTie: .43, zBase: .178, seed: s * 1.7 + .4,
          tone: C('#dcd2ba'), cordTone: C('#b89866'), tasselTone: C('#c2a370'),
        });
        // Воздушная кисея с мягкими вертикальными складками, чисто оканчивающаяся над деревянным подоконником (y = 0.818 > 0.801)
        kit.add('sheer', naturalCurtain(o.c + s * .62, .33, .40, .818, 2.49, s, {
          folds: 5.5, depth: .011, seed: s * 3 + 5, nu: 40, nv: 9, billow: .018,
        }).translate(0, 0, .022));
      }
    });
    kit.at([o.c - .28, o.y0 + .022, R.z0 - .02], .3, () => {
      kit.add('glass', lathe([[0, .003], [.025, .003], [.029, .088], [.0275, .088], [.0235, .008], [0, .007]], 18));
      blossomBranch(kit, [0, .03, 0], 61, { h: .26, n: 3 });
    });
  }
}
/** Горелка столовой лампы. За ноль взят стык резервуара и галереи, огонь на 5 см выше. */
function lampBurner(kit) {
  const brass = [], gold = C('#d5ab61');
  brass.push(lathe([[0, -.157], [.012, -.149], [.016, -.138], [.013, -.127], [.027, -.120], [.032, -.110], [.058, -.100], [.080, -.085], [.088, -.068], [.089, -.053], [.082, -.038], [.065, -.029], [.042, -.023], [.033, -.011]], 48,
      { shape: (a, t, p) => 1 + .048 * Math.cos(12 * a) * Math.max(0, 1 - ((p.y + .092) / .031) ** 2) }));
  const belt = .089;
  kit.add('metal', lathe([[belt - .003, -.069], [belt + .003, -.066], [belt + .003, -.055], [belt - .003, -.052]], 32), TARNISH);
  brass.push(
    lathe([[belt + .002, -.065], [belt + .005, -.063], [belt + .005, -.059], [belt + .002, -.057]], 32),
    lathe([[.032, -.018], [.041, -.014], [.047, -.009], [.047, -.005], [.023, -.004], [.018, .014], [.010, .022], [0, .022]], 28),
    lathe([[.038, .013], [.048, .013], [.049, .017], [.046, .020], [.040, .020], [.038, .013]], 32),
  );
  // Сквозные арочки между двумя поясами. Тёмная втулка фитиля видна через просветы.
  const arch = tube([[-.011, -.006, .043], [-.009, .009, .044], [-.005, .014, .045], [.005, .014, .045], [.009, .009, .044], [.011, -.006, .043]], .0025, 4, { caps: false });
  for (let i = 0; i < 12; i++) brass.push(arch.clone().rotateY(i * TAU / 12));
  kit.add('metal', brass, BRASS);
  kit.add('metal', lathe([[.009, .021], [.008, .028], [0, .028]], 10), C('#36261e'));
  // Рифлёная головка на оси регулятора фитиля.
  kit.at([0, -.006, 0], 2.98, () => {
    kit.add('metal', tube([[0, 0, .030], [0, 0, .097]], .0034, 6), TARNISH);
    kit.add('metal', [
      put(lathe([[0, -.009], [.007, -.007], [.015, -.003], [.016, .001], [.014, .004], [.006, .002], [0, .002]], 24, { shape: a => 1 + .065 * Math.cos(12 * a) }), [0, 0, .096], [PI / 2, 0, 0]),
      ball(.004, [0, 0, .099], 6),
    ], gold);
  });
}

// Удлинённые звенья перекрываются на толщину проволоки и поочерёдно повёрнуты на четверть оборота.
function lampChain(a, b) {
  const axis = b.clone().sub(a), length = axis.length(), links = chain(V(), V(0, length, 0), .022);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize());
  return links.map((g, i) => {
    const y = length * (i + .5) / links.length;
    return g.translate(0, -y, 0).scale(1, 1.63, 1).translate(0, y, 0).applyQuaternion(q).translate(a.x, a.y, a.z);
  });
}

// Колба расширяется над огнём. Тонкая отбортовка наверху ловит блик окна.
function lampChimney(h, sides) {
  return lathe([
    [.038, .014], [.044, .027], [.052, .043], [.056, .059], [.056, .074], [.052, .092],
    [.044, .111], [.036, .132], [.031, .155], [.029, .185], [.028, .245],
    [.029, h - .023], [.031, h - .007], [.033, h - .003], [.032, h], [.029, h], [.028, h - .003],
  ], sides);
}

// Сужающиеся отблески окна на ближней стороне лампового стекла.
function glassGlints(kit, h, angle) {
  const glint = (points, width, offset = 0) => {
    const colors = [];
    const g = sheet(2, points.length - 1, (u, v, i, j) => {
      const [radius, y, turn] = points[j], k = Math.sin(PI * v);
      const a = angle + turn + offset + (.5 - u) * width * (.06 + .94 * k) / radius;
      const light = .70 + k * (i === 1 ? 1.25 : .18);
      colors.push(.86 * light, .97 * light, 1.12 * light);
      return V(Math.sin(a) * (radius + .0003), y, Math.cos(a) * (radius + .0003));
    });
    return g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  };
  kit.add('metal', [
    glint([[.047, .033, .08], [.052, .043, .03], [.056, .059, -.04], [.056, .074, -.08], [.052, .092, -.09], [.044, .111, -.06], [.036, .132, 0]], .0058),
    glint([[.0286, h - .072, .01], [.0288, h - .050, -.01], [.029, h - .023, -.02], [.031, h - .007, -.06], [.033, h - .003, -.14]], .0045),
    glint([[.0288, h - .042, 0], [.029, h - .023, -.02], [.031, h - .007, -.06]], .0016, .19),
  ]);
}

/** Подъёмная лампа столовой. Ось проходит сквозь центр лепной розетки. */
export function diningLamp(kit, glow) {
  const [x, y, z] = LAMP_AT, top = room('dining').h - .056 - y;
  kit.at(LAMP_AT, 0, () => {
    lampBurner(kit);
    glassGlints(kit, .381, -2.95);
    kit.add('metal', [
      // Глубокий обод с завальцованным краем и латунная корона у горловины.
      lathe([[.229, .098], [.225, .086], [.229, .080], [.237, .078], [.243, .083], [.243, .088], [.239, .092], [.239, .102], [.235, .105], [.229, .101], [.229, .098]], 52),
      lathe([[.050, .275], [.060, .277], [.061, .282], [.055, .285], [.053, .294], [.058, .298], [.057, .303], [.047, .304], [.045, .301], [.045, .279], [.050, .275]], 32),
      // Коптилка над трубой. Зазор выпускает нагретый воздух.
      lathe([[0, .420], [.034, .418], [.064, .403], [.070, .405], [.062, .422], [.032, .440], [.010, .445], [.008, .454], [0, .456]], 24),
      lathe([[0, .835], [.025, .843], [.027, .852], [.018, .861], [.034, .880], [.040, .910], [.030, .940], [.012, .954], [0, .960]], 18),
      put(new THREE.TorusGeometry(.012, .003, 4, 10), [0, .966, 0]),
      lathe([[0, top - .048], [.010, top - .046], [.014, top - .038], [.026, top - .026], [.048, top - .012], [.054, top + .012], [0, top + .012]], 20),
      put(new THREE.TorusGeometry(.012, .003, 4, 10), [0, top - .054, 0]),
    ], BRASS);
    for (let i = 0; i < 3; i++) kit.at([0, 0, 0], i * TAU / 3 + .55, () => {
      kit.add('metal', [
        tube([[0, -.061, .089], [0, -.060, .148], [0, -.030, .186], [0, .051, .212], [0, .084, .233]], .0054, 6, { steps: 12, caps: false }),
        tube([[0, .039, .208], [0, .010, .185], [0, .009, .162], [0, -.013, .156], [0, -.020, .172], [0, -.011, .181], [0, -.004, .175]], .0032, 5, { steps: 14 }),
        put(new THREE.TorusGeometry(.011, .003, 4, 10), [0, .110, .237], [0, PI / 2, 0]),
      ], BRASS);
      kit.add('metal', lampChain(V(0, .114, .237), V(0, .849, .023)), TARNISH);
    });
    kit.add('metal', [lampChain(V(0, .970, 0), V(0, top - .056, 0)), tube([[0, .452, 0], [0, .841, 0]], .003, 6)], TARNISH);
  });
  // Каннелюры сходят на нет у обеих оправ. Низ купола приподнят над пламенем.
  glow.shade.push(put(lathe([[.232, .090], [.231, .111], [.225, .134], [.211, .164], [.191, .191], [.166, .216], [.137, .237], [.106, .254], [.076, .265], [.057, .275], [.051, .285]], 96,
    { shape: (a, t) => 1 + .039 * Math.sin(PI * t) * Math.cos(16 * a) }), LAMP_AT));
  glow.pane.push(put(lampChimney(.381, 32), LAMP_AT));
  glow.flame.push(flameGeo([x, y + .026, z], 1.15));
}

// main.js ещё запрашивает группу и коэффициент кухонного света при сборке.
// Оставляем слот выключенным, без мешей, стекла и огня.
export const KITCHEN_LAMP_AT = [0, 2, 0];
export function kitchenGlow(_R) {
  const group = new THREE.Group();
  group.userData.lit = { value: 0 };
  return group;
}

// Узкая полутень у донышка. Используем уже имеющийся материал с мягким краем.
function footShadow(kit, x, y, z, radius) {
  kit.add('rugShadow', sheet(20, 1, (u, v) => {
    const r = radius * (.80 + .84 * v);
    return V(x + r * Math.sin(u * TAU), y + .0004, z + r * Math.cos(u * TAU));
  }, { up: true, uv: (u, v) => [u, .18 + .82 * v] }));
}

// Низкая занавеска-кафе в глубине откоса. Над штангой остаётся верх
// окна, между свободными кромками — просвет за мятой.
function kitchenWindow(kit) {
  const o = opening('kitchen'), sill = o.y0 + .050;
  kit.at([o.c, 0, room('kitchen').z1], PI, () => {
    const y = o.y0 + .565, z = -.067, half = o.w / 2 + .045;
    kit.add('metal', [
      tube([[-half, y, z], [half, y, z]], .0055, 8, { caps: false }),
      ...[-1, 1].map(s => put(lathe([[.008, 0], [.011, .012], [.017, .015], [.017, .021]], 12),
        [s * half, y, z], [0, 0, -s * PI / 2])),
    ], TARNISH);
    const flax = C('#fff1d9', 1.62), madder = C('#b56d55');
    for (const s of [-1, 1]) {
      const folds = 5, n = folds * 8;
      // Верх стянут в сборки на полотняных петлях. У низа меняются
      // шаг складок и длина фалд, один край чуть больше отведён вбок.
      const point = (u, v) => {
        const a = TAU * folds * u, fall = 1 - v;
        const phase = a + fall * (.72 * Math.sin(4 * u + s) + .24 * Math.sin(a * .53));
        const x = .446 - u * (.39 - (.091 + .02 * s) * fall * fall)
          + .004 * Math.sin(phase) * fall;
        const drop = .410 + .010 * s - .032 * u ** 3 + .005 * Math.sin(a + .4);
        const billow = .017 * fall + .006 * Math.sin(5 * u + 2 * v + s);
        return V(s * x, y - .015 - fall * drop, z + billow + (.010 + .008 * fall) * Math.sin(phase));
      };
      const strip = (bin, lo, hi, rows, tone, repeats) => kit.add(bin,
        sheet(n, rows, (u, v) => point(u, lo + v * (hi - lo)),
          { uv: (u, v) => [u * (repeats ?? .44), repeats ? v : v * .41 * (hi - lo)] }), tone);
      strip('cloth', .934, 1, 1, flax);
      strip('cloth', .208, .934, 7, C('#fff7e8', 2.25));
      strip('cloth', .197, .208, 1, madder);
      strip('cloth', .167, .197, 1, flax);
      strip('cloth', .161, .167, 1, madder);
      strip('cloth', .148, .161, 1, flax);
      strip('pillowLace', 0, .148, 2, flax, 1.5);
      for (let i = 0; i <= folds; i++) {
        const p = point(i / folds, 1);
        kit.add('cloth', sheet(1, 8, (u, v) => {
          const a = PI * (v - .5), foot = (2 * v - 1) ** 6;
          return V(p.x + (u - .5) * .013, y + .009 * Math.cos(a) - .019 * foot,
            z + .009 * Math.sin(a) * (1 - foot) + (p.z - z) * foot);
        }, { uv: (u, v) => [u * .013, v * .055] }), flax);
      }
    }
    // Накладная доска опирается на старый крашеный подоконник.
    kit.add('wood', bar(o.w + .19, .029, .205, [0, sill - .0145, .026], [0, 0, 0], .005), C('#aa835c'));
    footShadow(kit, .084, sill, .025, .054);
    pottedMint(kit, [.084, sill, .025], 83);
    // Толстое дно, плечики и завёрнутый венчик выдувной баночки.
    kit.at([-.103, sill, .047], 0, () => {
      footShadow(kit, 0, 0, 0, .032);
      kit.add('glass', lathe([[0, .003], [.027, .002], [.032, 0], [.037, .003], [.039, .010],
        [.039, .083], [.038, .092], [.036, .097], [.031, .103], [.030, .108], [.030, .112],
        [.034, .114], [.034, .118], [.032, .120], [.028, .119], [.027, .116], [.027, .104],
        [.035, .092], [.036, .013], [.031, .008], [0, .008]], 28,
        { shape: (a, t) => 1 + .009 * Math.sin(5 * a + 3 * t) + .005 * Math.sin(8 * a) }));
      kit.add('glass', lathe([[.0355, .010], [.0355, .052], [.032, .050], [0, .050]], 24));
    });
  });
}

/** Деревянные поварские ложки на кованых крючках. Лицевая сторона обращена в кухню. */
function spoonRack(kit, wall) {
  kit.at([2.44, 2.33, wall], PI, () => {
    kit.add('iron', [
      bar(.374, .018, .017, [0, 0, .027]),
      ...[-.165, .165].map(x => bar(.022, .038, .029, [x, 0, .014], [0, 0, 0], .003)),
    ]);
    for (const [x, length, w, depth, turn, tilt, tone] of [
      [-.103, .205, .035, .016, .16, -.039, '#ac7545'],
      [0, .237, .041, .025, .42, .012, '#ce9e65'],
      [.103, .184, .032, .016, -.18, .049, '#b8824a'],
    ]) {
      kit.add('iron', tube([[x, -.007, .027], [x, -.026, .033], [x, -.034, .054], [x, -.034, .066], [x, -.030, .078], [x, -.019, .084]], .0035, 6, { steps: 9 }));
      kit.tilt([x, -.038, .064], [0, turn, tilt], () => {
        const eye = new THREE.TorusGeometry(.012, .0045, 5, 12);
        const handle = tube([[0, -.012, 0], [0, -.042, .001], [0, -.57 * length, 0], [0, -.94 * length, -.005], [0, -length, -.003]],
          t => .006 + .005 * (1 - t) ** 2 + .004 * t ** 6, 8, { steps: 8, flat: .77 });
        // Выдолбленная чаша с закруглённым бортиком, плавно суженная к черенку.
        const bowl = lathe([[0, -depth], [w * .45, -depth * .90], [w * .82, -depth * .55], [w, -.003], [w, 0],
          [w - .004, .001], [w * .76, -.33 * depth], [w * .46, -.62 * depth], [0, .005 - depth]], 16,
          { shape: (a, t, p) => 1 + .19 * p.x / w * Math.cos(a) * Math.sin(a) ** 2 });
        put(bowl, [0, -length - 1.23 * w, .001], [PI / 2, 0, 0], [1, 1, 1.36]);
        for (const g of [eye, handle, bowl]) {
          const { position, uv } = g.attributes;
          for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getY(i) + x, position.getX(i) + 2 * x);
        }
        kit.add('raw', [eye, handle, bowl], C(tone));
      });
    }
  });
}

export function buildKitchen(kit) {
  kitchenWindow(kit);
  const R = room('kitchen'); // печной угол: плита, козырёк, заслонка
  { const x0 = 3.84, z0 = 9.78, X = R.x1, Z = R.z1; occupy((x0 + X) / 2, (z0 + Z) / 2, X - x0, Z - z0, { y1: 2.9 }); const w = X - x0, d = Z - z0, cx = (x0 + X) / 2, cz = (z0 + Z) / 2; kit.add('plaster', [bar(w, .80, d, [cx, .40, cz], [0, 0, 0], .025), bar(w * .50, 1.30, d - .30, [X - w * .25, 1.47, cz + .15], [0, 0, 0], .03), bar(w + .04, .16, d + .04, [cx - .01, 2.10, cz - .01], [0, 0, 0], .03), bar(w - .06, .80, d - .06, [cx + .02, 2.56, cz + .02], [0, 0, 0], .03)], C('#ece8dc')); kit.add('iron', [bar(w + .02, .030, d + .02, [cx - .01, .812, cz - .01], [0, 0, 0], .006), bar(.014, .24, .30, [x0 - .004, .42, z0 + .36]), bar(.02, .02, .12, [x0 - .022, .44, z0 + .36])]); for (const q of [z0 + .32, z0 + .82]) kit.add('iron', lathe([[0, 0], [.12, 0], [.125, .004], [.10, .006], [.098, .003], [0, .004]], 20).translate(x0 + .20, .828, q)); kit.add('china', [...Array(4)].flatMap((_, i) => [bar(w + .006, .004, .006, [cx, .2 * i + .1, z0 - .001])]), C('#cfc9b8'));
    // таз для варенья и медная кастрюля
    const basin = lathe([[0, .004], [.135, .004], [.160, .018], [.190, .095], [.196, .100], [.205, .104], [.205, .108], [.193, .106], [.184, .098], [.156, .022], [.13, .010], [0, .010]], 32); kit.add('metal', put(basin, [x0 + .22, .846, z0 + .84]), COPPER); kit.add('metal', [put(tube([[-.05, .10, .198], [-.05, .135, .216], [.05, .135, .216], [.05, .10, .198]], .006, 5, { steps: 8 }), [x0 + .22, .846, z0 + .84], [0, -PI / 2, 0]), tube([[x0 + .20, .90, z0 + .66], [x0 + .10, .99, z0 + .46], [x0 + .02, 1.03, z0 + .30]], .0055, 7)], BRASS); kit.add('china', lathe([[0, 0], [.180, 0]], 36).translate(x0 + .22, .912, z0 + .84), C('#4a0a10'));
    // Ковш висит за ушко на крюке под козырьком, в стороне от занавески.
    kit.at([x0 + .229, 1.64, Z - .205], PI - .19, () => {
      kit.add('metal', [
        put(lathe([[0, 0], [.104, 0], [.112, .006], [.116, .085], [.122, .090],
          [.118, .092], [.110, .086], [.106, .010], [0, .006]], 32), [0, 0, 0], [PI / 2, 0, 0]),
        bar(.022, .207, .006, [0, .208, .030], [0, 0, 0], .002),
        put(new THREE.TorusGeometry(.013, .004, 5, 12), [0, .321, .030]),
      ], COPPER);
      kit.add('iron', tube([[0, .383, .007], [0, .346, .007], [0, .331, .017],
        [0, .330, .032], [0, .337, .044], [0, .348, .045]], .0035, 6, { steps: 10 }));
    });
  }
  // полка: банки, глиняный кувшин
  { const y = 2.26, x0 = 2.86, x1 = 4.06; kit.add('raw', [bar(x1 - x0, .026, .21, [(x0 + x1) / 2, y, R.z1 - .105], [0, 0, 0], .004), ...[x0 + .16, x1 - .16].map(x => bar(.024, .16, .15, [x, y - .09, R.z1 - .08], [0, 0, 0], .005))], C('#9a7a54')); jar(kit, [3.02, y + .013, R.z1 - .11], .19, .055, .72, { c: C('#5a1018'), top: '#d8cdb0' }); jar(kit, [3.17, y + .013, R.z1 - .10], .16, .048, .66, { c: C('#8a4a14'), top: '#c9c2ac' }); jar(kit, [3.31, y + .013, R.z1 - .12], .21, .057, .76, { c: C('#4a0c14'), top: '#d8cdb0' }); jug(kit, [3.62, y + .013, R.z1 - .11], .92, '#8a5232', 2.6); jar(kit, [3.86, y + .013, R.z1 - .11], .15, .050, .3, { c: C('#cdbd94'), top: '#bfae88' }); }
  // скоблёный стол у окошка, полотенце, хлеб, миска вишни
  table(kit, 3.04, 10.62, 1.30, .72, { h: .80, tone: C('#c2a67c'), bin: 'raw', r: .015, legR: .040, apron: .12 }); occupy(3.04, 10.62, 1.30, .72, { y0: .66, y1: .80 }); kit.at([3.04, .802, 10.62], 0, () => { kit.add('weave', onSheet(sheet(8, 12, (u, v) => { const s = v * .74, a = s - .30; const y = a < 0 ? .0035 + .002 * Math.sin(u * 9) : -a + .012, z = a < 0 ? -.06 - s : -.366 - .010 * Math.sin(u * 12) * Math.min(1, a * 6); return V(-.30 + (u - .5) * .30, y, z); }, { up: true }), CLOTH_AT.hand, { turn: true })); kit.add('china', put(lathe([[0, 0], [.055, 0], [.10, .030], [.128, .070], [.132, .072], [.124, .070], [.096, .034], [.05, .010], [0, .010]], 32), [.30, 0, .02]), C('#9a6a42')); const b = []; for (let i = 0; i < 34; i++) { const a = r() * TAU, q = Math.sqrt(r()) * .088; b.push(ball(.0115, [.30 + Math.cos(a) * q, .052 + .024 * (1 - q / .09) + r() * .008, .02 + Math.sin(a) * q], 5)); } kit.add('china', b, C('#5a0a12')); kit.add('raw', put(new THREE.SphereGeometry(.115, 16, 9), [-.02, .050, .12], [0, .4, 0], [1.25, .58, .86]), C('#8a5426')); jug(kit, [.52, 0, .16], .80, '#cfc6b2', .4); });
  plainChair(kit, 2.16, 10.30, 2.1, 1, C('#8a6a48')); occupy(2.16, 10.30, .40, .40, { y0: .4, y1: .46 });
  spoonRack(kit, R.z1);
}
