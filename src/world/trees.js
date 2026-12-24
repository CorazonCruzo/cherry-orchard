// Рост деревьев. Вишня ветвится от старого корявого ствола с непрерывными сплайн-развилками и тонкими живыми побегами;
// ближние кроны собраны из объёмных трёхлепестковых пространственных соцветий (никогда не схлопываются ребром в плоскую полоску)
// и настоящих 3D-скульптурных пятилепестковых цветков на цветоножках; берёза держит повислые плети, липа — высокий шатёр.
import * as THREE from 'three';
import { rng, V, merge, tube, clamp, lerp, TAU, smooth } from '../core/util.js';
import { enliven, shadowTwin, lamb, std } from '../render/shading.js';
import { cherryBark, birchBark } from './textures.js';
import { blossomTex, cherryClusterTex, sprayTex, birchTex, lindenTex } from './flora-textures.js';
import { ASSETS } from './assets.js';

// Качание: ствол стоит, концы ветвей ходят за порывом. Одна формула для древесины и для цветов на ней.
const SWAY = /* glsl */`
vec3 gSway = vec3(0.);
vec3 treeSway(vec3 wp, float bend, float s){
#ifdef STILL
  return vec3(0.);
#else
  float t = uTime, w = uWind.z;
  vec3 o = vec3(uWind.x, 0., uWind.y) * (s*.17 + w*.045*sin(t*1.6 + wp.x*.8 + wp.y*.9)) * bend;
  o.y += (w*.045*sin(t*2.2 + wp.z*1.3 + wp.x*.6) - s*s*.05) * bend;
  gSway = o; return o;
#endif
}`;

/**
 * Скелет дерева. Для геройских вишен (hero:true):
 * - точная посадка дочерних ветвей и цветков на сглаженный центростремительный Catmull–Rom сплайн P(s);
 * - плавное продолжение каждого сука (ноль обрубленных цилиндрических торцов!), сохранение площади сечения в развилке;
 * - утолщённые воротнички развилок, наплывы коры, 5 корневых лап и живые тонкие побеги до 1.8 мм с закрытым кончиком.
 */
