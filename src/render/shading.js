// Общий свет усадьбы. Все материалы проходят через enliven(): единый ветер, дымка, мягкие тени,
// полумрак под крышей веранды и просвечивание листвы, лепестков, кисеи и чая.
import * as THREE from 'three';
import { frame } from './frame.js';
import { U as ROOM, ROOM_GLSL, ROOM_SHADOW_GLSL, FLOOR_AO_GLSL } from '../rooms/light.js';
import { CHERRY_LIGHT_GLSL } from './cherry-light.js';

/** Общие uniform-ы: одни и те же объекты во всех программах, меняются в одном месте. */
export const G = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector4(.86, .5, .35, 0) },   // направление xz, сила, накопленная фаза
  uSunDir: { value: new THREE.Vector3(.6, .3, -.7) },
  uSunCol: { value: new THREE.Color(1, .8, .6) },          // цвет × сила прямого света
  uFogCol: { value: new THREE.Color(.7, .75, .8) },
  uFogSun: { value: new THREE.Color(1, .8, .5) },
  uFog: { value: new THREE.Vector4(.006, .1, .9, 6) },     // плотность, спад по высоте, предел, острота сияния
  uBounce: { value: new THREE.Color(.3, .22, .15) },       // тёплый отсвет от пола и скатерти
  uShadeAmb: { value: new THREE.Vector2(.3, .05) },        // остаточный свет неба у стены веранды и в комнате
  // Два кольца гауссовского фильтра, в z — вес пробы.
  uShadowRing: { value: [
    new THREE.Vector3(.5000, .0000, .78), new THREE.Vector3(.2500, .4330, .78), new THREE.Vector3(-.2500, .4330, .78),
    new THREE.Vector3(-.5000, .0000, .78), new THREE.Vector3(-.2500, -.4330, .78), new THREE.Vector3(.2500, -.4330, .78),
    new THREE.Vector3(.9659, .2588, .38), new THREE.Vector3(.7071, .7071, .38), new THREE.Vector3(.2588, .9659, .38),
    new THREE.Vector3(-.2588, .9659, .38), new THREE.Vector3(-.7071, .7071, .38), new THREE.Vector3(-.9659, .2588, .38),
    new THREE.Vector3(-.9659, -.2588, .38), new THREE.Vector3(-.7071, -.7071, .38), new THREE.Vector3(-.2588, -.9659, .38),
    new THREE.Vector3(.2588, -.9659, .38), new THREE.Vector3(.7071, -.7071, .38), new THREE.Vector3(.9659, -.2588, .38)
  ] },
  uBlockRing: { value: [
    new THREE.Vector2(1., 0.), new THREE.Vector2(.7071, .7071), new THREE.Vector2(0., 1.), new THREE.Vector2(-.7071, .7071),
    new THREE.Vector2(-1., 0.), new THREE.Vector2(-.7071, -.7071), new THREE.Vector2(0., -1.), new THREE.Vector2(.7071, -.7071)
  ] },
  uShadowKernel: { value: new THREE.Vector2(8, 18) }, // пробы вокруг центра при поиске преграды и фильтрации
  // Девять смещений PCF точечной лампы в порядке Three.js.
  uLampOffsets: { value: [
    [-1, 1, 1], [1, 1, 1], [-1, 1, -1], [1, 1, -1], [0, 0, 0],
    [-1, -1, 1], [1, -1, 1], [-1, -1, -1], [1, -1, -1],
  ].map(v => new THREE.Vector3(...v)) },
  uLampTaps: { value: 9 },
  uLampCount: { value: 0 },
  uWindowCount: { value: ROOM.uWinP.value.length },
  uShadowMeters: { value: new THREE.Vector2(40, 30) },     // глубина и ширина теневой камеры
  uBloomAmt: { value: 1 },                                 // сколько цвета на ветвях (драматургия)
  uFoliage: { value: new THREE.Color(1, 1, 1) },           // общий тон листвы
  uSwing: { value: new THREE.Vector3() },                  // качание зайчиков от крон: сдвиг в маске и фаза
  tSunWide: { value: null }, uSunWideM: { value: new THREE.Matrix4() }, tSunNear: { value: null }, tCrowns: { value: null }, uCrownM: { value: new THREE.Matrix4() }, uSunNearM: { value: new THREE.Matrix4() }, uSunNear: { value: new THREE.Vector2(0, 0) },   // карты глубины: сад и подробная у стола; x — во сколько раз подробнее, y — размер точки
  uAmbTint: { value: new THREE.Color(1, 1, 1) },           // окраска рассеянного света: синева теней
  uAmbSky: { value: new THREE.Color(.5, .6, .8) },         // небо и земля для листвы и травы (без PMREM)
  uAmbGnd: { value: new THREE.Color(.2, .2, .1) },
  uCherryLight: { value: new THREE.Vector3(.38, .17, .35) }, // skyChroma, multiScatter, transmission чеховского белого цветения
  uSqueeze: { value: 0 },                                  // сжатие яркости на время сглаживания; вне главного кадра — ноль
  uDew: { value: 0 },                                      // роса: 0 — сухо, 1 — раннее утро
  uDewSky: { value: new THREE.Color(.7, .8, .95) },
  uShake0P: { value: new THREE.Vector4(0, -99, 0, 1) },    // локальное встряхивание ветки (слот 0): xyz, радиус
  uShake0V: { value: new THREE.Vector4(0, 0, 0, 0) },      // xyz смещения, w — мелкая дрожь веточек
  uShake1P: { value: new THREE.Vector4(0, -99, 0, 1) },    // слот 1
  uShake1V: { value: new THREE.Vector4(0, 0, 0, 0) },
};

