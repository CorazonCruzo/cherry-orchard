// Небо: релеевский градиент, ореол Ми вокруг солнца и объёмные кучевые облака.
// Облака один раз прочерчиваются лучами в купольную текстуру под каждое настроение, затем лишь дрейфуют.
import * as THREE from 'three';
import { G, SQUEEZE_GLSL } from '../render/shading.js';

const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y), mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fb(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++) { s += a*vn(p); p = p*2.07 + vec3(13.1,7.7,-5.3); a *= .5; } return s; }`;

const BAKE = /* glsl */`
varying vec2 vUv; uniform vec3 uL; uniform vec4 uShape; uniform vec3 uSeed; // uShape: покров, плотность, масштаб, толщина
${NOISE}
const float BASE = 1.25;
float dens(vec3 p, int o){
  float h = (p.y - BASE)/uShape.w; if (h < 0. || h > 1.) return 0.;
  vec3 q = p*uShape.z + uSeed;
  float big = fb(vec3(q.xz*.42, 3.7).xzy, 3)/.875, cov = smoothstep(1. - uShape.x, 1.06 - uShape.x*.62, big);
  float top = mix(.25, 1., cov), prof = smoothstep(0., .07, h) * (1. - smoothstep(top*.45, top, h));
  vec3 w = q*4.1; w += (vn(q*3.) - .5)*.9; float n = fb(w, o)/.97, billow = 1. - abs(n*2. - 1.);
  return clamp(cov*prof*2.1 - (1. - n)*1.30*(.42 + .9*h) - billow*.10, 0., 1.) * uShape.y;
}
void main(){
  float az = vUv.x*6.2831853, el = vUv.y*vUv.y*1.5707963; vec3 d = vec3(cos(el)*sin(az), sin(el), cos(el)*cos(az));
  float t0 = BASE/max(d.y, .012), t1 = min((BASE + uShape.w)/max(d.y, .012), t0 + 14.);
  float T = 1., lit = 0., amb = 0.; const int N = 30; float dt = (t1 - t0)/float(N);
  float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  float c = dot(d, uL), hg = mix(.34, 1.7, pow(max(c*.5 + .5, 0.), 9.));
  for (int i = 0; i < N; i++) {
    vec3 p = d*(t0 + (float(i) + j)*dt); float s = dens(p, 6); if (s < .004) continue;
    float o = 0.; for (int k = 1; k <= 5; k++) o += dens(p + uL*float(k*k)*.035, 3)*(float(k)*.07);
    float a = 1. - exp(-s*dt*13.), beer = exp(-o*15.), pow_ = 1. - .6*exp(-o*26. - s*3.);
    lit += T*a*beer*pow_*hg*1.45; amb += T*a*(.32 + .68*clamp((p.y - BASE)/uShape.w*1.5, 0., 1.)); T *= 1. - a; if (T < .015) break;
  }
  float A = 1. - T; float far = smoothstep(.004, .075, d.y);
  gl_FragColor = vec4(A > 0. ? lit/A*.5 : 0., A > 0. ? amb/A : 0., t0*.05, A*far);
}`;

const SKY_FN = /* glsl */`
uniform vec3 uZen, uMid, uHor, uMie, uGroundCol, uCloudLit, uCloudAmb, uSkyDir, uMoonDir; uniform vec4 uSkyK; uniform float uCloudMix, uDrift, uStars, uEnv; uniform sampler2D tCA, tCB; uniform float uTime;
vec4 clouds(vec3 d){ float el = asin(clamp(d.y, 0., 1.)); vec2 uv = vec2(fract(atan(d.x, d.z)/6.2831853 + uDrift), sqrt(el/1.5707963)); if (uCloudMix < .001) return textureLod(tCA, uv, 0.); if (uCloudMix > .999) return textureLod(tCB, uv, 0.); return mix(textureLod(tCA, uv, 0.), textureLod(tCB, uv, 0.), uCloudMix); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
vec3 estateSky(vec3 d){
  float y = max(d.y, 0.), c = dot(d, uSkyDir), path = 1./(y + .085);
  vec3 col = mix(uMid, uZen, smoothstep(.04, .75, pow(y, .8))); col = mix(uHor, col, 1. - exp(-y*uSkyK.x));
  col *= .92 + .13*c*c;                                                        // фаза Рэлея
  float g = .72, hg = (1.-g*g)/pow(1. + g*g - 2.*g*c, 1.5), wide = pow(c*.5 + .5, 5.);
  col += uMie*(hg*.045 + wide*.30)*(.35 + .65*exp(-y*3.2)) * min(path*.32, 1.6);   // ореол Ми, гуще у горизонта
  if (uStars > .001) { vec2 q = vec2(atan(d.x, d.z)*90., d.y*140.), i = floor(q); float s = h21(i); vec2 f = fract(q) - .5 - (vec2(h21(i+3.), h21(i+7.)) - .5)*.6; col += uStars*step(.982, s)*(1. - smoothstep(.0, .09, length(f)))*(s - .98)*42.*(.7 + .3*sin(uTime*2. + s*900.))*smoothstep(.1,.5,y);
    float m = dot(d, uMoonDir); vec3 e = d - uMoonDir*m; float r = length(e)/.0085; if (m > 0. && r < 1.) { float x = dot(e, normalize(vec3(-.6,.45,.4)))/.0085, z = dot(e, normalize(vec3(.3,.9,-.1)))/.0085; float lim = sqrt(max(0., 1. - z*z)); col += uStars*vec3(1.6,1.5,1.25)*smoothstep(-.1,.12, x + lim*.52)*(1. - smoothstep(.92, 1.,r)); } col += uStars*vec3(.10,.12,.17)*exp(-r*.16)*step(0.,m); }
  vec4 k = clouds(d);
  vec3 cc = uCloudLit*k.r*2. + uCloudAmb*(.35 + .65*k.g); cc = mix(cc, uHor*1.02 + uMie*wide*.30, clamp(k.b*.55 - .06, 0., .72));
  float disc = smoothstep(.99985, .99995, c)*uSkyK.y; col += disc*normalize(uMie + .001)*(1. - k.a*.97);
  col = mix(col, cc, k.a*uSkyK.z);
  if (uEnv > .5) col = mix(col, uGroundCol, (1. - smoothstep(-.05, .015, d.y))); else if (d.y < 0.) col = mix(col, uHor*.9, (1. - smoothstep(-.08, 0., d.y)));
  return col;
}`;

export class Sky {
  constructor(renderer, { width = 1024, height = 384 } = {}) {
    this.r = renderer; this.bakes = new Map(); this.w = width; this.h = height;
    this.u = { uSqueeze: G.uSqueeze,
      uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMie: { value: new THREE.Color() }, uGroundCol: { value: new THREE.Color(.12, .13, .07) }, uCloudLit: { value: new THREE.Color() }, uCloudAmb: { value: new THREE.Color() },
      uSkyDir: { value: new THREE.Vector3(0, .3, -1) }, uMoonDir: { value: new THREE.Vector3(-.5, .42, -.75).normalize() }, uSkyK: { value: new THREE.Vector4(5, 30, 1, 0) }, uCloudMix: { value: 0 }, uDrift: { value: 0 }, uStars: { value: 0 }, uEnv: { value: 0 }, tCA: { value: null }, tCB: { value: null }, uTime: G.uTime,
    };
    const make = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !env, depthFunc: THREE.LessEqualDepth, toneMapped: false, uniforms: env ? { ...this.u, uEnv: { value: 1 } } : this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD;\n${SKY_FN}\n${SQUEEZE_GLSL}\nvoid main(){ gl_FragColor = vec4(squeeze(estateSky(normalize(vD))), 1.); }` });
    const geo = new THREE.SphereGeometry(10, 48, 32);
    // Небо рисуется последним среди непрозрачных (строго до прозрачных): ранняя проверка глубины отбрасывает закрытые потолком, стенами и кронами пиксели.
    this.mesh = new THREE.Mesh(geo, make(false)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000; this.mesh.name = 'небо';
    this.env = new THREE.Scene(); const e = new THREE.Mesh(geo, make(true)); e.frustumCulled = false; this.env.add(e);
    this.bakeScene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.bakeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uL: { value: new THREE.Vector3() }, uShape: { value: new THREE.Vector4() }, uSeed: { value: new THREE.Vector3() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat); q.frustumCulled = false; this.bakeScene.add(q);
  }
  /** Облака настроения; повторный вызов берёт готовую текстуру. */
  clouds(key, dir, shape, seed) {
    if (this.bakes.has(key)) return this.bakes.get(key);
    const t = new THREE.WebGLRenderTarget(this.w, this.h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, type: THREE.HalfFloatType });
    const u = this.bakeMat.uniforms; u.uL.value.copy(dir); u.uShape.value.set(...shape); u.uSeed.value.set(...seed);
    const old = this.r.getRenderTarget(); this.r.setRenderTarget(t); this.r.render(this.bakeScene, this.cam); this.r.setRenderTarget(old);
    this.bakes.set(key, t.texture); return t.texture;
  }
}
