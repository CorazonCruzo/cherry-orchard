// Низкое окно над кухонным столом, полка с припасами и печной угол.
import * as THREE from 'three';
import { clamp, lerp, rng, smooth, tileNoise } from '../core/util.js';
import { std } from '../render/shading.js';
import { specAA } from '../world/materials.js';
import { dataTex, laceEdge, linen, normalFrom } from '../world/textures.js';
import { C, TAU, V, bar, centroidMaterial, onSheet, put, sheet, tube } from './kit.js';
import { BRASS, COPPER, TARNISH, ball, jar, lathe, plainChair, pottedMint, table, trimPoles } from './furnish.js';
import { occupy, opening, room } from './plan.js';
import { CLOTH_AT } from './textures.js';

const PI = Math.PI;

// Свет от светлой столешницы заполняет теневую сторону посуды и корочки.
// Его цвет и интенсивность следуют за рассеянным светом окна.
const bounce = /* glsl */`{
  float ny = inverseTransformDirection(normal, viewMatrix).y;
  vec3 fill = roomE(vec3(0., .7, 0.)) * vec3(.120, .095, .075);
  outgoingLight += diffuseColor.rgb * fill * (.73 - .54*ny) * (.63 + .37 * (1. - smoothstep(1.02,1.12,vWPos.y)));
}`;

// У закрытых сосудов видна только лицевая сторона. Стекло — одна оболочка
// с завальцованным венчиком, без второй стенки вплотную к первой.
const pottery = centroidMaterial('pottery', std({ vertexColors: true, roughness: .46 }, {
  room: true, gloss: true, fEnd: bounce,
  fColor: 'diffuseColor.rgb *= .94 + .10 * rn(vWPos.xy*86. + vWPos.z*79.);',
}));
// Неглазурованная глина у самого окна рассеивает свет. Отражать на ней
// прямоугольник проёма нельзя: плоскость проёма проходит через горшок.
const terracotta = centroidMaterial('terracotta', std({ vertexColors: true, roughness: .88 }, {
  room: true, fEnd: bounce,
}));
const copper = centroidMaterial('copper', std({
  vertexColors: true, metalness: .8, roughness: .39,
}, { room: true, gloss: true, fColor: 'diffuseColor.rgb *= .87 + .23 * rn(vWPos.xy*39. + vWPos.z*30.);' }));
const sill = opening('kitchen').y0 + .050, water = .052;
const glass = specAA(centroidMaterial('glass', std({
  color: 0xdcece5, roughness: .29, transparent: true, depthWrite: false,
}, {
  room: true, gloss: true, glass: { min: .14, max: .75, pow: 1.8, spec: .63 },
  // На скользящем луче толстый край стекла собирает свет со стороны окна.
  // Под мениском свет проходит сквозь воду. Вторая стенка здесь не нужна.
  uniforms: { uWaterLevel: { value: sill + water } },
  fPars: 'uniform float uWaterLevel;',
  fEnd: `{
    float edge = 1. - smoothstep(.08, .59, abs(dot(normal, normalize(vViewPosition))));
    float wet = 1. - smoothstep(-.002, .002, vWPos.y - uWaterLevel);
    vec3 sky = roomE(vec3(0., .3, .95));
    outgoingLight += sky * (edge * vec3(.062, .084, .077) + wet * vec3(.023, .055, .058));
    diffuseColor.a = min(.85, diffuseColor.a + .11*wet);
  }`,
})), { radius: .04, scale: 1.4, grazing: .46 });
const leaves = centroidMaterial('mint', std({
  vertexColors: true, side: THREE.DoubleSide, roughness: .9,
}, { room: true, glow: { back: .32, fwd: .22 } }));