frame.share(G).lampMap(); frame.share(ROOM);

export const WIND_GLSL = /* glsl */`
uniform float uTime; uniform vec4 uWind;
// Бегущий порыв: одна и та же формула в шейдерах и в wind.js
float gustAt(vec2 p){
  float a = dot(p, uWind.xy), b = dot(p, vec2(-uWind.y, uWind.x)), t = uWind.w;
  float g = sin(a*.23 - t*.9 + 1.7*sin(b*.17 + t*.21)) * .5 + .5;
  g *= .62 + .38*sin(a*.71 - t*1.9 + 1.3*sin(b*.43 - t*.37));
  return clamp(g, 0., 1.);
}
float swayAt(vec2 p){ return uWind.z * (.28 + .95*gustAt(p)); }
`;

const FOG_PARS_V = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vWPos;
#endif`;
const FOG_V = /* glsl */`
#ifdef USE_FOG
  vFogDepth = -mvPosition.z; vWPos = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
#endif`;
/**
 * Сглаживание 4× усредняет отсчёты ещё в полной яркости. Один солнечный лепесток перекрикивает три тёмных отсчёта ветви, край остаётся
 * зубчатым и на ходу рябит. Поэтому на время усреднения яркость сжата, c/(1 + k·max), а сразу после — развёрнута обратно (pipeline.js, wide).
 * Середины предметов не меняются ни на йоту, меняются только края. veil — для полупрозрачного: чтобы блик на стекле не потускнел,
 * сжимается уже сумма с фоном; фон принят средним. spark — для того, что светит поверх: пламя, пылинки.
 */
export const SQUEEZE_GLSL = /* glsl */`uniform float uSqueeze;
  vec3 squeeze(vec3 c){ return c/(1. + uSqueeze*max(c.r, max(c.g, c.b))); }
  vec3 veil(vec3 c, float a){ if (uSqueeze <= 0. || a > .996) return squeeze(c); vec3 far = vec3(.5); return max(squeeze(c*a + far*(1. - a)) - squeeze(far)*(1. - a), 0.)/max(a, .002); }
  vec4 spark(vec3 c){ vec3 s = squeeze(c); return vec4(s, uSqueeze*max(s.r, max(s.g, s.b))); }`;
export const FOG_FN = /* glsl */`
  uniform vec3 uSunDir, uFogCol, uFogSun; uniform vec4 uFog;
  vec3 estateFog(vec3 col, vec3 wp){
    vec3 v = wp - cameraPosition; float d = length(v); v /= max(d, 1e-4);
    float h = exp(-max(wp.y + 4., 0.) * uFog.y);
    float f = (1. - exp(-d * uFog.x * (.3 + .7*h))) * uFog.z;
    float s = pow(clamp(dot(v, uSunDir)*.5 + .5, 0., 1.), uFog.w);
    return mix(col, mix(uFogCol, uFogSun, s), f);
  }`;
const FOG_PARS_F = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vWPos;
  ${FOG_FN}
  ${SQUEEZE_GLSL}
#endif`;
const FOG_F = /* glsl */`
#ifdef USE_FOG
  gl_FragColor.rgb = estateFog(gl_FragColor.rgb, vWPos);
  #if defined(OPAQUE) || defined(ALPHA_TO_COVERAGE)
    gl_FragColor.rgb = squeeze(gl_FragColor.rgb);
  #else
    gl_FragColor.rgb = veil(gl_FragColor.rgb, gl_FragColor.a);
  #endif
#endif`;