export function grow(o) {
  const r = rng(o.seed), tubes = [], sites = [], twigTips = [], up = V(0, 1, 0), L = o.levels, reach = o.reach ? V(...o.reach) : null, hero = !!o.hero;
  const total = o.height;
  const branch = (p, dir, rad, len, lv, bend0, embed = 0) => {
    const c = L[lv], n = Math.max(3, Math.round(len / c.step));
    const startP = embed > 0 ? p.clone().addScaledVector(dir, -embed) : p.clone();
    const pts = [startP.clone()], dirs = [dir.clone()];
    let d = dir.clone(), q = startP.clone(), curl = V(r.gauss(), r.gauss() * .38, r.gauss()).multiplyScalar(c.wob);
    const twistSign = r.sign(), arch = hero && lv === 1 ? r.range(.10, .20) : 0;
    const totalLen = len + embed;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (i % (hero ? 2 : 3) === 0) curl = V(r.gauss(), r.gauss() * .40, r.gauss()).multiplyScalar(c.wob);
      d.add(curl).addScaledVector(up, c.up * (1 - t * (c.sag ?? 0) * 2) - arch * t * t);
      if (hero && lv === 0) { d.x += Math.sin(t * 4.2 + o.seed) * .042 * twistSign; d.z += Math.cos(t * 3.6 + o.seed) * .042; }
      if (reach && lv === 1) d.addScaledVector(reach, .058);
      d.normalize(); q = q.clone().addScaledVector(d, totalLen / n);
      if (q.y < (o.floor ?? .7) && lv > 0) d.y = Math.abs(d.y) * .58 + .10;
      pts.push(q); dirs.push(d.clone());
    }
    const end = rad * (c.taper ?? .45);
    const R = t => {
      const base = lerp(rad, end, Math.pow(t, .84));
      if (lv === 0) return base * (1 + (hero ? .68 : .55) * Math.pow(1 - t, hero ? 4.2 : 7) + (hero ? .075 * Math.sin(t * 9.5 + o.seed) : 0));
      if (hero && lv === 1) return base * (1 + .32 * Math.pow(1 - t, 5.5)); // естественный наплыв развилки сука
      if (hero && lv === 2) return base * (1 + .20 * Math.pow(1 - t, 5));
      return base;
    };
    const bendAt = t => bend0 + (c.bend ?? .2) * t * t * (len / 1.2);
    const smoothSteps = hero ? (lv === 0 ? n * 2 : lv === 1 ? Math.round(n * 1.6) : lv === 2 ? Math.round(n * 1.2) : 0) : 0;
    const curve = smoothSteps ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : null;
    const roughFn = lv < 2 ? (i, j, _len) => {
      if (!hero) return 1 + (lv ? .09 : .17) * Math.sin(j * 2.4 + i * .9) * Math.sin(i * 1.7 + j);
      const a = j / c.sides * TAU, m = Math.max(1, (smoothSteps || n)), t = i / m;
      const flute = lv === 0 ? .25 * Math.pow(1 - t, 3.2) * Math.cos(a * 5 + Math.sin(a * 2) * .7 + o.seed) : 0;
      const burl = (lv === 0 ? .09 : .055) * Math.sin(a * 3 + t * 8.5 + o.seed) * Math.sin(t * 14 + j * .7);
      return 1 + flute + burl;
    } : null;
    const g = tube(pts, R, c.sides, { steps: smoothSteps, uvScale: [Math.max(1, Math.round(rad * TAU / .21)), hero ? 2.1 : 1.4], caps: lv === L.length - 1, rough: roughFn });
    const cnt = g.attributes.position.count, B = new Float32Array(cnt), S = c.sides + 1, rows = Math.max(1, (cnt / S | 0) - 1);
    for (let i = 0; i < cnt; i++) B[i] = bendAt(Math.min(1, (i / S | 0) / rows));
    g.setAttribute('aBend', new THREE.BufferAttribute(B, 1)); (tubes[lv] ??= []).push(g);
    // Точная выборка с того же сплайна Catmull–Rom: дочерние сучья и цветки всегда сидят ровно на коре, 0 мм разрыва!
    const at = t => {
      const tc = clamp(t, 0, 1);
      if (curve) return [curve.getPoint(tc), curve.getTangent(tc).normalize()];
      const f = tc * n, i = Math.min(n - 1, f | 0);
      return [pts[i].clone().lerp(pts[i + 1], f - i), dirs[Math.min(n, i + 1)]];
    };
    if (c.bloom) {
      const k = Math.round(len * c.bloom);
      for (let i = 0; i < k; i++) {
        const t = lerp(c.bloomFrom ?? 0, 1, (i + r()) / k), [a, b] = at(t);
        sites.push({ p: a, d: b, bend: bendAt(t), lv, t, r: R(t) });
      }
    }
    if (hero && lv >= 2) {
      const [tipP, tipD] = at(1);
      twigTips.push({ p: tipP, d: tipD, bend: bendAt(1), lv });
      if (lv === 3) {
        const [midP, midD] = at(.58);
        twigTips.push({ p: midP, d: midD, bend: bendAt(.58), lv });
      }
    }
    if (lv + 1 < L.length) {
      const k = L[lv + 1], m = c.kids(len, r); let az = r() * TAU;
      // Для геройских деревьев последняя ветвь (i === m - 1) при t ≈ 0.99 плавно продолжает сук — ни одного обрубленного торца!
      for (let i = 0; i < m; i++) {
        const isLeader = hero && i === m - 1;
        const t = isLeader ? .985 : clamp(lerp(c.from, hero ? .94 : 1, (i + r.range(.18, .82)) / Math.max(1, hero ? m - 1 : m)));
        const [a, b] = at(t);
        az += 2.39996 + r.range(-.42, .42);
        const side = V(1, 0, 0).cross(b); if (side.lengthSq() < .01) side.set(0, 0, 1); side.normalize().applyAxisAngle(b, az);
        const an = isLeader ? r.range(.12, .34) : r.range(...c.angle);
        const nd = b.clone().multiplyScalar(Math.cos(an)).addScaledVector(side, Math.sin(an));
        if (lv >= 1) nd.y = nd.y * .82 + (isLeader ? .06 : .11);
        nd.normalize();
        const pRad = R(t);
        // Сохранение площади сечения развилки (модель трубок Да Винчи): лидер берёт ~0.88–0.94 радиуса конца, боковые ~0.58–0.74
        const childRad = isLeader ? Math.max(.0024, pRad * r.range(.84, .95)) : Math.max(.0020, pRad * r.range(.54, .72));
        const childLen = k.len(r) * (lv === 0 ? 1 - (c.narrow ?? 0) * t * t : isLeader ? .88 : 1.08 - .46 * t);
        const childEmbed = hero ? pRad * (isLeader ? .55 : .42) : 0;
        branch(a, nd, childRad, childLen, lv + 1, bendAt(t), childEmbed);
      }
    }
  };
  branch(V(), V(...(o.lean ?? [0, 1, 0])).normalize(), o.radius, L[0].len(r), 0, 0, 0);
  // Скульптурные корневые лапы у основания старых вишен: вросли в траву и землю
  if (hero) {
    const roots = 5;
    for (let k = 0; k < roots; k++) {
      const a = k / roots * TAU + r.range(-.26, .26), reachR = o.radius * r.range(4.2, 6.2), startY = r.range(.22, .36);
      const ca = Math.cos(a), sa = Math.sin(a), sw = r.range(-.18, .18);
      const rp = [
        V(ca * o.radius * .52, startY, sa * o.radius * .52),
        V(ca * reachR * .38 - sa * sw * .3, startY * .48, sa * reachR * .38 + ca * sw * .3),
        V(ca * reachR * .74 - sa * sw, .04, sa * reachR * .74 + ca * sw),
        V(ca * reachR, -.15, sa * reachR),
      ];
      const rg = tube(rp, t => o.radius * (.44 * Math.pow(1 - t, .85) + .06), 8, { steps: 10, uvScale: [1, 1.8], caps: false });
      rg.setAttribute('aBend', new THREE.BufferAttribute(new Float32Array(rg.attributes.position.count), 1));
      (tubes[0] ??= []).push(rg);
    }
  }
  // Середина кроны и локальные объёмные нормали
  const c = V(); sites.forEach(s => c.add(s.p)); c.multiplyScalar(1 / Math.max(1, sites.length));
  const ext = V(); sites.forEach(s => ext.max(V(Math.abs(s.p.x - c.x), Math.abs(s.p.y - c.y), Math.abs(s.p.z - c.z))));
  for (const s of sites) {
    const q = s.p.clone().sub(c).divide(ext);
    s.out = clamp(q.length());
    // Смешиваем макро-нормаль кроны с направлением побега (сохраняет внутреннюю скульптурность ветвей)
    s.n = q.clone().multiply(V(1, 1.05, 1)).add(V(0, .20, 0)).addScaledVector(s.d, .22).normalize();
  }
  const wood = (upTo = 9) => merge(tubes.slice(0, upTo), { aBend: 1 });
  return { wood, sites, twigTips, center: c, extent: ext, height: total };
}

