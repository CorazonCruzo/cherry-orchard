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
  varying float vTone;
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
    vNormalW = normalize(vec3(side.x*x, (h-2.55)*1.25, side.y*x) + vec3(front.x,.32,front.y)*1.45);
    #ifndef SHADOW
      float flex = smoothstep(.25, 2.9, length(vec2(x, h-.6)));
      float s = swayAt(wp.xz), phase = dot(wp, vec3(1.35, 1.62, 1.12));
      wp.xz += uWind.xy * flex * (.145*s + .036*uWind.z*sin(phase + uTime*1.8));
      wp.y += flex * (.036*uWind.z*sin(phase*1.4 + uTime*2.2) - .034*s*s);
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
      varying float vTone;
      void main() {
        vec4 a = texture2D(tTree, vUv);
        float coverage = smoothstep(.18,.78,a.a);
        if (coverage < .04) discard;
        vec3 n = normalize(vNormalW);
        float petal = smoothstep(.09,.44,a.b);
        vec3 c = mix(a.rgb, vec3(.105,.178,.048), petal*(1.-uBloomAmt));
        c *= vec3(1.,1.,1.07) * (.89 + vTone*.085);
        vec3 sky = mix(uAmbGnd, uAmbSky, .72 + .22*n.y);
        sky = mix(sky, vec3(dot(sky, vec3(.22,.70,.08))), petal*(1.-uCherryLight.x));
        float wrap = smoothstep(-.56,1.,dot(n,uSunDir));
        float through = max(0.,dot(normalize(vWPos-cameraPosition),uSunDir));
        float light = .058 + .48*wrap + .16*through*through*through;
        vec3 lit = c*(sky + uSunCol*(.3183*light));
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
