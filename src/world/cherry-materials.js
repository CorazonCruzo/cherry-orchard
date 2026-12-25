import * as THREE from 'three';
import { G, WIND_GLSL, FOG_FN, SQUEEZE_GLSL, std, shadowTwin } from '../render/shading.js';
import { CHERRY_LIGHT_GLSL } from '../render/cherry-light.js';
import { ASSETS } from './assets.js';

// В покое и при порыве точка на побеге и его почка получают один сдвиг.
// При нулевом ветре обе составляющие, включая мелкую дрожь, обнуляются.
const bend = /* glsl */`
  vec3 bendAt(vec3 p, float flex){
    #ifdef STILL
      return vec3(0.);
    #else
      float s = swayAt(p.xz);
      float phase = dot(p,vec3(1.15,1.6,.85));
      vec2 d = uWind.xy*(.163*s + .033*uWind.z*sin(uTime*1.83+phase));
      return flex*vec3(d.x, uWind.z*.037*sin(uTime*2.14+phase*1.53)-s*s*.041,d.y);
    #endif
  }`;

function bark() {
  const old = ASSETS.oldBark;
  const m = std({
    map: old, bumpMap: old, bumpScale: .023, color: 0xe6cfc1, roughness: .91,
  }, {
    vPars: bend+'\nattribute float aFlex; varying float vAge; vec3 gSway;',
    vMain: `gSway = bendAt((modelMatrix*vec4(position,1.)).xyz, aFlex);
      transformed += gSway; vAge = 1. - smoothstep(.0,.34,aFlex);`,
    fPars: 'varying float vAge; uniform vec3 uAmbSky;',
    fColor: `{
      vec3 flakes = texture2D(map, vMapUv*.38+vec2(.32,.18)).rgb;
      float lichen = smoothstep(.17,.34, flakes.g)*smoothstep(.12,.24,diffuseColor.g);
      diffuseColor.rgb = mix(vec3(.093,.039,.019), diffuseColor.rgb, .48+.52*vAge);
      diffuseColor.rgb *= .64+flakes.g*2.65;
      diffuseColor.rgb += vec3(.12,.15,.085)*lichen*vAge;
    }`,
    fEnd: 'outgoingLight += diffuseColor.rgb * (.11+.15*vAge)*uAmbTint*min(1.,uAmbSky.g*1.5);',
    soft: true, still: true, shade: false,
  });
  m.userData.depth = shadowTwin(m, {still:true});
  return m;
}

const vertex = /* glsl */`
  ${WIND_GLSL}
  ${bend}
  attribute vec4 aSite, aAxis, aSide, aLight;
  uniform float uBloomAmt, uDetail;
  varying vec2 vUv;
  varying float vSeed;
  varying vec3 vWPos, vNW;
  varying vec4 vLight;
  varying vec4 vShadow;
  uniform mat4 uSunWideM;
  void main() {
    vec3 p = aSite.xyz + modelMatrix[3].xyz;
    vec3 x = aSide.xyz, axis = aAxis.xyz;
    float seed = fract(dot(axis,vec3(5.27,3.19,8.24)));
    float size = aSide.w;
    float detail = 1.;
    #ifndef STILL
      detail = uDetail;
      float flutter = sin(uTime*(4.1+seed*2.3) + 23.*seed + p.x);
      axis = normalize(axis + uWind.z*flutter*.14*x);
    #endif
    vec3 n = normalize(cross(x,axis));
    #ifdef LEAF
      vec3 offset = (x*position.x + axis*position.y + n*mix(-.035*position.y,position.z,detail))*size;
      vNW = n - 1.25*x*position.x;
      vUv = vec2(position.x*2.+.5, position.y);
    #else
      size *= smoothstep(seed*.85,seed*.85+.15,uBloomAmt);
      bool stem = gl_VertexID >= 5;
      float depth = mix(.18,max(0.,position.z),detail);
      vec3 offset = (x*position.x*(stem ? detail : 1.) - n*position.y + axis*depth)*size;
      offset += axis * (aAxis.w*(1.+min(0.,position.z)));
      vNW = axis - .66*(position.x*x - n*position.y);
      vUv = stem ? vec2(-1.) : position.xy+.5;
    #endif
    vLight = aLight; vSeed = seed;
    vShadow = uSunWideM*vec4(p+offset,1.);
    vWPos = p+offset+bendAt(p,aSite.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWPos,1.);
  }`;

