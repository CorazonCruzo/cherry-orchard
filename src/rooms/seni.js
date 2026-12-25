// Сени: благородный русский усадебный бельевой сундук с плоской крышкой, вешалка с круглой картонкой и шляпой на своём крючке,
// изящная скамья с ивовой корзинкой и садовыми ножницами, натуральная кокосовая циновка, элегантные калоши «Треугольникъ»,
// медная лейка вдали от сундука и воздушные шторы, чисто вынесенные перед деревянным откосом.
import * as THREE from 'three';
import { occupy, room, opening } from './plan.js';
import { C, bar, fielded, plane, onSheet, V, put, lathe, tube, sheet, sawn, lerp, TAU } from './kit.js';
import { AT, CLOTH_AT } from './textures.js';
import { BRASS, TARNISH, ball, jug, picture, naturalCurtain, rod, chain, chimney, flameGeo, blossomBranch } from './furnish.js';
import { smooth, clamp } from '../core/util.js';

const PI = Math.PI;
export const LANTERN_AT = [5.66, 2.08, 3.42];
const hatGeo = (crown, dent, brim) => {
  const g = lathe(crown, 56, { smoothPts: 50, uvScale: [5, 1.4] }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z);
    if (q > .10) p.setY(i, y + (q - .10) * brim * Math.cos(a * 2));
    else if (y > .06) p.setY(i, y - dent * Math.exp(-(x * x) / .0011) * smooth(.06, .11, y));
  }
  g.computeVertexNormals(); return g;
};

/** Старинная круглая русская шляпная картонка в полосатой бумаге с тонкой шёлковой лентой. */
function hatBox(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const r = .122, h = .142;
    const body = sheet(40, 2, (u, v) => {
      const a = u * TAU;
      return V(Math.sin(a) * r, v * h, Math.cos(a) * r);
    }, { uv: (u, v) => [u, v] });
    kit.add('print', onSheet(body, AT.box));
    kit.add('raw', put(new THREE.CircleGeometry(r, 32), [0, .002, 0], [PI / 2, 0, 0]), C('#b8a484'));
    const lbl = sheet(18, 6, (u, v) => {
      const a = (u - .5) * .62, yy = lerp(.046, .098, v);
      return V(Math.sin(a) * (r + .0028), yy, Math.cos(a) * (r + .0028));
    });
    kit.add('print', onSheet(lbl, AT.label));
    kit.tilt([0, h - .020, 0], [.018, .22, -.014], () => {
      const lr = r + .007, lh = .030;
      const rim = sheet(40, 2, (u, v) => { const a = u * TAU; return V(Math.sin(a) * lr, v * lh, Math.cos(a) * lr); });
      const lidTop = sheet(40, 2, (u, v) => { const a = u * TAU, q = v * lr; return V(Math.sin(a) * q, lh, Math.cos(a) * q); }, { up: true });
      kit.add('print', [onSheet(rim, AT.box), onSheet(lidTop, AT.box)]);
      const rib = C('#74687c');
      for (const ang of [0, PI / 2]) {
        kit.at([0, 0, 0], ang, () => {
          kit.add('cloth', [
            bar(lr * 2 + .008, .0028, .014, [0, lh + .0032, 0], [0, 0, 0], .0008),
            bar(.0028, lh + .004, .014, [lr + .0028, lh * .5 + .001, 0], [0, 0, 0], .0008),
            bar(.0028, lh + .004, .014, [-lr - .0028, lh * .5 + .001, 0], [0, 0, 0], .0008),
          ], rib);
        });
      }
      kit.add('cloth', [
        put(new THREE.SphereGeometry(.009, 10, 8), [0, lh + .006, 0], [0, 0, 0], [1.2, .7, 1.0]),
        ...[-1, 1].map(s => tube([[0, lh + .005, 0], [s * .022, lh + .020, .006], [s * .044, lh + .016, .003], [s * .038, lh + .004, -.005], [0, lh + .005, 0]], .0048, 7, { steps: 14, flat: .38 })),
        ...[-1, 1].map(s => tube([[0, lh + .004, .003], [s * .020, lh + .003, .026], [s * .038, lh + .001, .058]], .0045, 6, { steps: 10, flat: .32 })),
      ], rib);
    });
  });
}

/**
 * Подлинный русский усадебный сундук-ларь XIX века с плоской профилированной крышкой:
 * сдержанный старый орех/дуб, аккуратные филёнчатые стенки, деликатные латунные уголки и личинка замка
 * (ничего общего с карикатурным пиратским сундуком!).
 */