// Множитель освещённости, чтобы в сумерках под посудой не осталось светлого пятна.
// Имя сохраняет очередь декалей Kit — перед занавеской и стеклом, вне карты теней.
const shade = new THREE.MeshBasicMaterial({
  name: 'rugShadow', vertexColors: true, transparent: true, depthWrite: false, fog: false,
  blending: THREE.MultiplyBlending,
});
function shadow(kit, g, strength) {
  // Физический зазор вместо polygonOffsetUnits. На DEPTH_COMPONENT16
  // смещение на -1 отделяло тень от опоры на несколько сантиметров.
  g.translate(0, .00044, 0);
  const colors = [], uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const k = strength * uv.getY(i);
    colors.push(1 - .95 * k, 1 - k, 1 - k);
  }
  kit.add(shade, g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)));
}

// Узкая контактная тень от донышка и светлеющая полутень от боковин.
function foot(kit, x, y, z, rx, rz = rx, spread = .055, strength = .84) {
  const rings = [[0, 1], [1, .90], [1.27, .48], [1.67, .12], [2, 0]];
  const g = sheet(16, rings.length - 1, (u, v, i, j) => {
    const a = TAU * u, f = rings[j][0], radius = r => r * Math.min(1, f) + spread * Math.max(0, f - 1);
    return V(x + radius(rx) * Math.sin(a), y, z + radius(rz) * Math.cos(a));
  }, { uv: (u, v) => [u, rings[Math.round(v * (rings.length - 1))][1]] });
  shadow(kit, trimPoles(g, 16, true, false), strength);
}

// Рассеянный свет из окна. Под столешницей и сиденьем тень чуть
// вытянута в комнату, у каждой опоры остаётся своя плотная сердцевина.
function floorShade(kit, x, z, rx, rz, strength) {
  const rings = [[0, 1], [.34, .94], [.58, .68], [.78, .25], [.91, .05], [1, 0]];
  const g = sheet(24, rings.length - 1, (u, v, i, j) => {
    const a = TAU*u, s = Math.sin(a), c = Math.cos(a);
    const k = rings[j][0] / (s**4 + c**4)**.25;
    return V(x + rx*s*k, 0, z + rz*c*k);
  }, { uv: (u, v) => [u, rings[Math.round(v*(rings.length - 1))][1]] });
  shadow(kit, trimPoles(g, 24, true, false), strength);
}

function legShade(kit, x, z, radius) {
  foot(kit, x, 0, z, radius, radius, .078 + radius*2, .92);
}

// У всего полотна одна сетка, от кружевной каймы до кулиски.
// В подрубке два слоя льна, в середине виден на просвет сад.
function batiste() {
  return centroidMaterial('sheer', std({
    // Ближний перегиб закрывает дальний, сквозь отверстия кружева виден сад.
    map: linen().map, transparent: true, depthWrite: true, alphaTest: .02, side: THREE.DoubleSide,
    roughness: .95, color: 0xfffdf7, vertexColors: true,
  }, {
    room: true, glow: { back: .5, fwd: .35, pow: 2.2 },
    uniforms: { tEdge: { value: laceEdge() } }, fPars: 'uniform sampler2D tEdge;',
    fColor: /* glsl */`
      vec2 st = vMapUv * .2;
      vec4 edge = texture2D(tEdge, vec2(st.x/.18, st.y/.044));
      vec2 fw = max(vec2(.0005), fwidth(st)*.6);
      float hem = 1. - smoothstep(.062-fw.y, .062+fw.y, st.y) + smoothstep(.943-fw.y, .943+fw.y, st.y);
      float side = 1. - smoothstep(.010-fw.x, .010+fw.x, min(st.x,.36-st.x));
      hem = max(hem, side);
      float lace = 1. - smoothstep(.044-fw.y, .044+fw.y, st.y);
      float seam = min(abs(st.y-.057), abs(st.y-.947));
      float stitch = 1. - smoothstep(.001-fw.y, .001+fw.y, seam);
      diffuseColor.rgb *= mix(vec3(1.06,1.11,1.21),vec3(.77,.67,.60),stitch) * (1.-.10*hem);
      diffuseColor.a *= mix(.847 + hem*.153, edge.a, lace);
    `,
    fEnd: /* glsl */`
      vec3 n = inverseTransformDirection(normal, viewMatrix);
      outgoingLight += diffuseColor.rgb * roomE(-n) * (.29 - .082*hem);
      float tilt = 1. - saturate(abs(dot(normalize(vViewPosition), normal)));
      diffuseColor.a = min(1., diffuseColor.a * (1. + .28*tilt));
    `,
  }));
}

