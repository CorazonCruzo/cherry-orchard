// В глубине сада виден рисунок целого дерева. Опора каждого рельефа — основание
// ствола на земле. При шаге зрителя ближний и дальний ряды расходятся в перспективе.
import * as THREE from 'three';
import { G, FOG_FN, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';
import { ASSETS } from './assets.js';

const vertex = /* glsl */`
  ${WIND_GLSL}
  uniform vec3 uSunDir;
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
    float h = position.y, x = position.x;
    vec2 xz = root.xz + (side*x + front*position.z)*scale.x;
    vec3 wp = vec3(xz.x, root.y + h*scale.y, xz.y);
    // Сферическая нормаль купола без избыточного выплощения в камеру: солнце и тень лепят объём кроны.
    vNormalW = normalize(vec3(side.x*x*1.12, (h-2.35)*1.22, side.y*x*1.12) + vec3(front.x,.26,front.y)*.95);
    vCrownH = clamp((h - .65) / 3.25, 0., 1.);
    #ifndef SHADOW
      // Согласованный наклон целого дерева от корня (без бегущей волны по текстуре кроны).
      float hNorm = clamp((h - .22) / 3.75, 0., 1.);
      float lean = hNorm * hNorm;
      float s = swayAt(root.xz);
      float tPh = dot(root.xz, vec2(1.73, 2.91));
      float rock = uWind.z * (.022 * sin(uTime * 1.16 + tPh) + .013 * sin(uTime * 1.91 + tPh * 1.67));
      // Деликатное стоячее дыхание только самых крайних ветвей кроны.
      float rim = smoothstep(.9, 2.3, length(vec2(x, h - 2.35))) * smoothstep(.85, 1.9, h);
      float rimSway = uWind.z * rim * .014 * cos(x * .72 + tPh) * sin(uTime * 2.15 + tPh * 1.3);
      wp.xz += uWind.xy * ((.118 * s + rock) * lean + rimSway);
      wp.y -= .024 * lean * s * s;
    #endif
    vWPos = wp; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp,1.);
  }`;

function relief(map, width, height, rootU, rootV) {
  // Не поворачиваемся вслед за поворотом головы. При обходе точка опоры
  // остаётся на месте, а уступы кроны и края получают разную глубину.
  const g = new THREE.PlaneGeometry(1, 1, 16, 12);
  const { uv, position } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    const x = (uv.getX(i) - rootU) * width, y = (uv.getY(i) - rootV) * height;
    const z = Math.max(0, 1 - (x*x + (y-2.55)**2) / 4.5);
    position.setXYZ(i, x, y, z * (.71 + .19*Math.sin(3*x + y)*Math.cos(4*y)));
  }
  const uniforms = { ...G, tTree: { value: map } };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: vertex,
    fragmentShader: /* glsl */`
      ${FOG_FN}
      ${SQUEEZE_GLSL}
      uniform sampler2D tTree;
      uniform vec3 uAmbSky, uAmbGnd, uSunCol, uCherryLight;
      uniform float uBloomAmt;
      varying vec2 vUv;
      varying vec3 vWPos, vNormalW;
      varying float vTone, vCrownH;
      void main() {
        vec4 a = texture2D(tTree, vUv);
        float coverage = smoothstep(.18,.78,a.a);
        if (coverage < .04) discard;
        vec3 n = normalize(vNormalW);
        float petal = smoothstep(.09,.44,a.b);
        vec3 c = mix(a.rgb, vec3(.105,.178,.048), petal*(1.-uBloomAmt));
        c *= vec3(1.,1.,1.06) * (.89 + vTone*.085);
        float domeAO = mix(.66, 1.05, smoothstep(.05, .85, vCrownH));
        vec3 sky = mix(uAmbGnd, uAmbSky, .56 + .34*n.y) * domeAO;
        sky = mix(sky, vec3(dot(sky, vec3(.22,.70,.08))), petal*(1.-uCherryLight.x));
        float wrap = smoothstep(-.34, 1., dot(n, uSunDir));
        float through = max(0., dot(normalize(vWPos-cameraPosition), uSunDir));
        float light = .035 + .62*wrap + .18*through*through*through;
        vec3 shadowCool = mix(vec3(.86, .91, 1.06), vec3(1.04, 1.01, .95), smoothstep(.15, .8, wrap));
        vec3 lit = c * (sky * shadowCool + uSunCol * (.3183 * light));
        gl_FragColor = vec4(squeeze(estateFog(lit, vWPos)),coverage);
      }`,
  });
  mat.userData.depth = new THREE.ShaderMaterial({
    uniforms, defines: { SHADOW: 1 }, side: THREE.DoubleSide, colorWrite: false, vertexShader: vertex,
    fragmentShader: 'uniform sampler2D tTree; varying vec2 vUv; void main(){ if(texture2D(tTree,vUv).a < .5) discard; gl_FragColor = vec4(1.); }',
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
