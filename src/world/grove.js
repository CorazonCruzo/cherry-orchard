// Два силуэта каждой породы. Один экземпляр объединяет древесину и побеги,
// а для карт солнца у него есть отдельная редкая сетка в покое.
import * as THREE from 'three';
import { V, TAU, rng, clamp, lerp, smooth } from '../core/util.js';
import { G, FOG_FN, WIND_GLSL, SQUEEZE_GLSL } from '../render/shading.js';
import { ASSETS } from './assets.js';

const polar = (a, radius, y = 0) => V(Math.cos(a) * radius, y, Math.sin(a) * radius);

class Crown {
  positions = [];
  normals = [];
  uv = [];
  shoots = [];
  indices = [];

  vertex(p, n, u, v, flex, light, phase) {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    // Отрицательная гибкость обозначает древесину и хранит радиус ветви.
    this.shoots.push(flex, light, phase);
  }

  quad(i, stride) {
    this.indices.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1);
  }

  wood(path, radii, sides) {
    let across = V(1, 0, 0), distance = 0;
    for (let i = 0; i < path.length; i++) {
      const p = path[i], dir = (path[i + 1] ?? p).clone().sub(path[i - 1] ?? p).normalize();
      const normal = dir.clone().cross(across).normalize();
      across = normal.clone().cross(dir);
      if (i) distance += p.distanceTo(path[i - 1]);
      // Последнее сечение тонкой ветви уже меньше пикселя.
      // Сводим его в точку внутри кисти листьев.
      const pointed = i === path.length - 2 && radii[i + 1] <= .002;
      const tip = this.positions.length / 3 + sides + 1;
      for (let j = 0; j <= sides; j++) {
        const t = j / sides;
        const n = across.clone().multiplyScalar(Math.cos(t * TAU)).addScaledVector(normal, Math.sin(t * TAU));
        if (j < sides && i + 1 < path.length) {
          const index = this.positions.length / 3;
          if (pointed) this.indices.push(index, tip, index + 1);
          else this.quad(index, sides + 1);
        }
        this.vertex(p.clone().addScaledVector(n, radii[i]), n, t, distance * .46, -radii[i], 1, 0);
      }
      if (pointed) {
        this.vertex(path[i + 1], dir, .5, distance * .46, -.001, 1, 0);
        break;
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [key, data, size] of [
      ['position', this.positions, 3], ['normal', this.normals, 3],
      ['uv', this.uv, 2], ['aShoot', this.shoots, 3],
    ]) g.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
    g.setIndex(this.indices);
    return g;
  }
}

