// В глубине сада и по его краям видны целые фотореалистичные деревья (вишни, плакучие берёзы и ивы).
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
    // Сферическая нормаль купола: у берёз и ив честный 3D-разворот к солнцу (без выплощения в камеру), чтобы свет и тень совпадали с вишнями!
    float invR = 2.2 / max(H, 1.);
    #ifdef IS_CHERRY
      vNormalW = normalize(vec3(side.x*x*invR*1.12, (h - cY)*invR*1.22, side.y*x*invR*1.12) + vec3(front.x, .26, front.y)*.95);
    #else
      vNormalW = normalize(vec3(side.x*x*invR*1.28, (h - cY)*invR*1.24, side.y*x*invR*1.28) + vec3(front.x, .22, front.y)*.36);
    #endif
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
      #ifdef IS_CHERRY
        float rim = smoothstep(.30, .82, length(vec2(x, h - cY)) / max(H*.48, 1.)) * smoothstep(.16, .42, hNorm);
        float rimSway = wBase * rim * (.048 * (H / 4.2)) * sin(uTime * fr * 1.75 + tPh * 1.3 + x * .45);
        wp.xz += uWind.xy * ((amp * s + rock * (H / 4.2)) * lean + rimSway);
        wp.xz += side * (rimSway * .35);
      #else
        // Жёсткий ствол и ветви не растягиваются резинкой: цельный плавный наклон по ветру + едва заметное непрерывное дыхание кончиков ветвей
        float outerTips = smoothstep(.42, .92, abs(x) / max(H*.44, 1.)) * smoothstep(.22, .55, hNorm);
        float tipBreeze = wBase * outerTips * (.032 * (H / 10.5)) * sin(uTime * fr * 1.25 + tPh + x * .18);
        wp.xz += uWind.xy * ((amp * .68 * s + rock * (H / 5.2)) * lean + tipBreeze);
      #endif
      wp.y -= .024 * (H / 4.2) * lean * s * s;
    #endif
    vWPos = wp; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  }`;

function relief(map, width, height, rootU, rootV, { isCherry = true, swayAmp = .118, swayFreq = 1.16, tint = [1, 1, 1.06], alphaCut = [.18, .78] } = {}) {
  // Не поворачиваемся вслед за поворотом головы. При обходе точка опоры
  // остаётся на месте, а уступы кроны и края получают разную глубину.
  // 8×6 + обрезка пустых прозрачных углов по альфе текстуры (минус ~35% пустого овердро на 4× MSAA!).
  const cY = height * (isCherry ? .60 : .58);
  const r2 = Math.pow(Math.max(width, height) * .50, 2);
  const depthScale = isCherry ? Math.min(1.15, width * .165) : Math.min(.48, width * .048);
  const srcImg = map?.mipmaps?.[0] ?? map?.image;
  const srcData = srcImg?.data, srcW = srcImg?.width ?? 0, srcH = srcImg?.height ?? 0;
  const trimEmpty = g => {
    if (!srcData || !srcW || !srcH || !g.index) return g;
    const uv = g.attributes.uv, idx = g.index.array, keep = [];
    const pad = .045; // щедрый запас ~56 пикс., а верхние 25% кроны вообще не режем, чтобы верхушки ив и берёз дышали свободно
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
  const defines = isCherry ? { IS_CHERRY: 1 } : {};
  const mat = new THREE.ShaderMaterial({
    uniforms, defines, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: vertex,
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
        #ifdef IS_CHERRY
          a.rgb = mix(a.rgb, aSoft.rgb, calm * smoothstep(.05, .30, hi));
          float alphaM = mix(a.a, aSoft.a, calm * .42);
        #else
          a.rgb = mix(a.rgb, aSoft.rgb, calm * .62 * smoothstep(.07, .34, hi));
          float alphaM = mix(a.a, aSoft.a, calm * .28);
        #endif
        float fwA = clamp(fwidth(a.a), .04, .26);
        float coverage = smoothstep(max(.14, uCut.x - fwA * .35), min(.90, uCut.y + fwA * .35), alphaM);
        if (coverage < .04) discard;
        vec3 n = normalize(vNormalW);
        #ifdef IS_CHERRY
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
        #else
          // Берёзы и ивы: живой направленный свет сцены (тёплое золото на солнце, прохладная тень с обратной стороны, 0 «аппликационной» белой обводки)
          vec3 raw = pow(max(a.rgb, vec3(0.)), vec3(1.14));
          float lum = dot(raw, vec3(.2126, .7152, .0722));
          // Точное отделение листвы от белой/тёмной коры по поглощению синего канала
          float foliage = smoothstep(.13, .32, (raw.g - raw.b) / max(raw.g, .05)) * smoothstep(-.018, .048, raw.g - raw.r * .86);
          float rawMax = max(raw.r, max(raw.g, raw.b)), rawMin = min(raw.r, min(raw.g, raw.b));
          float sat = (rawMax - rawMin) / max(rawMax, .001);
          float excessLime = smoothstep(.42, .78, sat) * foliage;
          vec3 leaf = mix(raw, mix(vec3(lum), raw, .64) * vec3(.84, .87, .78), excessLime) * uTreeTint;
          // Мягкое приглушение самых крайних полупрозрачных пикселей без тёмной грязной каймы на верхушках
          float edgeTrim = mix(.88, 1., smoothstep(.26, .82, a.a));
          vec3 bark = raw * vec3(.86, .85, .83);
          vec3 c = mix(bark, leaf * edgeTrim, foliage) * (.86 + vTone * .12);
          float crevice = smoothstep(.03, .30, lum);
          float rootAO = mix(.48, 1., smoothstep(.01, .12, vUv.y));
          float domeAO = mix(.48, 1.04, smoothstep(.04, .88, vCrownH)) * mix(.76, 1.04, crevice) * rootAO;
          vec3 sky = mix(uAmbGnd * .88, uAmbSky, .46 + .40 * n.y) * domeAO;
          float sunDot = dot(n, uSunDir);
          float wrap = smoothstep(-.16, 1., sunDot);
          float through = max(0., dot(normalize(vWPos - cameraPosition), uSunDir));
          float light = .015 + .72 * wrap + .22 * pow(through, 3.2) * foliage;
          vec3 shadowCool = mix(vec3(.74, .82, 1.05), vec3(1.06, 1.00, .90), smoothstep(.08, .76, wrap));
          vec3 lit = c * (sky * shadowCool + uSunCol * (.3183 * light));
        #endif
        gl_FragColor = vec4(squeeze(estateFog(lit, vWPos)), coverage);
      }`,
  });
  mat.userData.depth = new THREE.ShaderMaterial({
    uniforms, defines: { ...defines, SHADOW: 1 }, side: THREE.DoubleSide, colorWrite: false, vertexShader: vertex,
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

/** Фотореалистичные русские плакучие берёзы и пышные серебристо-зелёные плакучие ивы по периметру и позади вишнёвого сада. */
export function plantGrove(stand, birches, willows) {
  if (birches.length && ASSETS.weepingBirch1 && ASSETS.weepingBirch2) {
    const bForms = [
      relief(ASSETS.weepingBirch1, 11.4, 11.4, .4912, .0312, { isCherry: false, swayAmp: .42, swayFreq: .86, tint: [.88, .94, .86], alphaCut: [.24, .68] }),
      relief(ASSETS.weepingBirch2, 11.2, 11.2, .5000, .0288, { isCherry: false, swayAmp: .40, swayFreq: .90, tint: [.84, .93, .84], alphaCut: [.24, .68] }),
    ];
    const groups = [[], []];
    birches.forEach((t, idx) => groups[idx % 2].push(t));
    bForms.forEach((form, i) => { if (groups[i].length) stand.plant(groups[i], form); });
  }
  if (willows.length && ASSETS.weepingWillow) {
    const wForms = [
      relief(ASSETS.weepingWillow, 11.2, 11.2, .3842, .0136, { isCherry: false, swayAmp: .46, swayFreq: .86, tint: [.92, .97, .94], alphaCut: [.22, .68] }),
      ...(ASSETS.weepingWillow2 ? [relief(ASSETS.weepingWillow2, 11.0, 11.0, .5696, .0152, { isCherry: false, swayAmp: .48, swayFreq: .84, tint: [.84, .92, .88], alphaCut: [.22, .68] })] : []),
    ];
    const wGroups = wForms.map(() => []);
    willows.forEach((t, idx) => wGroups[idx % wForms.length].push(t));
    wForms.forEach((form, i) => { if (wGroups[i].length) stand.plant(wGroups[i], form); });
  }
}
