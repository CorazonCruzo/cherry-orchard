// Земля сада: рельеф, дорожка, луг, опавшие лепестки, дальние холмы, лес, река и сельская церковь.
import { welded } from '../core/fuse.js';
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, tube, sheet, mesh, clamp, lerp, smooth, fbm2, noise2, TAU } from '../core/util.js';
import { groundY, pathX, pathHalf, HOUSE } from './layout.js';
import { std, lamb } from '../render/shading.js';
import { gravel, turf, dataTex } from './textures.js';
import { litterTex, meadowTex, meadowGrassTex, cloverCushionTex, petalTex, forestEdge } from './flora-textures.js';
import { cards, cardMaterial, TILE4x2 } from './trees.js';
import { ASSETS } from './assets.js';

const REG = { x: -26, z: -46, w: 52, h: 58 };           // область маски на плане
const inHouse = (x, z, m = 0) => (x > HOUSE.x0 - .15 - m && x < HOUSE.x1 + .15 + m && z > HOUSE.front - .1 - m) || (Math.abs(x) < 7.6 + m && z > HOUSE.wall - m);
const onSteps = (x, z, m = 0) => x > HOUSE.steps.x0 - .1 - m && x < HOUSE.steps.x1 + .1 + m && z > HOUSE.front - HOUSE.steps.n * HOUSE.steps.run - .1 - m && z < HOUSE.front + .2;
// Свободное место для всего пучка с учётом выноса обвязки и первой проступи.
function porchClearance(x, z) {
  const { x0, x1, front, wall, steps } = HOUSE;
  const skirt = Math.max(x0 - .02 - x, x - x1 - .02, front - .04 - z, z - wall);
  const stair = Math.max(steps.x0 - x, x - steps.x1, front - .06 - steps.n * steps.run - z, z - front);
  return Math.min(skirt, stair) - .012;
}
/** −: на дорожке, +: в траве (метры до кромки). */
export const pathEdge = (x, z) => z > -3 && z < 0 ? Math.max(Math.abs(x - 3.5) - 1.15, 0) - (z > -3.4 ? 0 : 0) : Math.abs(x - pathX(z)) - pathHalf(z) + (fbm2(x * 1.7, z * 1.7, 3) - .5) * .55;

/** Узенькая заросшая земляная тропинка от главной дорожки прямо к садовой скамье (.15, -7.75) + чистая примятая полянка под и перед скамьёй. */
const BENCH_PTS = [[2.35, -6.25], [1.45, -6.58], [.78, -6.92], [.22, -7.26], [-.10, -7.42]];
function benchTrailDist(x, z) {
  let best = 1e9;
  for (let i = 0; i < BENCH_PTS.length - 1; i++) {
    const [ax, az] = BENCH_PTS[i], [bx, bz] = BENCH_PTS[i + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) best = d;
  }
  return best + (fbm2(x * 2.6 + 5, z * 2.6 + 3, 2) - .5) * .12;
}
// Обратный поворот вокруг Y для buildBench в orchard.js.
const BENCH_YAW = Math.PI - .42;
function benchLocal(x, z, a = BENCH_YAW) {
  const dx = x - .15, dz = z + 7.75, ca = Math.cos(a), sa = Math.sin(a);
  return [dx * ca - dz * sa, dx * sa + dz * ca];
}
// Доски и наклонные задние ножки занимают |x| ≤ .822, z = −.297…+.194.
// Оставляем у дерева ещё 15 мм даже при полном порыве.
const benchClearance = (bx, bz) => Math.max(Math.abs(bx) - .837, -.312 - bz, bz - .209);

function maskTexture(trees) {
  const n = 512, d = new Uint8Array(n * n * 4), shade = new Float32Array(n * n), fall = new Float32Array(n * n);
  for (const t of trees) { const R = 2.7 * t.s, x0 = ((t.p.x - REG.x) / REG.w * n) | 0, y0 = ((t.p.z - REG.z) / REG.h * n) | 0, k = Math.ceil(R * 1.5 / REG.w * n); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const q = Math.hypot(i / n * REG.w, j / n * REG.h) / R, o = Y * n + X; shade[o] = Math.max(shade[o], smooth(1.35, .2, q)); fall[o] += Math.exp(-q * q * 1.3); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = REG.x + (i + .5) / n * REG.w, z = REG.z + (j + .5) / n * REG.h, o = (j * n + i) * 4;
    const pathFade = smooth(-30, -17.5, z + (fbm2(x * .45, z * .45, 2) - .5) * 3.8);
    const mainP = smooth(.16, -.14, pathEdge(x, z)) * pathFade;
    // Утоптанная узенькая земляная тропка к скамье и примятый кусочек под ногами у лавки (к.r ≈ 0.34..0.46 -> мягкая земля без жёсткого гравия!)
    const td = benchTrailDist(x, z);
    const [bx, bz] = benchLocal(x, z);
    const benchPad = smooth(.72, .22, Math.hypot(bx * .62, (bz - .26) * 1.15));
    const footTrail = Math.max(smooth(.42, .08, td) * .46, benchPad * .42);
    d[o] = Math.max(mainP, footTrail) * 255;
    d[o + 1] = shade[o / 4] * 255; d[o + 2] = clamp(fall[o / 4] * .8) * 255;
    const wall = Math.max(smooth(.9, 0, Math.max(HOUSE.front - z, HOUSE.x0 - x, x - HOUSE.x1)), inHouse(x, z) ? 1 : 0);
    d[o + 3] = wall * 255;
  }
  return dataTex(d, n, n, { wrap: false });
}

