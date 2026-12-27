import * as THREE from 'three';
import { G, WIND_GLSL, FOG_FN, SQUEEZE_GLSL, std, shadowTwin } from '../render/shading.js';
import { CHERRY_LIGHT_GLSL } from '../render/cherry-light.js';
import { ASSETS } from './assets.js';

// В покое, при порыве и при локальном встряхивании ветки точка на побеге и его почка получают один сдвиг.
// Ветер считается согласованно от корня дерева (без «бегущей волны» по одной кроне).
const bend = /* glsl */`
  uniform vec4 uShake0P, uShake0V, uShake1P, uShake1V;
  vec3 shakeSlot(vec3 p, vec3 root, vec4 sp, vec4 sv, float flex){
    float sameTree = smoothstep(3.4, 1.5, length(root.xz - sp.xz));
    float local = smoothstep(sp.w, sp.w * .14, length(p - sp.xyz));
    float k = sameTree * (.18 + .82 * local) * (.32 + 1.55 * flex);
    float rustle = sv.w * sin(uTime * 28.0 + dot(p, vec3(9.3, 11.7, 8.1)));
    return sv.xyz * k + vec3(rustle * .026, rustle * .020, -rustle * .022) * k;
  }
  vec3 bendAt(vec3 p, vec3 root, float flex){
    #ifdef STILL
      return vec3(0.);
    #else
      float s = swayAt(root.xz);
      float treePh = dot(root.xz, vec2(1.73, 2.91));
      vec3 rel = p - root;
      float limb = cos(rel.x * .65 + rel.z * .55 + treePh);
      float wBase = .18 + .82 * uWind.z;
      float sway = .215 * s + wBase * (.044 * sin(uTime * 1.38 + treePh) + .030 * limb * sin(uTime * 2.05 + treePh * 1.4));
      vec3 o = flex * vec3(uWind.x * sway, wBase * .036 * limb * sin(uTime * 2.25 + treePh * 1.7) - s * s * .048, uWind.y * sway);
      o += shakeSlot(p, root, uShake0P, uShake0V, flex) + shakeSlot(p, root, uShake1P, uShake1V, flex);
      return o;
    #endif
  }`;

function bark() {
  const map = ASSETS.oldBark;
  const m = std({
    map, bumpMap: map, bumpScale: .004, color: 0xd5e7d7, roughness: .58,
  }, {
    vPars: bend+'\nattribute float aFlex; varying float vAge; vec3 gSway;',
    vMain: `gSway = bendAt((modelMatrix*vec4(position,1.)).xyz, modelMatrix[3].xyz, aFlex);
      transformed += gSway; vAge = 1. - smoothstep(.0,.34,aFlex);`,
    fPars: 'varying float vAge; uniform vec3 uAmbSky;',
    fColor: `{
      float lenticel = smoothstep(.035,.126,diffuseColor.g);
      float mottling = texture2D(map, vMapUv*vec2(2.,.26) + .31).r;
      diffuseColor.rgb *= mix(vec3(.63,.8,.79),vec3(1.46,1.5,1.37),lenticel);
      diffuseColor.rgb *= .73 + 2.15*mottling;
      diffuseColor.rgb = mix(vec3(.075,.035,.014), diffuseColor.rgb, .45+.55*vAge);
    }`,
    fEnd: `vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
      float skylight = clamp(.54 + .44*dot(worldNormal,uSunDir),0.,1.);
      outgoingLight += diffuseColor.rgb * (.08+.45*skylight*vAge)*uAmbTint*min(1.,uAmbSky.g*1.5);`,
    soft: true, still: true, shade: false,
  });
  m.userData.depth = shadowTwin(m, {still:true});
  return m;
}