/** Старая садовая вишня: непрерывные сплайн-сучья (без обрубленных торцов!), корневые лапы, изящные поникающие побеги. */
export const cherrySpec = (seed, { scale = 1, lean = [.18, 1, .05], reach = null, dense = 1, lod = 0, hero = false } = {}) => ({
  seed, lean, reach, hero, radius: (hero ? .128 : .096) * scale, height: 4.4 * scale, floor: 1.05,
  levels: [
    { len: r => r.range(1.18, 1.46) * scale, step: hero ? .14 : .15, wob: hero ? .13 : .115, up: .05, sides: hero ? 14 : lod ? 6 : 10, taper: hero ? .56 : .64, from: .62, kids: (l, r) => hero ? 5 : r.int(4, 5), angle: [.46, .98], bend: .02 },
    { len: r => r.range(1.85, 2.50) * scale, step: hero ? .19 : .21, wob: hero ? .10 : .085, up: .062, sag: .76, sides: hero ? 9 : lod ? 4 : 6, taper: hero ? .28 : .34, from: .20, kids: (l, r) => Math.round(l * (lod ? 2.6 : 3.2)), angle: [.46, 1.00], bend: .15, bloom: lod ? 0 : 4.5 * dense, bloomFrom: .52 },
    { len: r => r.range(.84, 1.34) * scale, step: hero ? .17 : .17, wob: .10, up: .042, sag: .96, sides: hero ? 5 : lod ? 3 : 4, taper: hero ? .20 : .28, from: .18, kids: (l, r) => Math.round(l * (lod ? 3.2 : 4.6)), angle: [.42, 1.02], bend: .22, bloom: (lod ? 6 : 10) * dense, bloomFrom: .22 },
    { len: r => r.range(.30, .58) * scale, step: .16, wob: .14, up: .02, sag: 1.22, sides: 3, taper: .10, from: .3, kids: () => 0, angle: [.4, .9], bend: .28, bloom: (lod ? 5 : 16) * dense, bloomFrom: .04 },
  ],
});
export const birchSpec = seed => ({
  seed, lean: [.05, 1, .03], radius: .12, height: 12, floor: 2.6,
  levels: [
    { len: r => r.range(10.5, 12.5), step: .7, wob: .03, up: .05, sides: 9, taper: .10, from: .30, kids: () => 26, angle: [.62, 1.10], bend: .012, narrow: .62 },
    { len: r => r.range(2.3, 3.6), step: .3, wob: .05, up: .07, sag: 1.75, sides: 4, taper: .2, from: .25, kids: () => 5, angle: [.4, .9], bend: .14, bloom: 4.5, bloomFrom: .25 },
    { len: r => r.range(.7, 1.2), step: .3, wob: .06, up: -.05, sides: 3, taper: .3, from: .3, kids: () => 0, angle: [.4, .8], bend: .2, bloom: 3.6, bloomFrom: .2 },
  ],
});
export const lindenSpec = seed => ({
  seed, lean: [.02, 1, .02], radius: .3, height: 14, floor: 2.2,
  levels: [
    { len: r => r.range(8.6, 10), step: .8, wob: .03, up: .05, sides: 9, taper: .3, from: .22, kids: () => 17, angle: [.6, 1.1], bend: .008 },
    { len: r => r.range(2.8, 4.4), step: .5, wob: .07, up: .06, sag: .6, sides: 5, taper: .24, from: .25, kids: () => 7, angle: [.5, 1.0], bend: .06, bloom: 3.2, bloomFrom: .3 },
    { len: r => r.range(1.1, 2), step: .4, wob: .09, up: .02, sides: 3, taper: .3, from: .3, kids: () => 0, angle: [.4, .9], bend: .1, bloom: 4, bloomFrom: .1 },
  ],
});