export function buildGround(trees) {
  const group = new THREE.Group(); group.name = 'земля'; const mask = maskTexture(trees), rg = V(REG.x, REG.z, 0);
  const g = sheet(68, 86, (u, v) => { const a = u * 2 - 1, x = Math.sign(a) * (Math.abs(a) * 9 + Math.pow(Math.abs(a), 3.2) * 100), b = v, z = b < .18 ? 16 + Math.pow((.18 - b) / .18, 2.5) * 98 : b < .42 ? 16 - (b - .18) / .24 * 28 : -12 - (b - .42) / .58 * 16 - Math.pow((b - .42) / .58, 2.8) * 96; return V(x, groundY(x, z), z); }, { up: true });
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); g.computeVertexNormals();
  const gr = gravel(), tf = ASSETS.meadowTurf ?? turf(), lt = litterTex();
  const mat = std({ map: tf.map, normalMap: gr.normalMap, normalScale: new THREE.Vector2(.38, .38), roughness: .96, envMapIntensity: .78 }, {
    uniforms: { tMask: { value: mask }, tGravel: { value: gr.map }, tLitter: { value: lt }, uReg: { value: new THREE.Vector4(REG.x, REG.z, REG.w, REG.h) } }, taps: [4, 7], dew: '.18*(1. - .8*gPath)*(1. - smoothstep(2.5, 8.5, length(vWPos - cameraPosition)))',
    fPars: `uniform sampler2D tMask, tGravel, tLitter; uniform vec4 uReg; uniform float uBloomAmt; float gPath; float gShade;
      float gh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
      float fSway(vec2 p){ float a = dot(p, uWind.xy), b = dot(p, vec2(-uWind.y, uWind.x)), t = uWind.w; float g = (sin(a*.23 - t*.9 + 1.7*sin(b*.17 + t*.21))*.5 + .5)*(.62 + .38*sin(a*.71 - t*1.9 + 1.3*sin(b*.43 - t*.37))); return uWind.z*(.28 + .95*clamp(g, 0., 1.)); }`,
    fColor: /* glsl */`
      { vec2 w = vWPos.xz, m = (w - uReg.xy)/uReg.zw; vec4 k = texture2D(tMask, m); vec2 e = smoothstep(vec2(0.), vec2(.03), m)*(1. - smoothstep(vec2(.97), vec2(1.), m)); k *= e.x*e.y;
        vec3 grass = texture2D(map, w*.44).rgb*.64 + texture2D(map, w*.083).rgb*.38; float big = gn(w*.06), mid = gn(w*.31), patch_ = gn(w*.14 + vec2(3.1, 7.4));
        // Живая тёплая дернина под кустами травы: при просветах между пучками не выглядит серо-синей проплешиной
        grass *= mix(vec3(.68,.88,.54), vec3(1.16,1.12,.68), big*.55 + mid*.25 + patch_*.20);
        // Мягкие живописные поляны и разнотравье на среднем и дальнем лугу (без плоского светлого пустыря в глубине сада)
        grass = mix(grass, grass * vec3(1.10, 1.06, .82), smoothstep(.58, .86, patch_ * .7 + big * .3) * .42);
        grass = mix(grass, grass * vec3(.74, .85, .64), smoothstep(.56, .86, gn(w*.19 + vec2(-5.2, 2.7))) * .42);
        grass *= mix(1., .76 + .20 * gn(w * .11 + vec2(9.4, -3.1)), smoothstep(-18., -38., w.y));
        // Живая ветровая волна на лугу: бежит в такт траве переднего плана
        float sw = fSway(w), ripp = .5 + .5*sin(dot(w, uWind.xy)*2.1 - uWind.w*2.4 + mid*4.5);
        float meadowWave = sw * (.55 + .45*ripp) * smoothstep(3., 16., length(vWPos - cameraPosition));
        grass *= mix(vec3(1.), vec3(1.14, 1.13, .95), clamp(meadowWave * .36, 0., .30));
        vec4 grS = texture2D(tGravel, w*.55);
        vec3 grav = grS.rgb*(.80 + .34*gn(w*1.3)); float stone = grS.a;
        gPath = smoothstep(.36, .70, k.r + (stone - .5)*.34 + (mid - .5)*.22); vec3 soil = mix(grass * .72, grav*vec3(.60,.55,.46), .65);
        vec3 c = mix(grass, soil, smoothstep(.22,.60,k.r)*.62); c = mix(c, grav, gPath); c = mix(c, soil*.8, k.a*.75);
        float litFade = (1. - smoothstep(14., 34., length(vWPos - cameraPosition)));
        if (litFade > .005 && uBloomAmt > .01) {
          vec4 l1 = texture2D(tLitter, w*.72), l2 = texture2D(tLitter, w.yx*1.13 + .37); float dens = (k.b*.85 + .05)*uBloomAmt;
          // Мягкая fwidth-фильтрация россыпи лепестков вместо жёсткого step() — ноль ряби вдали
          float g1 = gn(w*5.), g2 = gn(w*4. + 9.), fw1 = max(.06, fwidth(g1)*1.5), fw2 = max(.06, fwidth(g2)*1.5);
          float la = max(l1.a * (1. - smoothstep(dens*1.45 - fw1, dens*1.45 + fw1, g1)), l2.a * (1. - smoothstep(dens*1.15 - fw2, dens*1.15 + fw2, g2)));
          c = mix(c, mix(l1.rgb, l2.rgb, .5)*.94, la*mix(.46, .88, gPath)*litFade);
        }
        c = mix(c, grass * vec3(1.06, 1.07, 1.04), k.b*.06*uBloomAmt*(1. - gPath)); gShade = k.g; diffuseColor.rgb = c; }`,
    fNormal: 'normal = normalize(mix(normalize(vNormal), normal, .25 + .75*gPath));',
    fEnd: '{ float far = smoothstep(10., 22., length(vWPos.xz - vec2(0., -4.))); outgoingLight *= 1. - gShade*mix(.22, .62, far); }',
  });
  for (const t of [gr.normalMap]) t.repeat.set(.55, .55);
  group.add(mesh(g, mat, { cast: false, name: 'рельеф' }));
  group.add(buildHorizon());
  return group;
}

