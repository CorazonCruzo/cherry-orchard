// Пар и дымок: лента, повёрнутая к зрителю вокруг вертикали. Плотность — текущий шум с размытыми краями,
// поэтому нет ни квадратных спрайтов, ни жёсткой границы. На контровом свету пар загорается.
import * as THREE from 'three';
import { G, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';

export class Steam extends THREE.Mesh {
  constructor({ w = .15, h = .35, seed = 0, smoke = false } = {}) {
    const u = { uAmt: { value: 0 }, uSize: { value: new THREE.Vector2(w, h) }, uSeed: { value: seed * 7.31 }, uSmoke: { value: smoke ? 1 : 0 } };
    super(new THREE.PlaneGeometry(1, 1, 6, 18).translate(0, .5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...G, ...u },
      vertexShader: /* glsl */`${WIND_GLSL} uniform vec2 uSize; varying vec2 vUv; varying vec3 vP;
        void main(){ vUv = uv; vec4 o = modelMatrix*vec4(0.,0.,0.,1.); vec3 r = normalize(cross(vec3(0.,1.,0.), cameraPosition - o.xyz)); float y = position.y, s = swayAt(o.xz);
          vec3 p = o.xyz + r*position.x*uSize.x*(.45 + 1.1*y) + vec3(0., y*uSize.y, 0.) + vec3(uWind.x, 0., uWind.y)*s*y*y*uSize.y*.95; vP = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vP; uniform float uTime, uAmt, uSeed, uSmoke; uniform vec3 uSunCol, uSunDir, uAmbSky; ${SQUEEZE_GLSL}
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fb(vec2 p){ return n(p)*.5 + n(p*2.1+3.7)*.27 + n(p*4.3+9.1)*.15 + n(p*8.7+1.3)*.08; }
        void main(){ float y = vUv.y, x = (vUv.x - .5)*2., t = uTime*mix(.62,.34,uSmoke) + uSeed;
          float wob = (fb(vec2(y*1.7 - t*.8, uSeed)) - .5)*1.3*y; vec2 q = vec2(x*1.5 + wob*2., y*2.6 - t); float w = fb(q + .8*fb(q*1.3 + t*.2));
          float r = abs(x + wob)/(.16 + .62*y); float body = (1. - smoothstep(.05, 1., r)); float wisps = smoothstep(.30, .66, w);
          float a = body*mix(.35, 1., wisps)*wisps*smoothstep(0., .05, y)*pow(1. - y, 1.35)*uAmt;
          vec3 v = normalize(vP - cameraPosition); float f = pow(max(dot(v, uSunDir), 0.), 4.);
          vec3 c = uAmbSky*mix(1.05,.42,uSmoke) + uSunCol*(.075 + .34*f)*mix(1.,.6,uSmoke); a = clamp(a*mix(1.05,.42,uSmoke), 0., .92); gl_FragColor = vec4(veil(c, a), a); }`,
    }));
    this.frustumCulled = false; this.renderOrder = 20; this.castShadow = false; this.name = smoke ? 'дымок' : 'пар'; this.u = u; this.visible = false;
  }
  set amount(v) { this.u.uAmt.value = v; this.visible = v > .004; }
  get amount() { return this.u.uAmt.value; }
}
