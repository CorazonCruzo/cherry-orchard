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
  const map = ASSETS.oldBark;
  const m = std({
    map, bumpMap: map, bumpScale: .004, color: 0xd5e7d7, roughness: .58,
  }, {
    vPars: bend+'\nattribute float aFlex; varying float vAge; vec3 gSway;',
    vMain: `gSway = bendAt((modelMatrix*vec4(position,1.)).xyz, aFlex);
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
    float detail = 1., folds = 1.;
    #ifndef STILL
      detail = uDetail.x;
      folds = uDetail.y;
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
    bool stem = vUv.x < -.5;
    float mask = stem ? 1. : smoothstep(.12, .8, flower.a);
    if (!stem && max(abs(vUv.x-.5),abs(vUv.y-.5)) > .5) discard;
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
    float through = .052 + .36*aperture*sky;
    sun = mix(through, .48+.52*aperture, sun);
    #ifdef LEAF
      vec3 albedo = flower.rgb*mix(vec3(.55,.61,.72),vec3(.97,1.06,.94),vSeed*vSeed);
      float direct = max(dot(normal,L),0.);
      float back = max(dot(-normal,L),0.);
      vec3 c = albedo*(mix(uAmbGnd,uAmbSky,.67)*(.26+.72*sky)
        + uSunCol*sun*.3183*(.23 + .71*direct + .96*back));
    #else
      vec3 albedo = flower.rgb * mix(vec3(.99,.98,.89),vec3(1.07,1.084,1.01),vSeed);
      if(!gl_FrontFacing) {
        float sepals = 1.-smoothstep(.045,.20,length(vUv-.5));
        albedo = mix(albedo,vec3(.29,.32,.075),sepals);
      }
      vec3 N = normalize(mix(macro,normal,.39));
      vec3 pearl = mix(vec3(.94,1.,1.08),vec3(1.06,1.035,.94),sky);
      vec3 c = cherryIndirect(albedo,macro,sky,uCherryLight.x,uCherryLight.y)*pearl*(.42+.93*sky)
             + cherryDirect(albedo,N,normal,L,V,uSunCol,sun,uCherryLight.z);
      if (stem) c = vec3(.17,.19,.038)*(uAmbSky*.65 + uSunCol*.26*sun);
    #endif
    gl_FragColor = vec4(squeeze(estateFog(c,vWPos)),mask);
  }`;

function flora(leaf) {
  const defines = leaf ? { LEAF: 1 } : {};
  const uniforms = { ...G, uDetail: {value:new THREE.Vector2(1,1)}, tFlower: { value: leaf ? ASSETS.leaf : ASSETS.flower } };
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
