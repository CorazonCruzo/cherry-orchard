// Земля сада: рельеф, дорожка, луг, опавшие лепестки, дальние холмы, лес, река и сельская церковь.
import { welded } from '../core/fuse.js';
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, tube, sheet, mesh, clamp, lerp, smooth, fbm2, noise2, TAU } from '../core/util.js';
import { groundY, pathX, pathHalf, HOUSE } from './layout.js';
import { std, lamb } from '../render/shading.js';
import { gravel, turf, dataTex } from './textures.js';
import { litterTex, meadowTex, petalTex, forestEdge } from './flora-textures.js';
import { cards, cardMaterial, TILE4x2 } from './trees.js';

const REG = { x: -26, z: -46, w: 52, h: 58 };           // область маски на плане
const inHouse = (x, z, m = 0) => (x > HOUSE.x0 - .15 - m && x < HOUSE.x1 + .15 + m && z > HOUSE.front - .1 - m) || (Math.abs(x) < 7.6 + m && z > HOUSE.wall - m);
const onSteps = (x, z, m = 0) => x > HOUSE.steps.x0 - .1 - m && x < HOUSE.steps.x1 + .1 + m && z > HOUSE.front - HOUSE.steps.n * HOUSE.steps.run - .1 - m && z < HOUSE.front + .2;
/** −: на дорожке, +: в траве (метры до кромки). */
export const pathEdge = (x, z) => z > -3 && z < 0 ? Math.max(Math.abs(x - 3.5) - 1.15, 0) - (z > -3.4 ? 0 : 0) : Math.abs(x - pathX(z)) - pathHalf(z) + (fbm2(x * 1.7, z * 1.7, 3) - .5) * .55;

function maskTexture(trees) {
  const n = 512, d = new Uint8Array(n * n * 4), shade = new Float32Array(n * n), fall = new Float32Array(n * n);
  for (const t of trees) { const R = 2.7 * t.s, x0 = ((t.p.x - REG.x) / REG.w * n) | 0, y0 = ((t.p.z - REG.z) / REG.h * n) | 0, k = Math.ceil(R * 1.5 / REG.w * n); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const q = Math.hypot(i / n * REG.w, j / n * REG.h) / R, o = Y * n + X; shade[o] = Math.max(shade[o], smooth(1.35, .2, q)); fall[o] += Math.exp(-q * q * 1.3); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = REG.x + (i + .5) / n * REG.w, z = REG.z + (j + .5) / n * REG.h, o = (j * n + i) * 4; d[o] = smooth(.16, -.14, pathEdge(x, z)) * 255; d[o + 1] = shade[o / 4] * 255; d[o + 2] = clamp(fall[o / 4] * .8) * 255; const wall = Math.max(smooth(.9, 0, Math.max(HOUSE.front - z, HOUSE.x0 - x, x - HOUSE.x1)), inHouse(x, z) ? 1 : 0); d[o + 3] = wall * 255; }
  return dataTex(d, n, n, { wrap: false });
}

