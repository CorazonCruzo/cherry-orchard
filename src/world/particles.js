// Воздух: парящие лепестки (движение целиком в шейдере, по общей фазе ветра) и пыльца в лучах.
import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';
import { G, SQUEEZE_GLSL, lamb } from '../render/shading.js';
import { petalTex } from './flora-textures.js';
import { U as ROOM, BEAM_GLSL } from '../rooms/light.js';
import { HOUSE as H, groundY } from './layout.js';

export function buildPetals(count = 540) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1); const r = rng(44), a = new Float32Array(count * 4), b = new Float32Array(count * 2), uAmount = { value: .5 };
  for (let i = 0; i < count; i++) { a.set([r(), r(), r(), i / count], i * 4); b.set([r.range(.0115, .0175), r() < .5 ? 0 : 1], i * 2); } const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const k of ['position', 'normal', 'uv']) ig.setAttribute(k, g.attributes[k]); ig.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); ig.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 2)); ig.instanceCount = count;
  const rot = /* glsl */`
    attribute vec4 aP; attribute vec2 aQ; uniform float uAmount;
    mat3 spin(vec3 k, float t){ float c = cos(t), s = sin(t), q = 1. - c; return mat3(k.x*k.x*q + c, k.x*k.y*q + k.z*s, k.x*k.z*q - k.y*s, k.x*k.y*q - k.z*s, k.y*k.y*q + c, k.y*k.z*q + k.x*s, k.x*k.z*q + k.y*s, k.y*k.z*q - k.x*s, k.z*k.z*q + c); }
    mat3 petalM(){ return spin(normalize(aP.xyz - .48), aP.w*40. + uTime*(1.1 + aP.x*1.6) + uWind.w*(.8 + aP.y)); }`;
  const m = lamb({ map: petalTex(), alphaTest: .4, side: THREE.DoubleSide }, { uniforms: { uAmount }, vPars: rot, vNormal: 'objectNormal = petalM()*objectNormal;', vMain: /* glsl */`
    { vec3 box = vec3(24., 7.4, 21.), o = vec3(-12., -1.6, -18.); float fall = uTime*(.20 + .16*aP.y); vec3 q = aP.xyz*box; q.xz += uWind.xy*uWind.w*(.95 + .5*aP.z); q.y -= fall; q.x += .42*sin(uTime*.7 + aP.w*50.) ; q.z += .36*cos(uTime*.55 + aP.w*70.); q.y += .22*sin(uTime*.9 + aP.w*90.)*(1. + uWind.z);
      q = mod(q, box) + o; float s = aQ.x*step(aP.w, uAmount); vec3 e = smoothstep(vec3(0.), vec3(.8), q - o)*smoothstep(vec3(0.), vec3(.8), o + box - q); s *= e.x*e.y*e.z;
      float roof = step(${(H.front - .6).toFixed(2)}, q.z)*step(${H.x0.toFixed(2)}, q.x)*step(q.x, ${H.x1.toFixed(2)}); s *= 1. - roof*step(2.7, q.y); s *= 1. - roof*step(q.y, .03); s *= 1. - step(${(H.wall - .15).toFixed(2)}, q.z); s *= 1. - .55*roof*step(.6, aP.z);
      transformed = petalM()*position*s + q; }`, glow: { back: .7, fwd: 1.1, pow: 4 }, vUv: 'vec2(.01 + aQ.y*.5 + uv.x*.48, uv.y)', soft: true, hemi: '.95', shade: true });
  const mesh = new THREE.Mesh(ig, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'парящие лепестки'; mesh.userData.amount = uAmount; return mesh;
}