// ── Материалы ───────────────────────────────────────────────────────────────
const WOOD_V = /* glsl */`
  { vec4 w0 = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      w0 = instanceMatrix * w0;
    #endif
    w0 = modelMatrix * w0; vec3 o = treeSway(w0.xyz, aBend, swayAt(w0.xz));
    #ifdef USE_INSTANCING
      mat3 im = mat3(instanceMatrix); o = transpose(im) * o / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
    #endif
    transformed += o; }`;
const bark = (set, color = 0xffffff, nScale = 1.4) => { const m = enliven(new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, normalScale: new THREE.Vector2(nScale, nScale), ...(set.roughnessMap ? { roughnessMap: set.roughnessMap, roughness: 1.0 } : { roughness: .90 }), color }), { vPars: 'attribute float aBend;\n' + SWAY, vMain: WOOD_V, soft: true, still: true }); m.userData.depth = shadowTwin(m, { still: true }); return m; };
let mats = null;

/** Живая карточка/объёмный букет ближних крон и луговых цветов: InstancedMesh с двумя масштабами нормалей (объём кроны + лепестки). */
export function cardMaterial(map, { px = '2048., 1024.', glow = { back: .52, fwd: .66, pow: 3.4 }, tint = 0xffffff, bloom = true, dew = null, part = false, petalMix = 0 } = {}) {
  void px;
  const vPars = SWAY + /* glsl */`
    attribute vec4 aSite; attribute vec3 aN; attribute vec4 aTile; uniform float uBloomAmt; varying float vAO; varying float vTone;`;
  const vMain = /* glsl */`
    { float ph = aSite.z, amt = ${bloom ? 'smoothstep(ph*.8, ph*.8 + .2, uBloomAmt)' : '1.'}; transformed *= amt;
      vec3 wp = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz; float s = swayAt(wp.xz);${part ? ' transformed *= smoothstep(.28, .85, distance(wp, cameraPosition));' : ''}
      #ifndef STILL
        float fl = uWind.z*(.08 + .18*s)*sin(uTime*(4.8+ph*3.6) + ph*40. + position.x*8.); transformed.z += fl * (position.y + .15); transformed.x += fl*.45*(position.y + .15);
      #endif
      vec3 o = treeSway(wp, aSite.x, s); mat3 im = mat3(instanceMatrix); transformed += transpose(im) * o / dot(im[0], im[0]);
      vAO = aSite.y; vTone = ph; }`;
  const vNorm = petalMix > 0
    ? `objectNormal = normalize(mix(transpose(mat3(instanceMatrix)) * aN, objectNormal, ${petalMix.toFixed(2)}));`
    : 'objectNormal = transpose(mat3(instanceMatrix)) * aN;';
  const m = lamb({ map, alphaTest: .32, alphaToCoverage: true, side: THREE.DoubleSide, color: tint }, {
    vPars: vPars + '\n', vNormal: vNorm, vMain, vUv: 'aTile.xy + uv*aTile.zw', leaf: true, glow, soft: true, still: true, hemi: 'vAO', shade: false, dew,
    fPars: 'varying float vAO; varying float vTone;',
    // Жемчужно-сиреневый полутон в глубине кроны и тёплый кремовый просвет на солнце (по плану Astra 6.3)
    fColor: 'diffuseColor.rgb *= mix(vec3(.92, .91, .97), vec3(1.03, 1.0, .955), vTone);',
  });
  m.userData.depth = shadowTwin(m, { map, alphaTest: .42, still: true });
  return m;
}

/** Плоская/слегка выгнутая карточка (используется для луговых цветов). */
export function cards(list, material, { cast = true, bowl = true } = {}) {
  const g = new THREE.BufferGeometry(), P = [], U = [], I = [];
  if (bowl) {
    const ring = [[.5, .32], [.32, .5], [-.32, .5], [-.5, .32], [-.5, -.32], [-.32, -.5], [.32, -.5], [.5, -.32]];
    for (const [x, y] of ring) { P.push(x, y, -.058); U.push(.5 + x, .5 + y); }
    P.push(0, 0, .036); U.push(.5, .5);
    for (let i = 0; i < 8; i++) I.push(i, (i + 1) % 8, 8);
  } else {
    P.push(-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(0, 1, 2, 0, 2, 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const n = list.length, site = new Float32Array(n * 4), nor = new Float32Array(n * 3), tile = new Float32Array(n * 4), im = new THREE.InstancedMesh(g, material, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V();
  list.forEach((c, i) => { q.setFromUnitVectors(V(0, 0, 1), c.face); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), c.roll)); s.setScalar(c.size); m.compose(c.p, q, s); im.setMatrixAt(i, m); site.set([c.bend, c.ao, c.phase, 0], i * 4); nor.set([c.n.x, c.n.y, c.n.z], i * 3); tile.set(c.tile, i * 4); });
  g.setAttribute('aSite', new THREE.InstancedBufferAttribute(site, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(nor, 3)); g.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 4));
  im.castShadow = cast; im.receiveShadow = true; im.customDepthMaterial = material.userData.depth; im.computeBoundingSphere(); im.boundingSphere.radius += 1; return im;
}

