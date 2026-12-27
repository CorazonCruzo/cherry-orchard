// В глубине сада видны целые фотореалистичные вишни.
// Опора каждого рельефа — основание ствола на земле. Поворот головы не крутит сад, а при шаге ряды расходятся в перспективе.
import * as THREE from 'three';
import { G, FOG_FN, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';
import { ASSETS } from './assets.js';

const vertex = /* glsl */`
  ${WIND_GLSL}
  uniform vec3 uSunDir;
  uniform vec4 uTreeDim; // x: height, y: crownCenterY, z: swayAmp, w: swayFreq
  varying vec2 vUv;
  varying vec3 vWPos, vNormalW;
  varying float vTone, vCrownH;
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    vec2 scale = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
    #ifdef SHADOW
      vec2 front = normalize(uSunDir.xz);
    #else
      vec2 front = normalize(cameraPosition.xz - root.xz + vec2(.0001));
    #endif
    vec2 side = vec2(front.y, -front.x) * sign(instanceMatrix[0].x);
    vTone = instanceMatrix[0].z / scale.x;
    float h = position.y, x = position.x, H = uTreeDim.x, cY = uTreeDim.y;
    vec2 xz = root.xz + (side*x + front*position.z)*scale.x;
    vec3 wp = vec3(xz.x, root.y + h*scale.y, xz.y);
    float invR = 2.2 / max(H, 1.);
    vNormalW = normalize(vec3(side.x*x*invR*1.12, (h - cY)*invR*1.22, side.y*x*invR*1.12) + vec3(front.x, .26, front.y)*.95);
    vCrownH = clamp((h - H*.14) / max(H*.78, .5), 0., 1.);
    #ifndef SHADOW
      // Согласованный живой наклон целого дерева от корня по ветру (без резинового растяжения sign(x) по ширине кроны!).
      float hNorm = clamp((h - H*.04) / max(H*.92, .5), 0., 1.);
      float lean = hNorm * hNorm;
      float s = swayAt(root.xz);
      float tPh = dot(root.xz, vec2(1.73, 2.91));
      float fr = uTreeDim.w, amp = uTreeDim.z;
      float wBase = .14 + .86 * uWind.z;
      float rock = wBase * (.048 * sin(uTime * fr + tPh) + .028 * sin(uTime * fr * 1.618 + tPh * 1.67));
      float rim = smoothstep(.30, .82, length(vec2(x, h - cY)) / max(H*.48, 1.)) * smoothstep(.16, .42, hNorm);
      float rimSway = wBase * rim * (.048 * (H / 4.2)) * sin(uTime * fr * 1.75 + tPh * 1.3 + x * .45);
      wp.xz += uWind.xy * ((amp * s + rock * (H / 4.2)) * lean + rimSway);
      wp.xz += side * (rimSway * .35);
      wp.y -= .024 * (H / 4.2) * lean * s * s;
    #endif
    vWPos = wp; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  }`;

function relief(map, width, height, rootU, rootV, { swayAmp = .118, swayFreq = 1.16, tint = [1, 1, 1.06], alphaCut = [.18, .78] } = {}) {
  // Не поворачиваемся вслед за поворотом головы. При обходе точка опоры
  // остаётся на месте, а уступы кроны и края получают разную глубину.
  // 8×6 + обрезка пустых прозрачных углов по альфе текстуры (минус ~35% пустого овердро на 4× MSAA!).
  const cY = height * .60;
  const r2 = Math.pow(Math.max(width, height) * .50, 2);
  const depthScale = Math.min(1.15, width * .165);
  const srcImg = map?.mipmaps?.[0] ?? map?.image;
  const srcData = srcImg?.data, srcW = srcImg?.width ?? 0, srcH = srcImg?.height ?? 0;
  const trimEmpty = g => {
    if (!srcData || !srcW || !srcH || !g.index) return g;
    const uv = g.attributes.uv, idx = g.index.array, keep = [];
    const pad = .045; // щедрый запас ~56 пикс., а верхние 25% кроны вообще не режем
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const maxV = Math.max(uv.getY(a), uv.getY(b), uv.getY(c));
      if (maxV > .72) { keep.push(a, b, c); continue; }
      const u0 = Math.max(0, Math.min(uv.getX(a), uv.getX(b), uv.getX(c)) - pad);
      const u1 = Math.min(1, Math.max(uv.getX(a), uv.getX(b), uv.getX(c)) + pad);
      const v0 = Math.max(0, Math.min(uv.getY(a), uv.getY(b), uv.getY(c)) - pad);
      const v1 = Math.min(1, maxV + pad);
      const x0 = Math.floor(u0 * (srcW - 1)), x1 = Math.ceil(u1 * (srcW - 1));
      const y0 = Math.floor(v0 * (srcH - 1)), y1 = Math.ceil(v1 * (srcH - 1));
      let has = false;
      for (let y = y0; y <= y1 && !has; y += 4) {
        const row = y * srcW;
        for (let x = x0; x <= x1; x += 4) {
          if (srcData[(row + x) * 4 + 3] > 6) { has = true; break; }
        }
      }
      if (has) keep.push(a, b, c);
    }
    if (keep.length >= 6) g.setIndex(keep);
    return g;
  };
  const shapePlane = (sx, sy) => {
    const g = new THREE.PlaneGeometry(1, 1, sx, sy);
    const { uv, position } = g.attributes;
    for (let i = 0; i < uv.count; i++) {
      const x = (uv.getX(i) - rootU) * width, y = (uv.getY(i) - rootV) * height;
      const z = Math.max(0, 1 - (x*x + (y - cY)**2) / r2);
      position.setXYZ(i, x, y, z * depthScale * (.92 + .18*Math.sin(2.4*x + y)*Math.cos(3.2*y)));
    }
    return trimEmpty(g);
  };
  const g = shapePlane(8, 6);
  // Для прохода карты теней ветра нет — лёгкий обрезанный по альфе 4×3 рельеф (в ~18× легче прежних 384 треуг. и без пустых углов!)
  const gShade = shapePlane(4, 3);
  const uniforms = {
    ...G,
    tTree: { value: map },
    uTreeDim: { value: new THREE.Vector4(height, cY, swayAmp, swayFreq) },
    uTreeTint: { value: new THREE.Vector3(...tint) },
    uCut: { value: new THREE.Vector2(...alphaCut) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: vertex,
    fragmentShader: /* glsl */`
      ${FOG_FN}
      ${SQUEEZE_GLSL}
      uniform sampler2D tTree;
      uniform vec3 uAmbSky, uAmbGnd, uSunCol, uCherryLight, uTreeTint;
      uniform vec2 uCut;
      uniform float uBloomAmt;
      varying vec2 vUv;
      varying vec3 vWPos, vNormalW;
      varying float vTone, vCrownH;
      void main() {
        // Ранний отсев пустого неба до тяжёлой второй выборки aSoft и расчёта производных — вдвое меньше текстурных выборок на краях крон!
        vec4 a = texture2D(tTree, vUv, .32);
        if (a.a < .04) discard;
        vec2 uvDx = dFdx(vUv), uvDy = dFdy(vUv);
        float fw = max(length(uvDx), length(uvDy));
        float dist = length(vWPos - cameraPosition);
        // Мягкая экранно-адаптивная фильтрация: убирает субпиксельную рябь мелких лепестков и просветов на средней дистанции, сохраняя всю пышность кроны
        vec4 aSoft = texture2D(tTree, vUv, 1.55);
        float calm = clamp(smoothstep(6.5, 24., dist) * .36 + smoothstep(.0008, .0028, fw) * .38, 0., .56);
        float hi = length(a.rgb - aSoft.rgb);
        a.rgb = mix(a.rgb, aSoft.rgb, calm * smoothstep(.05, .30, hi));
        float alphaM = mix(a.a, aSoft.a, calm * .42);
        float fwA = clamp(fwidth(a.a), .04, .26);
        float coverage = smoothstep(max(.14, uCut.x - fwA * .35), min(.90, uCut.y + fwA * .35), alphaM);
        if (coverage < .04) discard;
        vec3 n = normalize(vNormalW);
        float petal = smoothstep(.09, .44, a.b);
        vec3 c = mix(a.rgb, vec3(.105, .178, .048), petal*(1. - uBloomAmt));
        c *= uTreeTint * (.89 + vTone*.085);
        float domeAO = mix(.66, 1.05, smoothstep(.05, .85, vCrownH));
        vec3 sky = mix(uAmbGnd, uAmbSky, .56 + .34*n.y) * domeAO;
        sky = mix(sky, vec3(dot(sky, vec3(.22, .70, .08))), petal*(1. - uCherryLight.x));
        float wrap = smoothstep(-.34, 1., dot(n, uSunDir));
        float through = max(0., dot(normalize(vWPos - cameraPosition), uSunDir));
        float light = .035 + .62*wrap + .14*pow(through, 3.3);
        vec3 shadowCool = mix(vec3(.86, .91, 1.06), vec3(1.04, 1.01, .95), smoothstep(.15, .8, wrap));
        float rootAO = mix(.54, 1., smoothstep(.01, .11, vUv.y));
        vec3 lit = c * rootAO * (sky * shadowCool + uSunCol * (.3183 * light));
        gl_FragColor = vec4(squeeze(estateFog(lit, vWPos)), coverage);
      }`,
  });
  mat.userData.depth = new THREE.ShaderMaterial({
    uniforms, defines: { SHADOW: 1 }, side: THREE.DoubleSide, colorWrite: false, vertexShader: vertex,
    fragmentShader: 'uniform sampler2D tTree; varying vec2 vUv; void main(){ if(texture2D(tTree,vUv).a < .46) discard; gl_FragColor = vec4(1.); }',
  });
  return [g, mat, true, gShade];
}

export function plantRows(stand, spots) {
  // Координаты пятки ствола в исходных снимках, UV от левого нижнего угла.
  const forms = [
    relief(ASSETS.vladimirskaya, 4.58, 4.13, .505, .011, { swayAmp: .24, swayFreq: 1.18 }),
    relief(ASSETS.shubinka, 4.24, 4.14, .502, .014, { swayAmp: .24, swayFreq: 1.14 }),
    relief(ASSETS.lyubskaya, 4.15, 4.56, .462, .003, { swayAmp: .25, swayFreq: 1.16 }),
  ];
  const rows = forms.map(() => []);
  for (const t of spots) {
    const i = Math.floor(t.ry * 15 / (2*Math.PI)) % forms.length;
    // Ограничиваем общий рост с учётом масштаба и вытянутости силуэта.
    const sy = THREE.MathUtils.clamp(t.s*t.sy, .89, i === 2 ? 1.06 : 1.15) / t.s;
    rows[i].push({...t, p: t.p.clone().setY(t.p.y - .05), sy});
  }
  forms.forEach((form, i) => stand.plant(rows[i], form));
}

export { plantGrove } from './grove.js';