function estateTrunk(kit, x, z) {
  occupy(x + .25, z, .50, .92, { y1: .52, walk: false });
  kit.at([x, 0, z], PI / 2, () => {
    const w = .90, d = .46, baseY = .048, h = .42, woodTone = C('#745032'), trimTone = C('#5d3e25');
    const body = [], trim = [], brass = [];
    // 4 аккуратные невысокие гнутые цокольные ножки и нижний профилированный плинтус
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      trim.push(bar(.072, .050, .072, [sx * (w / 2 - .040), .025, d / 2 + sz * (d / 2 - .040)], [0, 0, 0], .008));
    }
    trim.push(
      bar(w + .024, .034, d + .024, [0, baseY + .017, d / 2], [0, 0, 0], .006),
      // Цельный аккуратный каркас корпуса с утопленными филёнками
      bar(w, h, d, [0, baseY + h / 2, d / 2], [0, 0, 0], .005),
    );
    // Две сдержанные классические филёнки на передней стенке и по одной на торцах
    for (const s of [-1, 1]) {
      for (const q of fielded(w / 2 - .08, h - .11, s * (w / 4 - .005), baseY + h / 2 + .006, d + .002, .68)) body.push(q);
      for (const q of fielded(d - .10, h - .11, 0, 0, 0, .68)) body.push(put(q, [s * (w / 2 + .002), baseY + h / 2 + .006, d / 2], [0, s > 0 ? PI / 2 : -PI / 2, 0]));
    }
    // Плоская классическая усадебная крышка со слегка скруглённой калёвкой (высота 4.6 см) — на такой удобно и присесть, и сложить плед
    const lidY = baseY + h;
    trim.push(
      bar(w + .032, .028, d + .032, [0, lidY + .014, d / 2], [0, 0, 0], .007),
      bar(w + .016, .016, d + .016, [0, lidY + .032, d / 2], [0, 0, 0], .006),
    );
    kit.add('oak', body, woodTone);
    kit.add('wood', trim, trimTone);

    // Деликатные патинированные латунные уголки, ключевина и боковые ручки-скобы на основательных накладках с проушинами
    for (const sx of [-1, 1]) {
      for (const y of [baseY + .046, lidY - .022]) {
        brass.push(
          bar(.052, .028, .004, [sx * (w / 2 - .020), y, d + .004], [0, 0, 0], .001),
          bar(.004, .028, .052, [sx * (w / 2 + .004), y, d - .020], [0, 0, 0], .001),
        );
      }
      // Боковая ручка: рельефная кованая накладка с 4 заклёпками + 2 кольца-проушины, сквозь которые физически продета скоба!
      const px = sx * (w / 2 + .008), hy = baseY + .255;
      brass.push(
        bar(.010, .064, .148, [px, hy, d / 2], [0, 0, 0], .002),
        ...[-.022, .022].flatMap(dy => [-.060, .060].map(dz => ball(.0042, [px + sx * .005, hy + dy, d / 2 + dz], 6))),
        ...[-.044, .044].map(dz => put(new THREE.TorusGeometry(.0095, .0030, 6, 14), [px + sx * .008, hy + .002, d / 2 + dz], [0, PI / 2, 0])),
        tube([
          [px + sx * .014, hy + .002, d / 2 - .044],
          [px + sx * .028, hy - .038, d / 2 - .038],
          [px + sx * .030, hy - .048, d / 2],
          [px + sx * .028, hy - .038, d / 2 + .038],
          [px + sx * .014, hy + .002, d / 2 + .044],
        ], .0050, 7, { steps: 16 }),
      );
    }
    // Аккуратная овальная латунная ключевина-личинка в центре под крышкой
    brass.push(
      put(lathe([[0, 0], [.022, 0], [.024, .003], [0, .004]], 20), [0, lidY - .052, d + .005], [PI / 2, 0, 0], [1, 1, 1.35]),
      bar(.016, .042, .005, [0, lidY + .004, d + .018], [0, 0, 0], .002),
    );
    kit.add('metal', brass, TARNISH);

    // Аккуратно сложенный мягкий льняной дорожный плед на левой половине плоской крышки
    const topY = lidY + .041;
    const plaid = sheet(22, 18, (u, v) => {
      const px = lerp(-.40, -.04, u);
      const zz = lerp(.04, d + .08, v);
      if (zz <= d + .016) {
        const puff = .020 * Math.sin(u * PI) * Math.sin(clamp((zz - .04) / (d - .02), 0, 1) * PI);
        return V(px, topY + .006 + puff + .003 * Math.sin(u * 12 + v * 7), zz);
      }
      const over = zz - (d + .016);
      return V(px, topY + .006 - over * 1.35, d + .022 + .005 * Math.sin(u * 14));
    }, { uv: (u, v) => [u * 1.4, v * 1.2], up: true });
    kit.add('cloth', plaid, C('#b9af9b'));
  });
}

/**
 * Классические русские резиновые калоши «Треугольникъ» конца XIX века:
 * естественный округлый носок (без острого мыска!), мягкий овальный вырез, низкий каблук и вишнёвая байка внутри.
 */