export function buildGround(trees) {
  const group = new THREE.Group(); group.name = 'земля'; const mask = maskTexture(trees), rg = V(REG.x, REG.z, 0);
  const g = sheet(128, 144, (u, v) => { const a = u * 2 - 1, x = Math.sign(a) * (Math.abs(a) * 9 + Math.pow(Math.abs(a), 3.2) * 100), b = v, z = 24 - (b < .32 ? b / .32 * 26 : 26 + (b - .32) / .68 * 12 + Math.pow((b - .32) / .68, 3) * 110); return V(x, groundY(x, z), z); }, { up: true });
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); g.computeVertexNormals();
  const gr = gravel(), tf = turf(), lt = litterTex();
  const mat = std({ map: tf.map, normalMap: gr.normalMap, normalScale: new THREE.Vector2(.9, .9), roughness: .96, envMapIntensity: .85 }, {
    uniforms: { tMask: { value: mask }, tGravel: { value: gr.map }, tLitter: { value: lt }, uReg: { value: new THREE.Vector4(REG.x, REG.z, REG.w, REG.h) } }, taps: [4, 7], dew: '.62*(1. - .75*gPath)*(1. - smoothstep(6., 30., length(vWPos - cameraPosition)))',
    fPars: `uniform sampler2D tMask, tGravel, tLitter; uniform vec4 uReg; uniform float uBloomAmt; float gPath; float gShade;
      float gh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }`,
    fColor: /* glsl */`
      { vec2 w = vWPos.xz, m = (w - uReg.xy)/uReg.zw; vec4 k = texture2D(tMask, m); vec2 e = smoothstep(vec2(0.), vec2(.03), m)*(1. - smoothstep(vec2(.97), vec2(1.), m)); k *= e.x*e.y;
        vec3 grass = texture2D(map, w*.62).rgb*.62 + texture2D(map, w*.071).rgb*.42; float big = gn(w*.06), mid = gn(w*.31);
        grass *= mix(vec3(.80,.92,.70), vec3(1.42,1.22,.78), big*.65 + mid*.35);
        vec3 grav = texture2D(tGravel, w*.55).rgb*(.80 + .34*gn(w*1.3)); float stone = texture2D(tGravel, w*.55).a;
        gPath = smoothstep(.32, .68, k.r + (stone - .5)*.42 + (mid - .5)*.25); vec3 soil = grav*vec3(.62,.56,.50);
        vec3 c = mix(grass, soil, smoothstep(.05,.45,k.r)*.8); c = mix(c, grav, gPath); c = mix(c, soil*.8, k.a*.75);
        vec4 l1 = texture2D(tLitter, w*.72), l2 = texture2D(tLitter, w.yx*1.13 + .37); float dens = (k.b*.95 + .06)*uBloomAmt;
        float la = max(l1.a*step(gn(w*5.), dens*1.5), l2.a*step(gn(w*4. + 9.), dens*1.2)); c = mix(c, mix(l1.rgb, l2.rgb, .5)*.95, la*.92*(1. - smoothstep(14., 36., length(vWPos - cameraPosition))));
        c = mix(c, vec3(.80,.79,.77), k.b*.16*uBloomAmt); gShade = k.g; diffuseColor.rgb = c; }`,
    fNormal: 'normal = normalize(mix(normalize(vNormal), normal, .25 + .75*gPath));',
    fEnd: '{ float far = smoothstep(10., 22., length(vWPos.xz - vec2(0., -4.))); outgoingLight *= 1. - gShade*mix(.22, .62, far); }',
  });
  for (const t of [gr.normalMap]) t.repeat.set(.55, .55);
  group.add(mesh(g, mat, { cast: false, name: 'рельеф' }));
  group.add(buildHorizon());
  return group;
}