// Под карнизом ткань часто присборена. Чуть ниже мелкие защипы
// расходятся в свободные фалды, разные у двух половинок окна.
function curtain(s, y, z) {
  const rows = [.972, .924, .851, .76, .66, .54, .43, .32, .22, .15, .10, .065, .040, .025, .014, .007, 0];
  const n = rows.length - 1, arc = 10, colors = [];
  const cloth = sheet(48, n + arc, (u, v, i, j) => {
    const a = s > 0 ? u : 1 - u, d = rows[Math.min(j, n)];
    const t = Math.max(0, j - n) * PI / 8;
    const pinch = .5 + .5*Math.cos(TAU*11*a + s + .8*Math.sin(17*a));
    const r = .0073 + .0015*pinch;
    const drift = .81*Math.sin(7*a + 4*d + s) + .41*Math.sin(15*a - 3*d);
    const phase = 3.45*TAU*a + 1.19*s + drift + .67*Math.sin(8*a + s);
    const fold = Math.sin(phase) + .16*Math.sin(2*phase + .7) + .27*Math.sin(12*a + s + d*2);
    const depth = .019 + .004*Math.cos(8*a - 3*d + s);
    const x = .435 - a*(.218 + .006*s + .008*d) + .008*d*Math.sin(5*d + s)
      + .003*Math.sin(phase + .7) + .005*a*Math.sin(8*d + s);
    const drop = d*(1 + .004*s + .006*Math.cos(8*a + s) + .004*fold);
    const gather = smooth(0, .075, d);
    const front = lerp(r*Math.cos(t) + .010*pinch*Math.sin(PI*gather), depth*fold, gather);
    const k = 1.37 + .19*lerp(pinch-.5, fold, gather);
    colors.push(k, k*.99, k*.96);
    return V(s*x, y + r*Math.sin(t) - drop, z + front + .011*d);
  }, { uv: (u, v) => {
    const j = Math.round(v*(n + arc));
    return [.36*u, .972 - rows[Math.min(j, n)] + .003*Math.max(0, j - n)];
  } });
  return cloth.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

function kitchenWindow(kit) {
  const o = opening('kitchen'), cloth = batiste();
  kit.at([o.c, 0, room('kitchen').z1], PI, () => {
    const y = o.y1 - .028, z = -.096, half = .451;
    kit.add(copper, [
      tube([[-half, y, z], [half, y, z]], .0055, 12, { caps: false }),
      ...[-1, 1].map(s => put(lathe([[.005, -.002], [.008, -.001], [.009, .002],
        [.008, .005], [.011, .012], [.017, .015], [.017, .024]], 12),
        [s * half, y, z], [0, 0, -s * PI / 2])),
    ], TARNISH);
    for (const s of [-1, 1]) kit.add(cloth, curtain(s, y, z));
    kit.add('wood', bar(o.w + .19, .029, .205, [0, sill - .0145, .026], [0, 0, 0], .005), C('#aa835c'));
    foot(kit, .068, sill, .036, .054, .054, .033);
    pottedMint(kit, [.068, sill, .036], 83, terracotta, leaves);
    kit.at([-.124, sill, .043], 0, () => {
      foot(kit, 0, 0, 0, .032, .032, .029, .68);
      // Kit объединяет стекло в один вызов. Сначала рисуем воду и дальнюю
      // половину горлышка, затем наружную стенку. Дно входит в её профиль.
      kit.add(glass, lathe([[.036, water + .003], [.034, water + .0005], [.030, water], [0, water]], 36));
      kit.add(glass, lathe([[.032, .120], [.028, .119], [.027, .116], [.027, .107]], 36));
      kit.add(glass, lathe([[.030, 0], [.033, 0], [.037, .003], [.039, .010],
        [.039, .019], [.039, .077], [.038, .091], [.036, .097], [.031, .103], [.030, .109],
        [.031, .112], [.034, .114], [.034, .118], [.032, .120]], 36));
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

// Обводка нанесена прямо на черепок. Цветные пояски не дублируют поверхность.
function glazed(profile, segments, body, stripe, form) {
  const g = lathe(profile, segments, form), colors = [];
  for (const [, , mix = 0] of profile)
    for (let i = 0; i <= segments; i++) colors.push(...body.map((v, k) => lerp(v, stripe[k], mix)));
  return g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

function milkPitcher(kit, p, yaw, size, clay, glaze) {
  kit.at(p, yaw, () => {
    foot(kit, 0, 0, 0, .05*size, .05*size, .052);
    const body = glazed([
      [.049, 0], [.052, .003], [.053, .01], [.056, .014], [.071, .034],
      [.086, .067], [.09, .094], [.087, .119], [.08, .137], [.075, .147],
      [.074, .149, .84], [.072, .152, .84], [.071, .154], [.067, .16],
      [.066, .162, .6], [.065, .164], [.052, .183], [.044, .203], [.044, .222],
      [.049, .234], [.055, .24, .55], [.054, .245, 1], [.049, .246, .66],
      [.044, .241], [.038, .227], [.038, .204], [.045, .181], [.077, .128], [0, .081],
    ], 32, clay, glaze, { shape: (a, t, p) => 1 + .26*smooth(.216, .245, p.y)*Math.max(0, Math.sin(a))**12 });
    const handle = tube([[-.044, .218, 0], [-.078, .222, 0], [-.108, .205, 0],
      [-.117, .168, 0], [-.105, .126, 0], [-.085, .099, 0]],
      t => .008 + .003*(2*t - 1)**4, 8, { steps: 16, caps: false, flat: 1.26 });
    kit.add(pottery, body.scale(size, size, size));
    kit.add(pottery, handle.scale(size, size, size), clay);
  });
}

function preserves(kit, wall) {
  const y = 2.26, x0 = 2.86, x1 = 4.06, top = y + .013;
  kit.add('wood', [
    bar(x1 - x0, .026, .225, [(x0 + x1)/2, y, wall - .1125], [0, 0, 0], .004),
    ...[x0 + .16, x1 - .16].map(x => bar(.024, .16, .15, [x, y - .093, wall - .08], [0, 0, 0], .005)),
  ], C('#9a7a54'));
  for (const [x, d, h, radius, fill, color, paper] of [
    [3.02, .11, .19, .055, .72, '#831924', '#d8cdb0'],
    [3.17, .10, .16, .048, .66, '#a75c1c', '#c9c2ac'],
    [3.31, .12, .21, .057, .76, '#71111c', '#d8cdb0'],
    [3.86, .11, .15, .050, .30, '#cdbd94', '#bfae88'],
  ]) {
    foot(kit, x, top, wall - d, radius*.81, radius*.81, .042);
    jar(kit, [x, top, wall - d], h, radius, fill, { c: C(color), top: paper }, glass, pottery);
  }
  milkPitcher(kit, [3.62, top, wall - .125], 2.83, .92, C('#aa6038'), C('#653422'));
}

function cherryBowl(kit) {
  const rand = rng(811);
  foot(kit, 0, 0, 0, .058, .058, .101);
  kit.add(pottery, glazed([
    [.057, 0, .95], [.061, .002, .83], [.063, .008, .51], [.081, .012], [.098, .025], [.108, .036],
    [.121, .055], [.129, .068, .3], [.131, .073, 1], [.129, .076, 1], [.125, .075],
    [.122, .069], [.12, .065, .65], [.119, .063], [.099, .036, .39], [.087, .024, .7], [.071, .013, .9], [0, .013, 1],
  ], 40, C('#d3a469'), C('#7d3f28')));
  // Каждая следующая вишня опускается до касания стенки миски или
  // соседних ягод. Из нескольких точек выбираем самое низкое место.
  const fruit = [], radius = .0148, diameter = radius*2;
  for (let i = 0; i < 57; i++) {
    let best;
    for (let j = 0; j < 12; j++) {
      const a = TAU*rand(), q = .095*Math.sqrt(rand()), x = Math.sin(a)*q, z = Math.cos(a)*q;
      let y = Math.max(.013 + radius, .013 + (q - .071)*.69 + radius*1.22, .024 + q - .087 + radius*1.414);
      for (const p of fruit) {
        const h2 = diameter**2 - (x - p.x)**2 - (z - p.z)**2;
        if (h2 > 0) y = Math.max(y, p.y + Math.sqrt(h2));
      }
      if (!best || y < best.y) best = V(x, y, z);
    }
    fruit.push(best);
  }
  for (const p of fruit) {
    const red = C(rand.pick(['#9b1423', '#85111b', '#610b18', '#b01e24']), .56 + smooth(.023, .078, p.y)*.56);
    const g = ball(radius, p.toArray(), p.y < .034 ? 7 : 9);
    kit.add(pottery, g, red);
    if (p.y > .052 && rand() < .28) {
      const { x, y, z } = p;
      kit.add(pottery, tube([[x, y+.012, z], [x+.003, y+.029, z+.005],
        [x+rand.range(-.019, .027), y+.05, z+.017]], .001, 4, { steps: 5, caps: false }), C('#746632'));
    }
  }
}

function jamPan(kit, x, y, z) {
  kit.at([x, y, z], -.52, () => {
    // Обвод совпадает с мениском по общему кольцу. Под поверхностью сиропа
    // есть только наружная медная стенка.
    kit.add(copper, lathe([[.133, 0], [.143, .003], [.156, .011], [.163, .021],
      [.187, .089], [.19, .095], [.197, .10], [.201, .101], [.202, .105], [.199, .108],
      [.193, .107], [.185, .10], [.18, .091], [.171, .065]], 48), COPPER);
    kit.add(pottery, lathe([[.171, .065], [.166, .062], [.157, .061], [0, .061]], 48), C('#700d1a'));
    for (const s of [-1, 1]) {
      kit.add(copper, tube([[-.047, .086, .179*s], [-.051, .099, .207*s],
        [-.037, .122, .224*s], [0, .126, .225*s], [.037, .122, .224*s],
        [.051, .099, .207*s], [.047, .086, .179*s]], .0065, 8, { steps: 18, caps: false }), BRASS);
      for (const q of [-1, 1]) kit.add(copper, ball(.007, [.047*q, .086, .181*s], 8), BRASS);
    }
  });
}

function range(kit, R) {
  const x0 = 3.84, z0 = 9.78, X = R.x1, Z = R.z1;
  occupy((x0 + X)/2, (z0 + Z)/2, X - x0, Z - z0, { y1: 2.9 });
  const w = X - x0, d = Z - z0, cx = (x0 + X)/2, cz = (z0 + Z)/2;
  kit.add('plaster', [
    bar(w, .80, d, [cx, .40, cz], [0, 0, 0], .025),
    bar(w*.50, 1.30, d - .30, [X - w*.25, 1.47, cz + .15], [0, 0, 0], .03),
    bar(w + .04, .16, d + .04, [cx - .01, 2.10, cz - .01], [0, 0, 0], .03),
    bar(w - .06, .80, d - .06, [cx + .02, 2.56, cz + .02], [0, 0, 0], .03),
  ], C('#ece8dc'));
  const top = .827, burner = .007, x = x0 + .22;
  kit.add('iron', [
    bar(w + .02, .030, d + .02, [cx - .01, top - .015, cz - .01], [0, 0, 0], .006),
    bar(.014, .24, .30, [x0 - .004, .42, z0 + .36]),
    bar(.02, .02, .12, [x0 - .022, .44, z0 + .36]),
  ]);
  for (const q of [z0 + .32, z0 + .84]) {
    foot(kit, x, top, q, .125, .125, q > z0 + .5 ? .096 : .021);
    kit.add('iron', lathe([[.125, 0], [.125, .003], [.12, burner], [.105, burner], [0, burner]], 32).translate(x, top, q));
  }
  jamPan(kit, x, top + burner, z0 + .84);
  // Ковш висит за ушко на крюке под козырьком, в стороне от занавески.
  kit.at([x0 + .229, 1.64, Z - .205], PI - .19, () => {
    kit.add(copper, [
      put(lathe([[0, 0], [.104, 0], [.112, .006], [.116, .085], [.122, .090],
        [.118, .094], [.109, .088], [.104, .015], [.093, .008], [0, .008]], 36), [0, 0, 0], [PI / 2, 0, 0]),
      bar(.022, .207, .008, [0, .208, .030], [0, 0, 0], .002),
      put(new THREE.TorusGeometry(.013, .004, 5, 12), [0, .321, .030]),
    ], COPPER);
    kit.add('iron', tube([[0, .383, .007], [0, .346, .007], [0, .331, .017],
      [0, .327, .032], [0, .337, .044], [0, .348, .045]], .0035, 6, { steps: 10 }));
  });
}

// Координаты надрезов общие у скульпта и карты корочки. Лезвие прошло
// немного наискосок, при выпечке один край каждого надреза поднялся.
function score(x, z) {
  const q = x + .32*z + .12*z*z + .011*Math.sin(13*z + 5*x);
  const id = clamp(Math.round((q + .046)/.39), -1, 1);
  const along = (z - .047*id)/(.68 - .19*Math.abs(id));
  const d = (q + .046 - id*.39)/(.11 + .012*id);
  return Math.hypot(d, along);
}

// Одна развёртка от верхушки до пода. Пятна муки, пузырьки и разрывы
// корочки читаются и в цвете, и в микрорельефе, вдали фильтруются мипами.
function crust() {
  const n = 384, rgb = new Uint8ClampedArray(n*n*4), h = new Float32Array(n*n);
  const bake = tileNoise(n, n, 8, 10, 5, 713), pore = tileNoise(n, n, 113, 92, 2, 232);
  const crack = tileNoise(n, n, 29, 28, 4, 812), dust = tileNoise(n, n, 17, 13, 4, 63);
  const rand = rng(396);
  for (let i = 0; i < h.length; i++) {
    const x = ((i % n + .5)/n - .5)*2.02, z = (((i/n|0) + .5)/n - .5)*2.02;
    const r = Math.hypot(x,z), a = bake[i] - .5, b = pore[i] - .5, c = crack[i] - .5;
    const d = score(x, z) + .48*c + .22*b;
    const open = 1 - smooth(.71, .93, d), edge = 1 - smooth(.06, .25, Math.abs(d - .93));
    const split = (1 - smooth(.006, .045, Math.abs(c))) * smooth(.46, .64, dust[i]);
    const fleck = rand() - .5;
    const flour = smooth(.55, .81, dust[i] - .42*a + .28*b + .33*fleck)
      * (1 - smooth(.56, .925, r)) * (1 - open);
    const toast = .95 + .65*a + .34*b + .19*c + .14*fleck - .23*edge - .36*split
      - .13*smooth(.52, .98, r) + .08*smooth(.86, .97, r);
    rgb[4*i] = lerp((198 + 42*open)*toast, 255, flour);
    rgb[4*i+1] = lerp((115 + 57*open)*(1.26*toast - .26), 234, flour);
    rgb[4*i+2] = lerp((49 + 46*open)*(1.45*toast - .45), 198, flour);
    rgb[4*i+3] = 255;
    h[i] = a + .26*c + .43*b + .14*fleck - .27*split + .16*edge + .12*flour;
  }
  return centroidMaterial('bread', std({
    map: dataTex(new Uint8Array(rgb.buffer), n, n, { srgb: true, wrap: false }),
    normalMap: normalFrom(h, n, n, .94), roughness: .87,
  }, { room: true, fEnd: bounce }));
}

function loaf(kit) {
  const cols = 76, rows = 27;
  const g = sheet(cols, rows, (u, v) => {
    const a = TAU*u, r = v, x = Math.sin(a)*r, z = Math.cos(a)*r;
    const lift = Math.max(0, Math.cos(PI*.55*r)), d = score(x, z);
    const seam = .005 * Math.exp(-((d - 1.1)**2)/.18) - .010 * Math.exp(-d*d*2.5);
    const ripple = .002*Math.sin(19*x + 3*z) * Math.sin(15*z + x) + .0014*Math.cos(30*x + 19*z);
    const y = (.033 + .089*lift + .006*x + .005*z + seam + ripple) * (1 - smooth(.86, 1, r));
    const radius = Math.sin(PI*.55*r) * (1 - .162*smooth(.88, 1.012, r))
      * (1 + .023*Math.cos(3*a) + .016*Math.sin(5*a + r) + .007*Math.cos(11*a));
    return V(.155*radius*Math.sin(a) + .009*lift, y, .119*radius*Math.cos(a));
  }, { uv: (u, v) => [.5 + v*Math.sin(TAU*u)/2.02, .5 + v*Math.cos(TAU*u)/2.02] });
  trimPoles(g, cols, true, false);
  // Сглаживаем шов сетки и единственный полюс.
  const n = g.attributes.normal;
  for (let j = 0; j <= rows; j++) {
    const first = j*(cols+1), last = first + cols, step = j ? cols : 1, dir = V();
    for (let i = first; i <= last; i += step) dir.add(V().fromBufferAttribute(n,i));
    dir.normalize();
    for (let i = first; i <= last; i += step) n.setXYZ(i, dir.x, dir.y, dir.z);
  }
  kit.add(crust(), g);
}

function breadBoard(kit) {
  const h = .017;
  foot(kit, 0, 0, 0, .194, .144, .034);
  const board = lathe([[.194, 0], [.2, .004], [.2, .013], [.195, h], [.185, h], [0, h]], 44);
  board.scale(1, 1, .746);
  const { position: p, uv } = board.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, .6 + p.getX(i)*.57, p.getZ(i)*.83 + p.getY(i));
  kit.add('wood', board, C('#b98b5a'));
  kit.at([0, h, 0], -.14, () => {
    foot(kit, 0, 0, 0, .129, .099, .044);
    loaf(kit);
  });
}

// Полотенце сложено пополам чуть наискось. Полоса вышивки нижнего
// конца выглядывает из-под верхнего. У сгиба общая сетка и развёртка.
function handTowel(kit) {
  const width = .292, len = .715, r = .0042, arc = PI*r, colors = [];
  const bottom = u => .371 + .012*(u - .5);
  const hem = [0, .004, .013, .031, .066, .11, .19, .29, .40, .51, .62, .73, .84, .93, .98, 1];
  const cols = 32, bend = 5, n = hem.length - 1, rows = n*2 + bend;
  // У самых кромок ряды гуще, чтобы подрубка закруглялась книзу.
  const across = t => t === 0 || t === 1 ? t : lerp(.005, .995, (t*cols - 1)/(cols - 2));
  function along(u, j) {
    if (j <= n) return bottom(u)*hem[j];
    if (j <= n + bend) return bottom(u) + arc*(j-n)/bend;
    return len - (len - bottom(u) - arc)*hem[rows-j];
  }
  function point(u, s, a) {
    const layer = .5 - .5*Math.cos(a), d = (bottom(u) + r*a - s)*Math.cos(a);
    const wave = Math.sin(13*u + 9*d) + .37*Math.sin(21*u - 13*d);
    const crease = Math.exp(-((u - .73 + .58*d)**2)/.006);
    const edge = Math.min(width*u, width*(1-u), s, len-s);
    const rim = .0012*(1-smooth(.003,.011,edge)) - .0029*(1-smooth(0,.003,edge));
    const x = width*(u-.5) + .004*Math.sin(18*d + 2*u) - .042*d*layer;
    const z = .18 - d + r*Math.sin(a) + .0012*wave + .012*(u-.5);
    const lift = .0045 + .0085*crease + .0009*wave + .003*(1-u)**8;
    const y = .0029 + .00048*wave + .0014*crease + (.6 + .4*layer)*rim
      + layer*lerp(2*r, lift, smooth(0,.075,d));
    return V(x, y, z);
  }
  const cloth = sheet(cols, rows, (t, v, i, j) => {
    const u = across(t);
    const s = along(u, j), a = clamp((s-bottom(u))/r, 0, PI);
    const overlap = 2*bottom(u) + arc - len;
    const cover = smooth(overlap - .024, overlap + .005, s);
    const k = j < n ? 1.15 - .69*cover : 1.20;
    colors.push(k, k*.99, k*.96);
    return point(u, s, a);
  }, { uv: (t, v) => {
    const u = across(t);
    return [.015 + u*.97, .006 + along(u, Math.round(v*rows))/len*.988];
  } });
  kit.add('weave', onSheet(cloth, CLOTH_AT.hand, { turn: true })
    .setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)));
  // Полутень повторяет оба свободных угла и закругление у сгиба.
  const grid = [-.058, -.023, 0, .022, .19, .37, .56, .77, .978, 1, 1.023, 1.058];
  const fade = t => smooth(-.05,.021,Math.min(t,1-t)), steps = grid.length - 1;
  shadow(kit, sheet(steps, steps, (u,v,i,j) => {
    const a = grid[i], p = point(a, grid[j]*(bottom(a) + r), 0);
    return V(p.x, 0, p.z);
  }, { up: true, uv: (u,v) => [u, fade(grid[Math.round(u*steps)])*fade(grid[Math.round(v*steps)])] }), .73);
}

export function buildKitchen(kit) {
  const R = room('kitchen'), x = 3.04, h = .80, z = 10.62;
  kitchenWindow(kit);
  range(kit, R);
  preserves(kit, R.z1);
  floorShade(kit, x - .045, z - .11, .92, .62, .43);
  table(kit, x, z, 1.30, .72, { h, tone: C('#c4a982'), bin: 'wood', r: .015, legR: .040, apron: .12, onFoot: legShade });
  occupy(x, z, 1.30, .72, { y0: .66, y1: h });
  kit.at([x, h, z], 0, () => {
    kit.at([-.413, 0, -.067], -.15, () => handTowel(kit));
    kit.at([-.022, 0, .099], .20, () => breadBoard(kit));
    kit.at([.293, 0, -.064], 0, () => cherryBowl(kit));
    milkPitcher(kit, [.482, 0, .138], .37, .87, C('#e1d4b9'), C('#89513a'));
  });
  floorShade(kit, 2.11, 10.25, .43, .47, .39);
  plainChair(kit, 2.16, 10.30, 2.1, 1, C('#8a6a48'), legShade);
  occupy(2.16, 10.30, .40, .40, { y0: .4, y1: .46 });
  spoonRack(kit, R.z1);
}