// ── Пышный подмосковный луг: объёмные звёздчатые кусты живых злаков с метёлками и клевером ──
// 3 перекрещённые изогнутые карточки (6 треугольников на целый пышный куст из ~35 травинок) с coverage-preserving мипами:
// выглядит густым живым лугом вблизи и с веранды, колышется волной в такт ветру и не рябит на дали.
function meadowClumpGeo(planes = 3, w = .58, h = .45, lean = .055) {
  const P = [], N = [], U = [], I = [];
  for (let p = 0; p < planes; p++) {
    const a = p * Math.PI / planes + (p - 1) * .12, ca = Math.cos(a), sa = Math.sin(a);
    const nx = -sa, nz = ca;
    const base = P.length / 3;
    // Одна лёгкая изогнутая плоскость на лист звезды (в 2× меньше треугольников при полном объёме куста)
    const rows = [[0, 1.0, 0], [1.0, 1.08, lean]];
    for (let j = 0; j < rows.length; j++) {
      const [vy, ws, bow] = rows[j], hw = w * .5 * ws;
      for (const sx of [-1, 1]) {
        const px = ca * sx * hw + nx * bow * (p % 2 ? 1 : -1);
        const pz = sa * sx * hw + nz * bow * (p % 2 ? 1 : -1);
        P.push(px, vy * h, pz);
        N.push(nx * .22 * (p % 2 ? 1 : -1), .95, nz * .22 * (p % 2 ? 1 : -1));
        U.push(sx < 0 ? 0 : 1, vy);
      }
    }
    I.push(base, base + 1, base + 3, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.userData.radius = Math.hypot(w * .54, lean);
  g.userData.height = h;
  return g;
}
function meadowClumpMaterial(map, { lowForb = false, far = false } = {}) {
  // Четыре пробы сохраняют форму вытянутого листа на скользящем луче.
  map.anisotropy = 4;
  return lamb({ alphaToCoverage: true, side: THREE.DoubleSide }, {
    uniforms: { tMeadow: { value: map } },
    vPars: 'attribute vec4 aG; varying vec3 vG, vBlade;',
    vMain: /* glsl */`
      { vec3 ip = instanceMatrix[3].xyz; float t = uv.y, s = swayAt(ip.xz), th = uWind.z, ph = aG.w * 6.283185;
        // Целая часть — номер рисунка, дробная — защита от ветра у дома.
        vBlade = vec3(uv, floor(aG.y));
        float exposure = 1. - fract(aG.y);
        float wave = sin(dot(ip.xz, uWind.xy) * 1.45 - uWind.w * 2.15 + ph * .45);
        float ang = clamp((s * ${lowForb ? '.32' : '.56'} + th * ${lowForb ? '.08' : '.14'} * wave) * (.76 + .44 * aG.z), 0., ${lowForb ? '.44' : '.80'}) * t * t;
        float h = max(position.y, 0.);
        // Спокойное плавное колыхание без высокочастотной «дрожи» кончиков травинок (убирает рябь травы у веранды и дорожек!)
        vec2 flutter = vec2(sin(uTime * 1.35 + ph + position.x * 3.2), cos(uTime * 1.15 + ph * 1.4)) * (${lowForb ? '.010' : '.018'} * th * t);
        vec3 o = vec3(uWind.x * sin(ang) + flutter.x, -(1. - cos(ang)) * .85, uWind.y * sin(ang) + flutter.y) * (h * exposure);
        mat3 im = mat3(instanceMatrix);
        vec3 invScale2 = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
        transformed += transpose(im) * (o * length(im[1])) / invScale2;
        vG = vec3(aG.x, aG.z, clamp(s + wave * .18 * th, 0., 1.4)); }`,
    leaf: true, glow: { back: lowForb ? .10 : .14, fwd: lowForb ? .15 : .20, pow: 3.8 }, soft: true, hemi: '(.42 + .58*vBlade.y)', shade: !far,
    dew: (lowForb || far) ? null : '(.015 + .075*vBlade.y*vBlade.y)*(1. - smoothstep(1.4, 3.2, length(vWPos - cameraPosition)))', dewUV: 'vWPos.xz * 10. + vec2(vBlade.y * 3., vG.y * 8.)',
    fPars: 'uniform sampler2D tMeadow; varying vec3 vG, vBlade;',
    fColor: /* glsl */`{
      // Отпечаток пикселя на отдельной четверти атласа. На косых карточках
      // узкие травинки становятся меньше пикселя раньше, чем на фронтальных.
      vec2 dx = dFdx(vBlade.xy), dy = dFdy(vBlade.xy);
      float texels = float(textureSize(tMeadow, 0).y);
      float area = abs(dx.x * dy.y - dx.y * dy.x);
      float footprint = max(sqrt(area), .45 * max(length(dx), length(dy))) * texels;
      float thin = smoothstep(.80, 4.5, footprint);
      float radius = mix(1.65, ${lowForb ? '2.25' : '3.25'}, thin);
      vec2 scale = vec2(.242, .992);
      float guard = min(.24, radius * (abs(dx.x) + abs(dy.x)));
      vec2 uv = vec2(clamp(vBlade.x, guard, 1. - guard), vBlade.y);
      vec2 st = vec2(.25 * vBlade.z, 0.) + .004 + uv * scale;
      vec4 blade = textureGrad(tMeadow, st, dx * scale * radius, dy * scale * radius);
      // Мип уже содержит долю покрытия. Второй порог по fwidth(alpha)
      // менялся от кадра к кадру даже на неподвижном лугу.
      float edge = min(vBlade.x, 1. - vBlade.x);
      // Поворот карточки ребром сжимает целый пучок в несколько пикселей.
      // Его постепенно перекрывают две другие плоскости той же куртины.
      float widthPx = 1. / max(length(vec2(dx.x, dy.x)), 1e-5);
      float cover = smoothstep(.03, .77, blade.a);
      diffuseColor.a = cover * smoothstep(0., max(.04, guard), edge) * smoothstep(1., 9., widthPx);
      if (diffuseColor.a < .04) discard;
      // У тёмных прорезей в исходной траве есть почти чёрные непрозрачные
      // тексели. В мелком пучке их подсвечивают соседние листья.
      vec3 leaf = max(blade.rgb, vec3(.024, .031, .009));
      diffuseColor.rgb = mix(leaf, vec3(.087, .110, .042), .08 + .20 * thin);
      // Приглушённая природная подмосковная палитра без кислотно-зелёных пятен у дорожки
      vec3 tint = mix(${lowForb ? 'vec3(.70, .77, .60)' : 'vec3(.72, .81, .64)'}, ${lowForb ? 'vec3(.88, .86, .70)' : 'vec3(.92, .90, .74)'}, vG.x);
      float baseAO = mix(.68, .94, smoothstep(0., .74, vBlade.y));
      float far = smoothstep(2.8, 12.5, length(vWPos - cameraPosition));
      vec3 c = diffuseColor.rgb * tint * mix(baseAO, mix(.80, .91, vBlade.y), far) * (1. + vG.z * .025 * vBlade.y);
      diffuseColor.rgb = c;
    }`,
  });
}
/** Fallback: геометрический пучок, если webp не загрузился. */
function tuft(r, blades, h, w, spread, bent = true) {
  const P = [], N = [], T = [], I = [], F = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, bx = Math.cos(a) * d, bz = Math.sin(a) * d, dir = r() * TAU, dx = Math.cos(dir), dz = Math.sin(dir), H = h * r.range(.56, 1.20), L = H * r.range(.12, .48), W = w * r.range(.78, 1.24);
    { const o = P.length / 3, k = W * .68, n = V(dx * -.40, .84, dz * -.40).normalize(), y = H * .92, x = bx + dx * L, z = bz + dz * L; P.push(bx - dz * k, 0, bz + dx * k, bx + dz * k, 0, bz - dx * k, x, y, z); N.push(n.x - dz * .28, n.y, n.z + dx * .28, n.x + dz * .28, n.y, n.z - dx * .28, n.x, n.y, n.z); T.push(0, b / blades, 0, b / blades, 1, b / blades); F.push(o, o + 1, o + 2); }
    if (bent) {
      const base = P.length / 3, n = V(dx * -.40, .84, dz * -.40).normalize();
      const x1 = bx + dx * L * .34, z1 = bz + dz * L * .34, y1 = H * .54, k0 = W * .56, k1 = W * .35;
      const x2 = bx + dx * L, z2 = bz + dz * L, y2 = H * .92;
      P.push(bx - dz * k0, 0, bz + dx * k0, bx + dz * k0, 0, bz - dx * k0, x1 - dz * k1, y1, z1 + dx * k1, x1 + dz * k1, y1, z1 - dx * k1, x2, y2, z2);
      N.push(n.x - dz * .28, n.y, n.z + dx * .28, n.x + dz * .28, n.y, n.z - dx * .28, n.x - dz * .20, n.y, n.z + dx * .20, n.x + dz * .20, n.y, n.z - dx * .20, n.x, n.y, n.z);
      T.push(0, b / blades, 0, b / blades, .54, b / blades, .54, b / blades, 1, b / blades);
      I.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex([...I, ...F]); g.userData = { near: [0, I.length], far: [I.length, F.length] }; return g;
}
function grassMaterial() {
  return lamb({ color: 0xffffff, side: THREE.DoubleSide }, {
    vPars: 'attribute vec4 aG; varying vec3 vG; varying float vTip;',
    vMain: /* glsl */`
      { vec3 ip = instanceMatrix[3].xyz; float t = uv.x, s = swayAt(ip.xz), th = uWind.z, ph = aG.w * 6.283185;
        float wave = sin(dot(ip.xz, uWind.xy) * 1.55 - uWind.w * 2.15 + ph * .45);
        float ang = clamp((s * .62 + th * .14 * wave) * (.78 + .44 * aG.z), 0., .86) * t;
        float h = max(position.y, 0.);
        vec2 swayDir = uWind.xy;
        vec2 flutter = vec2(sin(uTime * 3.0 + ph), cos(uTime * 2.6 + ph * 1.7)) * (.07 * th * t);
        vec3 o = vec3(swayDir.x * sin(ang) + flutter.x, -(1. - cos(ang)), swayDir.y * sin(ang) + flutter.y) * h;
        mat3 im = mat3(instanceMatrix);
        vec3 invScale2 = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
        transformed += transpose(im) * (o * length(im[1])) / invScale2;
        vTip = t; vG = vec3(aG.x, uv.y, clamp(s + wave * .18 * th, 0., 1.4)); }`,
    leaf: true, glow: { back: .46, fwd: 1.0, pow: 4 }, soft: true, hemi: '(.24 + .76*vTip)', shade: true, dew: '(.12 + .88*vTip*vTip)', dewUV: 'vec2(vTip*17., vG.y*61. + vG.x*37.)',
    fPars: 'varying vec3 vG; varying float vTip;',
    fColor: /* glsl */`{ vec3 a = mix(vec3(.032,.054,.013), vec3(.052,.068,.017), vG.y), b = mix(vec3(.135,.215,.040), vec3(.305,.295,.092), vG.x); b = mix(b, vec3(.46,.40,.20), step(.86, vG.y)*step(.45, vG.x)*.7); b *= 1. + vG.z*.14*vTip; diffuseColor.rgb = mix(a, b, smoothstep(0., .95, vTip))*(.84 + .36*vG.y); }`,
  });
}
/** quality 0…1 — доля густоты. Возвращает группу с .setDensity(k). */
export function buildGrass(treesNear) {
  let r = rng(77); const group = new THREE.Group(); group.name = 'трава';
  const mg = meadowGrassTex(), cc = cloverCushionTex();
  if (mg) {
    const mat = meadowClumpMaterial(mg);
    const farMat = meadowClumpMaterial(mg, { lowForb: false, far: true });
    const cloverMat = meadowClumpMaterial(cc, { lowForb: true });
    const nearClump = meadowClumpGeo(3, .68, .45, .054);
    const midClump = meadowClumpGeo(2, .92, .56, .064);
    const farClump = meadowClumpGeo(2, 1.38, .66, .068);
    const cloverClump = meadowClumpGeo(3, .74, .27, .036);
    const cloverMid = meadowClumpGeo(2, 1.05, .34, .042);
    const buckets = [];
    const flushBucket = (plots, geo, useMat, recvShadow) => {
      for (const P of plots.values()) {
        const g = new THREE.BufferGeometry(); g.setIndex(geo.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
        g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(P.a), 4));
        const im = new THREE.InstancedMesh(g, useMat, P.m.length / 16); im.instanceMatrix.array.set(P.m); im.userData.full = im.count; im.receiveShadow = recvShadow; im.computeBoundingSphere(); im.boundingSphere.radius += .6; im.name = 'делянка'; im.matrixAutoUpdate = false;
        const idxCnt = geo.index.count;
        if (idxCnt >= 18) im.userData.lod = { near: [0, idxCnt], far: [0, 12] };
        group.add(im);
      }
    };
    const getPlots = (geo, useMat, recvShadow = true) => {
      let b = buckets.find(x => x.geo === geo && x.useMat === useMat && x.recvShadow === recvShadow);
      if (!b) { b = { geo, useMat, recvShadow, plots: new Map() }; buckets.push(b); }
      return b.plots;
    };
    const scatterCards = (count, x0, x1, z0, z1, geo, ws, hs, cell, { stratified = false, useMat = mat, pathClear = -.02, pathBand = false, recvShadow = true } = {}) => {
      const plots = getPlots(geo, useMat, recvShadow), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0); let n = 0;
      const place = (x, z) => {
        if (inHouse(x, z, .01) || onSteps(x, z, -.02)) return;
        const e = pathEdge(x, z);
        // По мере удаления вглубь сада (z < -21) дорожка мягко зарастает луговой травой
        const pathHere = z < -27 ? 1.5 : z < -19 ? lerp(e, 1.2, smooth(-19, -27, z)) : e;
        if (pathHere < r.range(pathClear - .04, pathClear + .06)) return;
        if (pathBand && pathHere > 1.35 && z < -3.0) return;
        // Прямо под пледом в траве (-2.25, -6.55) мягкая примятая прогалина, а по её краям — высокая мягкая трава вровень со взглядом
        const dBlanket = Math.hypot(x + 2.25, z + 6.55); if (dBlanket < .62) return;
        // Сохраняем исходный наклон вытоптанной прогалины и посев за ней.
        // Зазор до досок считаем отдельно в осях самой скамьи.
        const [px, pz] = benchLocal(x, z, -BENCH_YAW);
        if (Math.abs(px) < 1.12 && pz > -.58 && pz < .72) return;
        const [bx, bz] = benchLocal(x, z);
        const dTrail = benchTrailDist(x, z);
        if (dTrail < (useMat === cloverMat ? .14 : .25)) return;
        const trailTaper = smooth(.14, .68, dTrail);
        const benchEdge = smooth(.58, 1.18, Math.max(Math.abs(bx) - .68, Math.abs(bz - .06) - .18));
        const meadow = fbm2(x * .35 + 7, z * .35, 3), edgeTaper = smooth(-.08, .92, pathHere), tall = (.42 + .58 * edgeTaper) * (.58 + .94 * smooth(.26, .74, meadow));
        const blanketEdge = smooth(.60, 1.05, dBlanket);
        const sy = r.range(...hs) * (.52 + .68 * tall) * (.70 + .30 * blanketEdge) * (.32 + .68 * trailTaper) * (.48 + .52 * benchEdge), sx = r.range(...ws) * (.85 + .34 * tall), sz = sx * r.range(.84, 1.20);
        q.setFromAxisAngle(up, r() * TAU);
        // Ветер сдвигает верхушки максимум на sin(.80) высоты плюс трепет листьев.
        // Мельчают только примыкающие к дереву куртины, без пересева остального сада.
        const room = Math.min(porchClearance(x, z), benchClearance(bx, bz));
        const shelter = .90 * (1 - smooth(.08, 1.12, room));
        const radius = geo.userData.radius * Math.max(sx, sz);
        const sway = geo.userData.height * sy * (useMat === cloverMat ? .45 : .75) * (1 - shelter);
        const k = clamp(room / (radius + sway));
        const detail = [clamp(meadow * 1.25 - .15 + r.range(-.20, .20)), Math.floor(r() * 4) + shelter, r(), r()];
        if (k < .02) return;
        m.compose(V(x, groundY(x, z) - .026, z), q, V(sx * k, sy * k, sz * k));
        const key = `${Math.floor(x / cell)}_${Math.floor(z / cell)}`;
        if (!plots.has(key)) plots.set(key, { m: [], a: [] });
        const P = plots.get(key); P.m.push(...m.elements); P.a.push(...detail); n++;
      };
      if (stratified) {
        // Равномерно-случайная сетка с живым сдвигом (jittered grid): убирает случайные проплешины без роста числа кустов
        const W = x1 - x0, D = z1 - z0, step = Math.sqrt((W * D) / (count * 1.24));
        const nx = Math.max(1, Math.round(W / step)), nz = Math.max(1, Math.round(D / step));
        const dx = W / nx, dz = D / nz;
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          place(x0 + (i + r.range(.12, .88)) * dx, z0 + (j + r.range(.12, .88)) * dz);
        }
      } else {
        for (let g = 0; n < count && g < count * 6; g++) {
          place(r.range(x0, x1), lerp(z1, z0, Math.pow(r(), 1.18)));
        }
      }
    };
    // 1-й тип травы: пышные луговые злаки — ближний, средний, засенный и глубокий дальний сад (без проплешин и пустыря!)
    // Укрупнённые делянки с общими бакетами по (geo, mat): те же самые 17 тыс. кустов, но в 4–5× меньше draw-calls!
    scatterCards(4200, -12.2, 12.2, -14.2, 2.4, nearClump, [.98, 1.48], [.80, 1.34], 11.5, { stratified: true });
    scatterCards(2200, -24.0, 24.0, -27.0, -13.4, midClump, [1.04, 1.56], [.88, 1.42], 26, { stratified: true });
    scatterCards(1500, -26.0, 26.0, -54.0, -26.0, farClump, [1.08, 1.66], [.90, 1.46], 34, { stratified: true, useMat: farMat, recvShadow: false });
    scatterCards(1650, 7.7, 32.0, -13.5, 25.5, midClump, [.96, 1.52], [.82, 1.36], 26, { stratified: true });
    scatterCards(880, -10.5, 11.0, 11.4, 24.5, midClump, [1.0, 1.54], [.84, 1.38], 26, { stratified: true });
    scatterCards(780, -23.5, -11.2, -13.5, 16.5, midClump, [.98, 1.50], [.82, 1.34], 26, { stratified: true });
    // 2-й тип травы: мягкие широколистные куртинки клевера и манжетки (приглушённого оливкового тона, аккуратно у кромки дорожки, не вылезая на гравий)
    scatterCards(2350, -12.0, 12.0, -18.5, 2.4, cloverClump, [.94, 1.44], [.82, 1.28], 14.5, { stratified: true, useMat: cloverMat, pathClear: .09 });
    scatterCards(1050, 7.8, 29.0, -6.5, 22.5, cloverClump, [.96, 1.46], [.82, 1.30], 14.5, { stratified: true, useMat: cloverMat, pathClear: .09 });
    scatterCards(950, -18.5, 18.5, -38.0, -18.0, cloverMid, [1.02, 1.54], [.86, 1.34], 28.0, { stratified: true, useMat: cloverMat, pathClear: .09 });
    // Низкий клевер заполняет просвет вдоль цоколя, заметный с верхней ступени.
    const { x0, x1, front, wall, steps } = HOUSE;
    const fringe = (count, xa, xb, za, zb) => scatterCards(count, xa, xb, za, zb, cloverClump, [.36, .54], [.54, .84], 14.5, { stratified: true, useMat: cloverMat });
    fringe(76, x0, x1, front - .40, front - .115);
    fringe(36, x0 - .42, x0 - .16, front, wall);
    fringe(36, x1 + .16, x1 + .42, front, wall);
    fringe(10, steps.x0 - .42, steps.x0 - .12, front - .93, front - .35);
    fringe(10, steps.x1 + .12, steps.x1 + .42, front - .93, front - .35);
    for (const b of buckets) flushBucket(b.plots, b.geo, b.useMat, b.recvShadow);
  } else {
    const mat = grassMaterial();
    const scatter = (count, x0, x1, z0, z1, geos, hs, cell) => {
      const plots = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0); let n = 0;
      // У пучков без текстуры учитываем наклон каждой травинки в обоих LOD.
      const bounds = geos.map(g => {
        const p = g.attributes.position;
        let radius = 0, height = 0;
        for (let i = 0; i < p.count; i++) {
          radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i)));
          height = Math.max(height, p.getY(i));
        }
        return { radius, height };
      });
      for (let g = 0; n < count && g < count * 6; g++) {
        const x = r.range(x0, x1), z = lerp(z1, z0, Math.pow(r(), 1.25)); if (inHouse(x, z, .02) || onSteps(x, z)) continue; const e = pathEdge(x, z); if (e < r.range(-.12, .12)) continue;
        const meadow = fbm2(x * .35 + 7, z * .35, 3), tall = smooth(.0, 1.6, e) * (.45 + 1.1 * smooth(.35, .7, meadow)), k = r.range(...hs) * (.42 + .72 * tall);
        const gi = n % geos.length;
        q.setFromAxisAngle(up, r() * TAU);
        const sx = .85 + .3 * r(), sz = .85 + .3 * r();
        const detail = [clamp(meadow * 1.3 - .25 + r.range(-.25, .25)), r(), r(), r()];
        n++; // Сохраняем посев и чередование форм даже под скамьёй.
        const room = benchClearance(...benchLocal(x, z)), { radius, height } = bounds[gi];
        const sy = k * (.32 + .68 * smooth(.14, .68, benchTrailDist(x, z)));
        // sin(.86) + √2 × .07 × 1.2 — предельный снос в grassMaterial.
        const scale = clamp(room / (radius * Math.max(sx, sz) + .88 * height * sy));
        if (scale < .02) continue;
        m.compose(V(x, groundY(x, z) - .015, z), q, V(sx * scale, sy * scale, sz * scale));
        const key = `${Math.floor(x / cell)}_${Math.floor(z / cell)}_${gi}`;
        if (!plots.has(key)) plots.set(key, { gi, m: [], a: [] });
        const P = plots.get(key); P.m.push(...m.elements); P.a.push(...detail);
      }
      for (const P of plots.values()) { const geo = geos[P.gi], g = new THREE.BufferGeometry(); g.setIndex(geo.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(P.a), 4)); const im = new THREE.InstancedMesh(g, mat, P.m.length / 16); im.instanceMatrix.array.set(P.m); im.userData.full = im.count; im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += .5; im.name = 'делянка'; im.matrixAutoUpdate = false; g.setDrawRange(...geo.userData.far); im.userData.lod = geo.userData.near[1] ? geo.userData : null; group.add(im); }
    };
    const nearGeos = [tuft(r, 5, .28, .019, .14, true), tuft(r, 5, .25, .021, .15, true), tuft(r, 5, .31, .018, .13, true), tuft(r, 5, .27, .020, .16, true)];
    const farGeos = [tuft(r, 4, .36, .034, .24, false), tuft(r, 4, .33, .036, .25, false)];
    scatter(4800, -9.8, 9.8, -12.5, 1, nearGeos, [.80, 1.30], 8.5);
    scatter(2500, -20, 20, -25, -9.5, farGeos, [.85, 1.40], 18);
  }
  void treesNear;
  // Сныть, поповник, одуванчики — на своих прежних местах, сколько бы травы вокруг ни росло
  r = rng(2869128402);
  const M = meadowTex(), cm = cardMaterial(M, { px: '1024., 256.', bloom: false, glow: { back: .5, fwd: .6, pow: 4 } }), heads = [], stems = [];
  const plant = (x, z, h, kind, size) => { const y = groundY(x, z), lean = V(r.gauss() * .1, 1, r.gauss() * .1).normalize(), top = V(x, y, z).addScaledVector(lean, h); heads.push({ p: top, face: lean.clone().add(V(r.gauss() * .25, 0, r.gauss() * .25 + .1)).normalize(), roll: r() * TAU, size, bend: h * .75, ao: .95, phase: r(), n: V(0, 1, 0), tile: [kind / 4 + .003, .004, .244, .992] }); stems.push([V(x, y - .02, z), top, h]); };
  for (let c = 0; c < 46; c++) { const x0 = r.range(-15, 14), z0 = r.range(-22, -3.2), kind = r.pick([0, 0, 0, 2, 1]), n = r.int(3, 11); for (let i = 0; i < n; i++) { const x = x0 + r.gauss() * .9, z = z0 + r.gauss() * .9; if (inHouse(x, z, .2) || onSteps(x, z, .2) || pathEdge(x, z) < .15) continue; kind === 0 ? plant(x, z, r.range(.34, .72), 0, r.range(.07, .13)) : kind === 1 ? plant(x, z, r.range(.10, .2), 1, r.range(.035, .05)) : plant(x, z, r.range(.24, .42), 2, r.range(.035, .052)); } }
  group.add(cards(heads, cm, { cast: false, bowl: false }));
  const st = tube([[0, 0, 0], [0, .5, 0], [0, 1, 0]], t => 1 - .4 * t, 3, { caps: false }), sm = lamb({ color: 0x7f9148 }, { vPars: 'attribute vec2 aS;\nvec3 treeSway(vec3 wp, float bend){ float s = swayAt(wp.xz), t = uTime, w = uWind.z; vec3 o = vec3(uWind.x, 0., uWind.y)*(s*.17 + w*.045*sin(t*1.6 + wp.x*.8 + wp.y*.9))*bend; o.y += (w*.045*sin(t*2.2 + wp.z*1.3 + wp.x*.6) - s*s*.05)*bend; return o; }', vMain: '{ vec3 wp = (instanceMatrix*vec4(0.,1.,0.,1.)).xyz; vec3 o = treeSway(wp, aS.x*.75)*uv.y*uv.y; mat3 im = mat3(instanceMatrix); transformed += transpose(im)*o/vec3(dot(im[0],im[0]), dot(im[1],im[1]), dot(im[2],im[2])); }', hemi: '.7', soft: true, shade: true });
  const si = new THREE.InstancedMesh(st, sm, stems.length), sa = new Float32Array(stems.length * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(); stems.forEach(([a, b, h], i) => { const d = b.clone().sub(a), l = d.length(); q.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.compose(a, q, V(.0022, l, .0022)); si.setMatrixAt(i, m); sa[i * 2] = h; }); st.setAttribute('aS', new THREE.InstancedBufferAttribute(sa, 2)); si.receiveShadow = true; si.frustumCulled = false; group.add(si);
  /** Изогнутые травинки нужны только там, где их можно разглядеть. Входят ближе, чем уходят: на границе делянка не мигает. */
  group.see = eye => { for (const c of group.children) { const l = c.userData.lod; if (!l) continue; const near = c.boundingSphere.center.distanceTo(eye) - c.boundingSphere.radius < (c.userData.near ? 4.2 : 3.4); if (near !== c.userData.near) { c.userData.near = near; c.geometry.setDrawRange(...(near ? l.near : l.far)); } } };
  group.setDensity = k => group.children.forEach(c => { if (c.userData.full) c.count = Math.round(c.userData.full * k); });
  return group;
}