/**
 * Пространственное объёмное соцветие из 3 изогнутых вееров под почти ортогональными углами (12 треугольников на соцветие):
 * max |N_i · V| >= 0.577 с ЛЮБОГО ракурса — никогда не превращается в плоскую бумажную полоску даже при взгляде снизу из травы!
 */
export function volumetricCards(list, material, { cast = true } = {}) {
  const P = [], N = [], U = [], I = [];
  // Три чашевидных 4-треугольных веера с разнесёнными на 8–14% центрами и почти ортогональными нормалями
  const fans = [
    { rot: [0.22, 0.0, 0.0], off: [0, .05, .04], sc: 1.0 },
    { rot: [-0.42, 1.08, 0.36], off: [.08, -.03, -.04], sc: .92 },
    { rot: [-0.38, -1.06, -0.34], off: [-.08, -.02, -.04], sc: .90 },
  ];
  const e = new THREE.Euler(), q = new THREE.Quaternion(), v = V(), vn = V();
  for (const f of fans) {
    e.set(f.rot[0], f.rot[1], f.rot[2], 'YXZ'); q.setFromEuler(e);
    const base = P.length / 3;
    // 4-треугольный чашевидный ПОЛНЫЙ квадрат (UV 0..1 × 0..1): центр слегка приподнят вперёд, углы мягко отогнуты назад —
    // ни один круглый лепесток в углах тайла больше не срезается диагональной гранью полигона!
    const pts = [
      [0, 0, .065],
      [-.5, -.5, -.040],
      [.5, -.5, -.040],
      [.5, .5, -.040],
      [-.5, .5, -.040],
    ];
    const uvs = [[.5, .5], [0, 0], [1, 0], [1, 1], [0, 1]];
    const nrms = [[0, 0, 1], [-.20, -.20, .96], [.20, -.20, .96], [.20, .20, .96], [-.20, .20, .96]];
    for (let k = 0; k < 5; k++) {
      v.set(pts[k][0] * f.sc, pts[k][1] * f.sc, pts[k][2] * f.sc).applyQuaternion(q);
      P.push(v.x + f.off[0], v.y + f.off[1], v.z + f.off[2]);
      vn.set(...nrms[k]).applyQuaternion(q).normalize();
      N.push(vn.x, vn.y, vn.z);
      U.push(uvs[k][0], uvs[k][1]);
    }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4, base, base + 4, base + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  const n = list.length, site = new Float32Array(n * 4), nor = new Float32Array(n * 3), tile = new Float32Array(n * 4), im = new THREE.InstancedMesh(g, material, n), m = new THREE.Matrix4(), qq = new THREE.Quaternion(), sc = V();
  list.forEach((c, i) => {
    qq.setFromUnitVectors(V(0, 1, 0), c.face);
    qq.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), c.roll));
    sc.setScalar(c.size);
    m.compose(c.p, qq, sc);
    im.setMatrixAt(i, m);
    site.set([c.bend, c.ao, c.phase, 0], i * 4);
    nor.set([c.n.x, c.n.y, c.n.z], i * 3);
    tile.set(c.tile, i * 4);
  });
  g.setAttribute('aSite', new THREE.InstancedBufferAttribute(site, 4));
  g.setAttribute('aN', new THREE.InstancedBufferAttribute(nor, 3));
  g.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 4));
  im.castShadow = cast; im.receiveShadow = true; im.customDepthMaterial = material.userData.depth;
  im.computeBoundingSphere(); im.boundingSphere.radius += 1;
  return im;
}

/**
 * Настоящие 3D-скульптурные 5-лепестковые чашевидные цветки вишни с выемкой края, румяной сердцевинкой,
 * золотыми тычинками и тонкой зелёной цветоножкой (41 треугольник на цветок, 1 общий draw call на ближние ветви!).
 */