// Полутень растёт с расстоянием до преграды: у донышка чашки тень резкая, от столба веранды и листвы — мягкая.
// Карт две: широкая держит сад, подробная — дом, веранду и стол (без деревьев). Тень крон на веранде — отдельная
// размытая маска: листва далеко, и её зайчики должны быть круглыми и ровными, без зерна.
// Наклон поверхности к свету учтён в каждом отсчёте, поэтому низкое солнце не рябит на полу и скатерти.
// SHADOW_SOFT — трава, листва и кора: билинейный 4-точечный отбор без поиска преграды, вдали одна проба.
const SHADOW_FN = /* glsl */`
  uniform vec2 uShadowMeters, uSunNear; uniform highp sampler2D tSunWide, tSunNear; uniform sampler2D tCrowns; uniform mat4 uSunNearM;
  uniform mat4 uCrownM; uniform vec3 uSwing;   // зайчики текут каждый кадр, хотя сама маска неподвижна
  float crownAt(){ vec2 p = (uCrownM*vec4(vWPos, 1.)).xy; return texture2D(tCrowns, p + uSwing.xy*(1. + .30*sin(uSwing.z + p.x*31. + p.y*17.) + .16*sin(uSwing.z*2.3 - p.x*57. + p.y*43.))).r; }
  // Глубина сравнивается с плоскостью предмета в середине текселя с мягким ограничением наклона: ни кривой самовар, ни фаски изразцов и дверей не рябят
  float sunTap(highp sampler2D map, vec3 q, vec2 o, vec2 slope, float px, float slack){ vec2 t = (floor((q.xy + o)/px) + .5)*px; float dSlope = clamp(dot(t - q.xy, slope), -slack*1.8, slack*1.8); return smoothstep(-slack, slack*.25, texture(map, t).r - q.z - dSlope + slack*.45); }
  // Плавная билинейная проба по четырём соседним текселям карты теней: ровные края без «квадратных» ступенек и самозатенения на фасках и латуни
  float sunBlend(highp sampler2D map, vec3 q, vec2 o, vec2 slope, float px, float slack){
    vec2 g = (q.xy + o)/px - .5, f = fract(g), t = (floor(g) + .5)*px, e = vec2(px, 0.); float base = q.z - slack*.45;
    vec4 ds = clamp(vec4(dot(t - q.xy, slope), dot(t + e.xy - q.xy, slope), dot(t + e.yx - q.xy, slope), dot(t + e.xx - q.xy, slope)), vec4(-slack*1.8), vec4(slack*1.8));
    vec4 v = vec4(texture(map, t).r, texture(map, t + e.xy).r, texture(map, t + e.yx).r, texture(map, t + e.xx).r) - base - ds;
    v = smoothstep(vec4(-slack), vec4(slack*.25), v); return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
  }
  // Единый плавный 2-кольцевой гауссовский фильтр (1 + 6 + 12 = 19 плотно перекрывающихся билинейных проб, шаг <= 1.19 px):
  // ноль квадратных текселей, ноль «цветочной» сетки на просветах листвы, ноль резких веток hits/n==0 и ноль шума!
  // Пределы из общего блока не дают драйверу развернуть 19 билинейных проб
  // в сотни отдельных инструкций для каждой карты и каждой программы.
  float sunTaps(highp sampler2D map, vec3 q, vec2 slope, float px, float perM, float reach, float blur){
    float m = 1./uShadowMeters.x, slack = (.0026 + .42*px/perM)*m;
    #ifdef SHADOW_SOFT
      if (vFogDepth > 18.) return sunTap(map, q, vec2(0.), slope, px, slack*2.4);
      // Билинейно сглаженный 4-точечный отбор для травы и листвы: тень на травинках не «прыгает» между текселями при повороте камеры
      vec2 g0 = q.xy/px - .5, f0 = fract(g0), t0 = (floor(g0) + .5)*px, e0 = vec2(px, 0.);
      float sl = slack * 1.9, base = q.z - sl*.4 - dot(q.xy, slope);
      vec4 v0 = vec4(texture(map, t0).r, texture(map, t0 + e0.xy).r, texture(map, t0 + e0.yx).r, texture(map, t0 + e0.xx).r) - base - vec4(dot(t0, slope), dot(t0 + e0.xy, slope), dot(t0 + e0.yx, slope), dot(t0 + e0.xx, slope));
      v0 = smoothstep(vec4(-sl), vec4(sl*.35), v0);
      return mix(mix(v0.x, v0.y, f0.x), mix(v0.z, v0.w, f0.x), f0.y);
    #else
      // Максимальный радиус 2.28 px → расстояние между соседними пробами <= 1.19 px: даже 1-тексельный просвет листвы сливается в гладкий круг без точек!
      float maxPen = min(reach*perM, 2.28*px);
      float minPen = mix(1.45*px, .68*px, smoothstep(.040, .082, perM));
      float grow = uShadowMeters.x*blur*perM;
      // Плавная оценка расстояния до преграды без жёстких веток и деления на скачущий счётчик попаданий
      float bRad = 2.0*px, sumPen = 0.;
      float dc = q.z - .006*m - texture(map, q.xy).r;
      float closest = dc;
      sumPen += clamp(max(dc, 0.)*grow, 0., maxPen) * smoothstep(0., slack*4., dc) * 1.4;
      for (int i = 0; i < int(uShadowKernel.x); i++) {
        vec2 o = uBlockRing[i]*bRad;
        float d = texture(map, q.xy + o).r, dz = q.z + dot(o, slope) - .008*m - d;
        closest = min(closest, dz);
        sumPen += clamp(max(dz, 0.)*grow, 0., maxPen) * smoothstep(0., slack*4., dz);
      }
      #ifdef ROOM
        // Глубокая тень от стен: все девять проб за преградой.
        // В полутени, на фасках и в просветах остаётся полное ядро.
        if (closest > max(.10*m, 8.*slack)) return 0.;
      #endif
      float pen = mix(minPen, maxPen, clamp(sumPen / max(3.2*maxPen, 1e-6), 0., 1.));
      float sl = slack * (1. + .26 * (pen / px));
      // 19-точечное гауссовское ядро (1 центр + 6 внутреннее кольцо + 12 внешнее кольцо)
      float acc = sunBlend(map, q, vec2(0.), slope, px, sl) * 1.00;
      for (int i = 0; i < int(uShadowKernel.y); i++)
        acc += sunBlend(map, q, uShadowRing[i].xy * pen, slope, px, sl) * uShadowRing[i].z;
      return acc * (1. / 10.24);
    #endif
  }
  vec2 sunSlope(vec3 n, vec3 L, vec2 meters){
    vec3 ax = normalize(vec3(L.z, 0., -L.x)), ay = cross(L, ax);
    // Непрерывный предел при касательном освещении: на малом валике
    // переход через nz=0 не должен менять знак полной поправки за пиксель.
    float nz = dot(n, L), inv = nz / max(.34*.34, nz*nz);
    vec2 sl = vec2(dot(n, ax), dot(n, ay)) * inv * (meters.y / meters.x);
    float lim = 1.25 * (meters.y / meters.x), len = length(sl);
    return len > lim ? sl * (lim / len) : sl;
  }
  #ifdef ROOM
  ${ROOM_SHADOW_GLSL}
  #endif
  float sunLight(vec4 at, vec2 mapSize, float bias) {
    vec3 q = at.xyz, wn = inverseTransformDirection(normalize(vNormal), viewMatrix); vec2 slope = vec2(0.);
    #ifdef DOUBLE_SIDED
      if (!gl_FrontFacing) wn = -wn;
    #endif
    #ifndef SHADOW_CARD
      // На непросвечивающей грани, отвёрнутой от солнца, преграду искать незачем.
      vec3 sun = uSunDir;
      #ifdef ROOM
        sun = gRoom == 4 ? uAltDir : gRoom == 0 && uLowOn > .5 ? uLowDir : uSunDir;
      #endif
      if (uGlow.w == 0. && dot(wn, sun) < -.12) return 0.;
      slope = sunSlope(wn, uSunDir, uShadowMeters);
    #endif
    #ifdef ROOM
      if (gRoom == 4) return studySun(vWPos, wn);
    #endif
    q.z += bias; vec2 c = abs(q.xy - .5); float rim = max(c.x, c.y);
    #ifdef ROOM
      bool lost = rim > .499 || q.z > 1.;   // за краем общей карты комната тёмная: солнце сквозь стены не ходит
    #else
      if (rim > .499 || q.z > 1.) return 1.;
    #endif
    vec3 k = (uSunNearM*vec4(vWPos, 1.)).xyz; k.z += bias;
    float w = uSunNear.x > 0. ? (1. - smoothstep(.47, .495, max(abs(k.x - .5), abs(k.y - .5))))*smoothstep(-3.32, -2.76, vWPos.z)*(1. - smoothstep(3.95, 4.55, vWPos.y)) : 0., perM = 1./uShadowMeters.y, s;
    #ifdef ROOM
      if (gRoom == 0 && uLowOn > .5) return lowSun(vWPos, wn)*(1. - .8*w*crownAt());
      if (lost) w = step(.5, w);
    #endif
    // Плавный стык карт без точечной ряби
    float sn = 0., sw = 0.;
    if (w > .001) sn = sunTaps(tSunNear, k, slope/uSunNear.x, uSunNear.y, perM*uSunNear.x, .12, .0165)*(1. - crownAt());
    if (w < .999) {
      #ifdef ROOM
        if (!lost)
      #endif
        sw = sunTaps(tSunWide, q, slope, 1./mapSize.x, perM, .12, .0165);
    }
    s = w >= .999 ? sn : w <= .001 ? sw : mix(sw, sn, w);
    s = mix(uShadowThin, 1., s);
    #ifdef ROOM
      return s;
    #else
      return mix(1., s, (1. - smoothstep(.44, .499, rim)));
    #endif
  }
  float sunShadow(vec4 at, vec2 mapSize, float bias) { return sunLight(at, mapSize, bias); }`;

