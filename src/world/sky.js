// Небо уровня Левитана и Поленова: глубокий релеевский градиент, ореол Ми вокруг солнца,
// многослойные ветром растрёпанные кучевые облака с рваными полупрозрачными краями (без «литой ваты»)
// и тонкая вуаль высоких перистых облаков (cirrus) в азимутальной проекции без швов.
import * as THREE from 'three';
import { G, SQUEEZE_GLSL } from '../render/shading.js';

const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y), mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fb(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++) { s += a*vn(p); p = p*2.09 + vec3(13.1,7.7,-5.3); a *= .5; } return s; }
// Турбулентный вихревой шум: даёт рваные «левитановские» кучевые гряды вместо гладких шариков ваты
float billowFb(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++) { float v = 1. - abs(vn(p)*2. - 1.); s += a*v*v; p = p*2.14 + vec3(-9.4, 6.2, 11.7); a *= .5; } return s; }`;

// Азимутальная равнопромежуточная проекция: центр (0.5, 0.5) — зенит, край диска r=0.5 — горизонт.
// При 1536×1536 шаг у зенита в 6× чётче старого 1024×384, без продольного шва и схлопывания над головой.
const BAKE = /* glsl */`
varying vec2 vUv; uniform vec3 uL; uniform vec4 uShape; uniform vec3 uSeed;
${NOISE}
const float BASE = 1.25;
float dens(vec3 p, int o){
  float h = (p.y - BASE)/uShape.w; if (h < 0. || h > 1.) return 0.;
  // Вытягивание вдоль ветра + доменное искажение: облака ложатся живыми растрёпанными грядами, а не круглыми пузырями
  vec3 q = p * vec3(.78, 1.0, 1.18) * uShape.z + uSeed;
  vec2 warp = vec2(fb(vec3(q.xz*.62, 1.9).xzy, 3) - .5, fb(vec3(q.xz*.62 + 7.3, 5.1).xzy, 3) - .5);
  vec2 wp = q.xz + warp * 1.45;
  float big = fb(vec3(wp*.48, 3.7).xzy, 4) / .9375;
  float streak = fb(vec3(wp.x*.28, wp.y*.95, 8.2).xzy, 3) / .875;
  float field = big * .74 + streak * .26;
  float cov = smoothstep(1.00 - uShape.x, 1.16 - uShape.x*.52, field);
  if (cov < .002) return 0.;
  // Разная высота башен внутри гряды + плоское мягкое основание кучевых облаков
  float tower = smoothstep(.18, .92, cov) * (.55 + .45 * vn(vec3(wp*1.15, 2.4)));
  float top = mix(.22, 1., tower);
  float prof = smoothstep(0., .12, h) * (1. - smoothstep(top*.36, top, h));
  // Сильная многомасштабная эрозия краёв: кучевые хлопья, рваные клочья и просветы внутри тела облака
  vec3 w = vec3(wp*3.4, q.y*3.9);
  w += (vec3(vn(w*.62), vn(w*.62 + 4.7), vn(w*.62 - 3.3)) - .5) * 1.18;
  float n = fb(w, o) / .97;
  float erode = billowFb(w * 1.65 + vec3(2.1, -3.4, 5.8), max(o - 2, 2)) / .88;
  float wisps = vn(w * 3.8 + vec3(h * 2.2, 0., -h * 1.6));
  float d = cov * prof * 2.05 - (1. - n) * 1.32 * (.42 + .95 * h) - (1. - erode) * .46 * (.35 + .75 * h) - (1. - wisps) * .16 * smoothstep(.2, .9, h);
  return clamp(d, 0., 1.) * uShape.y;
}
void main(){
  vec2 dc = (vUv - .5) * 2.;
  float r = length(dc);
  if (r > 1.01) { gl_FragColor = vec4(0.); return; }
  float theta = min(r, 1.) * 1.5707963;
  float sinT = sin(theta), cosT = cos(theta);
  vec2 dirXZ = r > 1e-5 ? dc / r : vec2(0., 1.);
  vec3 d = vec3(dirXZ.x * sinT, max(cosT, .004), dirXZ.y * sinT);
  float t0 = BASE / max(d.y, .018), t1 = min((BASE + uShape.w) / max(d.y, .018), t0 + 13.5);
  float T = 1., lit = 0., amb = 0.; const int N = 44; float dt = (t1 - t0)/float(N);
  float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  float c = dot(d, uL), hg = mix(.34, 1.92, pow(max(c*.5 + .5, 0.), 7.));
  for (int i = 0; i < N; i++) {
    vec3 p = d*(t0 + (float(i) + j)*dt); float s = dens(p, 6); if (s < .004) continue;
    float o = 0.; for (int k = 1; k <= 6; k++) o += dens(p + uL*float(k*k)*.030, 3)*(float(k)*.065);
    // Чуть более воздушный коэффициент ослабления (9.8 вместо 14): кромки облаков остаются полупрозрачной дымкой, а не глухой ватой
    float a = 1. - exp(-s*dt*9.8), beer = exp(-o*13.8), powder = 1. - .68*exp(-o*24. - s*2.8);
    lit += T*a*beer*powder*hg*1.56;
    amb += T*a*(.26 + .74*clamp((p.y - BASE)/uShape.w*1.55, 0., 1.));
    T *= 1. - a; if (T < .014) break;
  }
  float A = 1. - T; float far = smoothstep(.008, .085, d.y);
  // Свет уже накоплен с весом плотности. Делим после билинейной выборки,
  // чтобы пустой сосед в текстуре не затемнял полупрозрачный край.
  gl_FragColor = vec4(lit*.5, amb, clamp(t0*.045, 0., 1.)*A, A)*far;
}`;

const SKY_FN = /* glsl */`
uniform vec3 uZen, uMid, uHor, uMie, uGroundCol, uCloudLit, uCloudAmb, uSkyDir, uMoonDir;
uniform vec4 uSkyK; uniform float uCloudMix, uDrift, uStars, uEnv;
uniform sampler2D tCA, tCB; uniform float uTime;
// У общей вершины соседних ячеек должно быть ровно одно значение.
// У синусного хеша ошибка округления аргумента усиливалась в 43758 раз.
float h21(vec2 p){
  uvec2 i = uvec2(ivec2(p));
  uint h = i.x * 0x9e3779b9u + i.y * 0x85ebca6bu;
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return float(h ^ (h >> 16u)) * (1. / 4294967296.);
}
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
float fbm2Sky(vec2 p){
  float s = 0., a = .5;
  mat2 rot = mat2(.8, -.6, .6, .8);
  // Когда в пиксель попадает целая ячейка, оставляем среднее октавы.
  float span = max(length(dFdx(p)), length(dFdy(p)));
  for (int i = 0; i < 4; i++) {
    s += a * mix(vn2(p), .5, smoothstep(.28, .95, span));
    p = rot * p * 2.13 + vec2(4.7, -3.1);
    a *= .5; span *= 2.13;
  }
  return s;
}
// Угловые координаты в радианах на диске запекания. В зените θ/sin(θ) → 1.
vec2 skyPlane(vec3 d){
  float r = length(d.xz);
  return d.xz * (r < 1e-4 ? 1. : atan(r, max(d.y, 1e-6)) / r);
}
vec4 sampleCloud(sampler2D tex, vec2 uv, float fine, float wisp){
  vec4 k = texture2D(tex, uv);
  k.rgb /= max(k.a, 1e-5);
  float rim = smoothstep(.02, .48, k.a) * (1. - smoothstep(.56, .98, k.a));
  // Проедаем тонкие рваные языки на краях и смягчаем плотную середину
  float carved = k.a + (fine - .52) * .72 * rim + (wisp - .54) * .36 * smoothstep(.04, .88, k.a);
  k.a = smoothstep(.05, .94, clamp(carved, 0., 1.));
  // Внутренний рельеф облака — мягкие клубящиеся полутона вместо гладкой ваты
  k.r = clamp(k.r * (.78 + .44 * fine + .16 * (wisp - .5)), 0., 2.4);
  k.g = clamp(k.g * (.84 + .30 * fine), 0., 1.2);
  return k;
}
vec4 clouds(vec2 plane){
  float angle = uDrift * 6.2831853, ca = cos(angle), sa = sin(angle);
  // Одинаковая детализация обеих карт при переходе между состояниями.
  vec2 p = plane * vec2(3.8, 5.9) + vec2(uDrift * 12., -uDrift * 8.);
  vec2 warp = vec2(vn2(p * .65 + 1.4), vn2(p * .65 - 5.2)) - .5;
  float fine = fbm2Sky(p + warp * 1.35);
  float wisp = fbm2Sky(p * 2.7 - warp * 1.1 + vec2(3.8, -6.1));
  // Мягкий сдвиг края облака гаснет до границы диска.
  vec2 curl = warp * .062 + (vec2(fine, wisp) - .47) * .042;
  vec2 q = plane + curl * (1. - smoothstep(1.28, 1.52, length(plane)));
  vec2 uv = .5 + mat2(ca, sa, -sa, ca) * q / 3.14159265;
  if (uCloudMix <= 0.) return sampleCloud(tCA, uv, fine, wisp);
  if (uCloudMix >= 1.) return sampleCloud(tCB, uv, fine, wisp);
  vec4 a = sampleCloud(tCA, uv, fine, wisp), b = sampleCloud(tCB, uv, fine, wisp);
  float aa = a.a * (1. - uCloudMix), ba = b.a * uCloudMix, tot = max(aa + ba, 1e-4);
  return vec4((a.rgb * aa + b.rgb * ba) / tot, mix(a.a, b.a, uCloudMix));
}
// Высокий полупрозрачный слой перистых облаков (cirrus): лёгкие ветровые мазки кисти в чистом небе
float cirrusAt(vec2 plane){
  vec2 q = plane * vec2(1.65, 3.15) + vec2(uDrift * 6., -uDrift * 3.5);
  vec2 w = vec2(fbm2Sky(q * .48 + 2.1), fbm2Sky(q * .48 - 4.8)) - .5;
  float band = fbm2Sky(q + w * 1.32);
  float fibers = fbm2Sky((q + w * .72) * vec2(1.85, 4.1));
  return smoothstep(.47, .81, band) * (.16 + .84 * smoothstep(.28, .78, fibers)) * .33;
}
vec3 estateSky(vec3 d){
  vec2 plane = skyPlane(d);
  float y = max(d.y, 0.), c = clamp(dot(d, uSkyDir), -1., 1.), path = 1./(y + .085);
  vec3 col = mix(uMid, uZen, smoothstep(.03, .72, pow(y, .76)));
  col = mix(uHor, col, 1. - exp(-y*uSkyK.x));
  col *= .92 + .13*c*c;
  float g = .74, hg = (1.-g*g)/pow(1. + g*g - 2.*g*c, 1.5), wide = pow(c*.5 + .5, 5.);
  col += uMie*(hg*.045 + wide*.28)*(.32 + .68*exp(-y*3.4)) * min(path*.30, 1.5);
  if (uStars > .001) { vec2 q = plane * 105., i = floor(q); float s = h21(i); vec2 f = fract(q) - .5 - (vec2(h21(i+3.), h21(i+7.)) - .5)*.6; col += uStars*step(.982, s)*(1. - smoothstep(.0, .09, length(f)))*(s - .98)*42.*(.7 + .3*sin(uTime*2. + s*900.))*smoothstep(.1,.5,y);
    float m = dot(d, uMoonDir); vec3 e = d - uMoonDir*m; float r = length(e)/.0085; if (m > 0. && r < 1.) { float x = dot(e, normalize(vec3(-.6,.45,.4)))/.0085, z = dot(e, normalize(vec3(.3,.9,-.1)))/.0085; float lim = sqrt(max(0., 1. - z*z)); col += uStars*vec3(1.6,1.5,1.25)*smoothstep(-.1,.12, x + lim*.52)*(1. - smoothstep(.92, 1.,r)); } col += uStars*vec3(.10,.12,.17)*exp(-r*.16)*step(0.,m); }
  // Сначала лёгкие высокие перистые облака, поверх них — объёмные кучевые
  float ci = cirrusAt(plane) * smoothstep(.03, .22, y) * uSkyK.z * (1. - uStars * .65);
  vec3 ciCol = mix(uCloudAmb * 1.18, uCloudLit * .92, .45 + .55 * pow(c*.5 + .5, 2.));
  col = mix(col, ciCol, ci);
  vec4 k = clouds(plane);
  float silver = pow(max(c * .5 + .5, 0.), 6.) * (1. - k.a * .55) * .42;
  vec3 cc = uCloudLit * (k.r * 2.0 + silver) + uCloudAmb * (.30 + .70 * k.g);
  cc = mix(cc, uHor * 1.0 + uMie * wide * .26, clamp(k.b * .52 - .06, 0., .68));
  float disc = smoothstep(.99985, .99995, c)*uSkyK.y; col += disc*normalize(uMie + .001)*(1. - k.a*.97);
  col = mix(col, cc, k.a*uSkyK.z);
  if (uEnv > .5) col = mix(col, uGroundCol, (1. - smoothstep(-.05, .015, d.y))); else if (d.y < 0.) col = mix(col, uHor*.9, (1. - smoothstep(-.08, 0., d.y)));
  return col;
}`;

export class Sky {
  constructor(renderer, { size = 1536 } = {}) {
    this.r = renderer; this.bakes = new Map(); this.size = size;
    this.u = { uSqueeze: G.uSqueeze,
      uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMie: { value: new THREE.Color() }, uGroundCol: { value: new THREE.Color(.12, .13, .07) }, uCloudLit: { value: new THREE.Color() }, uCloudAmb: { value: new THREE.Color() },
      uSkyDir: { value: new THREE.Vector3(0, .3, -1) }, uMoonDir: { value: new THREE.Vector3(-.5, .42, -.75).normalize() }, uSkyK: { value: new THREE.Vector4(5, 30, 1, 0) }, uCloudMix: { value: 0 }, uDrift: { value: 0 }, uStars: { value: 0 }, uEnv: { value: 0 }, tCA: { value: null }, tCB: { value: null }, uTime: G.uTime,
    };
    const make = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !env, depthFunc: THREE.LessEqualDepth, toneMapped: false, uniforms: env ? { ...this.u, uEnv: { value: 1 } } : this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD;\n${SKY_FN}\n${SQUEEZE_GLSL}\nvoid main(){ gl_FragColor = vec4(squeeze(estateSky(normalize(vD))), 1.); }` });
    const geo = new THREE.SphereGeometry(10, 48, 32);
    this.mesh = new THREE.Mesh(geo, make(false)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000; this.mesh.name = 'небо';
    this.env = new THREE.Scene(); const e = new THREE.Mesh(geo, make(true)); e.frustumCulled = false; this.env.add(e);
    this.bakeScene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.bakeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uL: { value: new THREE.Vector3() }, uShape: { value: new THREE.Vector4() }, uSeed: { value: new THREE.Vector3() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat); q.frustumCulled = false; this.bakeScene.add(q);
  }
  /** Облака настроения в чёткой зенитной дисковой проекции; повторный вызов берёт готовую текстуру. */
  clouds(key, dir, shape, seed) {
    if (this.bakes.has(key)) return this.bakes.get(key);
    const t = new THREE.WebGLRenderTarget(this.size, this.size, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, type: THREE.HalfFloatType });
    const u = this.bakeMat.uniforms; u.uL.value.copy(dir); u.uShape.value.set(...shape); u.uSeed.value.set(...seed);
    const old = this.r.getRenderTarget(); this.r.setRenderTarget(t); this.r.render(this.bakeScene, this.cam); this.r.setRenderTarget(old);
    this.bakes.set(key, t.texture); return t.texture;
  }
}