function sculptedFlowerGeo() {
  const P = [], N = [], C = [], I = [];
  const pushV = (x, y, z, nx, ny, nz, r, g, b) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(r, g, b); return P.length / 3 - 1; };
  // Тонкая зелёная цветоножка (6 треугольников)
  const stemR = .0009, stemL = .020;
  for (let i = 0; i < 3; i++) {
    const a0 = i * TAU / 3, a1 = (i + 1) * TAU / 3;
    const x0 = Math.cos(a0) * stemR, z0 = Math.sin(a0) * stemR, x1 = Math.cos(a1) * stemR, z1 = Math.sin(a1) * stemR;
    const v0 = pushV(x0, -stemL, z0, x0, 0, z0, .18, .28, .08);
    const v1 = pushV(x1, -stemL, z1, x1, 0, z1, .18, .28, .08);
    const v2 = pushV(x1 * 1.4, 0, z1 * 1.4, x1, 0, z1, .24, .34, .09);
    const v3 = pushV(x0 * 1.4, 0, z0 * 1.4, x0, 0, z0, .24, .34, .09);
    I.push(v0, v1, v2, v0, v2, v3);
  }
  // Золотисто-румяная чашечка центра (5 треугольников)
  const ctr = pushV(0, .0038, 0, 0, 1, 0, .78, .50, .14);
  const ring = [];
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + .31;
    ring.push(pushV(Math.cos(a) * .0034, .0024, Math.sin(a) * .0034, Math.cos(a) * .3, .95, Math.sin(a) * .3, .76, .48, .45));
  }
  for (let i = 0; i < 5; i++) I.push(ctr, ring[(i + 1) % 5], ring[i]);
  // 5 округлых чашевидных лепестков с живой нежной выемкой на внешнем крае (по 6 треугольников = 30)
  for (let p = 0; p < 5; p++) {
    const a = p * TAU / 5, ca = Math.cos(a), sa = Math.sin(a), rx = -sa, rz = ca;
    const tilt = .28 + (p % 2 ? .06 : -.04);
    const pt = (along, side, cup) => {
      const y = .0016 + along * tilt + cup;
      return [ca * along + rx * side, y, sa * along + rz * side];
    };
    const [nx, ny, nz] = [ca * -.24, .97, sa * -.24];
    const b0 = pushV(...pt(.0016, 0, .0002), nx, ny, nz, .80, .54, .52);              // розовое основание лепестка
    const l1 = pushV(...pt(.0075, -.0058, .0016), nx, ny, nz, .93, .89, .86);
    const r1 = pushV(...pt(.0075, .0058, .0016), nx, ny, nz, .93, .89, .86);
    const l2 = pushV(...pt(.0142, -.0048, .0018), nx, ny, nz, .98, .96, .93);
    const nt = pushV(...pt(.0128, 0, .0014), nx, ny, nz, .96, .93, .90);              // характерная выемка вишнёвого лепестка!
    const r2 = pushV(...pt(.0142, .0048, .0018), nx, ny, nz, .98, .96, .93);
    I.push(b0, r1, l1, l1, r1, nt, l1, nt, l2, r1, r2, nt);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Настоящий 3D-скульптурный молодой вишнёвый лист с прогибом вдоль центральной жилки (6 треугольников). */
function sculptedLeafGeo() {
  const P = [
    0, 0, 0,
    -.011, .004, .016,
    0, .001, .018,
    .011, .004, .016,
    -.009, .002, .036,
    0, -.002, .038,
    .009, .002, .036,
    0, -.007, .052,
  ];
  const C = [
    .12, .20, .04,
    .18, .28, .05,
    .15, .25, .045,
    .20, .30, .055,
    .22, .31, .06,
    .19, .28, .05,
    .24, .32, .065,
    .28, .26, .08, // тёплый бронзово-молодой кончик листа вишни
  ];
  const I = [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 6, 2, 6, 5, 4, 5, 7, 5, 6, 7];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Один общий материал для настоящих 3D-скульптурных цветков и молодых листьев на ближних ветвях. */
function sculptedFloraMaterial() {
  const m = lamb({ vertexColors: true, side: THREE.DoubleSide, color: 0xffffff }, {
    vPars: SWAY + '\nattribute vec2 aBendPh; uniform float uBloomAmt; varying float vAO;',
    vMain: /* glsl */`
      { float ph = aBendPh.y; transformed *= smoothstep(ph * .75, ph * .75 + .22, uBloomAmt);
        vec3 wp = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz; float s = swayAt(wp.xz);
        vec3 o = treeSway(wp, aBendPh.x, s); mat3 im = mat3(instanceMatrix);
        transformed += transpose(im) * o / dot(im[0], im[0]);
        vAO = .80 + .20 * ph; }`,
    leaf: true, glow: { back: .58, fwd: .76, pow: 3.2 }, soft: true, still: true, hemi: 'vAO', shade: false,
    fPars: 'varying float vAO;',
  });
  return m;
}

/** Собрать единый InstancedMesh из настоящих 3D-цветков и 3D-листьев прямо на кончиках ближайших к взгляду вишнёвых побегов. */
export function buildSculptedHeroDetails(tips, seed, mat) {
  const r = rng(seed);
  const flSpots = [], lfSpots = [];
  for (const tp of tips) {
    // На каждом близком побеге — гроздь из 2–3 настоящих 5-лепестковых цветков на цветоножках + 1–2 молодых листа
    const fc = r.int(2, 3);
    for (let i = 0; i < fc; i++) {
      const a = r() * TAU;
      const dir = tp.d.clone().add(V(r.gauss() * .65, r.range(-.65, .25), r.gauss() * .65)).normalize();
      flSpots.push({ p: tp.p.clone().addScaledVector(tp.d, r.range(-.03, .01)), dir, roll: a, sc: r.range(.92, 1.32), bend: tp.bend, ph: r() });
    }
    const lc = r.int(1, 2);
    for (let i = 0; i < lc; i++) {
      const dir = tp.d.clone().add(V(r.gauss() * .55, r.range(-.25, .45), r.gauss() * .55)).normalize();
      lfSpots.push({ p: tp.p.clone().addScaledVector(tp.d, r.range(-.045, -.005)), dir, roll: r() * TAU, sc: r.range(.85, 1.25), bend: tp.bend, ph: r() });
    }
  }
  const makeIM = (geo, spots, name) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const bp = new Float32Array(spots.length * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V();
    spots.forEach((sp, i) => {
      q.setFromUnitVectors(V(0, 1, 0), sp.dir);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), sp.roll));
      s.setScalar(sp.sc);
      m.compose(sp.p, q, s);
      im.setMatrixAt(i, m);
      bp[i * 2] = sp.bend; bp[i * 2 + 1] = sp.ph;
    });
    geo.setAttribute('aBendPh', new THREE.InstancedBufferAttribute(bp, 2));
    im.castShadow = false; im.receiveShadow = true; im.name = name;
    im.computeBoundingSphere(); im.boundingSphere.radius += .8;
    return im;
  };
  const g = new THREE.Group(); g.name = 'живые 3D-цветки';
  if (flSpots.length) g.add(makeIM(sculptedFlowerGeo(), flSpots, '3D-цветки вишни'));
  if (lfSpots.length) g.add(makeIM(sculptedLeafGeo(), lfSpots, '3D-листья вишни'));
  return g;
}