/** Лепестки, уже лёгшие на траву, ступени и край досок. Мягкое смешивание и polygonOffset убирают рябь на ступенях при повороте камеры. */
export function buildFallen(trees, floorAt) {
  const r = rng(88), list = []; const lay = (x, z, y, tilt = .35) => list.push({ p: V(x, y, z), face: V(r.gauss() * tilt, 1, r.gauss() * tilt).normalize(), roll: r() * TAU, size: r.range(.014, .021), bend: 0, ao: .9, phase: r(), n: V(0, 1, 0), tile: [r() < .5 ? .01 : .51, .01, .48, .98] });
  for (let i = 0; i < 820; i++) { const t = r.pick(trees), a = r() * TAU, d = Math.sqrt(r()) * 3.4 * t.s, x = t.p.x + Math.cos(a) * d + r() * .8, z = t.p.z + Math.sin(a) * d + r() * .5; const f = floorAt(x, z); if (f === null) continue; lay(x, z, f + (f > -.6 ? .006 : pathEdge(x, z) < 0 ? .012 : r.range(.02, .13)), f > -.6 ? .02 : .42); }
  for (let i = 0; i < 240; i++) {
    const st = HOUSE.steps, x = r.range(st.x0 + .05, st.x1 - .05), dz = r() * st.n * st.run, z = HOUSE.front - dz;
    // Не сажаем лепестки на самый срез ребра ступеньки (там они свисали и рябили при повороте)
    const inStep = (dz % st.run) / st.run;
    if (inStep < .16 || inStep > .84) continue;
    const f = floorAt(x, z); if (f !== null) lay(x, z, f + .006, .015);
  }
  for (let i = 0; i < 300; i++) { const x = r.range(HOUSE.x0 + .08, HOUSE.x1 - .08), z = HOUSE.front + .08 + Math.pow(r(), 2.6) * 3.3; lay(x, z, .006, .015); }
  const pm = cardMaterial(petalTex(), { px: '256., 128.', bloom: true, glow: { back: .16, fwd: .22, pow: 4 }, dew: '.8*(1. - smoothstep(-2.1, -1.2, vWPos.z))' });
  pm.transparent = true; pm.alphaTest = .04; pm.alphaToCoverage = false; pm.depthWrite = false;
  pm.polygonOffset = true; pm.polygonOffsetFactor = -2; pm.polygonOffsetUnits = -2;
  const im = cards(list, pm, { cast: false, bowl: false }); im.renderOrder = 2; return im;
}