/** Локальный вихрь лепестков, осыпающихся именно с встряхнутой ветки. В покое скрыт (0 вызовов). */
export function buildPetalShower(count = 280) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1), r = rng(917);
  const bg = new THREE.BufferGeometry();
  bg.setIndex(g.index);
  for (const k of ['position', 'normal', 'uv']) bg.setAttribute(k, g.attributes[k]);
  const tiles = new Float32Array(count);
  for (let i = 0; i < count; i++) tiles[i] = r() < .5 ? 0 : 1;
  bg.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 1));
  const mat = lamb({ map: petalTex(), alphaTest: .30, side: THREE.DoubleSide, color: 0xffffff }, {
    vPars: 'attribute float aTile;',
    vUv: 'vec2(.01 + aTile*.5 + uv.x*.48, uv.y)',
    glow: { back: .95, fwd: 1.35, pow: 3.2 }, soft: true, hemi: '1.30', shade: true,
  });
  const im = new THREE.InstancedMesh(bg, mat, count);
  im.frustumCulled = false; im.receiveShadow = true; im.visible = false; im.count = 0; im.name = 'осыпающиеся лепестки';
  const pool = Array.from({ length: count }, () => ({
    alive: false, age: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    ax: 0, ay: 1, az: 0, ang: 0, spin: 0, ph: 0, sz: .028, floor: -.7,
  }));
  let cursor = 0;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), AX = new THREE.Vector3();
  im.userData.burst = (origin, n = 115, wind = null, toward = null) => {
    const wx = wind?.dir?.x ?? .8, wz = wind?.dir?.y ?? .5, wl = wind?.level ?? .25;
    let tx = 0, tz = 0;
    if (toward) {
      const dx = toward.x - origin[0], dz = toward.z - origin[2], dl = Math.hypot(dx, dz) || 1;
      tx = dx / dl; tz = dz / dl;
    }
    for (let i = 0; i < n; i++) {
      const p = pool[cursor]; cursor = (cursor + 1) % count;
      const a = r() * TAU, shell = r() < .72 ? r.range(.85, 1.95) : r.range(.2, .95);
      p.alive = true; p.age = -r.range(0, .42); p.life = r.range(4.6, 7.6);
      // Половина лепестков срывается с внешнего и нижнего края кроны в сторону зрителя — сразу видна россыпь на фоне стволов и травы
      const bias = r() < .60 ? r.range(.40, 1.25) : 0;
      p.x = origin[0] + Math.cos(a) * shell + tx * bias;
      p.y = origin[1] + r.range(-.92, .95);
      p.z = origin[2] + Math.sin(a) * shell + tz * bias;
      p.vx = Math.cos(a) * r.range(.38, 1.15) + tx * r.range(.22, .72) + wx * (.22 + wl * .85);
      p.vy = r.range(-.22, .42);
      p.vz = Math.sin(a) * r.range(.38, 1.15) + tz * r.range(.22, .72) + wz * (.22 + wl * .85);
      AX.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
      p.ax = AX.x; p.ay = AX.y; p.az = AX.z;
      p.ang = r() * TAU; p.spin = r.range(2.6, 6.8) * (r() < .5 ? 1 : -1);
      p.ph = r() * TAU; p.sz = r.range(.028, .044); p.floor = groundY(p.x, p.z) + .02;
    }
    im.visible = true;
  };
  im.userData.update = (dt, wind) => {
    if (!im.visible) return;
    const wx = wind?.dir?.x ?? .8, wz = wind?.dir?.y ?? .5, wl = wind?.level ?? .25;
    let active = 0;
    for (let i = 0; i < count; i++) {
      const p = pool[i];
      if (!p.alive) continue;
      p.age += dt;
      if (p.age < 0) continue;
      if (p.age >= p.life || p.y < p.floor) { p.alive = false; continue; }
      const drag = Math.exp(-dt * 1.85);
      const t = p.age;
      // Плавное кружение и скольжение на ветру, как у лёгкого живого лепестка
      const tx = wx * (.20 + wl * 1.15) + Math.sin(t * 2.3 + p.ph) * .48;
      const tz = wz * (.20 + wl * 1.15) + Math.cos(t * 1.9 + p.ph * 1.3) * .44;
      const ty = -.54 - .16 * Math.sin(t * 3.1 + p.ph);
      p.vx = tx + (p.vx - tx) * drag;
      p.vz = tz + (p.vz - tz) * drag;
      p.vy = ty + (p.vy - ty) * Math.exp(-dt * 2.5);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.ang += p.spin * dt;
      const fadeIn = Math.min(1, p.age * 10);
      const fadeOut = Math.min(1, (p.life - p.age) * 1.1, Math.max(0, (p.y - p.floor) * 2.4));
      const s = p.sz * Math.max(0, fadeIn * fadeOut);
      AX.set(p.ax, p.ay, p.az);
      Q.setFromAxisAngle(AX, p.ang);
      P.set(p.x, p.y, p.z);
      S.set(s, s, s);
      M4.compose(P, Q, S);
      im.setMatrixAt(active++, M4);
    }
    im.count = active;
    if (active > 0) im.instanceMatrix.needsUpdate = true;
    else if (!pool.some(p => p.alive)) im.visible = false;
  };
  return im;
}

/** Пыльца и пылинки: каждая сама смотрит в карту теней и вспыхивает только на солнце. */
export function buildMotes(count = 280) {
  const r = rng(45), a = new Float32Array(count * 3), s = new Float32Array(count); for (let i = 0; i < count; i++) { a.set([r(), r(), r()], i * 3); s[i] = r(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const u = { ...G, tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uAmount: { value: 1 }, uPx: { value: 900 }, uBoxO: { value: new THREE.Vector3() }, uBoxS: { value: new THREE.Vector3() }, uBeam: { value: -1 }, uAltDir: ROOM.uAltDir }; const at = (o, s, beam = -1) => { u.uBoxO.value.set(...o); u.uBoxS.value.set(...s); u.uBeam.value = beam; }; at([-5.4, -.3, -6.6], [10.5, 3.6, 8.6]);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: u, vertexShader: /* glsl */`
    attribute float aS; uniform float uTime, uPx, uAmount; uniform vec4 uWind; uniform highp sampler2D tShadow; uniform mat4 uShadowM; uniform vec3 uBoxO, uBoxS, uAltDir; uniform float uBeam; varying float vL;
    ${BEAM_GLSL}
    void main(){ vec3 box = uBoxS, o = uBoxO, q = position*box; q.xz += uWind.xy*uWind.w*(uBeam < -.5 ? .16 : .012); q += vec3(.16*sin(uTime*.23 + aS*60.), .12*sin(uTime*.31 + aS*90.) + uTime*.012, .16*cos(uTime*.19 + aS*40.)); q = mod(q, box) + o;
      vec4 s = uShadowM*vec4(q, 1.); float lit = uBeam > .5 ? studyBeam(q, uAltDir)*1.6 : smoothstep(-.008, .008, texture2D(tShadow, s.xy).r - s.z); vec4 mv = viewMatrix*vec4(q, 1.); float d = -mv.z; vL = lit*(.35 + .65*sin(uTime*(.55 + aS*.8) + aS*80.)*.5 + .26)*smoothstep(.35,1.1,d)*(1. - smoothstep(4.2, 9.2,d))*step(aS, uAmount); gl_PointSize = vL > .01 ? clamp(uPx*(.0028 + .0028*aS)/d, 2.2, 6.2) : 0.; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: SQUEEZE_GLSL + 'uniform vec3 uSunCol; varying float vL; void main(){ float r = length(gl_PointCoord - .5)*2.; if (r >= 1. || vL < .01) discard; gl_FragColor = spark(uSunCol*vL*.058*pow(1. - r, 2.5)); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.name = 'пыльца'; p.renderOrder = 15; p.userData.u = u; p.userData.at = at; return p;
}
