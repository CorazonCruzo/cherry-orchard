// Живой многослойный конвективный пар от чашки, самовара и чайника + лёгкий угольный дымок.
// Объёмный пучок вьющихся 3D-лент в мировом пространстве (верх помнит историю низа: t_emit = t - age)
// с 2-октавной вихревой турбулентностью, мягким вуальным ядром и контровым солнечным свечением:
// заметен и на 62°C, пышно вьётся при 85–100°C, никогда не выглядит плотным конусом или невидимыми ниточками.
import * as THREE from 'three';
import { G, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';

/** Геометрия пучка из N пространственных конвективных лент (по 24 сегмента высоты; часть — тонкие вьющиеся пряди, часть — мягкая вуаль). */
function filamentGeo(strands = 5) {
  const segY = 24, P = [], U = [], A = [], I = [];
  for (let s = 0; s < strands; s++) {
    const base = P.length / 3;
    const isVeil = s >= strands - 2 && strands >= 4;
    const ang = s * 2.399963 + .42;
    const rad = strands === 1 ? 0 : isVeil ? (.14 + .20 * (s - (strands - 2))) : (.34 + .52 * ((s + .5) / Math.max(1, strands - 2)));
    const ox = Math.cos(ang) * rad, oz = Math.sin(ang) * rad;
    const phase = s * 2.31 + .47;
    const hK = strands === 1 ? 1.0 : isVeil ? (.86 + .12 * (s & 1)) : (.82 + .32 * (((s * 7) % 5) / 4));
    // aStrand.z: [0..0.75) — вьющаяся прядь, >= 0.8 — мягкая внутренняя вуаль
    const role = isVeil ? (.88 + .08 * (s & 1)) : ((s / Math.max(1, strands - 2)) * .70);
    for (let j = 0; j <= segY; j++) {
      const v = j / segY;
      for (const side of [-1, 1]) {
        P.push(ox, v, oz);
        U.push(side, v);
        A.push(phase, hK, role);
      }
    }
    for (let j = 0; j < segY; j++) {
      const a = base + j * 2;
      I.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aStrand', new THREE.Float32BufferAttribute(A, 3));
  g.setIndex(I);
  return g;
}

const geoCache = new Map();
const getGeo = n => { if (!geoCache.has(n)) geoCache.set(n, filamentGeo(n)); return geoCache.get(n); };

const VERT = /* glsl */`${WIND_GLSL}
  attribute vec3 aStrand;
  uniform vec4 uSpec; // x: радиус старта (м), y: высота (м), z: скорость подъёма (м/с), w: базовая полуширина (м)
  uniform float uSeed, uSmoke;
  varying vec2 vUv; varying vec3 vWPos; varying float vEmit, vPhase, vRole;

  vec3 steamCenter(vec3 origin, float s, float t, float H, float speed, float ph, float windS, float isVeil) {
    float age = H * s / max(speed, .05);
    float te = t - age;
    float k = smoothstep(.02, .82, s);
    float k2 = smoothstep(.16, 1., s);
    vec2 curl = vec2(
      sin(te * 2.35 + ph) + .46 * sin(te * 5.2 + ph * 1.85 + s * 2.4) + .18 * cos(te * 8.1 - ph),
      cos(te * 2.05 + ph * 1.35) + .40 * sin(te * 4.6 - ph * 1.25 + s * 2.0) + .15 * sin(te * 7.6 + ph)
    );
    float amp = mix(.0045 + .030 * k + .022 * k2 * k2, .009 + .050 * k, uSmoke) * mix(1., .66, isVeil);
    vec2 off = curl * amp;
    // Мягкий снос усадебным ветерком по мере подъёма струи
    off += uWind.xy * (windS * .38 + uWind.z * .26 + .042) * age * age * mix(.68, 1.15, uSmoke);
    return origin + vec3(off.x, H * s, off.y);
  }

  void main() {
    float side = uv.x, s = uv.y;
    float ph = uSeed + aStrand.x * 5.7, hK = aStrand.y, role = aStrand.z;
    float isVeil = step(.8, role);
    float H = uSpec.y * hK, speed = uSpec.z * (.88 + .24 * fract(role * 2.7));
    vec3 baseW = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
    vec3 origin = baseW + vec3(position.x * uSpec.x, 0., position.z * uSpec.x);
    float windS = swayAt(baseW.xz);
    float ds = .035;
    vec3 P = steamCenter(origin, s, uTime, H, speed, ph, windS, isVeil);
    vec3 P0 = steamCenter(origin, max(0., s - ds), uTime, H, speed, ph, windS, isVeil);
    vec3 P1 = steamCenter(origin, min(1., s + ds), uTime, H, speed, ph, windS, isVeil);
    vec3 T = normalize(P1 - P0 + vec3(0., 1e-4, 0.));
    vec3 V = normalize(cameraPosition - P + vec3(1e-5, 0., 0.));
    vec3 B = cross(T, V);
    if (dot(B, B) < 1e-5) B = cross(T, vec3(1., 0., 0.));
    B = normalize(B);
    float emit = uTime - H * s / max(speed, .05);
    // Плавное конвективное распушение: плотнее у истока, мягко расходится кверху в невесомые завитки
    float breathe = .86 + .24 * sin(emit * 3.1 + ph * 1.6);
    float grow = mix(.56 + 2.45 * pow(max(s, 1e-4), .78), .95 + 3.05 * pow(max(s, 1e-4), .82), isVeil);
    float halfW = uSpec.w * grow * breathe;
    vec3 wp = P + B * (side * halfW);
    vUv = vec2(side, s);
    vWPos = wp;
    vEmit = emit;
    vPhase = ph;
    vRole = role;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  }`;

const FRAG = /* glsl */`
  varying vec2 vUv; varying vec3 vWPos; varying float vEmit, vPhase, vRole;
  uniform float uAmt, uSmoke, uPeak;
  uniform vec3 uSunCol, uSunDir, uAmbSky;
  ${SQUEEZE_GLSL}

  float sh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(sh(i), sh(i + vec2(1., 0.)), f.x), mix(sh(i + vec2(0., 1.)), sh(i + vec2(1., 1.)), f.x), f.y);
  }
  float sfbm(vec2 p) { return sn(p) * .64 + sn(p * 2.13 + vec2(3.7, 1.9)) * .36; }

  void main() {
    float x = vUv.x, s = vUv.y;
    float isVeil = step(.8, vRole);
    // Вихревое закручивание поперёк струи + лёгкий двухслойный турбулентный рисунок настоящего пара
    float swirl = .34 * sin(vEmit * 3.8 + s * 7.2 + vPhase) * smoothstep(.03, .72, s);
    float dx = x - swirl;
    float lat = pow(clamp(1. - dx * dx, 0., 1.), mix(1.95, 2.35, isVeil));
    vec2 q = vec2(dx * mix(2.35, 1.55, isVeil) + vPhase * .37, s * mix(3.6, 2.5, isVeil) - vEmit * mix(.96, .68, uSmoke));
    vec2 warp = vec2(sfbm(q + vec2(1.4, vPhase * .23)), sfbm(q * 1.18 + vec2(-2.1, vPhase * .51))) - .5;
    float n1 = sfbm(q + warp * 1.55);
    float n2 = sn(q * 2.55 - warp * 1.25 + vec2(0., -vEmit * .58));
    float wisps = smoothstep(mix(.28, .22, isVeil), .82, n1 * .66 + n2 * .34);
    // Нежная тонкая сердцевина на прядях + мягкая вуаль на фоновых слоях
    float core = exp(-mix(2.8, 1.55, isVeil) * dx * dx);
    float rise = smoothstep(.02, .14, s);
    float fade = pow(max(1e-4, 1. - smoothstep(.18, 1., s)), mix(1.45, 1.65, isVeil));
    float pulse = .72 + .28 * sin(vEmit * 2.5 + vPhase * 2.1);
    float amt = clamp(pow(max(uAmt, 0.), .78), 0., 1.55);
    float layerK = mix(1.0, .48, isVeil);
    float tau = core * lat * mix(.28, 1.0, wisps) * rise * fade * pulse * amt * uPeak * layerK;
    float a = 1. - exp(-tau);
    if (a < .0015) discard;
    vec3 viewRay = normalize(vWPos - cameraPosition);
    float back = pow(max(dot(viewRay, uSunDir), 0.), 3.4);
    float sideLit = pow(max(dot(viewRay, uSunDir) * .5 + .5, 0.), 1.8);
    // Живой тёпло-жемчужный свет пара: нежно светится и против солнца, и на фоне тени веранды/самовара
    vec3 steamBase = uAmbSky * .92 + vec3(.14, .135, .128);
    vec3 smokeBase = uAmbSky * .38 + vec3(.052, .050, .054);
    vec3 col = mix(steamBase, smokeBase, uSmoke)
             + uSunCol * (mix(.14, .05, uSmoke) * sideLit + mix(.52, .22, uSmoke) * back);
    gl_FragColor = vec4(veil(col, a), a);
  }`;

export class Steam extends THREE.Mesh {
  constructor({ w = .095, h = .24, seed = 0, smoke = false, soft = false, strands = null } = {}) {
    const count = strands ?? (smoke ? 5 : soft ? 5 : 5);
    // Чашка (soft): 3 вьющиеся пряди + 2 нежные вуали шириной от ~11 мм у мениска до ~42 мм наверху
    // Самовар: живой упругий поток из душничка шириной от ~13 мм до ~66 мм, хорошо читаемый уже при 62°C
    const rad = smoke ? Math.max(.022, w * .14) : soft ? Math.min(.022, w * .24) : Math.min(.012, w * .08);
    const speed = smoke ? .14 : soft ? .145 : .235;
    const halfW = smoke ? .024 : soft ? .0135 : .0145;
    const peak = smoke ? .24 : soft ? .42 : .39;
    const u = {
      uAmt: { value: 0 },
      uSpec: { value: new THREE.Vector4(rad, h, speed, halfW) },
      uSeed: { value: seed * 7.31 },
      uSmoke: { value: smoke ? 1 : 0 },
      uPeak: { value: peak },
    };
    super(getGeo(count), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...G, ...u },
      vertexShader: VERT, fragmentShader: FRAG,
    }));
    this.frustumCulled = false; this.renderOrder = 20; this.castShadow = false;
    this.name = smoke ? 'дымок' : 'пар'; this.u = u; this.visible = false;
  }
  set amount(v) { this.u.uAmt.value = v; this.visible = v > .003; }
  get amount() { return this.u.uAmt.value; }
}
