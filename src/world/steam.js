// Живой конвективный пар от чашки, самовара и чайника + лёгкий угольный дымок.
// Тонкие пространственные нити в мировом пространстве: верхняя часть струи хранит историю нижней (t_emit = t - age),
// камера поворачивает только поперечное сечение тонкой ленты, а оптика Beer-Lambert (3–7% плотности) и контровой блеск
// дают деликатные вьющиеся пряди настоящего горячего чая — без мутного белого конуса и 80 хешей на пиксель.
import * as THREE from 'three';
import { G, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';

/** Геометрия пучка из N пространственных конвективных лент (по 24 продольных сегмента, всего 48*N треугольников). */
function filamentGeo(strands = 3) {
  const segY = 24, P = [], U = [], A = [], I = [];
  for (let s = 0; s < strands; s++) {
    const base = P.length / 3;
    // Каждая нить стартует из своей точки поверхности жидкости и имеет собственную фазу/высоту/скорость
    const ang = s * 2.399963 + .45;
    const rad = strands === 1 ? 0 : (.32 + .46 * ((s + .5) / strands));
    const ox = Math.cos(ang) * rad, oz = Math.sin(ang) * rad;
    const phase = s * 2.17 + .31;
    const hK = strands === 1 ? 1.0 : (.82 + .34 * ((s * 7 % 5) / 4));
    for (let j = 0; j <= segY; j++) {
      const v = j / segY;
      for (const side of [-1, 1]) {
        P.push(ox, v, oz);
        U.push(side, v);
        A.push(phase, hK, s / Math.max(1, strands));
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
  varying vec2 vUv; varying vec3 vWPos; varying float vEmit, vPhase, vRank;

  vec3 steamCenter(vec3 origin, float s, float t, float H, float speed, float ph, float windS) {
    float age = H * s / max(speed, .04);
    float te = t - age;
    float k = smoothstep(.02, .86, s);
    float k2 = smoothstep(.18, 1., s);
    vec2 curl = vec2(
      sin(te * 2.85 + ph) + .42 * sin(te * 6.1 + ph * 1.9 + s * 2.2) + .18 * cos(te * 9.4 - ph),
      cos(te * 2.35 + ph * 1.4) + .36 * sin(te * 5.2 - ph * 1.3 + s * 1.8) + .15 * sin(te * 8.7 + ph)
    );
    float amp = mix(.0016 + .0145 * k + .010 * k2 * k2, .004 + .032 * k, uSmoke);
    vec2 off = curl * amp;
    // Мягкий снос усадебным ветерком по квадрату возраста порции пара
    off += uWind.xy * (windS * .38 + uWind.z * .26) * age * age * mix(.65, 1.15, uSmoke);
    return origin + vec3(off.x, H * s, off.y);
  }

  void main() {
    float side = uv.x, s = uv.y;
    float ph = uSeed + aStrand.x * 5.7, hK = aStrand.y;
    float H = uSpec.y * hK, speed = uSpec.z * (.88 + .24 * aStrand.z);
    vec3 baseW = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
    vec3 origin = baseW + vec3(position.x * uSpec.x, 0., position.z * uSpec.x);
    float windS = swayAt(baseW.xz);
    float ds = .035;
    vec3 P = steamCenter(origin, s, uTime, H, speed, ph, windS);
    vec3 P0 = steamCenter(origin, max(0., s - ds), uTime, H, speed, ph, windS);
    vec3 P1 = steamCenter(origin, min(1., s + ds), uTime, H, speed, ph, windS);
    vec3 T = normalize(P1 - P0 + vec3(0., 1e-4, 0.));
    vec3 V = normalize(cameraPosition - P + vec3(1e-5, 0., 0.));
    vec3 B = cross(T, V);
    if (dot(B, B) < 1e-5) B = cross(T, vec3(1., 0., 0.));
    B = normalize(B);
    // Тонкая изящная нить у самой поверхности чая (1.5–2 мм) плавно распушается вверх (до 6–9 мм) и тает
    float breathe = .84 + .26 * sin((uTime - H * s / max(speed, .04)) * 3.7 + ph * 1.6);
    float halfW = uSpec.w * (.38 + 1.85 * pow(max(s, 1e-4), .82)) * breathe;
    vec3 wp = P + B * (side * halfW);
    vUv = vec2(side, s);
    vWPos = wp;
    vEmit = uTime - H * s / max(speed, .04);
    vPhase = ph;
    vRank = aStrand.z;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  }`;

const FRAG = /* glsl */`
  varying vec2 vUv; varying vec3 vWPos; varying float vEmit, vPhase, vRank;
  uniform float uAmt, uSmoke, uPeak;
  uniform vec3 uSunCol, uSunDir, uAmbSky;
  ${SQUEEZE_GLSL}
  void main() {
    float x = vUv.x, s = vUv.y;
    // Мягкий изгиб волокна поперёк ленты (создаёт живой тонкий двойной завиток без тяжёлого FBM)
    float shift = .26 * sin(vEmit * 5.4 + s * 7.5 + vPhase) * smoothstep(.08, .75, s);
    float core = exp(-4.2 * (x - shift) * (x - shift));
    float wisp = .72 + .28 * sin(vEmit * 4.1 + s * 6.2 + vPhase * 1.7) * cos(vEmit * 2.7 - s * 4.8 + vPhase);
    float rise = smoothstep(.01, .11, s);
    float fade = pow(max(1e-4, 1. - smoothstep(.32, 1., s)), 1.55);
    float pulse = .64 + .36 * sin(vEmit * 3.1 + vPhase * 2.3);
    // Субпиксельная компенсация: тонкая нить не рябит и не исчезает с дистанции
    float fw = fwidth(x);
    float aa = 1. / max(1., fw * 1.4);
    float tau = core * wisp * rise * fade * pulse * uAmt * uPeak * aa;
    float a = 1. - exp(-tau);
    if (a < .0025) discard;
    vec3 viewRay = normalize(vWPos - cameraPosition);
    float back = pow(max(dot(viewRay, uSunDir), 0.), 4.5);
    float sideLit = pow(max(dot(viewRay, uSunDir) * .5 + .5, 0.), 2.);
    vec3 steamBase = uAmbSky * .78 + vec3(.055, .052, .048);
    vec3 smokeBase = uAmbSky * .30 + vec3(.032, .028, .026);
    vec3 col = mix(steamBase, smokeBase, uSmoke)
             + uSunCol * (mix(.038, .022, uSmoke) * sideLit + mix(.34, .14, uSmoke) * back);
    gl_FragColor = vec4(veil(col, a), a);
  }`;

export class Steam extends THREE.Mesh {
  constructor({ w = .095, h = .19, seed = 0, smoke = false, soft = false, strands = null } = {}) {
    const count = strands ?? (smoke ? 3 : soft ? 3 : 2);
    // Для чашки (soft): радиус старта 16 мм внутри мениска, 3 тонкие нити полушириной 3.2 мм, высота ~18 см
    // Для самовара: 2 живые нити, полуширина 4.8 мм, подъём быстрее
    const rad = smoke ? w * .12 : soft ? Math.min(.017, w * .18) : Math.min(.012, w * .08);
    const speed = smoke ? .14 : soft ? .16 : .26;
    const halfW = smoke ? .012 : soft ? .0044 : .0056;
    const peak = smoke ? .11 : soft ? .135 : .132;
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
  set amount(v) { this.u.uAmt.value = v; this.visible = v > .004; }
  get amount() { return this.u.uAmt.value; }
}
