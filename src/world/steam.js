// Тёплый выдох над водой. Каждая порция помнит момент отрыва и поднимается
// по своей траектории в мировых координатах. Взгляд меняет только проекцию.
import * as THREE from 'three';
import { G, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';

function cloud() {
  const count = 40, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  g.instanceCount = count;
  g.setAttribute('aAge', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: count }, (_, i) => i / count), 1));
  return g;
}
const volume = cloud();

const VERT = /* glsl */`${WIND_GLSL}
  attribute float aAge;
  uniform vec4 uSpec; // начальный радиус, высота, время жизни, расширение
  uniform float uSeed, uSmoke, uAmt, uPeak;
  varying vec2 vLocal, vDrift;
  varying vec3 vLight;
  varying float vDensity;
  uniform vec3 uSunCol, uSunDir, uAmbSky;
  void main(){
    vec3 start = modelMatrix[3].xyz;
    float age = fract(aAge + uTime/uSpec.z);
    float emit = uTime - age*uSpec.z;
    float ph = emit*3.1 + uSeed;
    float pulse = .69 + .21*sin(ph) + .10*cos(ph*2.36 - uSeed);
    float s = age*(.68 + .32*age);
    float spread = smoothstep(.0, .69, s);
    // Соседние порции сворачиваются вместе. Ветер успевает подхватить
    // верх облака, пока у самого отверстия струйка ещё идёт вверх.
    float roll = 1.72*ph + 2.9*s;
    vec2 curl = vec2(sin(ph) + .55*cos(roll), cos(ph*.83) + .51*sin(roll));
    curl += .25*vec2(sin(3.4*ph), cos(3.2*ph));
    float drift = .074 + .45*uWind.z + .54*swayAt(start.xz);
    vec2 offset = uSpec.y * (curl*(.022*s + .14*spread) +
      uWind.xy*drift*s*s*mix(1.,1.65,uSmoke));
    vec3 center = start + vec3(offset.x, (s + .021*spread*sin(roll))*uSpec.y, offset.y);
    float radius = (uSpec.x + uSpec.w*s) * (.89 + .17*cos(roll));
    vec4 eye = viewMatrix * vec4(center, 1.);
    eye.xy += position.xy * radius * vec2(1., 1.32);
    gl_Position = projectionMatrix * eye;
    vLocal = position.xy;
    vDrift = vec2(.51*ph, .68*roll - s);
    float rise = smoothstep(0., .085, age), fade = 1. - smoothstep(.14, .99, age);
    vDensity = uPeak*uAmt*pulse*rise*fade*fade/(1. + 1.8*s);
    float sun = max(dot(normalize(center-cameraPosition),uSunDir),0.);
    vLight = mix(uAmbSky*.95 + vec3(.24,.23,.215), uAmbSky*.37 + vec3(.045), uSmoke)
      + uSunCol/(1. + .34*uSunCol.r)*(.038 + .086*sun + .25*sun*sun*sun)*(1.-.62*uSmoke);
  }`;

const FRAG = /* glsl */`
  ${SQUEEZE_GLSL}
  varying vec2 vLocal, vDrift;
  varying vec3 vLight;
  varying float vDensity;
  float hash(vec2 p) {
    vec3 h = fract(p.xyx * vec3(.1031,.1030,.0973));
    h += dot(h, h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f *= f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    float edge = 1. - dot(vLocal,vLocal);
    if (edge <= 0.) discard;
    vec2 q = vLocal*1.9 + vDrift;
    vec2 warp = vec2(noise(q), noise(q+vec2(5.3,1.4))) - .5;
    vec2 p = vLocal + warp*.48;
    float curl = noise(2.1*q + warp*2.4);
    float tau = vDensity * smoothstep(0., .68, edge) * exp(-3.6*dot(p,p)) * (.24 + .92*curl);
    float a = 1. - exp(-tau);
    if (a < .0008) discard;
    gl_FragColor = vec4(veil(vLight, a), a);
  }`;

export class Steam extends THREE.Mesh {
  constructor({ w = .095, h = .24, seed = 0, smoke = false, soft = false } = {}) {
    const u = {
      uAmt: { value: 0 },
      uSpec: { value: new THREE.Vector4(soft ? w*.16 : w*.075, h,
        h/(smoke ? .14 : soft ? .145 : .235), h*(soft ? .17 : .215)) },
      uSeed: { value: seed * 7.31 },
      uSmoke: { value: smoke ? 1 : 0 },
      uPeak: { value: smoke ? .115 : soft ? .184 : .275 },
    };
    super(volume, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...G, ...u },
      vertexShader: VERT, fragmentShader: FRAG,
    }));
    this.frustumCulled = false; this.renderOrder = 20; this.castShadow = false;
    this.name = smoke ? 'дымок' : 'пар'; this.u = u; this.visible = false;
  }
  set amount(v) { this.u.uAmt.value = v; this.visible = v > .003; }
  get amount() { return this.u.uAmt.value; }
}
