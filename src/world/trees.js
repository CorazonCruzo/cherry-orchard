// Рост деревьев. Вишня ветвится от короткого наклонного ствола, цветёт «рукавами» вдоль тонких побегов;
// берёза держит повислые плети, липа — высокий многоярусный шатёр.
import * as THREE from 'three';
import { rng, V, merge, tube, clamp, lerp, TAU, smooth } from '../core/util.js';
import { enliven, shadowTwin, lamb } from '../render/shading.js';
import { cherryBark, birchBark } from './textures.js';
import { blossomTex, sprayTex, birchTex, lindenTex } from './flora-textures.js';
import { ASSETS } from './assets.js';

// Качание: ствол стоит, концы ветвей ходят за порывом. Одна формула для древесины и для цветов на ней.
// Карта теней хранит деревья в покое (STILL): ей не нужно перерисовываться за каждым порывом, а тень на лепестке всё равно идёт вместе с ним.
const SWAY = /* glsl */`
vec3 gSway = vec3(0.);
// s — порыв в этой точке; кто уже посчитал его, передаёт готовым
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

/** Скелет дерева. Для геройских вишен (hero:true) — скульптурный корявый ствол, корневые лапы, плавные сплайн-сучья и наплывы коры. */
export function grow(o) {
  const r = rng(o.seed), tubes = [], sites = [], up = V(0, 1, 0), L = o.levels, reach = o.reach ? V(...o.reach) : null, hero = !!o.hero;
  const total = o.height;
  const branch = (p, dir, rad, len, lv, bend0) => {
    const c = L[lv], n = Math.max(3, Math.round(len / c.step)), pts = [p.clone()], dirs = [dir.clone()]; let d = dir.clone(), q = p.clone(), curl = V(r.gauss(), r.gauss() * .4, r.gauss()).multiplyScalar(c.wob);
    const twistSign = r.sign(), arch = hero && lv === 1 ? r.range(.08, .18) : 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (i % (hero ? 2 : 3) === 0) curl = V(r.gauss(), r.gauss() * .42, r.gauss()).multiplyScalar(c.wob);
      d.add(curl).addScaledVector(up, c.up * (1 - t * (c.sag ?? 0) * 2) - arch * t * t);
      if (hero && lv === 0) { d.x += Math.sin(t * 4.5 + o.seed) * .045 * twistSign; d.z += Math.cos(t * 3.8 + o.seed) * .045; }
      if (reach && lv === 1) d.addScaledVector(reach, .055);
      d.normalize(); q = q.clone().addScaledVector(d, len / n);
      if (q.y < (o.floor ?? .7) && lv > 0) d.y = Math.abs(d.y) * .6 + .1;
      pts.push(q); dirs.push(d.clone());
    }
    const end = rad * (c.taper ?? .45);
    const R = t => {
      const base = lerp(rad, end, Math.pow(t, .82));
      if (lv === 0) return base * (1 + (hero ? .68 : .55) * Math.pow(1 - t, hero ? 4.2 : 7) + (hero ? .08 * Math.sin(t * 9.5 + o.seed) : 0));
      if (hero && lv === 1) return base * (1 + .24 * Math.pow(1 - t, 5)); // естественный наплыв развилки сука
      return base;
    };
    const bendAt = t => bend0 + (c.bend ?? .2) * t * t * (len / 1.2);
    const smoothSteps = hero ? (lv === 0 ? n * 2 : lv === 1 ? Math.round(n * 1.5) : 0) : 0;
    const roughFn = lv < 2 ? (i, j, _len) => {
      if (!hero) return 1 + (lv ? .09 : .17) * Math.sin(j * 2.4 + i * .9) * Math.sin(i * 1.7 + j);
      const a = j / c.sides * TAU, m = Math.max(1, (smoothSteps || n)), t = i / m;
      const flute = lv === 0 ? .26 * Math.pow(1 - t, 3.2) * Math.cos(a * 5 + Math.sin(a * 2) * .7 + o.seed) : 0;
      const burl = (lv === 0 ? .095 : .065) * Math.sin(a * 3 + t * 8.5 + o.seed) * Math.sin(t * 14 + j * .7);
      return 1 + flute + burl;
    } : null;
    const g = tube(pts, R, c.sides, { steps: smoothSteps, uvScale: [Math.max(1, Math.round(rad * TAU / .26)), 1.4], caps: false, rough: roughFn });
    const cnt = g.attributes.position.count, B = new Float32Array(cnt), S = c.sides + 1, rows = Math.max(1, (cnt / S | 0) - 1);
    for (let i = 0; i < cnt; i++) B[i] = bendAt(Math.min(1, (i / S | 0) / rows));
    g.setAttribute('aBend', new THREE.BufferAttribute(B, 1)); (tubes[lv] ??= []).push(g);
    const at = t => { const f = t * n, i = Math.min(n - 1, f | 0); return [pts[i].clone().lerp(pts[i + 1], f - i), dirs[Math.min(n, i + 1)]]; };
    if (c.bloom) { const k = Math.round(len * c.bloom); for (let i = 0; i < k; i++) { const t = lerp(c.bloomFrom ?? 0, 1, (i + r()) / k), [a, b] = at(t); sites.push({ p: a, d: b, bend: bendAt(t), lv, t }); } }
    if (lv + 1 < L.length) {
      const k = L[lv + 1], m = c.kids(len, r); let az = r() * TAU;
      for (let i = 0; i < m; i++) { const t = clamp(lerp(c.from, 1, (i + r.range(.2, .8)) / m)), [a, b] = at(t); az += 2.4 + r.range(-.5, .5); const side = V(1, 0, 0).cross(b); if (side.lengthSq() < .01) side.set(0, 0, 1); side.normalize().applyAxisAngle(b, az); const an = r.range(...c.angle), nd = b.clone().multiplyScalar(Math.cos(an)).addScaledVector(side, Math.sin(an)); if (lv >= 1) nd.y = nd.y * .8 + .12; nd.normalize(); branch(a, nd, Math.max(.0022, R(t) * r.range(.54, .74)), k.len(r) * (lv === 0 ? 1 - (c.narrow ?? 0) * t * t : 1.12 - .5 * t), lv + 1, bendAt(t)); }
    }
  };
  branch(V(), V(...(o.lean ?? [0, 1, 0])).normalize(), o.radius, L[0].len(r), 0, 0);
  // Скульптурные корневые лапы у основания старых вишен: вросли в траву и землю
  if (hero) {
    const roots = 5;
    for (let k = 0; k < roots; k++) {
      const a = k / roots * TAU + r.range(-.28, .28), reachR = o.radius * r.range(4.2, 6.2), startY = r.range(.20, .34);
      const ca = Math.cos(a), sa = Math.sin(a), sw = r.range(-.18, .18);
      const rp = [
        V(ca * o.radius * .55, startY, sa * o.radius * .55),
        V(ca * reachR * .38 - sa * sw * .3, startY * .48, sa * reachR * .38 + ca * sw * .3),
        V(ca * reachR * .74 - sa * sw, .04, sa * reachR * .74 + ca * sw),
        V(ca * reachR, -.14, sa * reachR),
      ];
      const rg = tube(rp, t => o.radius * (.44 * Math.pow(1 - t, .85) + .06), 8, { steps: 10, uvScale: [1, 1.4], caps: false });
      rg.setAttribute('aBend', new THREE.BufferAttribute(new Float32Array(rg.attributes.position.count), 1));
      (tubes[0] ??= []).push(rg);
    }
  }
  // Середина кроны для «объёмных» нормалей
  const c = V(); sites.forEach(s => c.add(s.p)); c.multiplyScalar(1 / Math.max(1, sites.length)); const ext = V(); sites.forEach(s => ext.max(V(Math.abs(s.p.x - c.x), Math.abs(s.p.y - c.y), Math.abs(s.p.z - c.z))));
  for (const s of sites) { const q = s.p.clone().sub(c).divide(ext); s.out = clamp(q.length()); s.n = q.clone().multiply(V(1, 1.1, 1)).add(V(0, .22, 0)).normalize(); }
  /** Древесина до заданного порядка ветвей: издалека прутики всё равно спрятаны в цвету. */
  const wood = (upTo = 9) => merge(tubes.slice(0, upTo), { aBend: 1 });
  return { wood, sites, center: c, extent: ext, height: total };
}

/** Старая садовая вишня: корявый атласный ствол с корневыми лапами, раскидистые сучья, поникающие цветущие ветки. */
export const cherrySpec = (seed, { scale = 1, lean = [.18, 1, .05], reach = null, dense = 1, lod = 0, hero = false } = {}) => ({
  seed, lean, reach, hero, radius: (hero ? .132 : .098) * scale, height: 4.4 * scale, floor: 1.0,
  levels: [
    { len: r => r.range(1.18, 1.48) * scale, step: hero ? .14 : .15, wob: hero ? .135 : .115, up: .05, sides: hero ? 14 : lod ? 6 : 10, taper: .70, from: .68, kids: (l, r) => hero ? 5 : r.int(4, 5), angle: [.48, 1.02], bend: .02 },
    { len: r => r.range(1.85, 2.55) * scale, step: hero ? .19 : .21, wob: hero ? .105 : .085, up: .062, sag: .78, sides: hero ? 9 : lod ? 4 : 6, taper: .34, from: .18, kids: (l, r) => Math.round(l * (lod ? 2.6 : 3.4)), angle: [.48, 1.04], bend: .15, bloom: lod ? 0 : 6 * dense, bloomFrom: .48 },
    { len: r => r.range(.85, 1.38) * scale, step: hero ? .17 : .17, wob: .105, up: .042, sag: .98, sides: hero ? 5 : lod ? 3 : 4, taper: .30, from: .16, kids: (l, r) => Math.round(l * (lod ? 3.4 : 5.4)), angle: [.44, 1.05], bend: .22, bloom: (lod ? 6 : 14) * dense, bloomFrom: .20 },
    { len: r => r.range(.28, .58) * scale, step: .17, wob: .15, up: .02, sag: 1.25, sides: 3, taper: .18, from: .3, kids: () => 0, angle: [.4, .9], bend: .28, bloom: (lod ? 5 : 24) * dense, bloomFrom: .02 },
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
      mat3 im = mat3(instanceMatrix); o = transpose(im) * o / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));   // деревья вытянуты по высоте: у каждой оси свой масштаб
    #endif
    transformed += o; }`;
