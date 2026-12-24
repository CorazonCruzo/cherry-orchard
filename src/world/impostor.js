// Многоракурсные живописные импосторы для среднего и дальнего сада (12 ракурсов каждые 30° в сетке 4×3).
// Общая чеховская оптика CHERRY_LIGHT_GLSL, точный расчёт радиуса по всем 12 ракурсам (без обрезки крайних ветвей)
// и октаэдрическая упаковка 3D-нормали + openness + petalMask — ближние герои и дальнее белое море сада живут в одном свете.
import * as THREE from 'three';
import { TAU, paintFrame } from '../core/util.js';
import { G, WIND_GLSL, FOG_FN, SQUEEZE_GLSL } from '../render/shading.js';
import { CHERRY_LIGHT_GLSL } from '../render/cherry-light.js';

const COLS = 4, ROWS = 3, VIEWS = COLS * ROWS; // 12 ракурсов (шаг 30°), компактный атлас <= 2048px

const OCT_GLSL = /* glsl */`
vec2 octEncode(vec3 n) {
  n /= (abs(n.x) + abs(n.y) + abs(n.z) + 1e-6);
  if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return n.xy * .5 + .5;
}
vec3 octDecode(vec2 f) {
  f = f * 2. - 1.;
  vec3 n = vec3(f.x, f.y, 1. - abs(f.x) - abs(f.y));
  float t = max(-n.z, 0.);
  n.xy += vec2(n.x >= 0. ? -t : t, n.y >= 0. ? -t : t);
  return normalize(n);
}`;