// Полумрак веранды: сколько неба видит точка под крышей, в комнате и под настилом.
const SHADE_FN = /* glsl */`
  uniform vec3 uBounce, uAmbTint; uniform vec2 uShadeAmb;
  uniform vec3 uSunCol;
  float skyShare(vec3 p, vec3 n){
    float inX = smoothstep(-5.6, -4.2, p.x) * (1. - smoothstep(4.2, 5.6, p.x));
    float roof = inX * (1. - smoothstep(2.9, 3.5, p.y)) * smoothstep(-2.7, -1.3, p.z);
    float depth = smoothstep(-2.4, 2.5, p.z);
    float toward = clamp(dot(n, normalize(vec3(0., .12, -1.)))*.5 + .5, 0., 1.);
    float v = mix(1., mix(.78, uShadeAmb.x, depth) * (.35 + .85*toward), roof);
    float room = smoothstep(2.3, 3.4, p.z) * (1. - smoothstep(4.6, 6., abs(p.x))) * (1. - smoothstep(3., 3.4, p.y));
    v = mix(v, uShadeAmb.y * (.25 + toward), room);
    float under = (1. - smoothstep(-.12, -.02, p.y)) * inX * smoothstep(-2.25, -1.9, p.z) * (1. - smoothstep(6., 8., p.z));
    v = mix(v, min(v, uShadeAmb.y*1.9 + .08), step(abs(p.x) > 4.9 ? 2.17 : 2.285, p.z)*step(p.z, 2.6)*step(.2, n.z));   // рамы со стороны комнат
    return mix(v, .06, under);
  }
  float bounceShare(vec3 p, vec3 n){
    float in1 = smoothstep(-5.2, -4., p.x) * (1. - smoothstep(4., 5.2, p.x)) * smoothstep(-2.6, -1.6, p.z) * (1. - smoothstep(2.2, 3.6, p.z)) * step(-.05, p.y);
    return in1 * (.52 - .38*n.y) * mix(.46, 1., (1. - smoothstep(.2, 3.6, p.y)));
  }`;