// ── Трава ───────────────────────────────────────────────────────────────────
/** Пучок в двух подробностях: near — травинка изогнута (три треугольника), far — одна чуть более широкая грань. Обе лежат в общих буферах, делянка выбирает свою. */
function tuft(r, blades, h, w, spread, bent = true) {
  const P = [], N = [], T = [], I = [], F = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, bx = Math.cos(a) * d, bz = Math.sin(a) * d, dir = r() * TAU, dx = Math.cos(dir), dz = Math.sin(dir), H = h * r.range(.55, 1.15), L = H * r.range(.15, .75), W = w * r.range(.7, 1.2), base = P.length / 3, S = 2;
    { const o = P.length / 3, k = W * .62, n = V(dx * -.5, .75, dz * -.5).normalize(), y = H * .88, x = bx + dx * L, z = bz + dz * L; P.push(bx - dz * k, 0, bz + dx * k, bx + dz * k, 0, bz - dx * k, x, y, z); N.push(n.x - dz * .35, n.y, n.z + dx * .35, n.x + dz * .35, n.y, n.z - dx * .35, n.x, n.y, n.z); T.push(0, b / blades, 0, b / blades, 1, b / blades); F.push(o, o + 1, o + 2); }
    if (bent) for (let i = 0, base = P.length / 3; i <= S; i++) { const t = i / S, x = bx + dx * L * t * t, z = bz + dz * L * t * t, y = H * t * (1 - .12 * t), k = W * (1 - t * t) * .5; const n = V(dx * -.5, .75, dz * -.5).normalize(); if (i < S) { P.push(x - dz * k, y, z + dx * k, x + dz * k, y, z - dx * k); N.push(n.x - dz * .35, n.y, n.z + dx * .35, n.x + dz * .35, n.y, n.z - dx * .35); T.push(t, b / blades, t, b / blades); } else { P.push(x, y, z); N.push(n.x, n.y, n.z); T.push(1, b / blades); } if (i < S - 1) { const o = base + i * 2; I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } else if (i === S - 1) { const o = base + i * 2; I.push(o, o + 1, o + 2); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex([...I, ...F]); g.userData = { near: [0, I.length], far: [I.length, F.length] }; return g;
}
function grassMaterial() {
  return lamb({ color: 0xffffff, side: THREE.DoubleSide }, {
    vPars: 'attribute vec4 aG; varying vec3 vG; varying float vTip;',
    vMain: /* glsl */`
      { vec3 ip = instanceMatrix[3].xyz; float t = uv.x, s = swayAt(ip.xz), th = uWind.z; float ph = aG.w*6.28;
        float push = s*1.05 + th*.16*sin(uTime*3.1 + ph + ip.x*2.) + aG.z*.2; vec3 o = vec3(uWind.x, 0., uWind.y)*push*t*t*.62 + vec3(sin(uTime*4.3 + ph), 0., cos(uTime*3.7 + ph*2.))*.05*th*t*t;
        o.y -= push*push*t*t*.20; mat3 im = mat3(instanceMatrix); transformed += transpose(im)*o*length(im[1])/vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
        vTip = t; vG = vec3(aG.x, uv.y, s); }`,
    leaf: true, glow: { back: .42, fwd: .95, pow: 4 }, soft: true, hemi: '(.22 + .78*vTip)', shade: true, dew: '(.12 + .88*vTip*vTip)', dewUV: 'vec2(vTip*17., vG.y*61. + vG.x*37.)',
    fPars: 'varying vec3 vG; varying float vTip;',
    fColor: /* glsl */`{ vec3 a = mix(vec3(.030,.052,.012), vec3(.050,.066,.016), vG.y), b = mix(vec3(.135,.215,.040), vec3(.300,.290,.090), vG.x); b = mix(b, vec3(.46,.40,.20), step(.86, vG.y)*step(.45, vG.x)*.7); diffuseColor.rgb = mix(a, b, smoothstep(0., .95, vTip))*(.82 + .4*vG.y) ; }`,
  });
}
/** quality 0…1 — доля густоты. Возвращает группу с .setDensity(k). */
export function buildGrass(treesNear) {
  let r = rng(77); const group = new THREE.Group(), mat = grassMaterial(); group.name = 'трава';
  // Трава разбита на делянки: то, что за спиной у зрителя, не рисуется вовсе.
  const scatter = (count, x0, x1, z0, z1, geo, hs, cell) => {
    const plots = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0); let n = 0;
    for (let g = 0; n < count && g < count * 6; g++) {
      const x = r.range(x0, x1), z = lerp(z1, z0, Math.pow(r(), 1.25)); if (inHouse(x, z, .02) || onSteps(x, z)) continue; const e = pathEdge(x, z); if (e < r.range(-.12, .12) ) continue;
      const meadow = fbm2(x * .35 + 7, z * .35, 3), tall = smooth(.0, 1.6, e) * (.45 + 1.1 * smooth(.35, .7, meadow)), k = r.range(...hs) * (.42 + .72 * tall);
      q.setFromAxisAngle(up, r() * TAU); m.compose(V(x, groundY(x, z) - .015, z), q, V(.85 + .3 * r(), k, .85 + .3 * r())); const key = `${Math.floor(x / cell)}_${Math.floor(z / cell)}`; if (!plots.has(key)) plots.set(key, { m: [], a: [] }); const P = plots.get(key); P.m.push(...m.elements); P.a.push(clamp(meadow * 1.3 - .25 + r.range(-.25, .25)), r(), r(), r()); n++;
    }
    for (const P of plots.values()) { const g = new THREE.BufferGeometry(); g.setIndex(geo.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(P.a), 4)); const im = new THREE.InstancedMesh(g, mat, P.m.length / 16); im.instanceMatrix.array.set(P.m); im.userData.full = im.count; im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += .5; im.name = 'делянка'; im.matrixAutoUpdate = false; g.setDrawRange(...geo.userData.far); im.userData.lod = geo.userData.near[1] ? geo.userData : null; group.add(im); }
  };
  scatter(14000, -9.5, 9.5, -12, 1, tuft(r, 9, .27, .0092, .105), [.75, 1.25], 5.6);
  scatter(11500, -20, 20, -27, -9, tuft(r, 9, .34, .0165, .19, false), [.8, 1.35], 13);
  scatter(7000, -34, 34, -58, -24, tuft(r, 8, .46, .036, .40, false), [.8, 1.5], 22);
  // Сныть, поповник, одуванчики — на своих прежних местах, сколько бы травы вокруг ни росло
  r = rng(2869128402);
  const M = meadowTex(), cm = cardMaterial(M, { px: '1024., 256.', bloom: false, glow: { back: .5, fwd: .6, pow: 4 } }), heads = [], stems = [];
  const plant = (x, z, h, kind, size) => { const y = groundY(x, z), lean = V(r.gauss() * .1, 1, r.gauss() * .1).normalize(), top = V(x, y, z).addScaledVector(lean, h); heads.push({ p: top, face: lean.clone().add(V(r.gauss() * .25, 0, r.gauss() * .25 + .1)).normalize(), roll: r() * TAU, size, bend: h * .75, ao: .95, phase: r(), n: V(0, 1, 0), tile: [kind / 4 + .003, .004, .244, .992] }); stems.push([V(x, y - .02, z), top, h]); };
  for (let c = 0; c < 46; c++) { const x0 = r.range(-15, 14), z0 = r.range(-22, -3.2), kind = r.pick([0, 0, 0, 2, 1]), n = r.int(3, 11); for (let i = 0; i < n; i++) { const x = x0 + r.gauss() * .9, z = z0 + r.gauss() * .9; if (inHouse(x, z, .2) || onSteps(x, z, .2) || pathEdge(x, z) < .15) continue; kind === 0 ? plant(x, z, r.range(.34, .72), 0, r.range(.07, .13)) : kind === 1 ? plant(x, z, r.range(.10, .2), 1, r.range(.035, .05)) : plant(x, z, r.range(.24, .42), 2, r.range(.035, .052)); } }
  group.add(cards(heads, cm, { cast: false, bowl: false }));
  const st = tube([[0, 0, 0], [0, .5, 0], [0, 1, 0]], t => 1 - .4 * t, 3, { caps: false }), sm = lamb({ color: 0x7f9148 }, { vPars: 'attribute vec2 aS;\nvec3 treeSway(vec3 wp, float bend){ float s = swayAt(wp.xz), t = uTime, w = uWind.z; vec3 o = vec3(uWind.x, 0., uWind.y)*(s*.17 + w*.045*sin(t*1.6 + wp.x*.8 + wp.y*.9))*bend; o.y += (w*.045*sin(t*2.2 + wp.z*1.3 + wp.x*.6) - s*s*.05)*bend; return o; }', vMain: '{ vec3 wp = (instanceMatrix*vec4(0.,1.,0.,1.)).xyz; vec3 o = treeSway(wp, aS.x*.75)*uv.y*uv.y; mat3 im = mat3(instanceMatrix); transformed += transpose(im)*o/vec3(dot(im[0],im[0]), dot(im[1],im[1]), dot(im[2],im[2])); }', hemi: '.7', soft: true, shade: true });
  const si = new THREE.InstancedMesh(st, sm, stems.length), sa = new Float32Array(stems.length * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(); stems.forEach(([a, b, h], i) => { const d = b.clone().sub(a), l = d.length(); q.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.compose(a, q, V(.0022, l, .0022)); si.setMatrixAt(i, m); sa[i * 2] = h; }); st.setAttribute('aS', new THREE.InstancedBufferAttribute(sa, 2)); si.receiveShadow = true; si.frustumCulled = false; group.add(si);
  /** Изогнутые травинки нужны только там, где их можно разглядеть. Входят ближе, чем уходят: на границе делянка не мигает. */
  group.see = eye => { for (const c of group.children) { const l = c.userData.lod; if (!l) continue; const near = c.boundingSphere.center.distanceTo(eye) - c.boundingSphere.radius < (c.userData.near ? 5.2 : 4.2); if (near !== c.userData.near) { c.userData.near = near; c.geometry.setDrawRange(...(near ? l.near : l.far)); } } };
  group.setDensity = k => group.children.forEach(c => { if (c.userData.full) c.count = Math.round(c.userData.full * k); });
  return group;
}

/** Лепестки, уже лёгшие на траву, ступени и край досок. floorAt(x, z) возвращает высоту опоры или null. */
export function buildFallen(trees, floorAt) {
  const r = rng(88), list = []; const lay = (x, z, y, tilt = .35) => list.push({ p: V(x, y, z), face: V(r.gauss() * tilt, 1, r.gauss() * tilt).normalize(), roll: r() * TAU, size: r.range(.014, .021), bend: 0, ao: .9, phase: r(), n: V(0, 1, 0), tile: [r() < .5 ? .01 : .51, .01, .48, .98] });
  for (let i = 0; i < 2600; i++) { const t = r.pick(trees), a = r() * TAU, d = Math.sqrt(r()) * 3.4 * t.s, x = t.p.x + Math.cos(a) * d + r() * .8, z = t.p.z + Math.sin(a) * d + r() * .5; const f = floorAt(x, z); if (f === null) continue; lay(x, z, f + (f > -.6 ? .004 : pathEdge(x, z) < 0 ? .012 : r.range(.02, .13)), f > -.6 ? .16 : .5); }
  for (let i = 0; i < 700; i++) { const st = HOUSE.steps, x = r.range(st.x0, st.x1), z = HOUSE.front - r() * st.n * st.run * 1.25, f = floorAt(x, z); if (f !== null) lay(x, z, f + .004, .16); }
  for (let i = 0; i < 620; i++) { const x = r.range(HOUSE.x0, HOUSE.x1), z = HOUSE.front + Math.pow(r(), 2.6) * 3.4; lay(x, z, .004, .16); }
  return cards(list, cardMaterial(petalTex(), { px: '256., 128.', bloom: true, glow: { back: .2, fwd: .3, pow: 4 }, dew: '.8*(1. - smoothstep(-2.1, -1.2, vWPos.z))' }), { cast: false, bowl: false });
}

// ── Подмосковная даль ───────────────────────────────────────────────────────
const farY = (R, a) => -4.6 + smooth(170, 760, R) * (13 + 26 * fbm2(a * 2.1 + 5, R * .0035 + 2, 3)) + (fbm2(a * 7, R * .012, 3) - .5) * 5 * smooth(110, 260, R);
const polar = (R, a) => V(Math.sin(a) * R, 0, -Math.cos(a) * R);
function buildHorizon() {
  const g = new THREE.Group(); g.name = 'даль'; const A = Math.PI;
  const land = sheet(96, 32, (u, v) => { const a = (u * 2 - 1) * A, R = 96 + Math.pow(v, 1.7) * 1000, p = polar(R, a); p.y = farY(R, a) - (v === 0 ? 1.2 : 0); return p; }, { up: true });
  g.add(mesh(land, lamb({ color: 0xffffff }, { hemi: '.9', shade: false, soft: true, fPars: 'float fh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float fn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }', fColor: '{ vec2 w = vWPos.xz; float R = length(w), a = atan(w.x, -w.y); float strip = fn(vec2(a*9. + 3., R*.013)), s2 = fn(vec2(a*4., R*.03 + 7.)); vec3 c = mix(vec3(.105,.135,.036), vec3(.215,.205,.070), strip); c = mix(c, vec3(.27,.225,.10), smoothstep(.62,.7,s2)*.8); c = mix(c, vec3(.040,.060,.026), smoothstep(.60,.66,fn(vec2(a*14., R*.009 + 3.)))*step(230., R)); diffuseColor.rgb = c; }' }), { cast: false, receive: false }));
  const ribbon = (R, a0, a1, h, seed, rep, sink = .5, wob = 0) => { const n = Math.ceil((a1 - a0) * 50); const s = sheet(n, 1, (u, v) => { const a = lerp(a0, a1, u), RR = R + wob * (fbm2(a * 5 + seed, 1, 2) - .5), p = polar(RR, a); p.y = farY(RR, a) - sink + v * h * (.8 + .5 * noise2(a * 9 + seed, seed)); return p; }, { uv: (u, v) => [u * rep, v * .985] }); const N = s.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, .85, .5); return mesh(s, lamb({ map: forestEdge(seed % 3 + 1), alphaTest: .4, side: THREE.DoubleSide }, { leaf: true, hemi: '1.', shade: false, soft: true, glow: { back: .3, fwd: .35, pow: 4 } }), { cast: false, receive: false }); };
  const woods = [ribbon(118, -3.2, -.72, 13, 1, 5.4, .8, 26), ribbon(126, .62, 3.1, 14, 2, 5.8, .8, 30), ribbon(205, -1.5, -.30, 15, 3, 3.6, .8, 60), ribbon(225, .34, 1.5, 15, 4, 3.4, .8, 50), ribbon(330, -3.1, .10, 18, 5, 11, 1, 90), ribbon(350, .28, 3.2, 18, 6, 11, 1, 80), ribbon(520, -Math.PI, Math.PI, 22, 7, 21, 2, 120), ribbon(800, -Math.PI, Math.PI, 26, 8, 26, 3, 120)]; for (const k of [0, 1, 2]) { const list = woods.filter((_, i) => (i + 1) % 3 === k); g.add(welded(list, list[0].material, ['position', 'normal', 'uv'])); }   // три породы опушек — три вызова
  const river = sheet(90, 1, (u, v) => { const a = lerp(-1.0, 1.15, u), R = 158 + 22 * Math.sin(a * 2.6 + .6) + v * (8 + 5 * Math.sin(a * 5)), p = polar(R, a); p.y = -4.0; return p; }, { up: true });
  g.add(mesh(river, std({ color: 0x1b2430, roughness: .14, metalness: .0, envMapIntensity: 1.6 }, { shade: false }), { cast: false, receive: false }));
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
