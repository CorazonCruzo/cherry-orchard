// Небо уровня Левитана и Поленова: глубокий релеевский градиент, ореол Ми вокруг солнца и чёткие объёмные кучевые облака
// в азимутальной равнопромежуточной проекции (зенит в центре диска — без мыльного растяжения при взгляде вверх из травы!),
// дополненные живой высокочастотной кромкой и мягкой адвекцией по ветру.
import * as THREE from 'three';
import { G, SQUEEZE_GLSL } from '../render/shading.js';

const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y), mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fb(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++) { s += a*vn(p); p = p*2.07 + vec3(13.1,7.7,-5.3); a *= .5; } return s; }`;

// Азимутальная равнопромежуточная проекция: центр (0.5, 0.5) — зенит, край диска r=0.5 — горизонт.
// При 1536×1536 шаг у зенита в 6× чётче старого 1024×384, без продольного шва и схлопывания над головой.
const BAKE = /* glsl */`
varying vec2 vUv; uniform vec3 uL; uniform vec4 uShape; uniform vec3 uSeed;
${NOISE}
const float BASE = 1.25;
float dens(vec3 p, int o){
  float h = (p.y - BASE)/uShape.w; if (h < 0. || h > 1.) return 0.;
  vec3 q = p*uShape.z + uSeed;
  float big = fb(vec3(q.xz*.44, 3.7).xzy, 3)/.875;
  // Сохраняем живые просветы глубокого неба (особенно в зените над вишнями в «траве»)
  float cov = smoothstep(1.04 - uShape.x, 1.12 - uShape.x*.56, big);
  float top = mix(.28, 1., cov), prof = smoothstep(0., .09, h) * (1. - smoothstep(top*.42, top, h));
  vec3 w = q*4.4; w += (vn(q*3.2) - .5)*.92;
  float n = fb(w, o)/.97, billow = 1. - abs(n*2. - 1.);
  return clamp(cov*prof*2.25 - (1. - n)*1.38*(.40 + .92*h) - billow*.08, 0., 1.) * uShape.y;
}
void main(){
  vec2 dc = (vUv - .5) * 2.;
  float r = length(dc);
  if (r > 1.01) { gl_FragColor = vec4(0.); return; }
  float theta = min(r, 1.) * 1.5707963;
  float sinT = sin(theta), cosT = cos(theta);
  vec2 dirXZ = r > 1e-5 ? dc / r : vec2(0., 1.);
  vec3 d = vec3(dirXZ.x * sinT, max(cosT, .004), dirXZ.y * sinT);
  float t0 = BASE / max(d.y, .018), t1 = min((BASE + uShape.w) / max(d.y, .018), t0 + 13.);
  float T = 1., lit = 0., amb = 0.; const int N = 40; float dt = (t1 - t0)/float(N);
  float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  float c = dot(d, uL), hg = mix(.32, 1.85, pow(max(c*.5 + .5, 0.), 8.));
  for (int i = 0; i < N; i++) {
    vec3 p = d*(t0 + (float(i) + j)*dt); float s = dens(p, 6); if (s < .004) continue;
    float o = 0.; for (int k = 1; k <= 6; k++) o += dens(p + uL*float(k*k)*.032, 3)*(float(k)*.068);
    float a = 1. - exp(-s*dt*14.), beer = exp(-o*15.5), powder = 1. - .64*exp(-o*28. - s*3.2);
    lit += T*a*beer*powder*hg*1.52;
    amb += T*a*(.28 + .72*clamp((p.y - BASE)/uShape.w*1.55, 0., 1.));
    T *= 1. - a; if (T < .012) break;
  }
  float A = 1. - T; float far = smoothstep(.008, .085, d.y);
  gl_FragColor = vec4(A > 0. ? lit/A*.5 : 0., A > 0. ? amb/A : 0., clamp(t0*.045, 0., 1.), A*far);
}`;

const SKY_FN = /* glsl */`
uniform vec3 uZen, uMid, uHor, uMie, uGroundCol, uCloudLit, uCloudAmb, uSkyDir, uMoonDir;
uniform vec4 uSkyK; uniform float uCloudMix, uDrift, uStars, uEnv;
uniform sampler2D tCA, tCB; uniform float uTime;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
vec2 cloudDiskUV(vec3 d){
  // Медленное перетекание облаков по куполу без шва и растяжения у зенита
  float ca = cos(uDrift * 6.2831853), sa = sin(uDrift * 6.2831853);
  vec2 xz = vec2(d.x * ca - d.z * sa, d.x * sa + d.z * ca);
  float r = length(xz), th = atan(r, max(d.y, 0.));
  return vec2(.5) + xz * (th / (3.14159265 * max(r, 1e-5)));
}
vec4 sampleCloud(sampler2D tex, vec2 uv, vec3 d){
  vec4 k = texture2D(tex, uv);
  // Живая трёхслойная скульптурная кромка кучевых облаков на реальном экране — чёткая живописная фактура даже при взгляде в зенит из травы
  vec2 p = d.xz / max(d.y + .22, .22) * 3.8 + vec2(uDrift * 14., -uDrift * 9.);
  float detail = vn2(p) * .50 + vn2(p * 2.35 + 4.1) * .32 + vn2(p * 5.4 - 2.7) * .18;
  float edge = k.a * (1. - k.a);
  float sculpted = clamp(k.a + (detail - .48) * .56 * edge * 3.6, 0., 1.);
  k.a = smoothstep(.04, .92, sculpted);
  k.r = clamp(k.r * (.88 + .26 * detail), 0., 2.2);
  return k;
}
vec4 clouds(vec3 d){
  vec2 uv = cloudDiskUV(d);
  if (uCloudMix < .001) return sampleCloud(tCA, uv, d);
  if (uCloudMix > .999) return sampleCloud(tCB, uv, d);
  vec4 a = sampleCloud(tCA, uv, d), b = sampleCloud(tCB, uv, d);
  // Смешивание с учётом альфы без грязной каймы на переходах настроений
  float aa = a.a * (1. - uCloudMix), ba = b.a * uCloudMix, tot = max(aa + ba, 1e-4);
  return vec4((a.rgb * aa + b.rgb * ba) / tot, mix(a.a, b.a, uCloudMix));
}
vec3 estateSky(vec3 d){
  float y = max(d.y, 0.), c = dot(d, uSkyDir), path = 1./(y + .085);
  vec3 col = mix(uMid, uZen, smoothstep(.03, .72, pow(y, .76)));
  col = mix(uHor, col, 1. - exp(-y*uSkyK.x));
  col *= .92 + .13*c*c;
  float g = .74, hg = (1.-g*g)/pow(1. + g*g - 2.*g*c, 1.5), wide = pow(c*.5 + .5, 5.);
  col += uMie*(hg*.045 + wide*.28)*(.32 + .68*exp(-y*3.4)) * min(path*.30, 1.5);
  if (uStars > .001) { vec2 q = vec2(atan(d.x, d.z)*90., d.y*140.), i = floor(q); float s = h21(i); vec2 f = fract(q) - .5 - (vec2(h21(i+3.), h21(i+7.)) - .5)*.6; col += uStars*step(.982, s)*(1. - smoothstep(.0, .09, length(f)))*(s - .98)*42.*(.7 + .3*sin(uTime*2. + s*900.))*smoothstep(.1,.5,y);
    float m = dot(d, uMoonDir); vec3 e = d - uMoonDir*m; float r = length(e)/.0085; if (m > 0. && r < 1.) { float x = dot(e, normalize(vec3(-.6,.45,.4)))/.0085, z = dot(e, normalize(vec3(.3,.9,-.1)))/.0085; float lim = sqrt(max(0., 1. - z*z)); col += uStars*vec3(1.6,1.5,1.25)*smoothstep(-.1,.12, x + lim*.52)*(1. - smoothstep(.92, 1.,r)); } col += uStars*vec3(.10,.12,.17)*exp(-r*.16)*step(0.,m); }
  vec4 k = clouds(d);
  float silver = pow(max(c * .5 + .5, 0.), 6.) * (1. - k.a * .55) * .38;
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