function galoshes(kit, pairs) {
  for (const [x, z, ry, side] of pairs) {
    kit.at([x, 0, z], ry, () => {
      const halfW = t => {
        if (t < .26) return lerp(.030, .031, smooth(.02, .26, t));
        if (t < .64) return lerp(.031, .045, smooth(.26, .62, t));
        // Полноценный мягкий округлый носок (полуовал), не острый шип!
        return .045 * Math.sqrt(Math.max(0, 1 - Math.pow((t - .64) / .36, 2.35)));
      };
      const bend = t => side * (.004 * Math.sin(t * PI));
      const foot = (a, k = 1) => {
        const cz = Math.cos(a), sx = Math.sin(a), z0 = cz * .128, t = clamp((z0 + .128) / .256, 0, 1);
        return [sx * halfW(t) * k + bend(t), z0 * (k * .42 + .58)];
      };
      const collarH = pz => {
        const t = clamp((pz + .128) / .256, 0, 1);
        if (t < .28) return lerp(.046, .036, smooth(0, .28, t));
        if (t < .56) return lerp(.036, .043, smooth(.28, .56, t));
        return .043;
      };
      const sole = sheet(48, 3, (u, v) => {
        const a = u * TAU, [px, pz] = foot(a, 1.03 - .025 * v);
        const h = pz < -.040 ? .012 : .008;
        return V(px, .001 + v * h, pz);
      });
      const rearWall = sheet(32, 10, (u, v) => {
        const ang = lerp(1.44, TAU - 1.44, u), [px, pz] = foot(ang, 1.0 - .035 * v);
        const baseH = pz < -.040 ? .012 : .008;
        return V(px, lerp(baseH, collarH(pz), v), pz);
      });
      const frontDome = sheet(30, 18, (u, v) => {
        const t = lerp(.48, 1.0, v), pz = t * .256 - .128, hw = halfW(t), cx = bend(t);
        const s = u * 2 - 1, across = Math.cos(s * PI * .5);
        // Округлый «бульдожий» носочек русской калоши: купол держит высоту почти до самого мыска, затем мягко скругляется вниз
        const tipDown = Math.sqrt(Math.max(0, 1 - Math.pow(smooth(.66, 1, t), 2.2)));
        const crown = .008 + (.037 + .008 * Math.sin(smooth(.48, .70, t) * PI * .5)) * tipDown;
        return V(cx + s * hw * 1.005, lerp(.008, crown, Math.pow(Math.max(0, across), .48)), pz);
      }, { up: true });
      const rimPts = [];
      for (let i = 0; i <= 26; i++) {
        const ang = lerp(1.44, TAU - 1.44, i / 26), [px, pz] = foot(ang, .965);
        rimPts.push([px, collarH(pz) + .001, pz]);
      }
      const lipPts = [];
      for (let i = 0; i <= 14; i++) {
        const s = i / 14 * 2 - 1, hw = halfW(.49), cx = bend(.49);
        lipPts.push([cx + s * hw, .038 + .011 * Math.cos(s * PI * .5), -.002]);
      }
      const heelSpur = bar(.012, .006, .010, [0, .020, -.130], [.10, 0, 0], .002);
      kit.add('rubber', [sole, rearWall, frontDome, heelSpur, tube(rimPts, .0026, 7, { steps: 24 }), tube(lipPts, .0028, 7, { steps: 14 })]);
      const lining = sheet(28, 7, (u, v) => {
        const ang = lerp(1.46, TAU - 1.46, u), [px, pz] = foot(ang, .87 - .03 * v);
        return V(px, lerp(.014, collarH(pz) - .004, v), pz);
      });
      const insole = sheet(24, 10, (u, v) => {
        const ang = lerp(1.44, TAU - 1.44, u), q = Math.max(.02, v * .83), [px, pz] = foot(ang, q);
        return V(px, .014, pz);
      }, { up: true });
      kit.add('cloth', [lining, insole], C('#632428'));
    });
  }
}