const vertex = /* glsl */`
  ${WIND_GLSL}
  ${bend}
  attribute vec4 aSite, aAxis, aSide, aLight;
  uniform float uBloomAmt;
  uniform vec2 uDetail;
  uniform vec3 uFar;
  centroid varying vec2 vUv;
  varying float vSeed;
  varying vec3 vWPos, vNW;
  varying vec4 vLight;
  #ifndef STILL
    uniform highp sampler2D tSunWide;
    varying float vSun;
  #endif
  uniform mat4 uSunWideM;
  void main() {
    vec3 p = aSite.xyz + modelMatrix[3].xyz;
    vec3 x = aSide.xyz, axis = aAxis.xyz;
    float seed = fract(dot(axis,vec3(5.27,3.19,8.24)));
    float size = aSide.w;
    float detail = 1., folds = 1.;
    #ifndef STILL
      detail = uDetail.x;
      folds = uDetail.y;
      // Плавное дальнее разрежение (без скачков и без потери пышности кроны): вблизи (<5 м) всегда 100% цветков,
      // а вдалеке уходящая часть мягко тает по gl_InstanceID, оставшиеся чуть компенсируют площадь.
      float instR = float(gl_InstanceID) / max(uFar.z, 1.);
      float keepK = 1. - smoothstep(uFar.x, uFar.x + .08, instR);
      size *= uFar.y * keepK;
      // Мягкое, плавное дыхание лепестков вблизи под ветвями; на дистанции веранды успокаиваем мелкое индивидуальное
      // дрожание 4-пиксельных карточек, оставляя цельное живое качание ветвей (убирает мерцание первых двух вишен!)
      float nearF = 1. - .78 * smoothstep(3.0, 6.2, length(p - cameraPosition));
      float flutter = sin(uTime*(1.65+seed*1.05) + 19.*seed + p.x*.6);
      axis = normalize(axis + (.012 + .062 * uWind.z) * nearF * flutter * x);
    #endif
    vec3 n = normalize(cross(x,axis));
    #ifdef LEAF
      vec3 offset = (x*position.x + axis*position.y + n*mix(-.035*position.y,position.z,detail))*size;
      vNW = n - 1.25*x*position.x;
      vUv = vec2(position.x*2.+.5, position.y);
    #else
      size *= smoothstep(seed*.85,seed*.85+.15,uBloomAmt);
      bool stem = gl_VertexID >= 11 && gl_VertexID < 17;
      float cup = .32*max(abs(position.x),abs(position.y));
      float depth = mix(.09,mix(cup,max(0.,position.z),folds),detail);
      float width = gl_VertexID >= 14 ? folds : detail;
      vec3 offset = (x*position.x*(stem ? width : 1.) - n*position.y + axis*depth)*size;
      offset += axis * (aAxis.w*(1.+min(0.,position.z)));
      vNW = axis - (.55 + 2.*depth)*(position.x*x - n*position.y);
      vUv = stem ? vec2(-1.) : position.xy+.5;
    #endif
    vLight = aLight; vSeed = seed;
    #ifndef STILL
      // На дальней паре треугольников один цветок получает свет в своей
      // середине. Ближняя чашечка сохраняет светотень по каждому сгибу.
      vec4 sh = uSunWideM*vec4(p + offset * detail, 1.);
      float sun = 1.;
      if (max(abs(sh.x-.5),abs(sh.y-.5)) < .49){
        // Тот же честный билинейный 4-точечный PCF, но в вершинном шейдере (цветок всего ~3.5 см!):
        // экономит десятки выборок 2048² карты теней на каждый перекрывающийся пиксель 4× MSAA!
        vec2 g = sh.xy * 2048. - .5, f = fract(g), t0 = (floor(g) + .5) / 2048., e = vec2(1./2048., 0.);
        vec4 d = vec4(
          texture2D(tSunWide, t0).r, texture2D(tSunWide, t0 + e.xy).r,
          texture2D(tSunWide, t0 + e.yx).r, texture2D(tSunWide, t0 + e.xx).r
        ) - sh.z;
        vec4 s4 = smoothstep(vec4(-.0036), vec4(.0006), d);
        sun = mix(mix(s4.x, s4.y, f.x), mix(s4.z, s4.w, f.x), f.y);
      }
      vSun = sun;
    #endif
    vWPos = p+offset+bendAt(p,modelMatrix[3].xyz,aSite.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWPos,1.);
  }`;