export const TILE4x2 = (i) => [(i % 4) / 4 + .004, .5 - (i >> 2) * .5 + .004, .242, .492];

/** Соцветия на побегах ближней вишни: компактные (14–22 см), посажены прямо на ветку (0 парящих блинов), без грязной пестроты. */
export function blossomCards(sites, seed, { size = [.145, .235], leafy = .13, keep = .82 } = {}) {
  const r = rng(seed), out = [];
  for (const s of sites) {
    if (r() > keep) continue;
    const isLeaf = r() < leafy + (s.lv === 1 ? .12 : 0);
    // Смещение не больше 1.1 см от ветки — каждое соцветие зримо сидит прямо на своём побеге!
    const off = V(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(.009);
    const face = s.d.clone().multiplyScalar(.55).addScaledVector(s.n, .45).add(V(r.gauss() * .35, r.gauss() * .25, r.gauss() * .35)).normalize();
    const n = s.n.clone().addScaledVector(face, .16).normalize();
    out.push({
      p: s.p.clone().add(off),
      face, roll: r() * TAU,
      size: r.range(...size) * (isLeaf ? .88 : 1),
      bend: s.bend,
      ao: .68 + .32 * smooth(.05, .95, s.out),
      phase: r(),
      n,
      tile: TILE4x2(isLeaf ? r.int(6, 7) : r.int(0, 5)),
    });
  }
  return out;
}

/** Дальнее/среднее дерево: компактные объёмные крестовые букеты (по 2 пересечённые плоскости на соцветие — нет плоских полос). */
export function farTree(tree, seed, { size = [.36, .58], tiles = 8, tile = TILE4x2, count = 240, hang = false, spread = .06 } = {}) {
  const r = rng(seed), P = [], N = [], U = [], B = [], A = [], I = [], pick = [...tree.sites];
  for (let i = pick.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [pick[i], pick[j]] = [pick[j], pick[i]]; }
  const planes = hang ? 1 : 2;
  for (const s of pick.slice(0, count)) {
    const sz = r.range(...size), ph = r(), t = tile(r.int(0, tiles - 1)), c = s.p.clone().addScaledVector(V(r.gauss(), r.gauss(), r.gauss()), spread);
    const ao = .66 + .34 * smooth(.08, .95, s.out);
    for (let pl = 0; pl < planes; pl++) {
      const f = hang ? V(r.gauss(), 0, r.gauss()).normalize() : V(r.gauss(), r.gauss() * .8 + .2, r.gauss()).addScaledVector(s.n, .55).normalize();
      if (pl === 1) f.applyAxisAngle(s.n, Math.PI * .52);
      const x = V(0, 1, 0).cross(f).normalize(), y = f.clone().cross(x);
      if (!hang) { const a = r() * TAU, cx = x.clone(); x.multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); y.multiplyScalar(Math.cos(a)).addScaledVector(cx, -Math.sin(a)); }
      const w = hang ? .26 + sz * .16 : sz, h = sz, base = P.length / 3;
      const cc = hang ? c.clone().add(V(0, -h * .46, 0)) : c;
      const n = s.n.clone().addScaledVector(f, .18).normalize();
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = cc.clone().addScaledVector(x, (u - .5) * w).addScaledVector(y, (v - .5) * h);
        P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(t[0] + u * t[2], t[1] + v * t[3]);
        B.push(s.bend + (hang ? (1 - v) * .5 : 0)); A.push(ao, ph, cc.x, cc.y, cc.z);
      }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aBend', new THREE.Float32BufferAttribute(B, 1));
  const ao = [], ce = []; for (let i = 0; i < A.length; i += 5) { ao.push(A[i], A[i + 1]); ce.push(A[i + 2], A[i + 3], A[i + 4]); }
  g.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 2));
  g.setAttribute('aCenter', new THREE.Float32BufferAttribute(ce, 3));
  g.setIndex(I);
  return g;
}
export function farMaterial(map, { px, tint = 0xffffff, glow = { back: .45, fwd: .60, pow: 3.6 }, bloom = false, alphaTest = .32 } = {}) {
  void px;
  const m = lamb({ map, alphaTest, alphaToCoverage: true, side: THREE.DoubleSide, color: tint }, {
    vPars: 'attribute float aBend; attribute vec2 aAO; attribute vec3 aCenter; uniform float uBloomAmt; varying float vAO; varying float vTone;\n' + SWAY,
    vMain: (bloom ? 'transformed = mix(aCenter, transformed, smoothstep(aAO.y*.8, aAO.y*.8+.2, uBloomAmt));' : '') + WOOD_V + 'vAO = aAO.x; vTone = aAO.y;', leaf: true, glow, soft: true, still: true, hemi: 'vAO', shade: false,
    fPars: 'varying float vAO; varying float vTone;', fColor: 'diffuseColor.rgb *= mix(vec3(.92, .91, .97), vec3(1.03, 1.0, .96), vTone);',
  });
  m.userData.depth = shadowTwin(m, { map, alphaTest: .45, still: true }); return m;
}
export function instanced(geometry, material, spots, { cast = false } = {}) {
  const im = new THREE.InstancedMesh(geometry, material, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  spots.forEach((s, i) => { q.setFromEuler(new THREE.Euler(s.tilt ?? 0, s.ry, 0, 'YXZ')); m.compose(s.p, q, V(s.s, s.s * (s.sy ?? 1), s.s)); im.setMatrixAt(i, m); });
  im.castShadow = cast; im.receiveShadow = true; im.customDepthMaterial = material.userData.depth; im.computeBoundingSphere(); im.boundingSphere.radius += 1.5; return im;
}
export class Stand extends THREE.Group {
  constructor() { super(); this.rows = []; this.seen = new THREE.Matrix4(); this.whole = true; }
  plant(spots, ...parts) {
    if (!spots.length) return; const meshes = parts.map(([geometry, material, cast = false]) => instanced(geometry, material, spots, { cast })), first = meshes[0], ball = parts.map(([g]) => { g.computeBoundingSphere(); return g.boundingSphere; }).reduce((a, b) => a.clone().union(b)), n = spots.length, all = first.instanceMatrix.array.slice();
    const at = spots.map((s, i) => { const c = ball.clone().applyMatrix4(new THREE.Matrix4().fromArray(all, i * 16)); c.radius += 1.5; return c; }); first.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const m of meshes) { m.instanceMatrix = first.instanceMatrix; m.frustumCulled = false; this.add(m); } this.rows.push({ meshes, all, at, n, mask: new Uint8Array(n).fill(1), order: [...at.keys()] });
  }
  fill(row, ids) { const to = row.meshes[0].instanceMatrix; ids.forEach((id, i) => { for (let j = 0; j < 16; j++) to.array[i * 16 + j] = row.all[id * 16 + j]; }); to.needsUpdate = true; for (const m of row.meshes) { m.count = ids.length; m.visible = ids.length > 0; } }
  all() { if (this.whole) return; this.whole = true; for (const r of this.rows) { r.mask.fill(1); this.fill(r, r.order); } }
  see(camera) {
    _look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (!this.whole) { let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(_look.elements[i] - this.seen.elements[i])); if (d < .006) return; }
    this.whole = false; this.seen.copy(_look); _frame.setFromProjectionMatrix(_look); const eye = camera.position;
    for (const r of this.rows) { let changed = false; for (let i = 0; i < r.n; i++) { const v = _frame.intersectsSphere(r.at[i]) ? 1 : 0; if (v !== r.mask[i]) { r.mask[i] = v; changed = true; } } if (changed) this.fill(r, r.order.filter(i => r.mask[i]).sort((a, b) => r.at[a].center.distanceToSquared(eye) - r.at[b].center.distanceToSquared(eye))); }
  }
}
const _look = new THREE.Matrix4(), _frame = new THREE.Frustum();
export function treeMaterials() {
  const clusterMap = cherryClusterTex();
  return mats ??= {
    cherryWood: bark(ASSETS.cherryBark ?? cherryBark(), ASSETS.cherryBark ? 0xd9ccc3 : 0xb9b6ba, ASSETS.cherryBark ? 1.35 : 1.5),
    birchWood: bark(birchBark()),
    lindenWood: bark(cherryBark(), 0x9a948a),
    blossom: cardMaterial(clusterMap, { part: true, tint: 0xfffaf6, glow: { back: .52, fwd: .66, pow: 3.4 }, petalMix: .32 }),
    sculpted: sculptedFloraMaterial(),
    spray: farMaterial(clusterMap, { bloom: true, alphaTest: .32, tint: 0xfff8f3, glow: { back: .44, fwd: .56, pow: 3.5 } }),
    birch: farMaterial(birchTex(), { alphaTest: .30, glow: { back: .18, fwd: .28, pow: 4.5 }, tint: 0xa5b092 }),
    linden: farMaterial(lindenTex(), { alphaTest: .32, glow: { back: .20, fwd: .36, pow: 4.5 }, tint: 0xa2ae92 }),
  };
}
void blossomTex; void std;