/** Плетёная ивовая корзина с косичкой-ободом, витой ручкой, льняной салфеткой и вишнёвыми ветками. */
function willowBasket(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const W = [], aX = 1.24, aZ = 1.0;
    const rad = t => .110 + .044 * Math.sin(t * 1.48);
    const core = sheet(44, 10, (u, v) => { const a = u * TAU, r = rad(v) - .014; return V(Math.sin(a) * r * aX, .012 + v * .144, Math.cos(a) * r * aZ); });
    const base = sheet(32, 3, (u, v) => { const a = u * TAU, r = v * .100; return V(Math.sin(a) * r * aX, .012, Math.cos(a) * r * aZ); }, { up: true });
    kit.add('raw', [core, base], C('#7a5930'));
    const ribs = 22;
    for (let j = 0; j < 13; j++) {
      const t = j / 12, yy = .012 + t * .144, R = rad(t), pts = [];
      for (let i = 0; i <= ribs * 2; i++) {
        const a = i / (ribs * 2) * TAU, weaveOff = .0032 * ((i + j) & 1 ? 1 : -1);
        pts.push([Math.sin(a) * (R + weaveOff) * aX, yy, Math.cos(a) * (R + weaveOff) * aZ]);
      }
      W.push(tube(pts, .0062, 6, { closed: true }));
    }
    for (let i = 0; i < ribs; i++) {
      const a = i / ribs * TAU;
      W.push(tube([[Math.sin(a) * .108 * aX, .008, Math.cos(a) * .108 * aZ], [Math.sin(a) * rad(.5) * aX, .084, Math.cos(a) * rad(.5) * aZ], [Math.sin(a) * rad(1) * aX, .158, Math.cos(a) * rad(1) * aZ]], .0042, 5, { steps: 8 }));
    }
    const rimR = rad(1) + .002;
    for (let ph = 0; ph < 2; ph++) {
      const pts = [];
      for (let i = 0; i <= 56; i++) {
        const a = i / 56 * TAU, twist = a * 18 + ph * PI, rr = rimR + .0050 * Math.cos(twist);
        pts.push([Math.sin(a) * rr * aX, .160 + .0048 * Math.sin(twist), Math.cos(a) * rr * aZ]);
      }
      W.push(tube(pts, .0062, 6, { closed: true }));
    }
    const archPt = t => { const th = (t - .5) * PI; return V(Math.sin(th) * rimR * aX, .158 + Math.cos(th) * .172, .004 * Math.sin(t * PI)); };
    for (let ph = 0; ph < 2; ph++) {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, p = archPt(t), tw = t * TAU * 7 + ph * PI;
        pts.push([p.x + .0042 * Math.cos(tw) * Math.cos((t - .5) * PI), p.y + .0042 * Math.sin(tw), p.z + .0044 * Math.cos(tw)]);
      }
      W.push(tube(pts, .0054, 6, { steps: 32 }));
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) W.push(put(new THREE.TorusGeometry(.011, .0030, 5, 12), [s * rimR * aX, .152 + k * .006, 0], [0, PI / 2, 0]));
    kit.add('raw', W, C('#a47e49'));
    const liner = sheet(28, 12, (u, v) => {
      const a = u * TAU, r = lerp(.006, rimR - .028, v), rumple = (.008 * Math.sin(a * 4 + v * 5) + .004 * Math.cos(a * 7 - .8)) * v;
      return V(Math.sin(a) * r * aX, lerp(.092, .148, v) + rumple, Math.cos(a) * r * aZ);
    }, { uv: (u, v) => [u * 1.4, v * 1.1], up: true });
    const flap = sheet(14, 14, (u, v) => {
      const t = (u - .5) * 2, taper = Math.max(.08, 1 - Math.abs(t) * .78 * smooth(.35, 1, v)), ang = -.58 + t * .42 * taper;
      let r, y;
      if (v <= .45) { const s = v / .45; r = lerp(rimR - .034, rimR + .006, s); y = lerp(.142, .178, Math.sin(s * PI * .56)) + .004 * Math.cos(t * 2.2); }
      else { const s = (v - .45) / .55; const drop = (.064 + .024 * (1 - t * t)) * s; r = lerp(rimR + .006, rimR + .026, smooth(0, .35, s)) + .006 * s * (1 - t * t); y = .178 - drop; }
      return V(Math.sin(ang) * (r + .0035 * Math.sin(t * 5.2 + v * 3.1) * v) * aX, y, Math.cos(ang) * (r + .0035 * Math.sin(t * 5.2 + v * 3.1) * v) * aZ);
    }, { uv: (u, v) => [u * .6, v * .7], up: true });
    kit.add('cloth', [liner, flap], C('#dad1bc'));
    kit.tilt([-.03, .11, .00], [.18, .25, -.52], () => blossomBranch(kit, [0, 0, 0], 83, { h: .34, n: 4 }));
    kit.tilt([.04, .11, .02], [-.14, -.4, .46], () => blossomBranch(kit, [0, 0, 0], 91, { h: .28, n: 3 }));
  });
}

/** Кованые усадебные садовые ножницы с латунным винтиком на скамье. */
function gardenShears(kit, x, y, z, ry) {
  kit.at([x, y, z], ry, () => {
    const iron = [];
    for (const s of [-1, 1]) {
      iron.push(
        bar(.011, .0036, .092, [s * .007, .0045 + s * .001, .040], [0, -s * .14, 0], .001),
        tube([[s * .006, .0045, -.002], [s * .017, .0055, -.052], [s * .030, .007, -.088], [s * .013, .007, -.102], [s * .004, .006, -.068], [s * .011, .0055, -.042]], .0034, 6, { steps: 16 }),
      );
    }
    kit.add('iron', iron);
    kit.add('metal', ball(.0050, [0, .0075, .004], 8), BRASS);
  });
}