const fragment = /* glsl */`
  ${FOG_FN}
  ${SQUEEZE_GLSL}
  uniform vec3 uAmbSky, uAmbGnd, uSunCol, uCherryLight;
  ${CHERRY_LIGHT_GLSL}
  uniform sampler2D tFlower;
  centroid varying vec2 vUv;
  varying float vSeed;
  varying vec3 vWPos, vNW;
  varying vec4 vLight;
  varying float vSun;
  void main() {
    // У атласа уже есть мипы с сохранением площади. Не сдвигаем LOD
    // повторно. Оцениваем короткую ось проекции, включая наклон к глазу.
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    float footprint = sqrt(max(dot(dx, dx), dot(dy, dy)));
    float small = smoothstep(.085, .34, footprint);
    vec4 flower = textureGrad(tFlower, clamp(vUv, 0., 1.), dx, dy);
    bool stem = vUv.x < -.5;
    float mask = smoothstep(.12, .80, flower.a);
    #ifndef LEAF
      // На 2–4 пикселях отдельные прорези уже неразличимы. Сохраняем
      // непрозрачную середину и узкий мягкий край, MSAA режет саму карточку.
      float disc = 1. - smoothstep(.31, .51, length(vUv - .5));
      mask = stem ? 1. : mix(mask, disc, small * .84);
    #endif
    if (mask < .03) discard;
    vec3 normal = normalize(gl_FrontFacing ? vNW : -vNW);
    float sky = vLight.w;
    vec3 macro = vLight.xyz;
    vec3 L = uSunDir, V = normalize(cameraPosition-vWPos);
    float calm = max(small, smoothstep(2.6, 6., length(cameraPosition - vWPos)));
    float sun = vSun;
    // В толще кроны свет проходит через лепестки, сохраняя ясную световую лепку и чистую жемчужную тень.
    float aperture = clamp(.48 + .60 * dot(macro, L), .12, 1.);
    float through = .055 + .29 * aperture * sky;
    sun = mix(through, .38 + .62 * aperture, mix(sun, .52 + .48 * aperture, calm * .36));
    #ifdef LEAF
      vec3 albedo = flower.rgb*mix(vec3(.55,.61,.72),vec3(.97,1.06,.94),vSeed*vSeed);
      normal = normalize(mix(normal, macro, calm * .78));
      float direct = max(dot(normal,L),0.);
      float back = max(dot(-normal,L),0.);
      vec3 c = albedo*(mix(uAmbGnd,uAmbSky,.67)*(.26+.74*sky)
        + uSunCol*sun*.3183*(.22 + .72*direct + .94*back));
    #else
      vec3 tint = mix(vec3(.99,.98,.89),vec3(1.07,1.084,1.01),vSeed);
      vec3 albedo = flower.rgb * mix(tint, vec3(1.03,1.03,.96), calm * .80);
      if(!gl_FrontFacing) {
        float sepals = 1.-smoothstep(.045,.20,length(vUv-.5));
        albedo = mix(albedo,vec3(.29,.32,.075),sepals * (1. - .94 * calm));
      }
      vec3 N = normalize(mix(macro, normal, mix(.34, .055, calm)));
      normal = normalize(mix(normal, N, calm * .9));
      vec3 pearl = mix(vec3(.88,.93,1.06),vec3(1.06,1.035,.94),smoothstep(.16,.84,sky));
      vec3 c = cherryIndirect(albedo,macro,sky,uCherryLight.x,uCherryLight.y)*pearl*(.46+.82*sky)
             + cherryDirect(albedo,N,normal,L,V,uSunCol,sun,uCherryLight.z);
      if (stem) c = vec3(.17,.19,.038)*(uAmbSky*.62 + uSunCol*.26*sun);
    #endif
    gl_FragColor = vec4(squeeze(estateFog(c,vWPos)),mask);
  }`;

function flora(leaf) {
  const defines = leaf ? { LEAF: 1 } : {};
  const uniforms = { ...G, uDetail: {value:new THREE.Vector2(1,1)}, uFar: {value:new THREE.Vector3(1,1,1)}, tFlower: { value: leaf ? ASSETS.leaf : ASSETS.flower } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms, defines, vertexShader:vertex, fragmentShader:fragment, alphaToCoverage: true,
  });
  const depthUniforms = { ...uniforms };
  delete depthUniforms.tSunWide;
  mat.userData.depth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: depthUniforms, colorWrite:false, defines:{...defines, STILL:1},
    vertexShader:vertex, fragmentShader:
      'centroid varying vec2 vUv; uniform sampler2D tFlower; void main(){ if(texture2D(tFlower,vUv).a<.48) discard; gl_FragColor=vec4(1.); }',
  });
  return mat;
}

export function cherryMaterials() {
  return { bark:bark(), leaf:flora(true), flower:flora(false) };
}
