// Многоракурсные живописные импосторы для среднего и дальнего сада (12 ракурсов каждые 30° в сетке 4×3).
// При открытии под завесой каждое дерево один раз снимается видеокартой с 12 сторон в два атласа высокого разрешения
// (448 px/ракурс, 1792×1344) с аппаратными мипами и объёмными нормалями. ~210 деревьев занимают ~420 треугольников,
// выглядят живо и объёмно с любого окна и дорожки, качаются от ветра и принимают все 5 настроений света.
import * as THREE from 'three';
import { TAU, paintFrame } from '../core/util.js';
import { G, WIND_GLSL, FOG_FN, SQUEEZE_GLSL } from '../render/shading.js';

const COLS = 4, ROWS = 3, VIEWS = COLS * ROWS; // 12 ракурсов (шаг 30°), компактный атлас <= 2048px

const BAKE_V = /* glsl */`
  varying vec2 vUv; varying vec3 vON; varying vec2 vAO;
  #ifdef IS_FOLIAGE
    attribute vec2 aAO;
  #endif
  void main(){
    vUv = uv;
    vON = normalize(normal);
    #ifdef IS_FOLIAGE
      vAO = aAO;
    #else
      vAO = vec2(.68, .5);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const BAKE_ALB_F = /* glsl */`
  uniform sampler2D tMap; uniform vec3 uTint; uniform float uCut;
  varying vec2 vUv; varying vec3 vON; varying vec2 vAO;
  void main(){
    vec4 s = texture2D(tMap, vUv);
    #ifdef IS_FOLIAGE
      if (s.a < uCut) discard;
      vec3 c = s.rgb * uTint * (.90 + .18 * vAO.y);
    #else
      vec3 c = s.rgb * uTint;
    #endif
    c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
    gl_FragColor = vec4(c, 1.);
  }`;

const BAKE_NRM_F = /* glsl */`
  uniform sampler2D tMap; uniform float uCut;
  varying vec2 vUv; varying vec3 vON; varying vec2 vAO;
  void main(){
    #ifdef IS_FOLIAGE
      if (texture2D(tMap, vUv).a < uCut) discard;
      // alpha >= 0.42 — крона (AO 0.42..1.0), alpha = 0.18 — древесина
      float pack = mix(.44, 1., clamp(vAO.x, 0., 1.));
    #else
      float pack = .18;
    #endif
    vec3 n = normalize(vON) * .5 + .5;
    gl_FragColor = vec4(n, pack);
  }`;

const bakeMat = (foliage, normalPass) => new THREE.ShaderMaterial({
  vertexShader: BAKE_V,
  fragmentShader: normalPass ? BAKE_NRM_F : BAKE_ALB_F,
  side: foliage ? THREE.DoubleSide : THREE.FrontSide,
  defines: foliage ? { IS_FOLIAGE: 1 } : {},
  uniforms: { tMap: { value: null }, uTint: { value: new THREE.Color(0xffffff) }, uCut: { value: .30 } },
  toneMapped: false,
});
// Общие 4 шейдера запекания для всех 7 пород импосторов (экономит 24 лишние компиляции программ на старте!)
let BAKE_SHARED = null;
const getBakeMats = () => BAKE_SHARED ??= {
  mWA: bakeMat(false, false),
  mFA: bakeMat(true, false),
  mWN: bakeMat(false, true),
  mFN: bakeMat(true, true),
  compiled: false,
};

/** Запечь один сорт дерева с 12 ракурсов (сетка 4×3) в два чётких атласа без заморозки заставки. */
export async function bakeTreeImpostor(renderer, { woodGeo, woodMap, woodTint = 0xffffff, foliageGeo, foliageMap, foliageTint = 0xffffff, bgColor = 0xd8dcd0, tile = 448, glow = [.56, .82, 3.8], bloom = false, cut = .30, swayK = 1 } = {}) {
  woodGeo.computeBoundingBox(); foliageGeo.computeBoundingBox();
  const box = woodGeo.boundingBox.clone().union(foliageGeo.boundingBox);
  const y0 = Math.min(0, box.min.y), y1 = box.max.y + (box.max.y - y0) * .06, H = y1 - y0, yMid = (y0 + y1) * .5;
  const R = Math.max(Math.abs(box.min.x), Math.abs(box.max.x), Math.abs(box.min.z), Math.abs(box.max.z)) * 1.12;

  const w = tile * COLS, h = tile * ROWS;
  const albRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  albRT.texture.colorSpace = THREE.NoColorSpace; albRT.texture.anisotropy = 4;
  const nrmRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  nrmRT.texture.colorSpace = THREE.NoColorSpace;

  const cam = new THREE.OrthographicCamera(-R, R, H * .5, -H * .5, .1, R * 6 + 10);
  const scA = new THREE.Scene(), scN = new THREE.Scene();
  const S = getBakeMats(), { mWA, mFA, mWN, mFN } = S;
  mWA.uniforms.tMap.value = woodMap; mWA.uniforms.uTint.value.set(woodTint);
  mFA.uniforms.tMap.value = foliageMap; mFA.uniforms.uTint.value.set(foliageTint); mFA.uniforms.uCut.value = cut;
  mWN.uniforms.tMap.value = woodMap;
  mFN.uniforms.tMap.value = foliageMap; mFN.uniforms.uCut.value = cut;
  scA.add(new THREE.Mesh(woodGeo, mWA), new THREE.Mesh(foliageGeo, mFA));
  scN.add(new THREE.Mesh(woodGeo, mWN), new THREE.Mesh(foliageGeo, mFN));

  const oldRT = renderer.getRenderTarget(), oldClear = renderer.autoClear, oldShadow = renderer.shadowMap.autoUpdate;
  const oldCol = new THREE.Color(), oldAlpha = renderer.getClearAlpha(); renderer.getClearColor(oldCol);
  const bg = new THREE.Color(bgColor), dist = R * 2.5 + 2;
  const bgSrgb = new THREE.Color(Math.pow(bg.r, 1 / 2.2), Math.pow(bg.g, 1 / 2.2), Math.pow(bg.b, 1 / 2.2));
  if (!S.compiled) {
    await renderer.compileAsync(scA, cam); await paintFrame();
    await renderer.compileAsync(scN, cam); await paintFrame();
    S.compiled = true;
  }

  try {
    for (const [rt, sc, col, al] of [[albRT, scA, bgSrgb, 0], [nrmRT, scN, new THREE.Color(.5, .74, .5), .68]]) {
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      rt.viewport.set(0, 0, w, h); rt.scissorTest = false;
      renderer.setRenderTarget(rt);
      renderer.setClearColor(col, al); renderer.clear(true, true, false);
      for (let k = 0; k < VIEWS; k++) {
        const a = k * TAU / VIEWS, cx = k % COLS, cy = (k / COLS) | 0;
        cam.position.set(Math.sin(a) * dist, yMid, Math.cos(a) * dist);
        cam.lookAt(0, yMid, 0); cam.updateMatrixWorld();
        rt.viewport.set(cx * tile, cy * tile, tile, tile);
        rt.scissor.set(cx * tile, cy * tile, tile, tile);
        rt.scissorTest = true;
        // Повторный setRenderTarget обязателен в Three.js r170, чтобы обновились gl.viewport и gl.scissor!
        renderer.setRenderTarget(rt);
        renderer.render(sc, cam);
        if ((k & 1) === 1 && k < VIEWS - 1) {
          rt.viewport.set(0, 0, w, h); rt.scissorTest = false;
          renderer.setRenderTarget(oldRT); renderer.setClearColor(oldCol, oldAlpha);
          renderer.autoClear = oldClear; renderer.shadowMap.autoUpdate = oldShadow;
          await paintFrame();
          renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
        }
      }
      rt.viewport.set(0, 0, w, h); rt.scissorTest = false;
      renderer.setRenderTarget(oldRT); renderer.setClearColor(oldCol, oldAlpha);
      renderer.autoClear = oldClear; renderer.shadowMap.autoUpdate = oldShadow;
      await paintFrame();
    }
  } finally {
    renderer.setRenderTarget(oldRT); renderer.setClearColor(oldCol, oldAlpha);
    renderer.autoClear = oldClear; renderer.shadowMap.autoUpdate = oldShadow;
  }

  // Единый прямоугольник 2R × H от y0 до y1 (2 треугольника на дерево!)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-R, y0, 0, R, y0, 0, R, y1, 0, -R, y1, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, yMid, 0), Math.hypot(R, H * .5));

  const commonV = /* glsl */`
    ${WIND_GLSL}
    uniform vec3 uSunDir;
    uniform float uSwayK, uH, uY0;
    varying vec2 vUv; varying float vView, vRot, vTone, vH; varying vec3 vWPos;
    void main(){
      vec3 base = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;
      float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
      float ry = atan(-instanceMatrix[0].z, instanceMatrix[0].x);
      vRot = ry; vTone = fract(sin(dot(base.xz, vec2(12.9898, 78.233))) * 43758.5453);
      #ifdef IS_SHADOW
        vec2 toE = normalize(uSunDir.xz + vec2(1e-5, 0.));
      #else
        vec2 toE = normalize(cameraPosition.xz - base.xz + vec2(1e-5, 0.));
      #endif
      vec3 right = vec3(toE.y, 0., -toE.x);
      float ang = atan(toE.x, toE.y) - ry;
      float viewId = floor(mod(ang / ${TAU.toFixed(7)} * ${VIEWS.toFixed(1)} + .5, ${VIEWS.toFixed(1)}));
      vView = viewId;
      float col = mod(viewId, ${COLS.toFixed(1)});
      float row = floor(viewId / ${COLS.toFixed(1)});
      float h = clamp((position.y - uY0) / max(uH, .1), 0., 1.);
      vH = h;
      vec3 wp = base + right * (position.x * sx) + vec3(0., position.y * sy, 0.);
      #ifndef IS_SHADOW
        float s = swayAt(base.xz), bend = h * h * uSwayK;
        vec2 swayXZ = uWind.xy * (s * .20 + uWind.z * .055 * sin(uTime * 1.65 + base.x * .4 + base.z * .3 + h * 2.)) * bend * sy;
        wp.xz += swayXZ;
        wp.y -= s * s * .035 * bend * sy;
      #endif
      vWPos = wp;
      vUv = vec2((col + clamp(uv.x, .003, .997)) / ${COLS.toFixed(1)}, (row + clamp(uv.y, .003, .997)) / ${ROWS.toFixed(1)});
      gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
    }`;

  const frag = /* glsl */`
    uniform sampler2D tAlbedo, tNormal;
    uniform vec3 uSunCol, uAmbSky, uAmbGnd, uGlow;
    uniform float uBloomAmt, uIsCherry;
    uniform highp sampler2D tWide; uniform mat4 uWideM;
    ${FOG_FN}
    ${SQUEEZE_GLSL}
    varying vec2 vUv; varying float vView, vRot, vTone, vH; varying vec3 vWPos;
    void main(){
      vec4 alb = texture2D(tAlbedo, vUv);
      float cut = .30;
      float w = max(fwidth(alb.a), .05);
      float alpha = smoothstep(max(cut - .50 * w, .12), cut + 1.55 * w, alb.a);
      if (alpha < .01) discard;
      vec4 nd = texture2D(tNormal, vUv);
      float isLeaf = step(.28, nd.a);
      float ao = isLeaf > .5 ? mix(.62, 1., clamp((nd.a - .44) / .56, 0., 1.)) : .74;
      vec3 n = normalize(nd.rgb * 2. - 1.);
      float ca = cos(vRot), sa = sin(vRot);
      vec3 wn = normalize(vec3(n.x * ca + n.z * sa, n.y, -n.x * sa + n.z * ca));
      vec3 V = normalize(cameraPosition - vWPos), L = uSunDir;
      vec3 col = pow(max(alb.rgb, vec3(0.)), vec3(2.2)) * (.92 + .16 * vTone);
      if (uIsCherry > .5 && uBloomAmt < .99 && isLeaf > .5) {
        col = mix(vec3(.24, .31, .14), col, uBloomAmt);
      }
      float sh = 1.;
      vec4 sq = uWideM * vec4(vWPos, 1.);
      vec2 se = abs(sq.xy - .5);
      if (max(se.x, se.y) < .49 && sq.z < 1.) {
        float d = texture2D(tWide, sq.xy).r;
        sh = mix(.48, 1., smoothstep(-.014, .002, d - sq.z + .012));
      }
      float ndl = dot(wn, L);
      float wrap = isLeaf > .5 ? clamp(ndl * .58 + .42, 0., 1.) : max(ndl, 0.);
      vec3 direct = uSunCol * col * 0.31830988 * wrap * sh;
      if (isLeaf > .5) {
        float bk = clamp(-ndl, 0., 1.), fw = pow(clamp(dot(-V, L), 0., 1.), uGlow.z);
        direct += uSunCol * col * 0.31830988 * (uGlow.x * (.35 + .65 * bk) + uGlow.y * fw) * sh;
      }
      vec3 hemi = mix(uAmbGnd, uAmbSky, wn.y * .5 + .5) * col * ao;
      vec3 lit = direct + hemi;
      lit = estateFog(lit, vWPos);
      gl_FragColor = vec4(squeeze(lit), alpha);
    }`;

  const shadowFrag = /* glsl */`
    uniform sampler2D tAlbedo;
    varying vec2 vUv;
    void main(){ if (texture2D(tAlbedo, vUv).a < .42) discard; gl_FragColor = vec4(1.); }`;

  const mat = new THREE.ShaderMaterial({
    vertexShader: commonV,
    fragmentShader: frag,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...G,
      tWide: G.tSunWide, uWideM: G.uSunWideM,
      tAlbedo: { value: albRT.texture }, tNormal: { value: nrmRT.texture },
      uSwayK: { value: swayK }, uH: { value: H }, uY0: { value: y0 },
      uGlow: { value: new THREE.Vector3(...glow) }, uIsCherry: { value: bloom ? 1 : 0 },
    },
    toneMapped: false,
  });
  mat.userData.depth = new THREE.ShaderMaterial({
    vertexShader: '#define IS_SHADOW 1\n' + commonV,
    fragmentShader: shadowFrag,
    side: THREE.DoubleSide,
    colorWrite: false,
    uniforms: { ...G, tAlbedo: { value: albRT.texture }, uSwayK: { value: swayK }, uH: { value: H }, uY0: { value: y0 } },
  });
  return { geo, mat, albRT, nrmRT };
}