export function buildSeni(kit) {
  const R = room('seni');
  // ── Вешалка на правой стене: 4 аккуратно разнесённых крючка, соломенная шляпа висит чисто НА своём крючке (ни один крючок её не пробивает!) ──
  kit.at([R.x1 - .020, 0, 3.50], -PI / 2, () => {
    const w = 1.44, tone = C('#5d3e26');
    kit.add('wood', [
      bar(w, .115, .022, [0, 1.70, .011], [0, 0, 0], .005),
      bar(w + .05, .022, .25, [0, 1.925, .125], [0, 0, 0], .005),
      bar(w, .036, .016, [0, 1.906, .240], [0, 0, 0], .004),
      ...[-1, 1].map(s => {
        const k = new THREE.Shape(); k.moveTo(0, 0); k.lineTo(.21, 0);
        k.bezierCurveTo(.18, -.06, .09, -.05, .06, -.13); k.quadraticCurveTo(.04, -.18, 0, -.20);
        return put(sawn(k, .020, 8, .004), [s * (w / 2 - .08), 1.914, .010], [0, -PI / 2, 0]);
      }),
    ], tone);
    // 4 крючка точно на позициях: садовый холщовый фартук (-0.54), мягкая светлая льняная косынка/шарф (-0.18), соломенная шляпа (+0.18), холщовая дачная сумка-котомка (+0.54)
    for (const x of [-.54, -.18, .18, .54]) {
      kit.add('iron', [
        tube([[x, 1.732, .022], [x, 1.750, .064], [x, 1.782, .080]], .0048, 7, { steps: 10 }),
        tube([[x, 1.698, .022], [x, 1.668, .052], [x, 1.676, .078], [x, 1.698, .082]], .0048, 7, { steps: 12 }),
        ball(.0082, [x, 1.782, .080], 8), ball(.0082, [x, 1.700, .082], 8),
      ]);
    }
    // 1. Светлый льняной садовый фартук на шейной петле (висит естественно и мягко вдоль стены, без жуткого силуэта «висящего человека»!)
    const apronCol = C('#d8ceb8'), apronTrim = C('#a89b82');
    kit.add('cloth', [
      // Шейная тесьма, накинутая точно на крючок x = -.54
      tube([[-.54, 1.698, .076], [-.60, 1.56, .086], [-.62, 1.46, .092]], .0065, 6, { steps: 10 }),
      tube([[-.54, 1.698, .076], [-.48, 1.56, .086], [-.46, 1.46, .092]], .0065, 6, { steps: 10 }),
      // Полотнище фартука с мягкими вертикальными складками и большим садовым карманом
      sheet(24, 22, (u, v) => {
        const a = u * 2 - 1, waist = smooth(.24, .34, v);
        const halfW = lerp(.085, .175, waist) + .018 * v;
        const y = lerp(1.48, .86, v) + .010 * Math.cos(a * 2.4) * v;
        const fold = (.014 * Math.sin(u * 14 + v * 2.1) + .007 * Math.cos(u * 23 - v * 1.4)) * (.45 + .55 * v);
        return V(-.54 + a * halfW, y, .092 + .012 * Math.cos(a * 1.3) + fold);
      }, { uv: (u, v) => [u * 1.8, v * 2.4] }),
    ], apronCol);
    // Карман фартука и свободно свесившиеся завязки
    kit.add('cloth', [
      sheet(12, 8, (u, v) => V(-.54 + (u - .5) * .16, lerp(1.16, 1.00, v), .114 + .008 * Math.sin(u * PI) + .004 * Math.sin(u * 12)), {}),
      tube([[-.69, 1.28, .096], [-.72, 1.12, .106], [-.70, .95, .100]], .0055, 6, { steps: 10 }),
      tube([[-.39, 1.28, .096], [-.36, 1.13, .108], [-.38, .96, .102]], .0055, 6, { steps: 10 }),
    ], apronTrim);

    // 2. Мягкий светлый дачный льняной шарф / лёгкая летняя косынка, непринуждённо перекинутая через крючок x = -.18
    kit.add('cloth', [
      // Короткий и длинный концы мягкого шарфа в светлой усадебной гамме (тёплый кремово-овсяный лён с тонкой шалфейной каймой)
      sheet(18, 22, (u, v) => {
        const a = u * 2 - 1, widen = smooth(0, .28, v);
        const cx = -.18 - .022 * v + .014 * Math.sin(v * 3.8);
        const hw = lerp(.016, .062, widen) * (1 + .12 * v);
        const fold = .012 * Math.sin(u * 11 + v * 2.5) * widen;
        return V(cx + a * hw, lerp(1.70, 1.08, v), .088 + .022 * smooth(0, .2, v) + fold + .008 * v);
      }, { uv: (u, v) => [u * 1.4, v * 2.8] }),
      sheet(18, 20, (u, v) => {
        const a = u * 2 - 1, widen = smooth(0, .30, v);
        const cx = -.18 + .040 * v + .010 * Math.cos(v * 3.4);
        const hw = lerp(.016, .054, widen);
        const fold = .010 * Math.cos(u * 10 - v * 2.0) * widen;
        return V(cx + a * hw, lerp(1.70, 1.22, v), .078 + .010 * widen + fold);
      }, { uv: (u, v) => [u * 1.4, v * 2.4] }),
    ], C('#d2c9b4'));

    // 3. Соломенная шляпа висит строго НА своём крючке x = +.18 (тулья надета на верхний рожок крючка z = .080, поля чисто впереди z > .095 — 0 пробивания!)
    kit.tilt([.18, 1.71, .098], [1.46, 0, .06], () => {
      kit.add('straw', hatGeo([[0, .094], [.058, .091], [.078, .076], [.082, .028], [.088, .008], [.134, .004], [.176, .010]], .012, .14));
      kit.add('cloth', lathe([[.0842, .012], [.0832, .028], [.0820, .038]], 48), C('#383a4c'));
    });

    // 4. Небольшая плетёная / холщовая дачная сумка на длинной лямке на крючке x = +.54 (живая бытовая деталь сада!)
    kit.add('cloth', [
      // Длинная полотняная ручка, свободно висящая с крючка x = +.54
      tube([[.54, 1.698, .078], [.48, 1.48, .092], [.45, 1.32, .100]], .0075, 6, { steps: 10 }),
      tube([[.54, 1.698, .078], [.60, 1.48, .092], [.63, 1.32, .100]], .0075, 6, { steps: 10 }),
      // Объёмный мягкий холщовый мешочек-сумка (сплюснутый цилиндр/мешок с живыми складками)
      sheet(28, 16, (u, v) => {
        const a = u * TAU, sa = Math.sin(a), ca = Math.cos(a);
        const belly = Math.sin(v * PI * .86 + .14);
        const rx = .105 * (.84 + .22 * belly), rz = .042 * (.62 + .48 * belly);
        const pinch = 1 - smooth(.88, 1, v) * .88;
        const fold = .006 * Math.sin(a * 5 + v * 3) * (1 - v * .5);
        return V(.54 + sa * rx * pinch + fold, lerp(1.34, 1.04, v), .104 + ca * rz * pinch);
      }, { uv: (u, v) => [u * 2, v * 1.6] }),
    ], C('#b8a88e'));
    // Тонкий тёмный кожаный кант и пуговка на сумке
    kit.add('hide', [
      put(new THREE.TorusGeometry(.088, .004, 5, 22), [.54, 1.335, .104], [PI / 2, 0, 0], [1.1, .42, 1]),
      ball(.009, [.54, 1.29, .148], 8),
    ], C('#5e3e26'));
    kit.at([.42, 1.938, .128], .5, () => { kit.add('cloth', hatGeo([[0, .108], [.050, .110], [.076, .100], [.086, .058], [.090, .012], [.100, .004], [.132, .004], [.150, .014], [.148, .017]], .028, .24), C('#6b6258')); kit.add('cloth', lathe([[.0922, .010], [.0905, .034]], 48), C('#342e38')); });
    hatBox(kit, -.40, 1.936, .136, .28);
    kit.at([-.04, 1.936, .130], -.16, () => {
      kit.add('print', onSheet(bar(.21, .054, .118, [0, .027, 0], [0, 0, 0], .004), AT.box));
      kit.add('cloth', bar(.216, .012, .124, [0, .050, 0], [0, 0, 0], .003), C('#847692'));
    });
  });

  // ── Усадебная чугунно-латунная / тёмно-керамическая подставка для зонтов с тростью и зонтиком в углу ──
  kit.at([7.10, 0, 2.84], 0, () => {
    // Благородная тёмно-умбристая глазурованная керамика с каннелюрами и латунным ободком
    kit.add('china', lathe([[0, 0], [.088, 0], [.098, .03], [.108, .16], [.114, .32], [.102, .42], [.112, .46], [.102, .46], [.092, .41], [.096, .16], [.082, .02], [0, .02]], 36, { smoothPts: 26, shape: (a, t) => 1 + .024 * Math.cos(a * 16) * smooth(.10, .82, t) }), C('#464a48'));
    kit.add('metal', [
      put(new THREE.TorusGeometry(.108, .0045, 7, 32), [0, .455, 0], [PI / 2, 0, 0]),
      put(new THREE.TorusGeometry(.113, .0035, 6, 32), [0, .30, 0], [PI / 2, 0, 0]),
    ], TARNISH);
  });
  kit.tilt([7.13, .03, 2.86], [.08, .3, .11], () => { kit.add('wood', [tube([[0, 0, 0], [0, .84, 0], [.006, .885, 0], [.032, .915, 0], [.070, .905, 0], [.084, .870, 0]], t => .0090 + .0014 * t, 10, { steps: 34 })], C('#633b1e')); kit.add('metal', lathe([[.010, .78], [.011, .782], [.011, .800], [.010, .802]], 14), C('#a5a094')); kit.add('iron', lathe([[0, 0], [.008, 0], [.008, .03]], 10)); });
  kit.tilt([7.06, .03, 2.81], [.07, .1, -.08], () => { kit.add('cloth', lathe([[.004, .05], [.012, .09], [.028, .30], [.032, .48], [.024, .62], [.011, .68]], 48, { smoothPts: 26, shape: a => 1 + .20 * Math.cos(a * 8) }), C('#28292f')); kit.add('cloth', put(new THREE.TorusGeometry(.031, .0032, 5, 22), [0, .44, 0], [PI / 2, 0, 0]), C('#191a1f')); kit.add('iron', tube([[0, 0, 0], [0, .76, 0]], .0040, 7)); kit.add('wood', tube([[0, .70, 0], [0, .84, 0], [.010, .880, 0], [.040, .896, 0], [.062, .866, 0]], .0082, 9, { steps: 24 }), C('#724a24')); });
  occupy(7.1, 2.84, .32, .32, { y1: .9, walk: false, ao: true });

  // ── Антикварная медная садовая лейка: цельная двустенная чаша с тёмным дном и внутренними стенками (0 просветов насквозь!) ──
  kit.at([5.44, 0, 4.18], .58, () => {
    const can = [
      // Внешняя стенка → кромка горловины → внутренняя стенка → внутреннее дно (полностью герметичный 3D-объём, 0 «дыр»!)
      lathe([
        [0, 0], [.092, 0], [.095, .012], [.084, .245], [.072, .264], [.046, .272], [.046, .279],
        [.042, .279], [.042, .269], [.068, .261], [.080, .243], [.090, .014], [0, .014],
      ], 34),
      tube([[.082, .048, 0], [.205, .160, 0], [.295, .268, 0]], t => .019 - .0095 * t, 12, { steps: 14 }),
      tube([[-.084, .046, 0], [-.154, .084, 0], [-.158, .198, 0], [-.110, .276, 0], [-.016, .316, 0], [.054, .262, 0]], .0072, 8, { steps: 26 }),
    ];
    kit.add('metal', can, C('#885432'));
    // Тёмный внутренний колодец воды внутри лейки (чтобы сверху смотрелась глубокой, а не пустой!)
    kit.add('iron', put(new THREE.CircleGeometry(.044, 24), [0, .210, 0], [-PI / 2, 0, 0]));
    kit.add('metal', [
      put(lathe([[.009, 0], [.032, .034], [.036, .042], [0, .044]], 18), [.295, .268, 0], [0, 0, -.76]),
      lathe([[.092, .016], [.094, .022]], 30),
      lathe([[.081, .238], [.083, .244]], 30),
    ], TARNISH);
  });
  occupy(5.44, 4.18, .24, .22, { y1: .32, walk: false });

  // ── Благородный усадебный сундук (полосатый палас убран полностью — остаются живые протёртые половицы и натуральная циновка!) ──
  estateTrunk(kit, 5.10, 3.28);

  // ── Стройная усадебная скамья под окном с ивовой корзинкой, садовыми ножницами и глиняным кувшином ──
  occupy(6.27, 2.88, 1.06, .34, { y0: .40, y1: .46, walk: false });
  kit.at([6.27, 0, 2.88], 0, () => {
    const k = C('#846644');
    const legS = new THREE.Shape();
    legS.moveTo(-.135, 0); legS.lineTo(-.088, 0); legS.quadraticCurveTo(0, .14, .088, 0);
    legS.lineTo(.135, 0); legS.lineTo(.122, .435); legS.lineTo(-.122, .435); legS.closePath();
    const legG = sawn(legS, .028, 10, .005);
    kit.add('oak', [
      bar(1.06, .028, .156, [0, .448, -.080], [0, 0, 0], .006),
      bar(1.05, .028, .156, [.003, .447, .080], [0, .002, 0], .006),
      bar(.94, .054, .020, [0, .38, 0], [0, 0, 0], .004),
      bar(.92, .042, .020, [0, .19, 0], [0, 0, 0], .004),
      ...[-1, 1].flatMap(s => [
        put(legG.clone(), [s * .40, 0, 0], [0, PI / 2, s * .022]),
        bar(.018, .042, .014, [s * .45, .19, 0], [0, 0, s * .14], .002),
      ]),
    ], k);
  });
  willowBasket(kit, 6.02, .462, 2.88, .26);
  gardenShears(kit, 6.33, .463, 2.92, .65);
  jug(kit, [6.58, .462, 2.87], .88, '#966240', -.8);

  // ── Старинная гравюра в тонкой раме и воздушные шторы, чисто вынесенные перед деревянным откосом и подоконником! ──
  picture(kit, [5.33, 1.84, R.z0 + .018], 0, .34, .26, AT.engraving, { k: .28, gilt: C('#624228'), bin: 'wood' });
  {
    const o = opening('seni'), w = o.w / 2 + .18;
    kit.at([0, 0, R.z0], 0, () => {
      // Карниз вынесен на z = .156 (подоконник заканчивается на z = .088), штора на z = .126 — ни одного соприкосновения с деревом!
      rod(kit, o.c - w - .05, o.c + w + .05, 2.48, .156, C('#64462c'), .0085, 'wood');
      for (const s of [-1, 1]) {
        kit.add('sheer', naturalCurtain(o.c + s * w, .24, .30, .70, 2.47, s, { folds: 5, depth: .012, seed: s * 3 + 2, billow: .022 }).translate(0, 0, .126));
      }
    });
  }

  // ── Натуральная плетёная кокосовая циновка у крыльца (единственный коврик сеней — мягкий край, без мультяшного каната) и элегантные калоши ──
  occupy(6.84, 4.86, .62, .94, { y0: 0, y1: .04, walk: false, ao: true });
  kit.at([6.84, 0, 4.86], .03, () => {
    const mw = .62, md = .94;
    kit.add('weave', onSheet(sheet(22, 28, (u, v) => {
      const e = Math.min(u, 1 - u, v, 1 - v);
      const crown = smooth(0, .09, e);
      return V((u - .5) * mw, .003 + .013 * crown + .0016 * Math.sin(u * 13 + v * 15), (v - .5) * md);
    }, { up: true }), CLOTH_AT.mat, { turn: true }));
    // Тонкая мягкая оплётка-бейка точно по кромке циновки
    const rim = [];
    for (let i = 0; i <= 56; i++) {
      const t = i / 56 * 4, r0 = .020, ox = mw / 2 + .001, oz = md / 2 + .001;
      let px, pz;
      if (t < 1) { px = lerp(-ox + r0, ox - r0, t); pz = -oz; }
      else if (t < 2) { px = ox; pz = lerp(-oz + r0, oz - r0, t - 1); }
      else if (t < 3) { px = lerp(ox - r0, -ox + r0, t - 2); pz = oz; }
      else { px = -ox; pz = lerp(oz - r0, -oz + r0, t - 3); }
      rim.push([px, .007, pz]);
    }
    kit.add('raw', tube(rim, .0055, 7, { closed: true, steps: 64 }), C('#664e2e'));
  });
  // Калоши стоят на чистых деревянных половицах СВОБОДНО РЯДОМ с циновкой (10+ см от края циновки — 0 утопления!)
  galoshes(kit, [[6.22, 4.24, -PI / 2 + .22, -1], [6.26, 4.46, -PI / 2 - .08, 1]]);
}