const C = THREE.ShaderChunk;
// Край карточки переходит в пустоту плавно с фильтром производной: 4× MSAA alphaToCoverage не «кипит» на траве и листве
C.alphatest_fragment = C.alphatest_fragment.replace('smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a )', 'smoothstep( max(alphaTest - .65*max(fwidth( diffuseColor.a ), .08), .10), min(alphaTest + 1.85*max(fwidth( diffuseColor.a ), .08), .96), diffuseColor.a )');
C.fog_pars_vertex = FOG_PARS_V; C.fog_vertex = FOG_V; C.fog_pars_fragment = FOG_PARS_F; C.fog_fragment = FOG_F;
{
  const src = C.shadowmap_pars_fragment, a = src.indexOf('float getShadow('), b = src.indexOf('vec2 cubeToUV(');
  C.shadowmap_pars_fragment = src.slice(0, a) + SHADOW_FN + '\n' + src.slice(b);
  // Одна проекция на грани куба внутри цикла вместо девяти копий cubeToUV.
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
    /vec2 offset = vec2\( - 1, 1 \) \* shadowRadius[\s\S]*?\( 1\.0 \/ 9\.0 \);/,
    `float radius = shadowRadius * texelSize.y;
    shadow = 0.;
    for (int i = 0; i < int(uLampTaps); i++) {
      vec3 d = bd3D + radius * uLampOffsets[i];
      shadow += texture2DCompare(shadowMap, cubeToUV(d, texelSize.y), dp);
    }
    shadow *= 1. / 9.;`
  );
  // Вариационный specular AA (Toksvig/Kaplanyan) для основного блеска И лакового clearcoat: гасит субпиксельные вспышки на самоваре, фасках изразцов, дверей и балясин, не замутняя гладкий паркет и фарфор.
  C.lights_physical_fragment = C.lights_physical_fragment.replace('material.roughness = min( material.roughness, 1.0 );', `{ vec3 nx = dFdx(normal), ny = dFdy(normal); float k = min(.72*(dot(nx, nx) + dot(ny, ny)), .34); material.roughness = min(sqrt(material.roughness*material.roughness + k), 1.);\n#ifdef USE_CLEARCOAT\n material.clearcoatRoughness = min(sqrt(material.clearcoatRoughness*material.clearcoatRoughness + k*.85), 1.);\n#endif\n }`);
  // Карта есть только у первой из трёх ламп. Оставляем индекс sampler константой,
  // а общий расчёт блеска для всех ламп — одним циклом.
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    /#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS;[\s\S]*?#pragma unroll_loop_end/,
    `for (int i = 0; i < int(uLampCount); i++) {
      pointLight = pointLights[i];
      getPointLightInfo(pointLight, geometryPosition, directLight);
      #if defined(USE_SHADOWMAP) && NUM_POINT_LIGHT_SHADOWS > 0
        if (i == 0 && directLight.visible && receiveShadow) {
          pointLightShadow = pointLightShadows[0];
          directLight.color *= getPointShadow(pointShadowMap[0], pointLightShadow.shadowMapSize,
            pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius,
            vPointShadowCoord[0], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar);
        }
      #endif
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }`
  );
  // Погашенная лампа не считает ни длину вектора, ни затухание, ни тень, ни блик: днём экономит работу по всем 3 точечным лампам.
  C.lights_pars_begin = C.lights_pars_begin.replace(
    'vec3 lVector = pointLight.position - geometryPosition;',
    'if ( pointLight.color.r + pointLight.color.g + pointLight.color.b <= 0.0 ) { light.color = vec3( 0.0 ); light.visible = false; return; }\n\t\tvec3 lVector = pointLight.position - geometryPosition;'
  );
  C.lights_fragment_begin = C.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )', 'sunShadow( vDirectionalShadowCoord[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias )')
    .replaceAll('RE_Direct( directLight, geometryPosition', 'if ( directLight.color.r + directLight.color.g > 0. ) RE_Direct( directLight, geometryPosition');
}

