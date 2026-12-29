// Конвейер кадра: HDR-сцена с MSAA → воздух (контактная тень, лучи сквозь ветви и окна, низовой туман) → половинный сведённый кадр →
// глубина резкости и мягкий ореол из него → сведение: воздух, боке, ореол, ACESFilmic и цветовая партитура настроения → показ на холсте.
// Все буферы выделяются один раз, при открытии и при смене размера окна. Если кадру тесно, рисуется не меньший буфер, а меньшая
// часть прежнего (setShare): ни холст, ни буферы не пересоздаются на ходу — пересозданный холст на кадр остаётся пустым и вспыхивает.
import * as THREE from 'three';
import { G } from './shading.js';
import { U as ROOM, BEAM_GLSL } from '../rooms/light.js';
import { smooth } from '../core/util.js';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const GRAIN = .0025, v2 = () => ({ value: new THREE.Vector2(1, 1) }), K = { uK: v2(), uLim: v2(), uK2: v2(), uLim2: v2() };
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SHARE + fragmentShader, uniforms: { ...uniforms, ...K }, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
// uLens — тангенсы половинных углов: точка восстанавливается умножением, без обратной матрицы.
const DEPTH = /* glsl */`
  uniform highp sampler2D tDepth; uniform vec2 uLens, uClip;
  float viewZ(vec2 uv){
    float d = texture2D(tDepth, min(uv, uLim)*uK).x;
    return uClip.x*uClip.y / max((1.-d)*uClip.y + d*uClip.x, 1e-5);
  }
  vec3 viewAt(vec2 uv, float z){ return vec3((uv*2. - 1.)*uLens*z, -z); }
  vec3 viewPos(vec2 uv){ return viewAt(uv, viewZ(uv)); }
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
// uK — какая доля буфера занята кадром, uK2 — то же у половинных и меньших; vUv всегда 0…1 по кадру. За край занятой части не заглядываем: там лежит прошлое.
// wide разворачивает яркость, сжатую на время сглаживания (shading.js, squeeze).
const SQUEEZE = .7, SHARE = /* glsl */`uniform vec2 uK, uLim, uK2, uLim2;
  // GLSL ES 3.00. clamp сам по себе не обезвреживает NaN. Отбрасываем
  // испорченный отсчёт до накопления, ограничиваем HDR до упаковки в RT.
  bool invalid(vec4 v){ return any(isnan(v)) || any(isinf(v)); }
  vec3 hdr(vec3 c){ return any(isnan(c)) || any(isinf(c)) ? vec3(0.) : clamp(c, 0., 4096.); }
  vec3 displayRGB(vec3 c){ return min(hdr(c), vec3(1.)); }
  vec4 cleanAir(vec4 a){
    return invalid(a) ? vec4(1.,0.,800.,0.) : clamp(a, vec4(0.,0.,1e-5,0.), vec4(1.,4096.,60000.,1.));
  }
  vec3 wide(vec3 c){ c = hdr(c); return min(c/max(1. - ${SQUEEZE.toFixed(2)}*max(c.r, max(c.g, c.b)), .02), vec3(24.)); }
  vec4 F(sampler2D t, vec2 uv){ return texture2D(t, min(uv, uLim)*uK); } vec4 T(sampler2D t, vec2 uv){ return texture2D(t, min(uv, uLim2)*uK2); } vec4 T(sampler2D t, vec2 uv, vec2 px){ return texture2D(t, min(uv, 1. - .5*px)*uK2); }\n`;
const disc = (n, name) => `const vec2 ${name}[${n}] = vec2[${n}](${[...Array(n)].map((_, i) => { const r = Math.sqrt((i + 1) / n), a = (i + 1) * 2.39996323; return `vec2(${(r * Math.cos(a)).toFixed(5)}, ${(r * Math.sin(a)).toFixed(5)})`; }).join(', ')});`;

// Одинаковая граница для маршировки и для восстановления с меньшего
// разрешения. За переплётом полупиксель воздуха может принадлежать саду.
const HOUSE = /* glsl */`
  uniform float uHouse, uBeam;
  // Наружные грани с запасом на откосы, обшивку и погрешность depth.
  // У крыльца своя коробка, чтобы не гасить лучи в саду вдоль фасада.
  float houseEdge(vec3 p){
    return max(max(abs(p.x)-7.70, p.y-3.42), max(2.18-p.z, p.z-11.40));
  }
  float entryEdge(vec3 p){
    return max(max(7.32-p.x, p.x-9.56), max(abs(p.z-4.86)-.94, p.y-3.10));
  }
  bool covered(vec3 eye, vec3 end){
    return uHouse > .5 && ((houseEdge(eye) <= 0. && houseEdge(end) <= 0.) ||
      (entryEdge(eye) <= 0. && entryEdge(end) <= 0.));
  }
  float gardenRay(float ray, vec3 eye, vec3 end){
    // У кабинета собственный световой пучок в пределах x <= -1.5.
    if (ray > 0. && (uBeam <= .01 || min(eye.x, end.x) > -1.5) && covered(eye, end)) return 0.;
    return ray;
  }`;

// Воздух поверх цвета: контактная тень, туман, лучи. Одна формула для половинного кадра и для финала.
const AIR = /* glsl */`
  uniform vec3 uRayCol, uMistCol, uMistSun, uSunDir; uniform mat4 uCamM;
  vec3 withAir(vec3 c, vec3 a, vec2 uv){
    float lum = dot(c, vec3(.3,.6,.1)), ao = mix(a.x, 1., clamp(lum*.18, 0., .55)); c *= mix(vec3(ao), vec3(1.), vec3(.10,.03,.0));
    if (a.z > .001) { vec3 d = (uCamM*vec4(viewAt(uv, 1.), 0.)).xyz; d /= max(length(d), 1e-5); float s = pow(clamp(dot(d, uSunDir)*.5 + .5, 0., 1.), 5.); c = mix(c, mix(uMistCol, uMistSun, s), a.z); }
    return c + uRayCol*a.y;
  }`;

/** Объёмный шум для тумана и пыли: одна выборка вместо восьми хешей. */
function noiseTex() {
  const n = 32, d = new Uint8Array(n ** 3); let a = 77; for (let i = 0; i < d.length; i++) { a = Math.imul(a ^ a >>> 15, 0x2C1B3C6D) + 0x6D2B79F5 | 0; d[i] = (a ^ a >>> 13) >>> 24; }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.size = new THREE.Vector2(1, 1); this.share = 1; this.full = null; this.cut = null;
    this.opts = { ao: true, rays: true, dof: true, bloom: true, samples: 4 };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qs.matrixWorldAutoUpdate = false;
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.look = {
      exposure: 1, rays: .5, raysCol: new THREE.Color(1, .8, .5), bloom: .12, focus: 5, aperture: 0,
      shadowTint: new THREE.Color(.95, .97, 1.06), lightTint: new THREE.Color(1.03, 1, .95), sat: 1, contrast: 1, vignette: .3, fade: 0, roll: 1,
      mist: 0, mistCol: new THREE.Color(.7, .75, .85), mistSun: new THREE.Color(1, .9, .85), dust: 5, house: true, beam: false,
    };
    // общие для всех проходов: один объект на величину
    const D = { tDepth: { value: null }, uLens: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2(.05, 800) } }, A = { uRayCol: { value: new THREE.Color() }, uMistCol: { value: this.look.mistCol }, uMistSun: { value: this.look.mistSun }, uSunDir: G.uSunDir, uCamM: { value: new THREE.Matrix4() } }, air = { value: null };
    this.shared = { ...D, ...A, tAir: air };

    this.mAir = pass(/* glsl */`
      ${DEPTH} ${HOUSE}
      varying vec2 vUv; uniform highp sampler2D tShadow, tLow; uniform mediump sampler3D tNoise; uniform mat4 uShadowM, uCamM, uLowM; uniform vec2 uRes; uniform float uAO, uRays, uFar, uMist, uDust, uLowOn, uTime; uniform vec3 uSunDir, uAltDir; uniform vec4 uWind;
      ${BEAM_GLSL}
      ${disc(6, 'AOD')}
      float mn(vec3 p){ vec3 i = floor(p), f = p - i; return texture(tNoise, (i + f*f*(3. - 2.*f) + .5)/32.).r; }
      float hg(float c){ float g = .62; return (1. - g*g) / pow(1. + g*g - 2.*g*clamp(c, -1., 1.), 1.5); }
      // Туман лежит в низине: высота отсчитывается от склона, слой толще вдали, клочья плывут за ветром. У дома его нет.
      float mistAt(vec3 p, bool fine){ float fz = -p.z - 4., side = abs(p.x) - 7., d = max(fz, side + 2.2), g = -.72 - .075*clamp(fz - 1., 0., 45.)*smoothstep(0., 10., fz) - .0012*max(side, 0.)*max(side, 0.), h = p.y - g, top = mix(.34, 1.5, smoothstep(6., 46., d));
        float n = mn(vec3(p.x*.16 - uWind.w*.05, h*.55 - uTime*.012, p.z*.13 + uTime*.018));
        if (fine) n = n * .68 + mn(vec3(p.x*.47 + uTime*.03, h*1.3, p.z*.42 - uWind.w*.07)) * .32;
        return smoothstep(.26, .74, n)*exp(-max(h, 0.)*max(h, 0.)/(top*top))*smoothstep(3., 13., d)*mix(.42, 1., smoothstep(8., 34., d)); }
      void main(){
        float z = viewZ(vUv); vec3 p = viewAt(vUv, z);
        float n = ign(gl_FragCoord.xy), ao = 1.;
        if (uAO > 0. && z < 60.) {
          vec2 px = 1./uRes;
          vec3 l = p - viewPos(vUv - vec2(px.x,0.)), r = viewPos(vUv + vec2(px.x,0.)) - p, d = p - viewPos(vUv - vec2(0.,px.y)), u = viewPos(vUv + vec2(0.,px.y)) - p;
          // Вторая производная глубины: на гладкой плоскости (потолок, двери, печь, самовар) даже под острым углом = 0, а на траве и листве скачет резко!
          float curv = max(abs(l.z - r.z), abs(d.z - u.z)) / max(z, .45);
          float smoothSurf = 1. - smoothstep(.014, .052, curv);
          if (smoothSurf > .01) {
            vec3 dx = abs(l.z) < abs(r.z) ? l : r, dy = abs(d.z) < abs(u.z) ? d : u;
            vec3 N = cross(dx, dy);
            // На вырожденной паре соседей нулевая нормаль даёт нулевую тень.
            N *= inversesqrt(max(dot(N,N), 1e-24));
            float occ = 0., R = mix(.18, .92, smoothstep(1., 14., z)), a = n*6.2831853, ca = cos(a), sa = sin(a);
            float rad = clamp(R / max(z * uLens.y, 1e-5) * .5, .004, .11); mat2 rot = mat2(ca, sa, -sa, ca); vec2 asp = vec2(uRes.y/uRes.x, 1.)*rad*(.76 + .24*n);
            for (int i = 0; i < 6; i++) {
              vec2 o = rot*AOD[i]*length(AOD[i])*asp;   // гуще у самой точки: контактная тень
              vec3 q = viewPos(vUv + o) - p; float len = length(q);
              occ += max(0., dot(q/max(len, 1e-5), N) - .14) * (1. - smoothstep(R*.22, R, len));
            }
            ao = clamp(1. - occ / 6. * 1.95, 0., 1.);
            ao = mix(1., ao, smoothSurf * (1. - smoothstep(24., 50., z)));
          }
        }
        vec3 eye = uCamM[3].xyz, dir = (uCamM * vec4(p, 0.)).xyz; float far = length(dir); dir /= max(far, 1e-5);
        float ray = 0.;
        if (uRays > 0.) {
          float len = min(far, uFar), acc = 0., dusty = 0., room = 0.;
          // Отрезок между двумя точками внутри дома целиком в помещении.
          vec3 end = eye + dir*len;
          bool interior = covered(eye, end);
          // 12 сглаженных шагов по глубине; лучи живут строго в садовом воздухе за пределами веранды и дома — ноль прямоугольников света на потолке и резьбе!
          if (!interior) for (int i = 0; i < 12; i++) {
            float k = (float(i) + mix(.5, n, .72)) / 12., t = k*k*len;
            float nearFade = smoothstep(2.2, 5.2, t);
            float seg = k * len * (2./12.) * exp(-t*.045) * nearFade;
            if (seg < 1e-4) continue;
            vec3 q = eye + dir*t;
            float home = uHouse > .5 ? min(houseEdge(q), entryEdge(q)) : 1.;
            // Вдоль карниза последний отрезок входит в солнечный воздух постепенно.
            float porch = max(max(-2.62 - q.z, q.z - 2.62), max(abs(q.x) - 5.05, q.y - 3.25));
            seg *= smoothstep(-.12, .32, porch) * smoothstep(0., .36, home);
            if (seg < 1e-4) continue;
            float lit;
            // 2×2 мягкая выборка по карте теней: дрожащие на ветру веточки вишен не вызывают мерцания солнечного воздуха
            vec4 s = uShadowM * vec4(q, 1.); vec2 e = abs(s.xy - .5);
            if (max(e.x, e.y) < .497) {
              float d = 2.8 / 2048.;
              float v0 = smoothstep(-.007, .004, texture2D(tShadow, s.xy + vec2(-d, -d)).r - s.z);
              float v1 = smoothstep(-.007, .004, texture2D(tShadow, s.xy + vec2( d, -d)).r - s.z);
              float v2 = smoothstep(-.007, .004, texture2D(tShadow, s.xy + vec2(-d,  d)).r - s.z);
              float v3 = smoothstep(-.007, .004, texture2D(tShadow, s.xy + vec2( d,  d)).r - s.z);
              lit = (v0 + v1 + v2 + v3) * .25;
            } else lit = 1.;
            acc += lit * seg;
          }
          if (uBeam > .01 && uAltDir.x < -1e-5) { vec2 b = beamSpan(eye, dir, len, uAltDir); if (b.y > b.x) { float st = (b.y - b.x)/6.; for (int i = 0; i < 6; i++) { vec3 q = eye + dir*(b.x + (float(i) + n)*st); float mote = mn(q*vec3(2.3, 2.8, 2.3) + vec3(uTime*.03, -uTime*.02, uTime*.017)) * .7 + mn(q*vec3(5.1, 4.4, 5.1) - vec3(uTime*.02, uTime*.015, 0.)) * .3; room += st*studyBeam(q, uAltDir)*(.38 + 1.15*mote); } } }
          float k = hg(dot(dir, uSunDir))*.08 + .018; ray = (acc + dusty*uDust)*k + room*uDust*uBeam*(hg(dot(dir, uAltDir))*.05 + .035);
        }
        float mist = 0.;
        if (uMist > .002) {
          float len = min(far, 110.), acc = 0.;
          float t0 = 0.; if (eye.y > .9) t0 = dir.y < -.001 ? min((eye.y - .9)/-dir.y, len) : len; if (dir.z < -.01) t0 = max(t0, (eye.z + 6.)/-dir.z); else if (eye.z > -6.) t0 = len;
          if (t0 < len) { float span = len - t0; for (int i = 0; i < 6; i++) { float a = (float(i) + n)/6.; acc += mistAt(eye + dir*(t0 + a*a*span), i < 3)*a*span*(2./6.); } mist = 1. - exp(-acc*uMist*.105); }
        }
        gl_FragColor = cleanAir(vec4(ao, ray, z, mist));
      }`, { ...D, uCamM: A.uCamM, tShadow: G.tSunWide, tNoise: { value: noiseTex() }, uShadowM: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uAO: { value: 1 }, uRays: { value: 1 }, uFar: { value: 34 }, uSunDir: G.uSunDir, uAltDir: ROOM.uAltDir, tLow: ROOM.tLow, uLowM: ROOM.uLowM, uLowOn: ROOM.uLowOn, uWind: G.uWind, uTime: G.uTime, uMist: { value: 0 }, uDust: { value: 5 }, uBeam: { value: 11.8 }, uHouse: { value: 1 } });

    const mask = { uHouse: this.mAir.uniforms.uHouse, uBeam: this.mAir.uniforms.uBeam };
    this.mBlur = pass(/* glsl */`
      ${HOUSE}
      uniform mat4 uCamM; uniform vec2 uLens;
      varying vec2 vUv; uniform sampler2D tA; uniform vec2 uStep; uniform float uRayOnly;
      void main(){
        vec4 c = cleanAir(T(tA, vUv));
        // Двухпроходный мягкий cross-bilateral: оцениваем наклон плоскости (dz по обе стороны),
        // чтобы на пологих потолках, дверях, печи и самоваре сглаживание не отключалось и полностью гасило шум ign()!
        vec4 p1 = cleanAir(T(tA, vUv + uStep)), m1 = cleanAir(T(tA, vUv - uStep));
        float slopeZ = min(abs(p1.z - c.z), abs(c.z - m1.z));
        float sa = c.x, wa = 1., kAo = 1./(c.z*.055 + slopeZ*1.6 + .022);
        vec2 sr = c.yw; float wr = 1., kRay = 1./(c.z*.38 + 1.4);
        for (int i = -3; i <= 3; i++) { if (i == 0) continue;
          if (uRayOnly > .5 && abs(i) > 2) continue;
          vec4 q = cleanAir(T(tA, vUv + uStep*float(i)));
          float dz = abs(q.z - c.z);
          float ga = exp(-float(i*i)*.20), ka = ga * exp(-dz*kAo);
          sa += q.x*ka; wa += ka;
          float gr = exp(-float(i*i)*.16), kr = gr * exp(-dz*kRay);
          sr += q.yw*kr; wr += kr; }
        sr /= max(wr, 1e-4);
        if (uRayOnly > .5 && uStep.y > 0.) {
          vec3 p = vec3((vUv*2. - 1.) * uLens, -1.) * c.z;
          sr.x = gardenRay(sr.x, uCamM[3].xyz, (uCamM * vec4(p, 1.)).xyz);
        }
        gl_FragColor = vec4(sa/max(wa, 1e-4), sr.x, c.z, sr.y);
      }`, { ...mask, uLens: D.uLens, uCamM: A.uCamM, tA: { value: null }, uStep: { value: new THREE.Vector2() }, uRayOnly: { value: 0 } });

    // Половинный кадр: цвет с воздухом и расстояние в альфе. Из него растут боке и ореол.
    this.mHalf = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tCol, tAir; uniform float uHasAir;
      ${DEPTH} ${AIR}
      void main(){
        vec3 c = wide(F(tCol, vUv).rgb);
        if (uHasAir > .5) {
          vec4 a = cleanAir(T(tAir, vUv));
          gl_FragColor = vec4(hdr(withAir(c, a.xyw, vUv)), a.z);
        } else gl_FragColor = vec4(c, viewZ(vUv));
      }`, { ...D, ...A, tCol: { value: null }, tAir: air, uHasAir: { value: 1 } });

    this.mDown = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uKnee;
      vec3 S(vec2 o){ return hdr(T(tA, vUv + o*uPx, uPx).rgb); }
      float kw(vec3 c){ return 1. / (1. + max(c.r, max(c.g, c.b))); }
      void main(){
        vec3 c0 = S(vec2(0.)), c1 = S(vec2(-1.,-1.)), c2 = S(vec2(1.,-1.)), c3 = S(vec2(-1.,1.)), c4 = S(vec2(1.,1.)), c;
        if (uKnee > 0.) {
          // Усреднение Кариса гасит «светлячки» на субпиксельных травинках и лепестках при повороте камеры
          float w0 = .25*kw(c0), w1 = .1875*kw(c1), w2 = .1875*kw(c2), w3 = .1875*kw(c3), w4 = .1875*kw(c4);
          c = (c0*w0 + c1*w1 + c2*w2 + c3*w3 + c4*w4) / max(w0 + w1 + w2 + w3 + w4, 1e-4);
          float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uKnee*.35, uKnee*1.6, l); c = c / (1. + l*.06);
        } else {
          c = c0*.25 + (c1 + c2 + c3 + c4)*.1875;
        }
        gl_FragColor = vec4(hdr(c), 1.);
      }`, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uKnee: { value: 0 } });
    // Объединённый проход 1/4 разрешения для bloom без DOF: 13-точечное перекрывающееся ядро Кариса (убирает пульсацию просветов сквозь резной подзор веранды!)
    this.mDownAir = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tCol, tAir; uniform float uHasAir, uKnee; uniform vec2 uPx;
      ${DEPTH} ${AIR}
      vec3 S(vec2 o){ vec2 uv = vUv + o*uPx; vec3 c = wide(F(tCol, uv).rgb); if (uHasAir > .5) c = withAir(c, cleanAir(T(tAir, uv)).xyw, uv); return hdr(c); }
      float kw(vec3 c){ return 1. / (1. + max(c.r, max(c.g, c.b))); }
      void main(){
        vec3 s0 = S(vec2(0.)), s1 = S(vec2(-.55,-.55)), s2 = S(vec2(.55,-.55)), s3 = S(vec2(-.55,.55)), s4 = S(vec2(.55,.55));
        vec3 s5 = S(vec2(-1.15,0.)), s6 = S(vec2(1.15,0.)), s7 = S(vec2(0.,-1.15)), s8 = S(vec2(0.,1.15));
        vec3 s9 = S(vec2(-1.25,-1.25)), s10 = S(vec2(1.25,-1.25)), s11 = S(vec2(-1.25,1.25)), s12 = S(vec2(1.25,1.25));
        float w0 = .14*kw(s0), w1 = .10*kw(s1), w2 = .10*kw(s2), w3 = .10*kw(s3), w4 = .10*kw(s4);
        float w5 = .07*kw(s5), w6 = .07*kw(s6), w7 = .07*kw(s7), w8 = .07*kw(s8);
        float w9 = .045*kw(s9), w10 = .045*kw(s10), w11 = .045*kw(s11), w12 = .045*kw(s12);
        vec3 c = (s0*w0 + s1*w1 + s2*w2 + s3*w3 + s4*w4 + s5*w5 + s6*w6 + s7*w7 + s8*w8 + s9*w9 + s10*w10 + s11*w11 + s12*w12)
               / max(w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12, 1e-4);
        float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uKnee*.40, uKnee*1.65, l); c = c / (1. + l*.07);
        gl_FragColor = vec4(hdr(c), 1.);
      }`, { ...D, ...A, tCol: this.mHalf.uniforms.tCol, tAir: air, uHasAir: this.mHalf.uniforms.uHasAir, uPx: { value: new THREE.Vector2() }, uKnee: { value: 1.52 } });
    this.mUp = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uPx; uniform float uMix;
      vec3 S(vec2 o){ return hdr(T(tA, vUv + o*uPx, uPx).rgb); }
      void main(){
        // Точная билинейная форма ядра [1,2,1]^2/16: 4 выборки вместо 9 с тем же самым ореолом
        vec3 c = (S(vec2(-.5,-.5)) + S(vec2(.5,-.5)) + S(vec2(-.5,.5)) + S(vec2(.5,.5)))*.25;
        gl_FragColor = vec4(hdr(mix(T(tB, vUv, uPx*.5).rgb, c, uMix)), 1.);
      }`, { tA: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() }, uMix: { value: .6 } });

    this.mDof = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tHalf; uniform vec2 uPx; uniform float uFocus, uAp, uMax;
      ${DEPTH}
      ${disc(24, 'BOKEH')}
      float coc(float z){ return clamp(uAp * (1. - uFocus/max(z,.05)), -uMax*.7, uMax); }
      vec3 tame(vec3 q){ q = hdr(q); return q / (1. + max(q.r, max(q.g, q.b))); }
      void main(){
        // Один отсчёт depth не описывает весь блок 2×2. Приоритет
        // ближнему контуру, чтобы фон не перетекал поверх тонкой латуни.
        vec2 h = .25 * uPx;
        vec4 z4 = vec4(viewZ(vUv-h), viewZ(vUv+h), viewZ(vUv+vec2(h.x,-h.y)), viewZ(vUv+vec2(-h.x,h.y)));
        float z = min(min(z4.x,z4.y), min(z4.z,z4.w));
        float own = abs(coc(z)), most = own, maxC = max(uAp, .7 * uMax); vec3 c = tame(T(tHalf, vUv).rgb); float tot = 1.;
        for (int i = 0; i < 24; i++) {
          float rad = sqrt(float(i + 1)/24.)*uMax; if (rad - 1.2 > maxC) break;
          vec2 uv = vUv + BOKEH[i]*uPx*uMax;
          float sz = viewZ(uv), s = abs(coc(sz)); if (sz > z) s = min(s, own*2.); else if (sz < z - .02*z) most = max(most, s*smoothstep(rad - 1.2, rad + 1.2, s));
          c += mix(c/tot, tame(T(tHalf, uv).rgb), smoothstep(rad - 1.2, rad + 1.2, s)); tot += 1.;
        }
        c /= tot;
        gl_FragColor = vec4(hdr(c / max(1. - max(c.r, max(c.g, c.b)), .02)), most);
      }`, { ...D, tHalf: { value: null }, uPx: { value: new THREE.Vector2() }, uFocus: { value: 4 }, uAp: { value: 0 }, uMax: { value: 9 } });

    this.mSoft = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx;
      void main(){
        vec4 d = (T(tA, vUv + vec2(-.5,-.5)*uPx) + T(tA, vUv + vec2(.5,-.5)*uPx)
                + T(tA, vUv + vec2(-.5,.5)*uPx) + T(tA, vUv + vec2(.5,.5)*uPx))*.25;
        gl_FragColor = invalid(d) ? vec4(0.) : max(d, vec4(0.));
      }`, { tA: { value: null }, uPx: { value: new THREE.Vector2() } });

    // История хранит готовый цвет и логарифм глубины. Матрица переводит
    // точку из координат текущего глаза прямо в предыдущий кадр.
    this.prevVP = new THREE.Matrix4();
    this.prevEye = new THREE.Vector3();
    this.prevRotation = new THREE.Quaternion();
    this.prevFov = 0;
    const history = { tPrev: { value: null }, uPrev: { value: new THREE.Matrix4() },
      uHistory: { value: 0 }, uTravel: { value: 0 }, uFlight: { value: 0 }, uPan: { value: 0 } };
    const { uFocus, uAp, uMax } = this.mDof.uniforms;
    this.mFinal = pass(/* glsl */`
      uniform float uFocus, uAp, uMax;
      varying vec2 vUv; uniform sampler2D tCol, tBloom, tDof, tAir; uniform float uBloom, uDof, uSat, uContrast, uVig, uFade, uAspect, uHasAir, uRoll, uGrain; uniform vec3 uShT, uLiT; uniform vec2 uAirPx, uPx;
      uniform sampler2D tPrev; uniform mat4 uPrev; uniform float uHistory, uTravel, uFlight, uPan;
      #include <common>
      #include <tonemapping_pars_fragment>
      ${DEPTH} ${AIR} ${HOUSE}
      float depthCode(float z){ return clamp((log2(max(z, 1e-5)) + 5.) / 16., 0., 1.); }
      void main(){
        float z = viewZ(vUv);
        vec3 src = hdr(F(tCol, vUv).rgb);
        float rangeY = 0.;
        if (uHistory >= 0.) {
          // На перелёте плавно поворачиваем те же четыре пробы на диагонали.
          // Полпикселя билинейной интерполяции дают ядро [1 2 1] по обеим осям.
          vec2 ex = uPx * mix(vec2(1., 0.), vec2(.5, .5), uFlight);
          vec2 ey = uPx * mix(vec2(0., 1.), vec2(-.5, .5), uFlight);
          vec3 l0 = hdr(F(tCol, vUv-ex).rgb), r0 = hdr(F(tCol, vUv+ex).rgb);
          vec3 d0 = hdr(F(tCol, vUv-ey).rgb), t0 = hdr(F(tCol, vUv+ey).rgb);
          vec3 lo = min(src, min(min(l0,r0), min(d0,t0))), hi = max(src, max(max(l0,r0), max(d0,t0)));
          rangeY = dot(hi-lo, vec3(.3,.6,.1));
          // Фильтруем преимущественно одиночные экстремумы. На прямой
          // границе берём вдоль неё, на пологом градиенте сохраняем центр.
          vec3 xx = .5*(l0+r0), yy = .5*(d0+t0);
          float wx = .018 + length(l0-r0), wy = .018 + length(t0-d0);
          vec3 local = (wy*xx + wx*yy)/(wx+wy);
          // В движении меняется покрытие субпиксельных щелей и листьев.
          // Используем те же четыре пробы поперёк контрастных штрихов.
          float weight = mix(.22*smoothstep(.045,.22,rangeY), .5*smoothstep(.014,.105,rangeY), uPan);
          src = mix(src, mix(local, .5*(xx+yy), mix(.6*uPan, 1., uFlight)), mix(weight, 1., uFlight));
        }
        vec3 c = wide(src);
        if (uHasAir > .5) {
          vec2 tc = vUv / uAirPx - .5, f = clamp(fract(tc), 0., 1.), base = (floor(tc) + .5) * uAirPx;
          float aoAcc = 0., aoW = 0., airW = 0.; vec2 airAcc = vec2(0.);
          for (int i = 0; i < 4; i++) {
            float fx = float(i & 1), fy = float(i >> 1);
            float bw = (fx > .5 ? f.x : 1. - f.x) * (fy > .5 ? f.y : 1. - f.y);
            vec4 a = cleanAir(T(tAir, base + vec2(fx, fy) * uAirPx));
            float dz = abs(a.z - z) / max(z, .25);
            // Не нормализуем четыре почти нулевых веса за силуэтом
            // в полный солнечный луч на передней кромке.
            float ka = bw / (1. + dz * 100.), kr = bw / (1. + dz * 36.);
            aoAcc += a.x*ka; aoW += ka; airAcc += a.yw*kr; airW += kr;
          }
          float ao = 1. + (aoAcc - aoW)/max(aoW, .11);
          airAcc.x = gardenRay(airAcc.x, uCamM[3].xyz, (uCamM * vec4(viewAt(vUv,z), 1.)).xyz);
          c = withAir(c, vec3(ao, airAcc/max(airW, .075)), vUv);
        }
        if (uDof > .5) {
          vec4 d = T(tDof, vUv);
          // На открытой диафрагме у самовара кадр половинного разрешения
          // смешивает радиус боке сада с контуром. Ограничиваем его по глубине
          // самого пикселя. На меньших диафрагмах сохраняем мягкое сведение.
          float own = abs(uAp * (1. - uFocus / max(z, .05)));
          float radius = mix(d.a, min(d.a, own), smoothstep(.75*uMax, uMax, uAp));
          if (!invalid(d)) c = mix(c, d.rgb, smoothstep(.55, 1.7, radius));
        }
        if (uBloom > 0.) c += hdr(T(tBloom, vUv, uAirPx * 2.).rgb) * uBloom;
        vec2 q = (vUv - .5) * vec2(mix(1., uAspect, .45), 1.); float v = smoothstep(.28, .95, length(q)); c *= 1. - uVig*v*v;
        c = ACESFilmicToneMapping(hdr(c));
        c = pow(displayRGB(c), vec3(1./2.2));
        float l = dot(c, vec3(.299,.587,.114));
        c *= mix(uShT, uLiT, smoothstep(.12, .82, l));
        c = mix(vec3(l), c, uSat);
        c = mix(vec3(.46), c, uContrast);
        // «выцветание»: память и старая бумага, канал драматургии
        c = mix(c, mix(vec3(l)*vec3(1.02,.96,.86) + vec3(.05,.045,.035), c, .28), uFade);
        // Мягкое плечо: солнце на скатерти, пионах и вишне округляется к тёплому белому и не упирается в край бумаги. Полутона и тени не трогаются вовсе.
        float m = max(c.r, max(c.g, c.b));
        if (m > .74) { float k = m - .74, t = .74 + k/(1. + k*1.35); c = mix(c, mix(c*(t/m), vec3(t)*vec3(1., .985, .945), smoothstep(.74, 1.15, m)*.22), uRoll); }
        c = displayRGB(c);
        if (uHistory > 0.) {
          vec4 prev = uPrev * vec4(viewAt(vUv, z), 1.);
          vec2 uv = .5 + .5*prev.xy/max(prev.w, .001);
          vec2 delta = (uv-vUv)/uPx;
          float motion = length(delta);
          if (!invalid(prev) && prev.w > 0. && all(lessThan(abs(uv-.5), .5-uPx)) && motion < 96.) {
            // Смягчаем билинейную интерполяцию истории, чтобы при долгом
            // панорамировании не расползались тонкие вертикали и тычинки.
            vec2 f = fract(uv/uPx - .5);
            vec4 old = F(tPrev, uv + .38*(smoothstep(0.,1.,f)-f)*uPx);
            if (invalid(old)) old = vec4(c, 0.);
            // Без параллакса совпадает сам луч даже на границе двух глубин.
            // При обходе сбрасываем историю вновь открывшегося фона.
            float parallax = smoothstep(.0002, .004, uTravel/max(z,.1));
            float reject = parallax*smoothstep(.005, .023, abs(old.a-depthCode(prev.w)));
            // На 4× MSAA даже доля пикселя может переключить одну из четырёх
            // проб. При параллаксе даём вновь открывшемуся фону больший вес.
            float pan = smoothstep(.02, mix(.17, .46, parallax), motion);
            float w = uHistory * mix(.28, .79, pan) * (1. - reject) * (1. - smoothstep(50.,96.,motion));
            // Ограничиваем след от ветра, движущихся предметов и смены света
            // локальным контрастом, сохраняя оттенок предыдущего отсчёта.
            vec3 diff = old.rgb - c;
            float limit = min(.18, .018 + .60*rangeY);
            float err = max(abs(diff.r),max(abs(diff.g),abs(diff.b)));
            c += diff * w * min(1., limit/max(err,.0001)) * (1.-smoothstep(.21,.46,err));
          }
        }
        gl_FragColor = vec4(displayRGB(c + (ign(gl_FragCoord.xy) - .5)*uGrain), depthCode(z));
      }`, { ...D, ...A, ...mask, ...history, uFocus, uAp, uMax, tAir: air, uHasAir: this.mHalf.uniforms.uHasAir, uAirPx: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, toneMappingExposure: { value: 1 }, tCol: this.mHalf.uniforms.tCol, tBloom: { value: null }, tDof: { value: null }, uBloom: { value: .1 }, uDof: { value: 0 }, uSat: { value: 1 }, uContrast: { value: 1 }, uVig: { value: .3 }, uFade: { value: 0 }, uRoll: { value: 1 }, uGrain: { value: 0 }, uAspect: { value: 1 }, uShT: { value: this.look.shadowTint }, uLiT: { value: this.look.lightTint } });

    // Показ один к одному, при неполной доле — увеличение Catmull–Rom.
    this.mShow = pass(/* glsl */`
      varying vec2 vUv; uniform sampler2D tA; uniform vec2 uSize; uniform float uGrain, uCrisp;
      void main(){
        float grain = (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5)*uGrain;
        if (all(equal(uK, vec2(1.)))) { gl_FragColor = vec4(displayRGB(F(tA, vUv).rgb + grain), 1.); return; }
        vec2 px = 1./uSize, p = vUv*uSize - .5, i = floor(p), f = p - i; i += .5;
        vec2 w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w12 = w1 + w2, o = w2/max(w12, vec2(1e-4));
        vec3 a = F(tA, (i + vec2(o.x, -1.))*px).rgb, b = F(tA, (i + vec2(-1., o.y))*px).rgb, m = F(tA, (i + o)*px).rgb, d = F(tA, (i + vec2(2., o.y))*px).rgb, e = F(tA, (i + vec2(o.x, 2.))*px).rgb;
        float wa = w12.x*w0.y, wb = w0.x*w12.y, wm = w12.x*w12.y, wd = w3.x*w12.y, we = w12.x*w3.y;
        vec3 c = (a*wa + b*wb + m*wm + d*wd + e*we)/max(wa + wb + wm + wd + we, 1e-4), lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
        c += (c - (a + b + d + e)*.25)*uCrisp; c = clamp(c, lo, hi);
        gl_FragColor = vec4(displayRGB(c + grain), 1.);
      }`, { tA: { value: null }, uSize: { value: new THREE.Vector2() }, uGrain: { value: GRAIN }, uCrisp: { value: 0 } });
  }

  /** Холст cw×ch и наибольший размер кадра w×h. Вызывается при открытии и при смене размера окна — больше никогда. */
  setSize(cw, ch, w, h) {
    w = Math.max(1, w); h = Math.max(1, h);
    this.canvas = [cw, ch]; if (this.full && this.full[0] === w && this.full[1] === h && this.main.samples === this.opts.samples) return;
    this.dispose(); this.full = [w, h]; this.cut = null;
    const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(w, h, { ...hdr, depthBuffer: true, depthTexture: depth, samples: this.opts.samples });
    // половинные и меньшие — от размера, кратного 32: тогда любая доля кадра делится пополам пять раз без остатка
    const W = Math.ceil(w / 32) * 32, H = Math.ceil(h / 32) * 32, rt = (k, o = hdr) => new THREE.WebGLRenderTarget(W >> k, H >> k, o), near = { ...hdr, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, glow = { ...hdr, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' };
    this.air = [rt(1, near), rt(1, near)]; this.half = rt(1); this.dof = rt(1); this.soft = rt(1);
    // Два листа RGBA8 занимают столько же, сколько старый лист RGBA16F.
    const page = () => new THREE.WebGLRenderTarget(w, h, { ...hdr, type: THREE.UnsignedByteType });
    this.page = page(); this.previous = page(); this.down = [2, 3, 4, 5].map(k => rt(k, glow)); this.up = [2, 3, 4].map(k => rt(k, glow));
    // Прогрев и первый кадр после resize не должны читать старую память.
    const r = this.r, was = r.getRenderTarget(), color = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha();
    try {
      r.setClearColor(0, 0);
      for (const t of [this.page, this.previous]) {
        r.setRenderTarget(t);
        r.clear(true, false, false);
      }
    } finally {
      r.setRenderTarget(was);
      r.setClearColor(color, alpha);
    }
    this.hasHistory = false;
    this.mFinal.uniforms.tPrev.value = this.previous.texture;
    this.shared.tDepth.value = this.previous.texture;
    this.mDof.uniforms.tHalf.value = this.previous.texture;
    this.mSoft.uniforms.tA.value = this.dof.texture;
    this.whole = [this.main, this.page, this.previous]; this.parts = [...this.air, this.half, this.dof, this.soft, ...this.down, ...this.up]; this.setShare(this.share);
  }
  /** Доля полного кадра по стороне, 0…1. Меняется хоть каждый кадр и ничего не стоит: сдвигается только окно просмотра. Шаг — 32 точки. */
  setShare(k) {
    this.share = k; const [W, H] = this.full, all = k > .995, cut = (n, k) => n < 32 ? n : Math.min(Math.floor(n / 32) * 32, Math.max(64, Math.round(n * k / 32) * 32)), w = all ? W : cut(W, k), h = all ? H : cut(H, k), id = w * 1e5 + h; if (this.cut === id) return; this.cut = id; this.hasHistory = false; this.size.set(w, h);
    const p = this.parts[0], x = w === W ? 1 : w / (p.width * 2), y = h === H ? 1 : h / (p.height * 2); K.uK.value.set(w / W, h / H); K.uLim.value.set(1 - .5 / w, 1 - .5 / h); K.uK2.value.set(x, y); K.uLim2.value.set(1 - 1 / w, 1 - 1 / h);
    for (const t of this.whole) t.viewport.set(0, 0, w, h); for (const t of this.parts) t.viewport.set(0, 0, Math.round(t.width * x), Math.round(t.height * y));
  }
  dispose() { for (const t of this.full ? [...this.whole, ...this.parts] : []) t.dispose(); }

  /** Собрать программы и буферы всех проходов под завесой: первый крупный план и первая уступка не должны запинаться. */
  warm() {
    const keep = this.share, dof = [this.mDof, this.dof, this.mSoft, this.soft, this.mShow, this.page]; for (const t of [...this.whole, ...this.parts]) this.r.initRenderTarget(t);
    const clear = this.r.autoClear; this.r.autoClear = false; this._draw(dof[0], dof[1]); this._draw(dof[2], dof[3]); this.mShow.uniforms.tA.value = this.page.texture; this.mShow.uniforms.uSize.value.copy(this.size); this._draw(this.mShow, null); this.r.setRenderTarget(null); this.r.autoClear = clear; this.setShare(keep);
  }
  /** Пошаговый прогрев проходов постобработки: отдаёт кадр заставке между буферами и шейдерами. */
  async warmAsync(yieldFn) {
    const keep = this.share;
    for (const t of [...this.whole, ...this.parts]) this.r.initRenderTarget(t);
    await yieldFn();
    for (const [m, t] of [[this.mDof, this.dof], [this.mSoft, this.soft]]) {
      const clear = this.r.autoClear; this.r.autoClear = false;
      this._draw(m, t); this.r.setRenderTarget(null); this.r.autoClear = clear;
      await yieldFn();
    }
    const clear = this.r.autoClear; this.r.autoClear = false;
    this.mShow.uniforms.tA.value = this.page.texture; this.mShow.uniforms.uSize.value.copy(this.size);
    this._draw(this.mShow, null); this.r.setRenderTarget(null); this.r.autoClear = clear;
    this.setShare(keep);
    await yieldFn();
  }

  _draw(material, target) { this.quad.material = material; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }

  render(scene, camera, sun, inFlight = false) {
    const r = this.r, L = this.look, o = this.opts, { x: w, y: h } = this.size, S = this.shared, hw = this.half.viewport.z, hh = this.half.viewport.w;
    r.setRenderTarget(this.main); G.uSqueeze.value = SQUEEZE; try { r.render(scene, camera); } finally { G.uSqueeze.value = 0; }
    const auto = r.shadowMap.autoUpdate, clear = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = false;   // каждый проход закрашивает всё: очищать нечего
    const e = camera.projectionMatrixInverse.elements; S.tDepth.value = this.main.depthTexture; S.uLens.value.set(e[0], e[5]); S.uClip.value.set(camera.near, camera.far); S.uCamM.value.copy(camera.matrixWorld);
    const rays = o.rays && L.rays > 1e-4, mist = L.mist > .002, air = o.ao || rays || mist;
    S.uRayCol.value.copy(L.raysCol).multiplyScalar(rays ? L.rays : 0);
    if (air) {
      const u = this.mAir.uniforms; u.uShadowM.value.copy(sun.shadow.matrix);
      u.uRes.value.set(hw, hh); u.uAO.value = o.ao ? 1 : 0; u.uRays.value = rays ? 1 : 0; u.uMist.value = L.mist; u.uDust.value = L.dust; u.uBeam.value = L.beam && L.dust > .01 ? 11.8 : 0; u.uHouse.value = L.house ? 1 : 0;
      this._draw(this.mAir, this.air[0]);
      const b = this.mBlur.uniforms;
      b.uRayOnly.value = 0;
      b.tA.value = this.air[0].texture; b.uStep.value.set(1.0 / hw, 0); this._draw(this.mBlur, this.air[1]);
      b.tA.value = this.air[1].texture; b.uStep.value.set(0, 1.0 / hh); this._draw(this.mBlur, this.air[0]);
      // Второй мягкий проход с шагом 2px для обоих каналов (и SSAO, и лучи/туман) — полностью убирает шахматку ign() на потолке, дверях и печи!
      b.uRayOnly.value = 1;
      b.tA.value = this.air[0].texture; b.uStep.value.set(2.0 / hw, 0); this._draw(this.mBlur, this.air[1]);
      b.tA.value = this.air[1].texture; b.uStep.value.set(0, 2.0 / hh); this._draw(this.mBlur, this.air[0]);
    }
    // Отключённым проходам тоже привязываем уже заполненную текстуру.
    S.tAir.value = air ? this.air[0].texture : this.main.texture;
    const c = this.mHalf.uniforms; c.tCol.value = this.main.texture; c.uHasAir.value = air ? 1 : 0;
    // боке — только на настоящих крупных планах (стол, самовар, порог), общие виды и комнаты остаются бритвенно живыми
    // на перелёте диафрагма открывается плавно: боке вырастает из нуля, а не включается щелчком
    const open = L.aperture * smooth(.21, .33, L.aperture), dof = o.dof && open > .02;
    if (dof) {
      this._draw(this.mHalf, this.half);
      const u = this.mDof.uniforms; u.tHalf.value = this.half.texture; u.uPx.value.set(1 / hw, 1 / hh); u.uFocus.value = L.focus;
      u.uAp.value = open * hh * .02; u.uMax.value = hh * .0145; this._draw(this.mDof, this.dof); this.mSoft.uniforms.tA.value = this.dof.texture; this.mSoft.uniforms.uPx.value.copy(u.uPx.value); this._draw(this.mSoft, this.soft);
    }
    if (o.bloom) {
      // На общих планах (без DOF) пропускаем тяжёлый половинный mHalf и сразу собираем 1/4-уровень bloom из HDR + воздуха
      let src = this.half;
      this.down.forEach((t, i) => {
        if (i === 0 && !dof) {
          this.mDownAir.uniforms.uPx.value.set(1 / hw, 1 / hh);
          this._draw(this.mDownAir, t);
        } else {
          const u = this.mDown.uniforms; u.tA.value = src.texture; u.uPx.value.set(1 / src.viewport.z, 1 / src.viewport.w); u.uKnee.value = i ? 0 : 1.25;
          this._draw(this.mDown, t);
        }
        src = t;
      });
      for (let i = this.down.length - 2, s = this.down[this.down.length - 1]; i >= 0; i--) { const u = this.mUp.uniforms; u.tA.value = s.texture; u.uPx.value.set(1 / s.viewport.z, 1 / s.viewport.w); u.tB.value = this.down[i].texture; u.uMix.value = .62; this._draw(this.mUp, this.up[i]); s = this.up[i]; }
    }
    const f = this.mFinal.uniforms;
    f.toneMappingExposure.value = L.exposure; f.uAirPx.value.set(1 / hw, 1 / hh); f.uPx.value.set(1 / w, 1 / h);
    f.tBloom.value = o.bloom ? this.up[0].texture : this.main.texture;
    f.tDof.value = dof ? this.soft.texture : this.main.texture;
    f.uBloom.value = o.bloom ? L.bloom : 0; f.uDof.value = dof ? 1 : 0; f.uSat.value = L.sat; f.uContrast.value = L.contrast; f.uVig.value = L.vignette; f.uFade.value = L.fade; f.uRoll.value = L.roll; f.uAspect.value = w / h;
    f.tPrev.value = this.previous.texture;
    f.uPrev.value.multiplyMatrices(this.prevVP, camera.matrixWorld);
    f.uTravel.value = this.prevEye.distanceTo(camera.position);
    // При повороте на месте переиспользуем кадр и в комнатах. При ходьбе
    // за прозрачным стеклом и кружевом глубина принадлежит другому предмету.
    const travel = f.uTravel.value;
    const keep = !inFlight && (!L.inside || travel < .006);
    // При ручном движении гасим вес плавно, вплоть до полного сброса
    // за 4 см, ~1° поворота или 0.35° изменения угла обзора за кадр.
    const motion = Math.max(travel / .04, this.prevRotation.angleTo(camera.quaternion) / .018,
      Math.abs(camera.fov - this.prevFov) / .35);
    const history = keep && this.hasHistory ? 1 - smooth(.25, 1, motion) : 0;
    f.uPan.value = inFlight ? 0 : smooth(.0008, .007, motion);
    f.uHistory.value = L.inside ? (inFlight || !f.uPan.value ? -1 : history * (1 - smooth(.0005, .006, travel))) : history;
    f.uFlight.value = inFlight && !L.inside ? smooth(.01, .15, motion) : 0;
    this.hasHistory = keep;
    this.prevVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.prevEye.copy(camera.position);
    this.prevRotation.copy(camera.quaternion);
    this.prevFov = camera.fov;
    // Когда следующий кадр не воспользуется этим, можно сразу рисовать на холст.
    if (!keep && w === this.canvas[0] && h === this.canvas[1]) {
      f.uGrain.value = GRAIN; this._draw(this.mFinal, null);
    } else {
      // Дизеринг до округления в RGBA8 сохраняет градиенты неба.
      f.uGrain.value = GRAIN; this._draw(this.mFinal, this.page);
      const v = this.mShow.uniforms;
      v.tA.value = this.page.texture; v.uSize.value.copy(this.size); v.uGrain.value = 0;
      this._draw(this.mShow, null);
      const swap = this.previous; this.previous = this.page; this.page = swap;
    }
    r.shadowMap.autoUpdate = auto; r.autoClear = clear;
  }
}