/** Авторский усадебный шестигранный подвесной фонарь из патинированной латуни и стекла на цепи. */
export function buildLantern(kit, glow) {
  const [x, y, z] = LANTERN_AT, top = room('seni').h - .01;
  kit.at([x, 0, z], .35, () => {
    const b = y - .12, Rbot = .058, Rtop = .082, yBot = b + .035, yTop = b + .235;
    const brass = [], dark = [];
    dark.push(put(lathe([[.034, 0], [.030, -.010], [.014, -.020], [.007, -.028]], 16), [0, top, 0]));
    dark.push(...chain(V(0, top - .026, 0), V(0, b + .375, 0), .015));
    brass.push(put(new THREE.TorusGeometry(.014, .0028, 6, 18), [0, b + .362, 0]));
    brass.push(
      lathe([[Rtop + .008, yTop], [Rtop + .003, yTop + .016], [.062, yTop + .046], [.034, yTop + .072], [.022, yTop + .088], [.030, yTop + .098], [.018, yTop + .110], [.007, yTop + .118], [0, yTop + .120]], 6),
      lathe([[0, b - .020], [.007, b - .012], [.012, b - .004], [.009, b + .008], [.034, b + .016], [Rbot + .007, yBot], [Rbot + .002, yBot + .010], [Rbot - .007, yBot + .009]], 6),
      lathe([[0, yBot + .008], [.036, yBot + .010], [.041, yBot + .026], [.036, yBot + .044], [.020, yBot + .052], [.020, yBot + .068], [.026, yBot + .074]], 20),
      tube([[.018, yBot + .060, 0], [.038, yBot + .060, 0]], .0020, 5),
      put(lathe([[0, 0], [.0065, .001], [.0065, .003], [0, .004]], 10), [.038, yBot + .060, 0], [0, 0, -PI / 2]),
    );
    for (let i = 0; i < 6; i++) {
      const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      brass.push(
        tube([[s0 * Rbot, yBot, c0 * Rbot], [s0 * Rtop, yTop, c0 * Rtop]], .0040, 6),
        tube([[s0 * (Rtop + .007), yTop, c0 * (Rtop + .007)], [s1 * (Rtop + .007), yTop, c1 * (Rtop + .007)]], .0046, 6),
        tube([[s0 * (Rbot + .005), yBot, c0 * (Rbot + .005)], [s1 * (Rbot + .005), yBot, c1 * (Rbot + .005)]], .0042, 6),
        tube([[s0 * (Rtop + .005), yTop + .005, c0 * (Rtop + .005)], [s0 * (Rtop + .018), yTop + .025, c0 * (Rtop + .018)], [s0 * (Rtop - .008), yTop + .060, c0 * (Rtop - .008)], [s0 * .026, yTop + .086, c0 * .026]], .0026, 5, { steps: 12 }),
        ball(.0048, [s0 * (Rbot + .005), yBot - .006, c0 * (Rbot + .005)], 6),
        ball(.0045, [s0 * (Rtop + .008), yTop + .005, c0 * (Rtop + .008)], 6),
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