const fragment = /* glsl */`
  ${FOG_FN}
  ${SQUEEZE_GLSL}
  uniform vec3 uAmbSky, uAmbGnd, uSunCol, uCherryLight;
  ${CHERRY_LIGHT_GLSL}
  uniform highp sampler2D tSunWide;
  uniform sampler2D tFlower;
  varying vec2 vUv;
  varying float vSeed;
  varying vec3 vWPos, vNW;
  varying vec4 vLight, vShadow;
  void main() {
    vec4 flower = texture2D(tFlower,vUv);
    bool stem = vUv.x < 0.;
    float mask = stem ? 1. : smoothstep(.12, .8, flower.a);
    if (mask < .03) discard;
    vec3 normal = normalize(gl_FrontFacing ? vNW : -vNW);
    float sky = vLight.w;
    vec3 macro = vLight.xyz;
    vec3 L = uSunDir, V = normalize(cameraPosition-vWPos);
    float sun = 1.;
    if (max(abs(vShadow.x-.5),abs(vShadow.y-.5)) < .49){
      float delta = texture2D(tSunWide,vShadow.xy).r - vShadow.z;
      sun = smoothstep(-.003,.0002,delta);
    }
    // В толще кроны свет ещё проходит через несколько слоёв лепестков.
    float aperture = clamp(.56+.56*dot(macro,L),.08,1.);
    float through = .036 + .27*aperture*sky;
    sun = mix(through, .48+.52*aperture, sun);
    #ifdef LEAF
      vec3 albedo = flower.rgb*mix(vec3(.34,.47,.56),vec3(.89,1.05,.93),vSeed*vSeed);
      float direct = max(dot(normal,L),0.);
      float back = max(dot(-normal,L),0.);
      vec3 c = albedo*(mix(uAmbGnd,uAmbSky,.67)*(.26+.72*sky)
        + uSunCol*sun*.3183*(.23 + .71*direct + .96*back));
    #else
      vec3 albedo = flower.rgb * mix(vec3(1.,.924,.92),vec3(1.07,1.06,1.035),vSeed);
      if(!gl_FrontFacing) {
        float sepals = 1.-smoothstep(.045,.20,length(vUv-.5));
        albedo = mix(albedo,vec3(.29,.32,.075),sepals);
      }
      vec3 N = normalize(mix(macro,normal,.39));
      vec3 c = cherryIndirect(albedo,macro,sky,uCherryLight.x,uCherryLight.y)*(.24+.82*sky)
             + cherryDirect(albedo,N,normal,L,V,uSunCol,sun,uCherryLight.z);
      if (stem) c = vec3(.17,.19,.038)*(uAmbSky*.65 + uSunCol*.26*sun);
    #endif
    gl_FragColor = vec4(squeeze(estateFog(c,vWPos)),mask);
  }`;

function flora(leaf) {
  const defines = leaf ? { LEAF: 1 } : {};
  const uniforms = { ...G, uDetail: {value:1}, tFlower: { value: leaf ? ASSETS.leaf : ASSETS.flower } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms, defines, vertexShader:vertex, fragmentShader:fragment, alphaToCoverage: true,
  });
  mat.userData.depth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms, colorWrite:false, defines:{...defines, STILL:1},
    vertexShader:vertex, fragmentShader:
      'varying vec2 vUv; uniform sampler2D tFlower; void main(){ if(texture2D(tFlower,vUv).a<.48) discard; gl_FragColor=vec4(1.); }',
  });
  return mat;
}

export function cherryMaterials() {
  return { bark:bark(), leaf:flora(true), flower:flora(false) };
}