function grow(willow, variant) {
  const r = rng((willow ? 717 : 187) + variant * 101);
  const fringe = rng(143 + variant * 64);
  const tree = new Crown(), shadow = new Crown();
  const centre = willow ? (variant ? V(-.65, 6.45, .48) : V(.02, 6.7, -1.12)) : V(.25, 6.3, -.16);
  const cols = willow ? 4 : 2, rows = 4 / cols;
  // Точка выхода черешков внутри каждой ячейки атласа, от верхнего края.
  const bud = willow ? .17 : .30;

  function spray(p, azimuth, width, length, casts, fine = false) {
    // Четвёртая ячейка — редкие, просвечивающие на небе концы побегов.
    const random = fine ? fringe : r;
    const cell = fine ? 3 : random.int(0, 2), flip = random.sign(), phase = random() * TAU;
    const tone = random.range(.74, 1.13);
    const out = polar(azimuth, 1), side = polar(azimuth + Math.PI / 2, 1);
    const arch = random.range(.045, .145) * width, drift = random.gauss() * width * .073;
    const slope = random.gauss() * (willow ? .065 : .14);
    const crown = p.clone().sub(centre);
    const radial = Math.hypot(crown.x, crown.z);
    const sky = clamp((p.y - 3) / 7);
    const exposure = smooth(.8, 4.2, radial + Math.max(0, crown.y * .63));
    const base = crown.multiply(V(1, .88, 1)).addScaledVector(out, 1.12);
    base.y += .64;
    // Пластинка выгибается наружу от ветки, затем свободно свисает.
    // Нормаль описывает объём пучка, независимо от стороны наблюдения.
    function strip(mesh, levels, scale) {
      for (const t of levels) {
        const fall = clamp((t - bud) / (1 - bud));
        const bow = Math.min(1, (t - bud) / .24);
        const mid = p.clone().addScaledVector(out, arch * bow).addScaledVector(side, drift * fall);
        const rise = willow ? Math.min(length, 3.32) : length;
        mid.y += (bud - t) * (t < 1 ? rise : length);
        const light = tone * (.33 + .47 * exposure + .26 * sky) * (1 - .27 * fall);
        const i = mesh.positions.length / 3;
        if (t > 0) mesh.quad(i - 2, 2);
        for (const edge of [-1, 1]) {
          const x = edge * width * .5 * scale;
          const q = mid.clone().addScaledVector(side, x);
          q.y += x * slope;
          const n = base.clone().addScaledVector(side, edge * 1.78);
          n.y += lerp(2.1, -1.65, Math.sqrt(t));
          const u = (cell % cols + .5 + flip * edge * .49) / cols;
          const v = 1 - (Math.floor(cell / cols) + t) / rows;
          mesh.vertex(q, n.normalize(), u, v, fall * fall * length * .25, light, phase);
        }
      }
    }
    strip(tree, fine || length < 2.3 ? [0, 1] : [0, bud + .24, 1], 1);
    if (casts) strip(shadow, [0, 1], 1.48);
  }

  if (willow) {
    // Старый наклонный ствол расходится на несколько высоких развилок.
    const trunk = [V(), V(.12, .66, -.06), V(.11, 1.7, -.34), V(-.18, 2.48, -.49),
      centre.clone().multiplyScalar(.57), centre.clone().multiplyScalar(.78), centre];
    tree.wood(trunk, [.65, .48, .41, .36, .26, .19, .085], 8);
    shadow.wood([trunk[0], trunk[3], centre], [.59, .36, .12], 4);
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + r.range(-.34, .34);
      const root = trunk[2 + Math.floor(i * .49)];
      const height = i < 5 ? r.range(6.25, 7.73) : i < 8 ? r.range(8.23, 9.02) : r.range(9.61, 9.98) - variant * .34;
      const spread = (i < 5 ? 3.94 : i < 8 ? 2.86 : 1.42) * r.range(.85, 1.09);
      const fork = centre.clone().add(polar(a, spread * .65)).setY(height - 1.12);
      const elbow = root.clone().lerp(fork, .52).add(polar(a + .65, .29, -.35));
      const joint = elbow.clone().lerp(fork, .6).add(polar(a + 1.2, .13, .072));
      tree.wood([root, elbow, joint, fork], [.157 - i * .009, .071, .042, .022], 4);
      spray(fork, a, 1.83, 3.96, false, true);
      if (i >= 8) {
        const top = centre.clone().add(polar(a, .42)).setY(height + .46 + .14 * variant);
        tree.wood([root, fork.clone().lerp(top, .52), top], [.046, .023, .002], 3);
        for (let k = 0; k < 4; k++) spray(top, a + k * 1.48, 1.93, 3.48, false, true);
      }
      for (let j = -1; j <= 1; j++) {
        const yaw = a + j * r.range(.33, .65);
        const tip = centre.clone().add(polar(yaw, spread * r.range(.76, 1.09))).setY(height + r.range(-.57, .24));
        const peak = fork.clone().lerp(tip, .7).add(polar(yaw + .7, .14, r.range(.21, .52)));
        const crook = fork.clone().lerp(peak, .51).add(polar(yaw + 1.53, .16, .22));
        tree.wood([fork, crook, peak, tip], [.018, .009, .004, .001], 3);
        if (fork.distanceTo(peak) > 1.3) {
          spray(crook.clone().add(polar(yaw, .27)), yaw + .92, 1.63, 3.6, false, true);
          spray(crook, yaw - .64, 1.52, 3.19, false, true);
        }
        const reach = Math.min(tip.y * 1.04, r.range(4.58, 6.82) * (i >= 8 ? .82 : 1));
        spray(peak.clone().add(V(0, .18, 0)), yaw + 1.51, fringe.range(1.55, 2.17), fringe.range(2.02, 3.3), false, true);
        spray(peak, yaw + r.range(-1, 1), r.range(1.31, 1.98), reach * .78, true);
        spray(tip, yaw + r.range(-.75, .75), r.range(1.37, 1.83), reach, true);
        for (const k of [-1, 1]) {
          const start = peak.clone().lerp(tip, r());
          const end = start.clone().add(polar(yaw + k * 1.19, r.range(.28, .78), r.range(-.92, .06)));
          const twig = start.clone().lerp(end, .68).add(V(0, .12, 0));
          if (start.distanceTo(end) > .68) tree.wood([start, twig, end], [.006, .003, .001], 3);
          else tree.wood([start, end], [.006, .001], 3);
          spray(twig, yaw + k * 1.4, fringe.range(1.27, 1.86), fringe.range(2.16, 3.27), false, true);
          spray(end, yaw + k * r.range(.23, 1.76), r.range(.84, 1.3), reach * r.range(.67, 1.12), false);
          spray(end, yaw - k * r.range(.05, 1.36), r.range(.83, 1.44), reach * r.range(.29, .69), false);
        }
      }
    }
  } else {
    // Берёза держит сквозной проводник. Чем выше ярус, тем короче дуги ветвей.
    const trunk = [], radii = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      trunk.push(V(t * (.38 + .36 * Math.sin(i * .8)), 10.02 * t, t * (.4 * Math.cos(i * .62) - .23)));
      radii.push(.012 + .185 * (1 - t) ** .75 + (i === 0 ? .093 : 0));
    }
    tree.wood(trunk, radii, 6);
    shadow.wood([trunk[0], trunk[6], trunk[12]], [.21, .12, .018], 3);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4 + r.range(-.39, .39);
      const start = trunk[3 + Math.floor(i * .4)];
      const size = clamp((10.3 - start.y) / 5.7);
      const spread = r.range(2.61, 3.86) * Math.sqrt(size);
      const rise = Math.min(10.08 - start.y, r.range(1.4, 2.7));
      const mid = start.clone().add(polar(a + .23, .37 * spread, rise * .66));
      const elbow = start.clone().add(polar(a, .73 * spread, rise));
      const tip = start.clone().add(polar(a - .14, spread, rise - r.range(.19, .94) * size));
      tree.wood([start, mid, elbow, tip], [.012 + size * .042, .023, .011, .002], 3);
      for (const [j, p] of [mid, elbow, tip].entries()) {
        const length = r.range(1.78, 3.24) * (.62 + size * .43);
        const width = r.range(1.22, 1.93) * (.73 + size * .3);
        spray(p, a + r.range(-1.36, 1.36), width, length, j !== 0);
        const b = a + (j === 1 ? -1 : 1) * r.range(.65, 1.85);
        const end = p.clone().add(polar(b, r.range(.46, 1.09), r.range(-.54, .59)));
        if (p.distanceTo(end) > .83) {
          const bend = p.clone().lerp(end, .55).add(polar(b + 1.4, .065, .109));
          tree.wood([p, bend, end], [.006, .003, .001], 3);
        } else tree.wood([p, end], [.006, .001], 3);
        spray(end.clone().add(V(0, .16, 0)), b + .83, width * 1.33, length * 1.04, false, true);
        spray(end, b + r.range(-1.1, 1.1), width * .66, length * r.range(.64, 1.14), false);
        spray(end, b - 1.48, width * .62, length * r.range(.46, 1.14), false);
      }
    }
    spray(trunk[12], 1.8, 1.65, 2.13, true);
  }
  return [tree.geometry(), shadow.geometry()];
}

