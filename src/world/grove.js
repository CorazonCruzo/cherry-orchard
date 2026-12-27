// Цельные берёзы и ивы. На снимке начало координат — пятка ствола,
// а центр объёма кроны лежит выше и у обеих ив заметно в стороне.
import * as THREE from 'three';
import { G, FOG_FN, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';
import { ASSETS } from './assets.js';
import { groundY } from './layout.js';

function relief(map, height, footX, footY, shadow = false) {
  const { width: w, height: h } = map.image;
  const scale = height / h;
  const g = new THREE.PlaneGeometry(1, 1, shadow ? 1 : 7, shadow ? 1 : 6);
  const { position, normal, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const x = (u * w - footX) * scale, y = (footY - (1 - v) * h) * scale;
    const dx = (u - .5) * 2, dy = (v - .61) * 2.25;
    // У земли рельеф сходит на нет. Лопасти кроны чуть выдаются из купола.
    const lobe = Math.sin(2.1 * x + y) * Math.cos(1.7 * y - x);
    const dome = Math.max(0, 1 - dx * dx - dy * dy);
    const z = shadow ? 0 : dome * height * (.115 + .018 * lobe);
    position.setXYZ(i, x, y, z);
    // Ниже развилки свет обходит вертикальный ствол. Нормаль нижнего
    // полушария кроны на бересте дала бы почти чёрную тень до земли.
    const crown = THREE.MathUtils.smoothstep(v, .14, .50);
    const stem = THREE.MathUtils.clamp(x * 1.7, -1, 1);
    normal.setXYZ(i, THREE.MathUtils.lerp(stem, dx + .09 * lobe, crown),
      (dy + .09 * lobe) * crown, .47 + .08 * dome);
  }
  return g;
}

const vertex = /* glsl */`
  ${WIND_GLSL}
  uniform vec3 uSunDir;
  uniform float uFrequency;
  varying vec2 vUv;
  varying vec3 vPos, vNormal;
  varying float vTone;

  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float width = length(instanceMatrix[0].xyz);
    float height = length(instanceMatrix[1].xyz);
    #ifdef SHADOW
      vec2 front = normalize(uSunDir.xz);
    #else
      // Вращение взгляда не сдвигает дерево. При шаге купол открывается
      // в перспективе, но ствол всегда попадает в ту же точку земли.
      vec2 eye = normalize(cameraPosition.xz - root.xz + vec2(.0001));
      vec2 garden = normalize(vec2(0., -4.) - root.xz);
      vec2 front = normalize(eye + .34 * garden);
    #endif
    vec2 side = vec2(front.y, -front.x) * sign(instanceMatrix[0].x);
    vec3 p = root;
    p.xz += width * (side * position.x + front * position.z);
    p.y += height * position.y;
    vUv = uv;
    #ifndef SHADOW
      vTone = instanceMatrix[0].z / width;
      vec2 n = side * normal.x + front * normal.z;
      vNormal = vec3(n.x, normal.y, n.y);
      float phase = dot(root.xz, vec2(1.73, 2.91));
      float t = uTime * uFrequency + phase;
      float gust = swayAt(root.xz);
      float breeze = .08 + .92 * uWind.z;
      float sway = .29 * gust + breeze * (.093 * sin(t) + .058 * sin(t * 1.62));
      float tips = smoothstep(.16, .48, abs(uv.x - .5)) * smoothstep(.08, .35, uv.y);
      float bend = pow(max(0., uv.y - .06), 2.);
      p.xz += uWind.xy * (sway * bend + .063 * tips * breeze * sin(t * 1.35 + position.x));
      p.y -= .046 * bend * gust * gust;
      vPos = p;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;

const fragment = /* glsl */`
  ${FOG_FN}
  ${SQUEEZE_GLSL}
  uniform sampler2D tTree;
  uniform vec3 uAmbSky, uAmbGnd, uSunCol, uTint;
  varying vec2 vUv;
  varying vec3 vPos, vNormal;
  varying float vTone;

  void main() {
    vec4 a = texture2D(tTree, vUv, .23);
    float through = max(0., dot(normalize(vPos - cameraPosition), uSunDir));
    #ifdef FRINGE
      // LessDepth пропускает только не закрытые первым проходом отсчёты.
      if (a.a < .01) discard;
      float coverage = a.a;
    #else
      // Глубина нужна стволу и плотным пучкам. Против солнца отделяем
      // их от прозрачных кончиков с учётом соседней листвы, иначе луч
      // пробивается сеткой между отдельными отсчётами MSAA.
      float density = texture2D(tTree, vUv, 2.).a;
      float glare = smoothstep(.92, .995, through);
      float edge = mix(.75, .91, glare);
      if (a.a <= edge || density < mix(.55, .75, glare)) discard;
      float coverage = smoothstep(edge, edge + .035, a.a);
    #endif
    vec3 raw = pow(a.rgb, vec3(1.045));
    float lum = dot(raw, vec3(.2126, .7152, .0722));
    float leaves = smoothstep(.13, .53, (raw.g - raw.b) / max(raw.g, .05))
                 * smoothstep(-.02, .04, raw.g - raw.r * .86);
    vec3 leaf = mix(vec3(lum), raw, .73) * uTint;
    vec3 colour = mix(raw, leaf, leaves) * (.89 + vTone * .09);

    vec3 n = normalize(vNormal);
    float wrap = smoothstep(-.29, 1., dot(n, uSunDir));
    float sun = .04 + .61 * wrap + .22 * pow(through, 3.2) * leaves;
    float ao = mix(.74, 1.04, smoothstep(.14, .84, vUv.y)) * mix(.84, 1.04, smoothstep(.03, .30, lum));
    vec3 sky = mix(uAmbGnd, uAmbSky, .58 + .33 * n.y) * ao;
    sky *= mix(vec3(.82, .93, 1.05), vec3(1.06, 1., .90), wrap);
    vec3 lit = colour * (sky + uSunCol * (.3183 * sun)) * mix(.5, 1., smoothstep(.01, .12, vUv.y));
    gl_FragColor = vec4(squeeze(estateFog(lit, vPos)), coverage);
  }`;

function tree(map, h, x, y, frequency, tint) {
  const uniforms = { ...G, tTree: { value: map }, uFrequency: { value: frequency }, uTint: { value: new THREE.Vector3(...tint) } };
  const g = relief(map, h, x, y);
  const common = { uniforms, side: THREE.DoubleSide, vertexShader: vertex, fragmentShader: fragment };
  const mat = new THREE.ShaderMaterial({ ...common, alphaToCoverage: true });
  const fringe = new THREE.ShaderMaterial({
    ...common, defines: { FRINGE: 1 }, transparent: true, depthWrite: false,
    depthFunc: THREE.LessDepth, forceSinglePass: true,
  });
  // Для ортографической карты солнца достаточно проекции силуэта.
  mat.userData.depth = new THREE.ShaderMaterial({
    uniforms, defines: { SHADOW: 1 }, side: THREE.DoubleSide, colorWrite: false,
    vertexShader: vertex,
    fragmentShader: /* glsl */`
      uniform sampler2D tTree;
      varying vec2 vUv;
      void main() {
        if (texture2D(tTree, vUv).a < .4) discard;
        gl_FragColor = vec4(1.);
      }`,
  });
  return [[g, mat, true, relief(map, h, x, y, true)], [g, fringe]];
}

export function plantGrove(stand, birches, willows) {
  // У серебристой ивы и вишни первого ряда основания всего в 8 см
  // друг от друга. Сажаем иву между рядами, сохраняя угловой размер
  // с веранды. Вместе со стволом сдвигается и препятствие для камеры.
  const silver = willows.find(t => t.p.x === -19.4 && t.p.z === -11.8);
  if (silver) {
    const mark = stand.parent?.userData.obstacles?.find(o => o.x === silver.p.x && o.z === silver.p.z);
    const x = -21.35, z = -13.48;
    silver.p.set(x, groundY(x, z) - .14, z);
    silver.s = 1.20;
    silver.sy = 1.005;
    if (mark) Object.assign(mark, { x, z });
  }

  function plant(spots, forms) {
    const available = forms.filter(([map]) => map);
    available.forEach((form, i) => {
      const group = spots.filter((_, k) => k % available.length === i);
      if (group.length) stand.plant(group, ...tree(...form));
    });
  }
  // Высота в метрах, пятка в пикселях от верхнего левого угла, частота и тон.
  plant(birches, [
    [ASSETS.weepingBirch1, 11.4, 510, 1210, .86, [.78, .84, .76]],
    [ASSETS.weepingBirch2, 11.2, 520, 1210, .90, [.74, .82, .74]],
  ]);
  plant(willows, [
    [ASSETS.weepingWillow, 11.2, 393, 1230, .86, [.83, .88, .85]],
    [ASSETS.weepingWillow2, 11.0, 750, 1228, .84, [.74, .80, .79]],
  ]);
}
