// Живой многослойный пар и лёгкий угольный дымок: три разнесённые воздушные струи с вихревыми завитками,
// прозрачной шелковистой плотностью и тёплым контровым свечением — без вида плоской белой полоски.
import * as THREE from 'three';
import { G, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';

function steamGeo(layers = 3) {
  const P = [], U = [], L = [], I = [], segX = 6, segY = 18;
  for (let l = 0; l < layers; l++) {
    const base = P.length / 3;
    const phase = l / layers;
    const depth = (l - (layers - 1) * .5) * .28;
    for (let j = 0; j <= segY; j++) {
      const v = j / segY;
      for (let i = 0; i <= segX; i++) {
        const u = i / segX;
        P.push(u - .5, v, depth);
        U.push(u, v);
        L.push(phase);
      }
    }
    const row = segX + 1;
    for (let j = 0; j < segY; j++) for (let i = 0; i < segX; i++) {
      const a = base + j * row + i;
      I.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aLayer', new THREE.Float32BufferAttribute(L, 1));
  g.setIndex(I);
  return g;
}

let sharedGeo = null;

export class Steam extends THREE.Mesh {
  constructor({ w = .15, h = .35, seed = 0, smoke = false, soft = false } = {}) {
    sharedGeo ??= steamGeo(3);
    const u = {
      uAmt: { value: 0 },
      uSize: { value: new THREE.Vector2(w, h) },
      uSeed: { value: seed * 7.31 },
      uSmoke: { value: smoke ? 1 : 0 },
      uSoft: { value: soft ? 1 : 0 },
    };
    super(sharedGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...G, ...u },
      vertexShader: /* glsl */`${WIND_GLSL}
        attribute float aLayer;
        uniform vec2 uSize; uniform float uSeed, uSmoke;
        varying vec2 vUv; varying vec3 vP; varying float vLayer;
        void main(){
          vUv = uv; vLayer = aLayer;
          vec4 o = modelMatrix * vec4(0., 0., 0., 1.);
          vec3 toCam = normalize(vec3(cameraPosition.x - o.x, 0., cameraPosition.z - o.z) + vec3(1e-4, 0., 0.));
          vec3 r = normalize(cross(vec3(0., 1., 0.), toCam));
          float y = position.y, s = swayAt(o.xz), ph = uSeed + aLayer * 11.7;
          // Плавное расширение и лёгкое вихревое покачивание вверх (без pow(0.) UB в GLSL ES 3.00!)
          float ySafe = max(y, 1e-4);
          float spread = .52 + 1.45 * pow(ySafe, .88);
          float drift = sin(y * 5.2 - uTime * (1.05 - .4 * uSmoke) + ph) * .11 * y * uSize.x;
          float zOff = position.z * uSize.x * (.22 + .55 * y);
          vec3 p = o.xyz
            + r * (position.x * uSize.x * spread + drift)
            + toCam * zOff
            + vec3(0., y * uSize.y, 0.)
            + vec3(uWind.x, 0., uWind.y) * (s * 1.05 + .08 * uWind.z) * y * y * uSize.y;
          vP = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec3 vP; varying float vLayer;
        uniform float uTime, uAmt, uSeed, uSmoke, uSoft;
        uniform vec3 uSunCol, uSunDir, uAmbSky;
        ${SQUEEZE_GLSL}
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
        float fb(vec2 p){ return n(p) * .52 + n(p * 2.07 + 3.7) * .28 + n(p * 4.21 + 9.1) * .14 + n(p * 8.3 + 1.9) * .06; }
        void main(){
          float y = vUv.y, x = (vUv.x - .5) * 2.;
          float seed = uSeed + vLayer * 13.37;
          float speed = mix(mix(.46, .34, uSoft), .24, uSmoke);
          float t = uTime * speed + seed;
          // Вихревые завитки (domain warping): разбивают поток на живые полупрозрачные струйки
          float curl = (fb(vec2(y * 1.9 - t * .75, seed)) - .5) * (.95 + .85 * y);
          vec2 q = vec2(x * mix(1.35, 1.05, uSoft) + curl * 1.45, y * mix(2.3, 1.8, uSoft) - t);
          vec2 warp = vec2(fb(q * 1.15 + vec2(1.7, t * .18)), fb(q * 1.35 + vec2(-2.4, t * .24))) - .5;
          float w = fb(q + warp * 1.45);
          // Второе тонкое завихрение даёт кружевные края настоящего пара
          float w2 = fb(q * 2.1 - warp * 1.2 + vec2(0., -t * .45));
          float wisps = smoothstep(mix(.34, .26, uSoft), .76, w * .68 + w2 * .32);
          float rad = (.26 + .68 * pow(max(y, 1e-4), .85)) * mix(1., 1.16, uSoft);
          float env = exp(-pow(max(abs(x + curl * .55) / rad, 1e-4), 2.2));
          float edgeX = 1. - smoothstep(.62, .98, abs(x));
          float rise = smoothstep(.02, mix(.12, .16, uSoft), y) * pow(max(1e-4, 1. - y), mix(1.65, 1.95, uSoft));
          // Воздушная реалистичная прозрачность: 3 слоя складываются мягко и объёмно, тонкие нити читаются над чашкой
          float peak = mix(mix(.21, .31, uSoft), .14, uSmoke);
          float a = clamp(env * edgeX * wisps * rise * uAmt * peak, 0., mix(.34, .44, uSoft));
          if (a < .002) discard;
          vec3 v = normalize(vP - cameraPosition);
          float back = pow(max(dot(v, uSunDir), 0.), 3.5);
          vec3 base = mix(uAmbSky * .92 + vec3(.06, .055, .048), uAmbSky * .38 + vec3(.04, .035, .032), uSmoke);
          vec3 c = base + uSunCol * (.055 + .26 * back) * mix(1., .55, uSmoke);
          gl_FragColor = vec4(veil(c, a), a);
        }`,
    }));
    this.frustumCulled = false; this.renderOrder = 20; this.castShadow = false; this.name = smoke ? 'дымок' : 'пар'; this.u = u; this.visible = false;
  }
  set amount(v) { this.u.uAmt.value = v; this.visible = v > .004; }
  get amount() { return this.u.uAmt.value; }
}