const vertex = /* glsl */`
  ${WIND_GLSL}
  attribute vec3 aShoot;
  varying vec2 vUv;
  varying float vFlex;
  flat varying float vLeaf;
  #ifndef SHADOW
    varying vec3 vPos, vNormal;
    varying vec2 vLight;
  #endif

  void main() {
    vec3 root = instanceMatrix[3].xyz;
    vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
    vUv = uv;
    vFlex = aShoot.x;
    // flat исключает подмену листа корой при экстраполяции на краях MSAA.
    vLeaf = step(0., aShoot.x);
    #ifndef SHADOW
      float gust = swayAt(root.xz);
      float phase = dot(root.xz, vec2(1.73, 2.91));
      float breeze = .09 + .91 * uWind.z;
      float lean = position.y * position.y * .009;
      float wave = sin(uTime * .91 + phase);
      float tip = max(vFlex, 0.) * (gust * .26 + breeze * .163 * sin(uTime * 1.78 + phase + aShoot.z));
      p.xz += uWind.xy * (lean * (.22 * gust + breeze * .09 * wave) + tip);
      p.y += tip * .057 - .045 * lean * gust * gust;
      vPos = p;
      vNormal = normalize(mat3(instanceMatrix) * normal);
      vLight = vec2(aShoot.y * (.96 + .11 * sin(phase)), position.y);
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;

const fragment = /* glsl */`
  ${FOG_FN}
  ${SQUEEZE_GLSL}
  uniform sampler2D tShoot, tBark;
  uniform vec3 uAmbSky, uAmbGnd, uSunCol;
  varying vec2 vUv, vLight;
  varying float vFlex;
  flat varying float vLeaf;
  varying vec3 vPos, vNormal;

  float hash(vec2 p) {
    vec3 t = fract(p.xyx * vec3(.1031, .103, .0973));
    t += dot(t, t.yzx + 33.33);
    return fract((t.x + t.y) * t.z);
  }

  vec3 wood() {
    vec3 grain = texture2D(tBark, vUv).rgb;
    vec3 bark = vec3(.98, .81, .62) * (.024 + dot(grain, vec3(.23, .54, .23)));
    #ifdef BIRCH
      // Горизонтальные чечевички, разрывы бересты у комля и тёмные тонкие ветки.
      vec2 q = vUv * vec2(4., 36.);
      vec2 id = floor(q);
      float seed = hash(id);
      vec2 delta = fract(q) - .5;
      delta.y += delta.x * (seed - .5) * .38;
      float d = length(delta * vec2(1., 3.9));
      float softness = min(.8, fwidth(q.y));
      float mark = (1. - smoothstep(.04, .41 + .3 * softness, d)) * smoothstep(.18, .77, seed) * (1. - softness);
      vec3 white = vec3(.73, .68, .59) * (.73 + bark.g * 2.1) * (1. - .93 * mark);
      float age = smoothstep(.034, .106, -vFlex) * smoothstep(.56, 1.93, vLight.y + bark.g * 3.);
      bark = mix(bark * .74, white, age);
    #endif
    return bark;
  }

  void main() {
    vec3 n = normalize(vNormal);
    float facing = dot(n, uSunDir);
    vec3 sky = mix(uAmbGnd, uAmbSky, .49 + .4 * n.y);
    vec3 lit;
    float coverage = 1.;
    if (vLeaf > .5) {
      vec4 leaf = texture2D(tShoot, vUv, .42);
      // При скользящем взгляде не даём дальнему мипу соседней
      // ячейки прорисовать ребро или тонкую горизонтальную черту.
      #ifdef BIRCH
        vec2 tile = fract(vUv * 2.);
      #else
        vec2 tile = fract(vUv * vec2(4., 1.));
      #endif
      vec2 edge = min(tile, 1. - tile);
      vec3 plane = normalize(cross(dFdx(vPos), dFdy(vPos)));
      vec3 ray = normalize(vPos - cameraPosition);
      float tilt = abs(dot(plane, ray));
      float fade = smoothstep(.19, .51, tilt) * smoothstep(.018, .092, min(edge.x, edge.y));
      coverage = smoothstep(.09, .88, leaf.a * fade);
      if (coverage < .04) discard;
      float wrap = smoothstep(-.20, .96, facing);
      float through = max(0., dot(ray, uSunDir));
      float scatter = .028 + .71 * wrap + .206 * pow(through, 3.4);
      sky *= mix(vec3(.70, .79, 1.03), vec3(1.01, 1.03, .96), wrap);
      vec3 colour = mix(leaf.rgb, vec3(leaf.g), .115) * vec3(.76, .80, .94);
      lit = colour * vLight.x * (sky + uSunCol * (.3183 * scatter));
    } else {
      float ao = .32 + .43 * smoothstep(.12, 1.9, vLight.y);
      lit = wood() * ao * (sky + uSunCol * (.22 * max(0., facing)));
    }
    gl_FragColor = vec4(squeeze(estateFog(lit, vPos)), coverage);
  }`;

function material(map, willow) {
  const uniforms = { ...G, tShoot: { value: map }, tBark: { value: ASSETS.oldBark } };
  const m = new THREE.ShaderMaterial({
    uniforms, defines: willow ? {} : { BIRCH: 1 }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: vertex, fragmentShader: fragment,
  });
  m.userData.depth = new THREE.ShaderMaterial({
    uniforms, defines: { SHADOW: 1 }, side: THREE.DoubleSide, colorWrite: false,
    vertexShader: vertex,
    fragmentShader: /* glsl */`
      uniform sampler2D tShoot;
      varying vec2 vUv;
      flat varying float vLeaf;
      void main() {
        if (vLeaf > .5 && texture2D(tShoot, vUv).a < .32) discard;
        gl_FragColor = vec4(1.);
      }`,
  });
  return m;
}

export function plantGrove(stand, birches, willows) {
  function plant(spots, willow, maps) {
    const available = maps.filter(Boolean);
    available.forEach((map, i) => {
      const group = spots.filter((_, k) => k % available.length === i);
      if (!group.length) return;
      const [tree, shade] = grow(willow, i);
      stand.plant(group, [tree, material(map, willow), true, shade]);
    });
  }
  plant(birches, false, [ASSETS.weepingBirch1, ASSETS.weepingBirch2]);
  plant(willows, true, [ASSETS.weepingWillow, ASSETS.weepingWillow2]);
}