const BAKE_V = /* glsl */`
  varying vec2 vUv; varying vec3 vON; varying float vOpen;
  #ifdef IS_CHERRY
    attribute vec3 aMacro;
    attribute vec4 aMeta;
  #elif defined(IS_FOLIAGE)
    attribute vec2 aAO;
  #endif
  void main(){
    vUv = uv;
    #ifdef IS_CHERRY
      vON = normalize(aMacro);
      vOpen = aMeta.x;
    #elif defined(IS_FOLIAGE)
      vON = normalize(normal);
      vOpen = aAO.x;
    #else
      vON = normalize(normal);
      vOpen = .64;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const BAKE_ALB_F = /* glsl */`
  uniform sampler2D tMap; uniform vec3 uTint; uniform float uCut;
  varying vec2 vUv; varying vec3 vON; varying float vOpen;
  void main(){
    vec4 s = texture2D(tMap, vUv);
    #if defined(IS_FOLIAGE) || defined(IS_CHERRY)
      if (s.a < uCut) discard;
    #endif
    vec3 c = s.rgb * uTint;
    c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
    gl_FragColor = vec4(c, 1.);
  }`;

const BAKE_NRM_F = /* glsl */`
  uniform sampler2D tMap; uniform sampler2D tMat; uniform float uCut;
  varying vec2 vUv; varying vec3 vON; varying float vOpen;
  ${OCT_GLSL}
  void main(){
    #if defined(IS_FOLIAGE) || defined(IS_CHERRY)
      if (texture2D(tMap, vUv).a < uCut) discard;
    #endif
    vec2 oct = octEncode(normalize(vON));
    #ifdef IS_CHERRY
      // alpha: 0.35 — листики/веточки, 0.35..1.0 — доля белых лепестков из карты материала
      float pm = texture2D(tMat, vUv).b;
      float packA = mix(.35, 1., pm);
    #elif defined(IS_FOLIAGE)
      float packA = .35;
    #else
      float packA = .05;
    #endif
    gl_FragColor = vec4(oct, clamp(vOpen, 0., 1.), packA);
  }`;

const bakeMat = (kind, normalPass) => new THREE.ShaderMaterial({
  vertexShader: BAKE_V,
  fragmentShader: normalPass ? BAKE_NRM_F : BAKE_ALB_F,
  side: kind === 'wood' ? THREE.FrontSide : THREE.DoubleSide,
  defines: kind === 'cherry' ? { IS_CHERRY: 1 } : kind === 'foliage' ? { IS_FOLIAGE: 1 } : {},
  uniforms: { tMap: { value: null }, tMat: { value: null }, uTint: { value: new THREE.Color(0xffffff) }, uCut: { value: .30 } },
  toneMapped: false,
});

// Общие 6 лёгких программ запекания на все породы импосторов (вишня, берёза, липа)
let BAKE_SHARED = null;
const getBakeMats = () => BAKE_SHARED ??= {
  mWA: bakeMat('wood', false), mWN: bakeMat('wood', true),
  mFA: bakeMat('foliage', false), mFN: bakeMat('foliage', true),
  mCA: bakeMat('cherry', false), mCN: bakeMat('cherry', true),
  compiled: false,
};

/** Точный максимальный горизонтальный радиус проекции дерева по всем 12 ракурсам (без обрезки крайних ветвей!). */
function maxProjectedRadius(geos) {
  let maxR = .5;
  const dirs = [];
  for (let k = 0; k < VIEWS; k++) { const a = k * TAU / VIEWS; dirs.push([Math.cos(a), -Math.sin(a)]); }
  for (const g of geos) {
    const pos = g.attributes.position;
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      for (let k = 0; k < VIEWS; k++) {
        const p = Math.abs(x * dirs[k][0] + z * dirs[k][1]);
        if (p > maxR) maxR = p;
      }
    }
  }
  return maxR * 1.045;
}

/** Запечь один сорт дерева с 12 ракурсов (сетка 4×3) в два чётких атласа без заморозки заставки. */
export async function bakeTreeImpostor(renderer, { woodGeo, woodMap, woodTint = 0xffffff, foliageGeo, foliageMap, foliageMatMap = null, foliageTint = 0xffffff, bgColor = 0xd8dcd0, tile = 448, glow = [.56, .82, 3.8], bloom = false, cut = .30, swayK = 1 } = {}) {
  woodGeo.computeBoundingBox(); foliageGeo.computeBoundingBox();
  const box = woodGeo.boundingBox.clone().union(foliageGeo.boundingBox);
  const y0 = Math.min(0, box.min.y), y1 = box.max.y + (box.max.y - y0) * .05, H = y1 - y0, yMid = (y0 + y1) * .5;
  const R = maxProjectedRadius([woodGeo, foliageGeo]);

  const w = tile * COLS, h = tile * ROWS;
  const albRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  albRT.texture.colorSpace = THREE.NoColorSpace; albRT.texture.anisotropy = 4;
  const nrmRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  nrmRT.texture.colorSpace = THREE.NoColorSpace;

  const cam = new THREE.OrthographicCamera(-R, R, H * .5, -H * .5, .1, R * 6 + 10);
  const scA = new THREE.Scene(), scN = new THREE.Scene();
  const S = getBakeMats(), isCherry = !!(bloom && foliageMatMap);
  const mWA = S.mWA, mWN = S.mWN, mFA = isCherry ? S.mCA : S.mFA, mFN = isCherry ? S.mCN : S.mFN;
  mWA.uniforms.tMap.value = woodMap; mWA.uniforms.uTint.value.set(woodTint);
  mFA.uniforms.tMap.value = foliageMap; mFA.uniforms.uTint.value.set(foliageTint); mFA.uniforms.uCut.value = cut;
  mWN.uniforms.tMap.value = woodMap;
  mFN.uniforms.tMap.value = foliageMap; mFN.uniforms.tMat.value = foliageMatMap; mFN.uniforms.uCut.value = cut;
  scA.add(new THREE.Mesh(woodGeo, mWA), new THREE.Mesh(foliageGeo, mFA));
  scN.add(new THREE.Mesh(woodGeo, mWN), new THREE.Mesh(foliageGeo, mFN));

  const oldRT = renderer.getRenderTarget(), oldClear = renderer.autoClear, oldShadow = renderer.shadowMap.autoUpdate;
  const oldCol = new THREE.Color(), oldAlpha = renderer.getClearAlpha(); renderer.getClearColor(oldCol);
  const bg = new THREE.Color(bgColor), dist = R * 2.5 + 2;
  const bgSrgb = new THREE.Color(Math.pow(bg.r, 1 / 2.2), Math.pow(bg.g, 1 / 2.2), Math.pow(bg.b, 1 / 2.2));
  await renderer.compileAsync(scA, cam); await paintFrame();
  await renderer.compileAsync(scN, cam); await paintFrame();

  try {
    // Фон карты нормалей: октаэдр (0,1,0) = (0.5, 0.75), openness = 0.72, alpha = isCherry ? 0.90 : 0.35
    for (const [rt, sc, col, al] of [[albRT, scA, bgSrgb, 0], [nrmRT, scN, new THREE.Color(.5, .75, .72), isCherry ? .90 : .35]]) {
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
    uniform vec3 uSunCol, uAmbSky, uAmbGnd, uGlow, uCherryLight;
    uniform float uBloomAmt, uIsCherry;
    uniform highp sampler2D tWide; uniform mat4 uWideM;
    ${OCT_GLSL}
    ${CHERRY_LIGHT_GLSL}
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
      float isLeaf = step(.18, nd.a);
      float openness = clamp(nd.b, .22, 1.);
      float petalMask = uIsCherry > .5 ? smoothstep(.42, .85, nd.a) : 0.;
      vec3 n = octDecode(nd.rg);
      float ca = cos(vRot), sa = sin(vRot);
      vec3 wn = normalize(vec3(n.x * ca + n.z * sa, n.y, -n.x * sa + n.z * ca));
      vec3 V = normalize(cameraPosition - vWPos), L = uSunDir;
      vec3 col = pow(max(alb.rgb, vec3(0.)), vec3(2.2)) * (.97 + .06 * vTone);
      if (uIsCherry > .5 && uBloomAmt < .99 && petalMask > .1) {
        col = mix(vec3(.24, .32, .13), col, uBloomAmt);
        petalMask *= uBloomAmt;
      }
      // Честная тень без искусственного пола 0.48: за краем широкой карты мягкое самозатенение по openness и нормали!
      float sh = mix(.38, 1., smoothstep(-.35, .55, dot(wn, L)) * (.45 + .55 * openness));
      vec4 sq = uWideM * vec4(vWPos, 1.);
      vec2 se = abs(sq.xy - .5);
      if (max(se.x, se.y) < .49 && sq.z < 1.) {
        float d = texture2D(tWide, sq.xy).r;
        float sm = smoothstep(-.014, .002, d - sq.z + .012);
        sh = mix(sm, sqrt(max(sm, 0.)), .22);
      }
      float ndl = dot(wn, L);
      float wrap = isLeaf > .5 ? clamp(ndl * .58 + .42, 0., 1.) : max(ndl, 0.);
      vec3 direct = uSunCol * col * 0.31830988 * wrap * sh;
      if (isLeaf > .5) {
        float bk = clamp(-ndl, 0., 1.), fw = pow(clamp(dot(-V, L), 0., 1.), uGlow.z);
        direct += uSunCol * col * 0.31830988 * (uGlow.x * (.35 + .65 * bk) + uGlow.y * fw) * sh;
      }
      vec3 ordinary = direct + mix(uAmbGnd, uAmbSky, wn.y * .5 + .5) * col * mix(.62, 1., openness);
      vec3 lit = ordinary;
      if (petalMask > .005) {
        vec3 blossom = cherryIndirect(col, wn, openness, uCherryLight.x, uCherryLight.y)
                     + cherryDirect(col, wn, wn, L, V, uSunCol, sh, uCherryLight.z * .86);
        lit = mix(ordinary, blossom, petalMask);
      }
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