/** Одинаковый код — одна программа: ключ складывается из всего, что меняет текст шейдера. */
const hash = o => { const t = JSON.stringify(o); let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/**
 * Подключает материал к общему миру.
 *  shade      — учитывать полумрак веранды (по умолчанию да)
 *  glow       — {back, fwd}: просвечивание на контровом свету; glowTint — цвет просвета
 *  leaf       — карточка листвы: нормали кроны не переворачиваются, свет «обнимает» крону
 *  hemi       — выражение затенения для рассеянного света (материалы без PMREM: листва, трава)
 *  glass      — стекло: прозрачность по Френелю, блики остаются плотными
 *  room       — предмет внутри дома: рассеянный свет из расчёта комнат, комнатная лампа, отражения окон (gloss)
 *  dew        — выражение: сколько росы держит поверхность
 *  soft       — лёгкая тень: четыре выборки без поиска преграды (трава, листва, кора)
 *  still      — ветви: тень хранится в покое, и точка ищет её там, где была бы без ветра (gSway — её сдвиг)
 *  vUv        — своя развёртка для карты
 *  vPars/vMain/vNormal, fPars/fColor/fEnd — вставки кода; uniforms — свои uniform-ы
 */
const DEW_FN = /* glsl */`
  uniform float uDew; uniform vec3 uDewSky;
  float dh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  // Капли: каждая ячейка — своя крошечная линза. Вспыхивает, когда смотрит между солнцем и глазом; вдали сливаются в ровный отлив.
  // Когда капля на экране меньше точки, её острый блик расходится в ширину и тускнеет ровно настолько же, а потом переходит в общий отлив: роса горит, но не искрит на ходу.
  float dewDrops(vec2 q, vec3 h, float d){
    vec2 i = floor(q), f = fract(q) - .5, w = fwidth(q); float fine = max(w.x, w.y), a = dh(i), b = dh(i + 17.3); vec2 o = (vec2(a, b) - .5)*.5; float r = length(f - o);
    vec3 n = normalize(vec3((f - o)*2.6, .62).xzy + vec3(a - .5, 0., b - .5)*.35); float k = 1. + 30.*fine*fine*4., p = max(90./k, 6.), lit = pow(max(dot(n, h), 0.), p)*(p + 2.)/92.;
    float drop = (1. - smoothstep(.10 - min(fine*.5, .09), .34 + fine*.5, r))*step(.35, a)*lit, sheen = pow(max(h.y, 0.), 6.)*8./92.*.09; return mix(drop, sheen, smoothstep(.45, 1.1, fine))*(1. - smoothstep(2., 7., d)); }`;
const DEW_LIT = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  if (uDew > .003) { vec3 wn = inverseTransformDirection(normal, viewMatrix); float w = uDew*(DEW_EXPR); if (w > .002) { vec3 vv = normalize(cameraPosition - vWPos), hv = normalize(vv + uSunDir); float graze = pow(1. - saturate(abs(dot(vv, wn))), 2.4), dist = length(cameraPosition - vWPos);
    float back = pow(saturate(dot(-vv, uSunDir)*.5 + .5), 3.); vec3 lit = directLight.color;
    outgoingLight = mix(outgoingLight, outgoingLight*.80 + uDewSky*(.10 + .34*graze) + lit*.016*(graze + back), w*(.30 + .55*graze));
    outgoingLight += (lit*.62 + uDewSky*.25)*dewDrops(DEW_UV, hv, dist)*w; } }
  #endif`;
export function enliven(material, o = {}) {
  let { shade = true, glow = null, glowTint = null, leaf = false, cherry = false, glass = null, hemi = null, vPars = '', vNormal = '', vMain = '', vUv = '', fPars = '', fColor = '', fRough = '', fNormal = '', fEmissive = '', fEnd = '', uniforms = {}, soft = false, still = false, thin = 0, room = false, gloss = false, dew = null, dewUV = 'vWPos.xz*150.' } = o;
  material.fog = true;
  if (leaf) material.defines = { ...material.defines, SHADOW_CARD: 1 };
  if (soft) material.defines = { ...material.defines, SHADOW_SOFT: 1 };
  if (room) material.defines = { ...material.defines, ROOM: 1, ...(gloss ? { ROOM_GLOSS: 1 } : {}) };
  if (glass?.each) { vPars += 'attribute vec4 aGl; attribute float aGe; varying vec4 vGl; varying float vGe;\n'; vMain += 'vGl = aGl; vGe = aGe;'; }   // стекло разных вещей в одной сетке
  const own = { ...uniforms };
  // w включает просвет и его собственный оттенок независимо от числовых настроек.
  own.uGlow = { value: glow ? new THREE.Vector4(glow.back ?? .5, glow.fwd ?? .5, glow.pow ?? 5, 1) : new THREE.Vector4(0, 0, 0, 0) };
  own.uGlowTint = { value: glowTint ? new THREE.Vector4(...glowTint, 1) : new THREE.Vector4(0, 0, 0, 0) };
  own.uShadowThin = { value: thin };
  if (!room && !soft) own.uVerandaShade = { value: shade ? 1 : 0 };
  if (glass && !glass.each) own.uGlass = { value: new THREE.Vector4(glass.min ?? .05, glass.max ?? .8, glass.pow ?? 2.6, glass.spec ?? .5) };
  material.userData.uniforms = own; material.userData.moves = !!(vPars || vMain || vNormal); if (glass) material.userData.glass = glass;
  const patchVertex = s => {
    s = s.replace('#include <common>', `#include <common>\n${WIND_GLSL}\n${vPars}`);
    if (vNormal) s = s.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vNormal}`);
    if (vMain) s = s.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vMain}`);
    if (still) s = s.replace('#include <shadowmap_vertex>', '#ifndef STILL\n worldPosition.xyz -= gSway;\n#endif\n#include <shadowmap_vertex>');
    if (vUv) s = s.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = ${vUv};\n#endif`);
    return s;
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, G, room ? ROOM : null, own);
    shader.vertexShader = patchVertex(shader.vertexShader);
    let f = shader.fragmentShader;
    f = f.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec4 uWind;${cherry ? '\nuniform vec3 uCherryLight, uAmbSky, uAmbGnd;\n' + CHERRY_LIGHT_GLSL : ''}\n${room ? ROOM_GLSL + FLOOR_AO_GLSL : ''}\n${dew ? DEW_FN : ''}\n${SHADE_FN}\nuniform vec4 uGlow, uGlowTint; uniform float uShadowThin;${!room && !soft ? 'uniform float uVerandaShade;' : ''}${glass && !glass.each ? 'uniform vec4 uGlass;' : ''}\n${fPars}`);
    if (fColor) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n${fColor}`);
    if (fRough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${fRough}`);
    if (leaf) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    if (fNormal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fNormal}`);
    if (fEmissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${fEmissive}`);
    let after = '';
    if (leaf) after += /* glsl */`
      { float w = dot(geometryNormal, directLight.direction);
        reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * RECIPROCAL_PI * (saturate(w*.55 + .45) - saturate(w)) * .8; }`;
    after += /* glsl */`
      if (uGlow.w > .5) { float bk = saturate(-dot(geometryNormal, directLight.direction));
        float fw = pow(saturate(dot(-geometryViewDir, directLight.direction)), uGlow.z);
        vec3 through = mix(diffuseColor.rgb, uGlowTint.rgb, uGlowTint.w);
        reflectedLight.directDiffuse += directLight.color * through * RECIPROCAL_PI * (uGlow.x*(.35 + .65*bk) + uGlow.y*fw); }`;
    f = f.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n#if NUM_DIR_LIGHTS > 0\n${after}\n#endif`);
    if (room) f = roomShader(f, material);
    if (cherry) {
      // Чеховская оптика белого цветения: заменяет Lambert-свет на лепестках (gPetalMask), сохраняя живой зелёный/древесный свет на веточках и листьях (0 двойного счёта солнца!)
      f = f.replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      {
        vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix));
        vec3 ordinary = reflectedLight.directDiffuse + mix(uAmbGnd, uAmbSky, wn.y * .5 + .5) * diffuseColor.rgb * (${hemi || '1.'});
        #if NUM_DIR_LIGHTS > 0
          float shVis = clamp(cherryLum(directLight.color) / max(cherryLum(uSunCol), 1e-4), 0., 1.);
          shVis = mix(shVis, sqrt(max(shVis, 0.)), .26);
        #else
          float shVis = 0.;
        #endif
        vec3 cV = normalize(cameraPosition - vWPos);
        vec3 blossom = cherryIndirect(diffuseColor.rgb, gMacroN, gOpen, uCherryLight.x, uCherryLight.y)
                     + cherryDirect(diffuseColor.rgb, gBlendN, gViewN, uSunDir, cV, uSunCol, shVis, uCherryLight.z * gTrans);
        reflectedLight.directDiffuse = mix(ordinary, blossom, gPetalMask);
        reflectedLight.indirectDiffuse = vec3(0.);
      }`);
    } else if (hemi) f = f.replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix);
        reflectedLight.indirectDiffuse += mix(uAmbGnd, uAmbSky, wn.y*.5 + .5) * diffuseColor.rgb * (${hemi}); }`)
      .replace('#include <common>', '#include <common>\nuniform vec3 uAmbSky, uAmbGnd;');
    if (!hemi && !cherry && !room) f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= uAmbTint;');
    if (!room && (!soft || shade)) f = f.replace('#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
      ${soft ? '' : 'if (uVerandaShade > .5)'} { vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float vis = skyShare(vWPos, wn);
        reflectedLight.indirectDiffuse *= vis; float inner = (vWPos.x > 7.4 ? .4 : .9)*step(vWPos.y, 3.15)*step(abs(vWPos.x) > 4.9 ? 2.17 : 2.285, vWPos.z)*step(vWPos.z, 6.)*step(abs(vWPos.x), 7.56)*step(abs(wn.x)*step(7.35, abs(vWPos.x)), .5)*max(step(2.6, vWPos.z), max(step(.2, wn.z), step(.9, wn.y)*step(vWPos.y, .05))); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, dot(reflectedLight.indirectDiffuse, vec3(.3, .5, .2))*vec3(1.62, 1.05, .40)*(vWPos.z > 2.6 ? 2.1 : 1.8), inner);   // рамы и створки со стороны комнат: свет дома, а не неба (строго ниже кровли y <= 3.15!)
        reflectedLight.indirectSpecular *= mix(vis, 1., .12); reflectedLight.indirectSpecular *= mix(vec3(1.), vec3(.55, .42, .28), inner);
        reflectedLight.indirectDiffuse += uBounce * bounceShare(vWPos, wn) * diffuseColor.rgb; }`);
    if (glass) f = f.replace('#include <transmission_fragment>', /* glsl */`
      // Прозрачное стекло и хрусталь пропускают свет, а не рассеивают его матово: гасим паразитный «молочно-голубой» диффуз в грозу и сумерки, оставляя чистые блики Френеля
      totalDiffuse *= .08;
      totalSpecular = mix(vec3(dot(totalSpecular, vec3(.28, .58, .14))), totalSpecular, .76);
      #include <transmission_fragment>`).replace('#include <opaque_fragment>', /* glsl */`
      { float fr = pow(1. - saturate(abs(dot(normalize(vViewPosition), normal))), ${glass.each ? 'vGl.z' : 'uGlass.z'});
        float spec = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(.33));
        diffuseColor.a = saturate(${glass.each ? 'mix(vGl.x, vGl.y, fr) + spec*vGl.w' : 'mix(uGlass.x, uGlass.y, fr) + spec * uGlass.w'}); }
      #include <opaque_fragment>`);
    if (glass?.each) f = f.replace('#include <lights_fragment_end>', 'radiance *= vGe; iblIrradiance *= vGe;\n#include <lights_fragment_end>').replace('#include <common>', '#include <common>\nvarying vec4 vGl; varying float vGe;');
    if (dew) f = f.replace('#include <opaque_fragment>', DEW_LIT.replace('DEW_EXPR', dew).replace('DEW_UV', dewUV) + '\n#include <opaque_fragment>');
    if (fEnd) f = f.replace('#include <opaque_fragment>', `${fEnd}\n#include <opaque_fragment>`);
    shader.fragmentShader = f; frame.adopt(shader);
  };
  const key = hash([soft && shade && !room, leaf, cherry, still, glass ? (glass.each ? 2 : 1) : 0, hemi, vPars, vNormal, vMain, vUv, fPars, fColor, fRough, fNormal, fEmissive, fEnd, room, gloss, dew, dewUV]);
  material.customProgramCacheKey = () => key;
  material.userData.patchVertex = patchVertex; material.userData.vertexKey = hash([vPars, vNormal, vMain, vUv]);
  return material;
}