const bark = (set, color = 0xffffff, nScale = 1.4) => { const m = enliven(new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, normalScale: new THREE.Vector2(nScale, nScale), ...(set.roughnessMap ? { roughnessMap: set.roughnessMap, roughness: 1.0 } : { roughness: .90 }), color }), { vPars: 'attribute float aBend;\n' + SWAY, vMain: WOOD_V, soft: true, still: true }); m.userData.depth = shadowTwin(m, { still: true }); return m; };
let mats = null;
// Мипы теперь сами сохраняют площадь покрытия (flora-textures.js), поэтому искусственная dFdx/dFdy-подкрутка не нужна и не кипит на 2×2 квадах.
const LOD_ALPHA = () => '';

/** Живая карточка ближних крон: InstancedMesh из одной слегка выгнутой пластинки. */
export function cardMaterial(map, { px = '2048., 1024.', glow = { back: .80, fwd: 1.0, pow: 4 }, tint = 0xffffff, bloom = true, dew = null, part = false } = {}) {
  const vPars = SWAY + /* glsl */`
    attribute vec4 aSite; attribute vec3 aN; attribute vec4 aTile; uniform float uBloomAmt; varying float vAO; varying float vTone;`;
  const vMain = /* glsl */`
    { float ph = aSite.z, amt = ${bloom ? 'smoothstep(ph*.8, ph*.8 + .2, uBloomAmt)' : '1.'}; transformed *= amt;
      vec3 wp = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz; float s = swayAt(wp.xz);${part ? ' transformed *= smoothstep(.30, .95, distance(wp, cameraPosition));   // ветка расступается перед лицом: на перелёте экран не заслоняет белым' : ''}
      #ifndef STILL
        float fl = uWind.z*(.10 + .22*s)*sin(uTime*(5.+ph*4.) + ph*40. + position.x*9.); transformed.z += fl * position.y; transformed.x += fl*.5*position.y;
      #endif

      vec3 o = treeSway(wp, aSite.x, s); mat3 im = mat3(instanceMatrix); transformed += transpose(im) * o / dot(im[0], im[0]);
      vAO = aSite.y; vTone = ph; }`;
  const m = lamb({ map, alphaTest: .30, alphaToCoverage: true, side: THREE.DoubleSide, color: tint }, {
    vPars: vPars + '\n', vNormal: 'objectNormal = transpose(mat3(instanceMatrix)) * aN;', vMain, vUv: 'aTile.xy + uv*aTile.zw', leaf: true, glow, soft: true, still: true, hemi: 'vAO', shade: false, dew,
    fPars: 'varying float vAO; varying float vTone; uniform vec3 uFoliage;', fColor: LOD_ALPHA(px) + 'diffuseColor.rgb *= mix(vec3(.93,.92,.96), vec3(1.03,1.,.965), vTone);',
  });
  m.userData.depth = shadowTwin(m, { map, alphaTest: .4, still: true });
  return m;
}
export function cards(list, material, { cast = true, bowl = true } = {}) {
  // Срезанный восьмиугольник (cut=0.32): убирает пустые углы при 0.00% потери непрозрачных лепестков атласа.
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
export const TILE4x2 = (i) => [(i % 4) / 4 + .002, .5 - (i >> 2) * .5 + .002, .246, .496];

/** Соцветия на побегах ближней вишни: куполообразные мягкие нормали (без «шахматного» контраста карточек) и тёплый просвет. */
export function blossomCards(sites, seed, { size = [.24, .37], leafy = .11, keep = .80 } = {}) {
  const r = rng(seed), out = [];
  for (const s of sites) {
    if (r() > keep) continue; const isLeaf = r() < leafy + (s.lv === 1 ? .1 : 0), off = V(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(.042), face = V(r.gauss(), r.gauss() * .8 + .25, r.gauss()).normalize();
    face.addScaledVector(s.n, .72).normalize();
    // Единая мягкая макро-нормаль кроны (86% сферы кроны + 14% локальный наклон) убирает резкую пестроту и рябь соцветий
    const n = s.n.clone().addScaledVector(face, .14).addScaledVector(V(r.gauss(), r.gauss(), r.gauss()), .08).normalize();
    out.push({ p: s.p.clone().add(off), face, roll: r() * TAU, size: r.range(...size) * (isLeaf ? .84 : 1), bend: s.bend, ao: .72 + .28 * smooth(.05, .95, s.out), phase: r(), n, tile: TILE4x2(isLeaf ? r.int(6, 7) : r.int(0, 5)) });
  }
  return out;
}

/** Дальнее дерево: одна слитая геометрия, дальше её размножает InstancedMesh. */
export function farTree(tree, seed, { size = [.5, .8], tiles = 8, tile = TILE4x2, count = 520, hang = false, spread = .1 } = {}) {
  const r = rng(seed), P = [], N = [], U = [], B = [], A = [], I = [], pick = [...tree.sites]; for (let i = pick.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [pick[i], pick[j]] = [pick[j], pick[i]]; }
  for (const s of pick.slice(0, count)) {
    const sz = r.range(...size), f = hang ? V(r.gauss(), 0, r.gauss()).normalize() : V(r.gauss(), r.gauss() * .8 + .2, r.gauss()).addScaledVector(s.n, .6).normalize(), x = V(0, 1, 0).cross(f).normalize(), y = f.clone().cross(x);
    if (!hang) { const a = r() * TAU, cx = x.clone(); x.multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); y.multiplyScalar(Math.cos(a)).addScaledVector(cx, -Math.sin(a)); }
    const w = hang ? .26 + sz * .16 : sz, h = sz, t = tile(r.int(0, tiles - 1)), base = P.length / 3, c = s.p.clone().addScaledVector(V(r.gauss(), r.gauss(), r.gauss()), spread); if (hang) c.y -= h * .46;
    const ph = r(), n = s.n.clone().addScaledVector(f, .16).normalize(), ao = .64 + .36 * smooth(.08, .95, s.out);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = c.clone().addScaledVector(x, (u - .5) * w).addScaledVector(y, (v - .5) * h); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(t[0] + u * t[2], t[1] + v * t[3]); B.push(s.bend + (hang ? (1 - v) * .5 : 0)); A.push(ao, ph, c.x, c.y, c.z); }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aBend', new THREE.Float32BufferAttribute(B, 1));
  const ao = [], ce = []; for (let i = 0; i < A.length; i += 5) { ao.push(A[i], A[i + 1]); ce.push(A[i + 2], A[i + 3], A[i + 4]); } g.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 2)); g.setAttribute('aCenter', new THREE.Float32BufferAttribute(ce, 3)); g.setIndex(I); return g;
}
export function farMaterial(map, { px, tint = 0xffffff, glow = { back: .5, fwd: .7, pow: 4 }, bloom = false, alphaTest = .34 } = {}) {
  const m = lamb({ map, alphaTest, alphaToCoverage: true, side: THREE.DoubleSide, color: tint }, {
    vPars: 'attribute float aBend; attribute vec2 aAO; attribute vec3 aCenter; uniform float uBloomAmt; varying float vAO; varying float vTone;\n' + SWAY,
    vMain: (bloom ? 'transformed = mix(aCenter, transformed, smoothstep(aAO.y*.8, aAO.y*.8+.2, uBloomAmt));' : '') + WOOD_V + 'vAO = aAO.x; vTone = aAO.y;', leaf: true, glow, soft: true, still: true, hemi: 'vAO', shade: false,
    fPars: 'varying float vAO; varying float vTone;', fColor: LOD_ALPHA(px) + 'diffuseColor.rgb *= .88 + .2*vTone;',
  });
  m.userData.depth = shadowTwin(m, { map, alphaTest: .45, still: true }); return m;
}
export function instanced(geometry, material, spots, { cast = false } = {}) {
  const im = new THREE.InstancedMesh(geometry, material, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  spots.forEach((s, i) => { q.setFromEuler(new THREE.Euler(s.tilt ?? 0, s.ry, 0, 'YXZ')); m.compose(s.p, q, V(s.s, s.s * (s.sy ?? 1), s.s)); im.setMatrixAt(i, m); });
  im.castShadow = cast; im.receiveShadow = true; im.customDepthMaterial = material.userData.depth; im.computeBoundingSphere(); im.boundingSphere.radius += 1.5; return im;
}
/**
 * Посадка, где в видеокарту идут только деревья из кадра. Вызовов столько же, сколько пород, — а рисуются лишь видимые, ближние первыми.
 * Список перекладывается, только когда дерево вошло в кадр или вышло из него; для снимков отражений сад показывается весь.
 */
export class Stand extends THREE.Group {
  constructor() { super(); this.rows = []; this.seen = new THREE.Matrix4(); this.whole = true; }
  plant(spots, ...parts) {
    if (!spots.length) return; const meshes = parts.map(([geometry, material, cast = false]) => instanced(geometry, material, spots, { cast })), first = meshes[0], ball = parts.map(([g]) => { g.computeBoundingSphere(); return g.boundingSphere; }).reduce((a, b) => a.clone().union(b)), n = spots.length, all = first.instanceMatrix.array.slice();
    const at = spots.map((s, i) => { const c = ball.clone().applyMatrix4(new THREE.Matrix4().fromArray(all, i * 16)); c.radius += 1.5; return c; }); first.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const m of meshes) { m.instanceMatrix = first.instanceMatrix; m.frustumCulled = false; this.add(m); } this.rows.push({ meshes, all, at, n, mask: new Uint8Array(n).fill(1), order: [...at.keys()] });
  }
  fill(row, ids) { const to = row.meshes[0].instanceMatrix; ids.forEach((id, i) => { for (let j = 0; j < 16; j++) to.array[i * 16 + j] = row.all[id * 16 + j]; }); to.needsUpdate = true; for (const m of row.meshes) { m.count = ids.length; m.visible = ids.length > 0; } }
  /** Весь сад: для зеркал и отражений в латуни. */
  all() { if (this.whole) return; this.whole = true; for (const r of this.rows) { r.mask.fill(1); this.fill(r, r.order); } }
  see(camera) {
    _look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (!this.whole) { let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(_look.elements[i] - this.seen.elements[i])); if (d < .006) return; }
    this.whole = false; this.seen.copy(_look); _frame.setFromProjectionMatrix(_look); const eye = camera.position;
    for (const r of this.rows) { let changed = false; for (let i = 0; i < r.n; i++) { const v = _frame.intersectsSphere(r.at[i]) ? 1 : 0; if (v !== r.mask[i]) { r.mask[i] = v; changed = true; } } if (changed) this.fill(r, r.order.filter(i => r.mask[i]).sort((a, b) => r.at[a].center.distanceToSquared(eye) - r.at[b].center.distanceToSquared(eye))); }
  }
}
const _look = new THREE.Matrix4(), _frame = new THREE.Frustum();
export function treeMaterials() {
  return mats ??= {
    cherryWood: bark(ASSETS.cherryBark ?? cherryBark(), ASSETS.cherryBark ? 0xdfd4cc : 0xb9b6ba, ASSETS.cherryBark ? 1.25 : 1.5),
    birchWood: bark(birchBark()),
    lindenWood: bark(cherryBark(), 0x9a948a),
    blossom: cardMaterial(blossomTex(), { part: true, tint: 0xfff8f4, glow: { back: .44, fwd: .58, pow: 3.4 } }),
    spray: farMaterial(sprayTex(), { px: '2048., 1024.', bloom: true, alphaTest: .30, tint: 0xfdf5f0, glow: { back: .38, fwd: .52, pow: 3.4 } }),
    birch: farMaterial(birchTex(), { px: '1024., 1024.', alphaTest: .30, glow: { back: .18, fwd: .28, pow: 4.5 }, tint: 0xa5b092 }),
    linden: farMaterial(lindenTex(), { px: '2048., 512.', alphaTest: .32, glow: { back: .20, fwd: .36, pow: 4.5 }, tint: 0xa2ae92 }),
  };
}
