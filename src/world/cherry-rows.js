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
    // Сферическая нормаль купола без избыточного выплощения в камеру: солнце и тень лепят объём кроны.
    float invR = 2.2 / max(H, 1.);
    vNormalW = normalize(vec3(side.x*x*invR*1.12, (h - cY)*invR*1.22, side.y*x*invR*1.12) + vec3(front.x, .26, front.y)*.95);
    vCrownH = clamp((h - H*.14) / max(H*.78, .5), 0., 1.);
    #ifndef SHADOW
      // Согласованный наклон целого дерева от корня (без бегущей волны по текстуре кроны).
      float hNorm = clamp((h - H*.05) / max(H*.90, .5), 0., 1.);
      float lean = hNorm * hNorm;
      float s = swayAt(root.xz);
      float tPh = dot(root.xz, vec2(1.73, 2.91));
      float fr = uTreeDim.w, amp = uTreeDim.z;
      float rock = uWind.z * (.022 * sin(uTime * fr + tPh) + .013 * sin(uTime * fr * 1.64 + tPh * 1.67));
      // Деликатное стоячее дыхание только самых крайних ветвей кроны.
      float rim = smoothstep(.35, .85, length(vec2(x, h - cY)) / max(H*.5, 1.)) * smoothstep(.18, .44, hNorm);
      float rimSway = uWind.z * rim * (.014 * (H / 4.2)) * cos(x * .62 + tPh) * sin(uTime * fr * 1.85 + tPh * 1.3);
      wp.xz += uWind.xy * ((amp * s + rock * (H / 4.2)) * lean + rimSway);
      wp.y -= .024 * (H / 4.2) * lean * s * s;
    #endif
    vWPos = wp; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  }`;

function relief(map, width, height, rootU, rootV, { isCherry = true, swayAmp = .118, swayFreq = 1.16, tint = [1, 1, 1.06], alphaCut = [.18, .78] } = {}) {
  // Не поворачиваемся вслед за поворотом головы. При обходе точка опоры
  // остаётся на месте, а уступы кроны и края получают разную глубину.
  const g = new THREE.PlaneGeometry(1, 1, 16, 12);
  const { uv, position } = g.attributes;
  const cY = height * (isCherry ? .60 : .58);
  const r2 = Math.pow(Math.max(width, height) * .50, 2);
  const depthScale = Math.min(1.15, width * .165);
  for (let i = 0; i < uv.count; i++) {
    const x = (uv.getX(i) - rootU) * width, y = (uv.getY(i) - rootV) * height;
    const z = Math.max(0, 1 - (x*x + (y - cY)**2) / r2);
    position.setXYZ(i, x, y, z * depthScale * (.92 + .18*Math.sin(2.4*x + y)*Math.cos(3.2*y)));
  }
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
        vec4 a = texture2D(tTree, vUv);
        float coverage = smoothstep(uCut.x, uCut.y, a.a);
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
          float light = .035 + .62*wrap + .18*through*through*through;
          vec3 shadowCool = mix(vec3(.86, .91, 1.06), vec3(1.04, 1.01, .95), smoothstep(.15, .8, wrap));
          vec3 lit = c * (sky * shadowCool + uSunCol * (.3183 * light));
        #else
          // Плакучие берёзы и ивы: живая майская зелень, мягкое просвечивание плакучих прядей, светлые берёзовые стволы
          vec3 c = a.rgb * uTreeTint * (.88 + vTone*.10);
          float domeAO = mix(.62, 1.04, smoothstep(.05, .88, vCrownH));
          vec3 sky = mix(uAmbGnd, uAmbSky, .54 + .36*n.y) * domeAO;
          float wrap = smoothstep(-.38, 1., dot(n, uSunDir));
          float through = max(0., dot(normalize(vWPos - cameraPosition), uSunDir));
          float light = .03 + .58*wrap + .24*pow(through, 3.2);
          vec3 shadowCool = mix(vec3(.88, .94, 1.04), vec3(1.03, 1.01, .94), smoothstep(.15, .8, wrap));
          vec3 lit = c * (sky * shadowCool + uSunCol * (.3183 * light));
        #endif
        gl_FragColor = vec4(squeeze(estateFog(lit, vWPos)), coverage);
      }`,
  });
  mat.userData.depth = new THREE.ShaderMaterial({
    uniforms, defines: { ...defines, SHADOW: 1 }, side: THREE.DoubleSide, colorWrite: false, vertexShader: vertex,
    fragmentShader: 'uniform sampler2D tTree; varying vec2 vUv; void main(){ if(texture2D(tTree,vUv).a < .46) discard; gl_FragColor = vec4(1.); }',
  });
  return [g, mat, true];
}

export function plantRows(stand, spots) {
  // Координаты пятки ствола в исходных снимках, UV от левого нижнего угла.
  const forms = [
    relief(ASSETS.vladimirskaya, 4.58, 4.13, .505, .011),
    relief(ASSETS.shubinka, 4.24, 4.14, .502, .014),
    relief(ASSETS.lyubskaya, 4.15, 4.56, .462, .003),
  ];
  const rows = forms.map(() => []);
  for (const t of spots) {
    const i = Math.floor(t.ry * 15 / (2*Math.PI)) % forms.length;
    // Ограничиваем общий рост с учётом масштаба и вытянутости силуэта.
    const sy = THREE.MathUtils.clamp(t.s*t.sy, .89, i === 2 ? 1.06 : 1.15) / t.s;
    rows[i].push({...t, sy});
  }
  forms.forEach((form, i) => stand.plant(rows[i], form));
}

/** Чёткие фотореалистичные живые русские берёзы и плакучие ивы по периметру и позади вишнёвого сада. */
export function plantGrove(stand, birches, willows) {
  if (birches.length && ASSETS.weepingBirch1 && ASSETS.weepingBirch2) {
    const bForms = [
      relief(ASSETS.weepingBirch1, 11.2, 11.2, .4848, .0144, { isCherry: false, swayAmp: .20, swayFreq: .92, tint: [.93, .98, .92], alphaCut: [.16, .74] }),
      relief(ASSETS.weepingBirch2, 10.8, 10.8, .4455, .0144, { isCherry: false, swayAmp: .19, swayFreq: .96, tint: [.93, .98, .92], alphaCut: [.16, .74] }),
    ];
    const groups = [[], []];
    birches.forEach((t, idx) => groups[idx % 2].push(t));
    bForms.forEach((form, i) => { if (groups[i].length) stand.plant(groups[i], form); });
  }
  if (willows.length && ASSETS.weepingWillow) {
    const wForms = [
      relief(ASSETS.weepingWillow, 9.8, 9.8, .3670, .0136, { isCherry: false, swayAmp: .18, swayFreq: .86, tint: [.94, .98, .93], alphaCut: [.14, .72] }),
      ...(ASSETS.weepingWillow2 ? [relief(ASSETS.weepingWillow2, 10.0, 10.0, .6522, .0144, { isCherry: false, swayAmp: .18, swayFreq: .84, tint: [.94, .98, .93], alphaCut: [.14, .72] })] : []),
    ];
    const wGroups = wForms.map(() => []);
    willows.forEach((t, idx) => wGroups[idx % wForms.length].push(t));
    wForms.forEach((form, i) => { if (wGroups[i].length) stand.plant(wGroups[i], form); });
  }
}