/** Комнатный свет вместо неба: таблица расчёта, окна в глянце, своя лампа, свой луч в кабинете. */
function roomShader(f) {
  f = f.replace(`i < ${ROOM.uWinP.value.length}; i++) { if (int(uWinP`, 'i < int(uWindowCount); i++) { if (int(uWinP');
  f = f.replace('void main() {', 'void main() {\n roomFind(vWPos);');
  f = f.replace('#include <lights_fragment_begin>', C.lights_fragment_begin
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= gRoom == 4 ? uSunIn.y : uSunIn.x; if (gRoom == 4) directLight.direction = normalize((viewMatrix*vec4(uAltDir, 0.)).xyz); else if (gRoom == 0 && uLowOn > .5) directLight.direction = normalize((viewMatrix*vec4(uLowDir, 0.)).xyz);')
    .replace('#if ( NUM_RECT_AREA_LIGHTS > 0 )', /* glsl */`{ IncidentLight sun = directLight; if (uLampP[gRoom].w > .002) { vec3 l; directLight.color = lampAt(vWPos, l); directLight.direction = normalize((viewMatrix*vec4(l, 0.)).xyz); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } directLight = sun; }   // солнце возвращается целиком: просвет ткани считается по нему, а не по лампе
#if ( NUM_RECT_AREA_LIGHTS > 0 )`));
  return f.replace('#include <lights_fragment_maps>', /* glsl */`
    { vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix), wv = normalize(vWPos - cameraPosition), wr = reflect(wv, wn); roomLight(vWPos, inverseTransformDirection(normalize(vNormal), viewMatrix)); iblIrradiance += roomE(wn);
      #ifdef STANDARD
        radiance += roomL(normalize(mix(wr, wn, material.roughness*material.roughness)));
        #ifdef ROOM_GLOSS
          radiance += windowsIn(vWPos, wr, material.roughness);
        #endif
        #ifdef USE_CLEARCOAT
          vec3 cr = reflect(wv, inverseTransformDirection(geometryClearcoatNormal, viewMatrix)); clearcoatRadiance += roomL(cr) + windowsIn(vWPos, cr, material.clearcoatRoughness);
        #endif
      #endif
    }`);
}

