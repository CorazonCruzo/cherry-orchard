// Воздух: парящие лепестки (движение целиком в шейдере, по общей фазе ветра) и пыльца в лучах.
import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';
import { G, SQUEEZE_GLSL, lamb } from '../render/shading.js';
import { petalTex } from './flora-textures.js';
import { U as ROOM, BEAM_GLSL } from '../rooms/light.js';
import { HOUSE as H } from './layout.js';

export function buildPetals(count = 900) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .35 * (p.getX(i) ** 2 + p.getY(i) ** 2)); const r = rng(44), a = new Float32Array(count * 4), b = new Float32Array(count * 2), uAmount = { value: .5 };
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

/** Пыльца и пылинки: каждая сама смотрит в карту теней и вспыхивает только на солнце. */
export function buildMotes(count = 520) {
  const r = rng(45), a = new Float32Array(count * 3), s = new Float32Array(count); for (let i = 0; i < count; i++) { a.set([r(), r(), r()], i * 3); s[i] = r(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const u = { ...G, tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uAmount: { value: 1 }, uPx: { value: 900 }, uBoxO: { value: new THREE.Vector3() }, uBoxS: { value: new THREE.Vector3() }, uBeam: { value: -1 }, uAltDir: ROOM.uAltDir }; const at = (o, s, beam = -1) => { u.uBoxO.value.set(...o); u.uBoxS.value.set(...s); u.uBeam.value = beam; }; at([-5.4, -.3, -6.6], [10.5, 3.6, 8.6]);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: u, vertexShader: /* glsl */`
    attribute float aS; uniform float uTime, uPx, uAmount; uniform vec4 uWind; uniform highp sampler2D tShadow; uniform mat4 uShadowM; uniform vec3 uBoxO, uBoxS, uAltDir; uniform float uBeam; varying float vL;
    ${BEAM_GLSL}
    void main(){ vec3 box = uBoxS, o = uBoxO, q = position*box; q.xz += uWind.xy*uWind.w*(uBeam < -.5 ? .16 : .012); q += vec3(.16*sin(uTime*.23 + aS*60.), .12*sin(uTime*.31 + aS*90.) + uTime*.012, .16*cos(uTime*.19 + aS*40.)); q = mod(q, box) + o;
      vec4 s = uShadowM*vec4(q, 1.); float lit = uBeam > .5 ? studyBeam(q, uAltDir)*1.6 : step(s.z - .001, texture2D(tShadow, s.xy).r); vec4 mv = viewMatrix*vec4(q, 1.); float d = -mv.z; vL = lit*(.35 + .65*sin(uTime*(.6 + aS) + aS*80.)*.5 + .3)*smoothstep(.25,.9,d)*(1. - smoothstep(4., 9.,d))*step(aS, uAmount); gl_PointSize = clamp(uPx*(.0022 + .0024*aS)/d, 1., 7.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: SQUEEZE_GLSL + 'uniform vec3 uSunCol; varying float vL; void main(){ float r = length(gl_PointCoord - .5)*2.; gl_FragColor = spark(uSunCol*vL*.085*pow(max(0., 1. - r), 1.6)); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.name = 'пыльца'; p.renderOrder = 15; p.userData.u = u; p.userData.at = at; return p;
}