// ── Подмосковная даль ───────────────────────────────────────────────────────
const farY = (R, a) => -4.6 + smooth(170, 760, R) * (13 + 26 * fbm2(a * 2.1 + 5, R * .0035 + 2, 3)) + (fbm2(a * 7, R * .012, 3) - .5) * 5 * smooth(110, 260, R);
const polar = (R, a) => V(Math.sin(a) * R, 0, -Math.cos(a) * R);
function buildHorizon() {
  const g = new THREE.Group(); g.name = 'даль'; const A = Math.PI;
  const land = sheet(64, 24, (u, v) => { const a = (u * 2 - 1) * A, R = 54 + Math.pow(v, 1.85) * 1042, p = polar(R, a); p.y = farY(R, a) - smooth(98, 56, R) * 1.15 - (v === 0 ? 18.0 : 0); return p; }, { up: true });
  g.add(mesh(land, lamb({ color: 0xffffff }, { hemi: '.9', shade: false, soft: true, fPars: 'float fh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float fn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }', fColor: '{ vec2 w = vWPos.xz; float R = length(w), a = atan(w.x, -w.y); float strip = fn(vec2(a*9. + 3., R*.013)), s2 = fn(vec2(a*4., R*.03 + 7.)); vec3 c = mix(vec3(.068,.102,.030), vec3(.138,.154,.052), strip); c = mix(c, vec3(.165,.162,.068), smoothstep(.62,.7,s2)*.65); c = mix(c, vec3(.036,.056,.024), smoothstep(.58,.66,fn(vec2(a*14., R*.009 + 3.)))*step(140., R)); /* Медленно плывущие по далёкому полю тени облаков */ vec2 drift = uWind.xy * (uWind.w * .016 + uTime * .004); float cloudSh = smoothstep(.36, .74, fn(w * .0055 - drift) * .68 + fn(w * .014 - drift * 1.4 + 2.3) * .32); c *= mix(.76, 1.10, cloudSh); diffuseColor.rgb = c; }' }), { cast: false, receive: false }));
  const ribbon = (R, a0, a1, h, seed, rep, sink = .5, wob = 0) => {
    const n = Math.ceil((a1 - a0) * 50), uOff = (seed * .317) % 1;
    const s = sheet(n, 1, (u, v) => { const a = lerp(a0, a1, u), RR = R + wob * (fbm2(a * 5 + seed, 1, 2) - .5), p = polar(RR, a), baseDip = sink + 2.8 * fbm2(a * 6.5 + seed * 1.9, seed * .7, 2); p.y = farY(RR, a) - baseDip + v * h * (.88 + .32 * noise2(a * 9 + seed, seed)); return p; }, { uv: (u, v) => [u * rep + uOff, v * .985] });
    const N = s.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, .85, .5);
    const tone = [0x92a18a, 0x869882, 0x7b8d7a][seed % 3];
    return mesh(s, lamb({ map: forestEdge(seed % 3 + 1), color: tone, alphaTest: .34, alphaToCoverage: true, side: THREE.DoubleSide }, { leaf: true, hemi: '1.', shade: false, soft: true, glow: { back: .28, fwd: .32, pow: 4 }, fColor: '{ float drift = uWind.w * .02 + uTime * .005; float sh = .86 + .22 * sin(vWPos.x * .018 + vWPos.z * .012 - drift) * (.6 + .4 * sin(vWPos.x * .041 - vWPos.z * .027 + drift * .7)); float base = smoothstep(0., .24, vMapUv.y); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.78, .86, .72), diffuseColor.rgb * sh, base); }' }), { cast: false, receive: false });
  };
  const woods = [
    ribbon(66, -3.15, -.82, 16, 2, 3.6, 4.2, 12),
    ribbon(70, .74, 3.12, 16, 1, 3.6, 4.2, 14),
    ribbon(118, -3.2, -.72, 19, 1, 3.8, 2.2, 26),
    ribbon(126, .62, 3.1, 20, 2, 4.0, 2.2, 30),
    ribbon(148, -.78, .68, 17, 3, 4.6, 1.8, 24),
    ribbon(205, -1.5, -.30, 21, 3, 2.8, 1.2, 60),
    ribbon(225, .34, 1.5, 21, 4, 2.7, 1.2, 50),
    ribbon(330, -3.1, .10, 24, 5, 7.5, 1.6, 90),
    ribbon(350, .28, 3.2, 24, 6, 7.5, 1.6, 80),
    ribbon(520, -Math.PI, Math.PI, 28, 7, 14, 2.2, 120),
    ribbon(800, -Math.PI, Math.PI, 32, 8, 18, 3.2, 120),
  ]; for (const k of [0, 1, 2]) { const list = woods.filter((_, i) => (i + 1) % 3 === k); g.add(welded(list, list[0].material, ['position', 'normal', 'uv'])); }   // три породы опушек — три вызова
  // Тихая речка в низине за лугом: спокойная тёмная вода без резкой светящейся бежевой полосы на горизонте
  const river = sheet(90, 2, (u, v) => { const a = lerp(-.95, 1.05, u), R = 172 + 22 * Math.sin(a * 2.6 + .6) + v * (7 + 4 * Math.sin(a * 5)), p = polar(R, a); p.y = -4.25; return p; }, { up: true });
  g.add(mesh(river, lamb({ color: 0x3b4d5a }, { hemi: '.68', shade: false, soft: true, vPars: 'varying float vBank;', vMain: 'vBank = uv.y;', fPars: 'varying float vBank; float rh2(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float rn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(rh2(i),rh2(i+vec2(1,0)),f.x),mix(rh2(i+vec2(0,1)),rh2(i+vec2(1,1)),f.x),f.y); }', fColor: '{ vec2 w = vWPos.xz; float rip = rn2(w*.35 + vec2(uTime*.08, -uTime*.05)); float bank = smoothstep(0., .24, vBank) * (1. - smoothstep(.76, 1., vBank)); vec3 water = mix(vec3(.075,.11,.085), vec3(.14,.20,.26) * (.85 + .30*rip), bank); diffuseColor.rgb = water; }' }), { cast: false, receive: false }));
  // Белая церковь за рекой
  const ch = [], W = 5.4; const box = (w, h, d, x, y, z) => ch.push(beamG(w, h, d, x, y + h / 2, z)); const beamG = (w, h, d, x, y, z) => { const q = new THREE.BoxGeometry(w, h, d); q.translate(x, y, z); return q; };
  box(W * 1.5, 8, W * 1.5, 0, 0, 0); box(W * .9, 5.5, 8, 0, 0, 7.6); box(4.4, 10, 4.4, 0, 0, 14); box(3.6, 4.4, 3.6, 0, 10, 14); ch.push(put(lathe([[1.9, 0], [1.9, 4.2], [2.2, 4.3], [2.2, 4.6]], 16), [0, 8, 0])); const white = merge(ch); const cap = merge([put(lathe([[2.1, 0], [2.6, .8], [2.3, 1.8], [1.1, 2.9], [.35, 3.7], [.12, 4.6]], 18), [0, 12.6, 0]), put(new THREE.ConeGeometry(2.6, 2.4, 4), [0, 9.1, 0], [0, Math.PI / 4, 0], [1.9, 1, 1.9]), put(lathe([[2.4, 0], [1.2, 1.4], [.34, 2.2], [.1, 7.5]], 12), [0, 14.4, 14])]), cross = merge([put(beamG(.14, 1.9, .14, 0, 0, 0), [0, 18, 0]), put(beamG(.9, .14, .14, 0, 0, 0), [0, 18.4, 0]), put(beamG(.14, 1.7, .14, 0, 0, 0), [0, 22.5, 14]), put(beamG(.8, .14, .14, 0, 0, 0), [0, 22.9, 14])]);
  const church = new THREE.Group(); church.add(mesh(white, lamb({ color: 0xe9e4d8 }, { hemi: '1.', shade: false, soft: true }), { cast: false, receive: false }), mesh(cap, lamb({ color: 0x4e6a6c }, { hemi: '1.', shade: false, soft: true }), { cast: false, receive: false }), mesh(cross, lamb({ color: 0xd8a94a }, { hemi: '1.6', shade: false, soft: true }), { cast: false, receive: false }));
  const a = .20, R = 292; church.position.copy(polar(R, a)); church.position.y = farY(R, a) + 1.5; church.rotation.y = 1.1; church.name = 'церковь';
  // «Вдали ряд телеграфных столбов…»
  const poles = []; for (let i = 0; i < 9; i++) { const an = -.05 - i * .055, RR = 88 + i * 17, p = polar(RR, an), y = Math.max(farY(RR, an), RR < 100 ? groundY(p.x, p.z) : -99); poles.push(put(beamG(.22, 8.4, .22, 0, 4, 0), [p.x, y, p.z]), put(beamG(1.7, .14, .14, 0, 7.4, 0), [p.x, y, p.z], [0, .5, 0]), put(beamG(1.3, .12, .12, 0, 6.8, 0), [p.x, y, p.z], [0, .5, 0])); } const post = mesh(merge(poles), lamb({ color: 0x4a4038 }, {}), { cast: false, receive: false });
  // церковь и столбы — одной сеткой: цвет и доля неба лежат в вершинах
  const sky = [1, 1, 1.6, .8]; const small = [...church.children, post]; g.add(welded(small, lamb({ color: 0xffffff, vertexColors: true }, { hemi: 'vColor.a', shade: false, soft: true }), ['position', 'normal'], o => ({ color: [...o.material.color.toArray(), sky[small.indexOf(o)]] })));
  return g;
}