/** Материал тени с тем же движением, что и у самого предмета. */
export function shadowTwin(material, { alphaTest = 0, map = null, still = false } = {}) {
  const d = new THREE.MeshDepthMaterial({ map, alphaTest, side: THREE.DoubleSide, colorWrite: false }); if (still) d.defines = { STILL: 1 };
  const own = material.userData.uniforms ?? {}, patch = material.userData.patchVertex;
  d.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, own, { uShadowCutoff: { value: alphaTest } });
    if (alphaTest) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShadowCutoff;').replace('#include <alphatest_fragment>', 'if (diffuseColor.a < uShadowCutoff) discard;');   // three сам подставляет сюда порог основного материала, поэтому у тени он свой
    // MeshDepthMaterial считает нормаль только при displacement — подставляем её сами, движение опирается на objectNormal.
    s.vertexShader = patch(s.vertexShader.replace('#include <begin_vertex>', 'vec3 objectNormal = vec3(normal);\n#include <begin_vertex>'));
  };
  const key = `s${material.userData.vertexKey}${alphaTest ? 'a' : ''}`;
  d.customProgramCacheKey = () => key;
  return d;
}

/** Тень неподвижной непрозрачной вещи: только глубина, без цвета. */
export const plainDepth = new THREE.MeshDepthMaterial({ colorWrite: false });

/** Короткая запись для MeshStandardMaterial / MeshPhysicalMaterial. */
export const std = (p, o) => { const m = enliven(new THREE.MeshStandardMaterial(p), o); if (Object.keys(p).every(k => k === 'color' || k === 'roughness' || k === 'metalness') && o && Object.keys(o).every(k => k === 'shade') && o.shade === false) m.userData.plain = true; return m; };
export const phys = (p, o) => enliven(new THREE.MeshPhysicalMaterial(p), o);
export const lamb = (p, o) => enliven(new THREE.MeshLambertMaterial(p), o);
