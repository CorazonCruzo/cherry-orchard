// Вишни у веранды, дальние ряды, чёткая роща плакучих берёз и ив, скамья и плед.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, sheet, mesh, TAU } from '../core/util.js';
import { groundY, pathX } from './layout.js';
import { Stand } from './trees.js';
import { plantCherry } from './cherry-crown.js';
import { cherryMaterials } from './cherry-materials.js';
import { plantRows, plantGrove } from './cherry-rows.js';
import { straw } from './textures.js';
import { std } from '../render/shading.js';

const at = (x, z) => V(x, groundY(x, z) - .04, z);
export const HEROES = [
  { x: -3.47, z: -5.72, seed: 11, form: 'fork', s: 1.01, width: 1.04, ry: -.32, lean: -.04 },
  { x: 1.30, z: -6.36, seed: 27, form: 'fan', s: .97, width: 1.02, ry: -.55, lean: .025 },
  { x: 6.32, z: -6.15, seed: 8, form: 'fork', s: 1.08, width: .97, ry: .37, lean: .07 },
  { x: -8.04, z: -4.65, seed: 63, form: 'pair', s: .95, width: 1.09, ry: .86, lean: -.07 },
];

export function plan() {
  const r = rng(5), near = [], mid = [], far = [];
  for (let row = 0; row < 12; row++) for (let i = -8; i <= 8; i++) {
    const z = -11.4 - row * 4.9 + r.range(-.7, .7), x = i * 4.7 + (row % 2) * 2.2 + r.range(-.8, .8); if (Math.abs(x - pathX(z)) < 2.05 || r() < .07) continue;
    const s = r.range(.90, 1.16), t = { p: at(x, z), ry: r() * TAU, s, sy: r.range(.92, 1.08) }, d = Math.hypot(x, z); (d < 19 ? near : d < 34 ? mid : far).push(t);
  }
  for (const [x, z] of [
    [-11.5, -7.5], [-12.5, -.5], [-13.4, -12.8], [-14.2, -4.6], [10.8, -8.2], [11.6, -2.8], [-12.2, 8.8], [-13.6, 5.4],
    // Правый и засенный край сада (плотный цветущий вишнёвый край без пустоты за крыльцом сеней под любым углом!)
    [13.4, 2.2], [15.8, 7.6], [19.4, 3.8], [14.2, 12.6], [21.2, 9.8], [17.6, 15.4],
    [13.8, -3.5], [18.5, -.4], [24.2, 5.4], [24.8, 12.2], [11.6, 16.5], [22.6, 17.8], [28.4, 8.6], [28.0, 16.2],
    [6.4, 15.2], [1.8, 16.8], [9.2, 19.4], [-2.5, 16.2],
  ]) near.push({ p: at(x, z), ry: r() * TAU, s: r.range(.92, 1.12), sy: 1 });
  return { near, mid, far, heroes: HEROES.map(h => ({ p: at(h.x, h.z), s: h.s })) };
}

export async function buildOrchard(layout, breathe, renderer, onProgress) {
  const group = new THREE.Group(), CM = cherryMaterials(); group.name = 'сад';
  void renderer;

  for (const [i,h] of HEROES.entries()) {
    plantCherry(group, { ...h, p:layout.heroes[i].p }, CM);
    onProgress?.(.54 + i*.045);
    await breathe();
  }
  const stand = group.userData.stand = new Stand();
  group.userData.impostorMats = [];
  group.add(stand);
  const rows = [...layout.near, ...layout.mid, ...layout.far].filter(t => Math.hypot(t.p.x - 4.5,t.p.z + 10.5) > 2.4);
  plantRows(stand, rows);
  group.userData.obstacles = rows.map(t => ({ x:t.p.x, z:t.p.z, r:2.15 }));

  // Чёткая русская роща плакучих берёз и ив позади вишен и по флангам усадьбы (вместо низкоразрешённых лип)
  const r = rng(9), birches = [], willows = [];
  const atDeep = (x, z, dip = .14) => V(x, groundY(x, z) - dip, z);
  const addB = (x, z, s0 = .86, s1 = 1.14) => birches.push({ p: atDeep(x, z, .14), ry: r() * TAU, s: r.range(s0, s1), sy: r.range(.94, 1.08) });
  const addW = (x, z, s0 = .84, s1 = 1.08) => willows.push({ p: atDeep(x, z, .14), ry: r() * TAU, s: r.range(s0, s1), sy: r.range(.93, 1.06) });

  // Левая сторона: любимая серебристая плакучая ива в просвете за вишней и аккуратно разнесённые плакучие берёзы (0 наложений крон!)
  willows.push({ p: atDeep(-19.4, -11.8, .14), ry: .3, s: 1.06, sy: 1.02 });
  for (const [x, z] of [[-27.2, -2.6], [-28.5, -23.0], [-14.0, 15.4], [-26.8, 10.5]]) {
    addW(x + r.gauss() * .55, z + r.gauss() * .60, .92, 1.08);
  }
  for (const [x, z] of [[-21.2, 3.6], [-18.4, -22.2], [-25.5, -20.8], [-19.5, 10.6], [-15.4, 9.6], [-17.8, -28.8], [-26.5, -29.5], [-31.8, -16.2], [-29.2, 5.5], [-25.5, 15.8]]) {
    addB(x + r.gauss() * .55, z + r.gauss() * .60, .90, 1.10);
  }

  // Правая сторона и роща за крыльцом сеней: живой непрерывный сад и берёзовая роща без пустого горизонта под любым углом
  for (const [x, z] of [
    [17.6, -7.6], [22.4, -1.2], [23.8, 7.6], [20.6, 15.8], [13.6, 18.0], [27.8, 3.0], [28.6, 12.4],
    [16.2, -19.5], [23.2, -15.2], [25.0, -28.5], [29.6, -21.5],
    [32.5, 6.2], [33.0, 15.4], [26.8, 22.5], [18.2, 23.6], [9.5, 22.4], [34.0, -2.8], [31.5, -12.4],
  ]) {
    addB(x + r.gauss() * .60, z + r.gauss() * .65, .92, 1.14);
  }
  for (const [x, z] of [
    [18.4, -14.2], [26.8, -7.2], [25.6, 17.6], [25.8, -35.0], [5.2, 18.8], [-5.2, 17.5],
    [29.5, 8.8], [34.2, 2.2], [22.8, 22.0], [14.6, 24.0], [31.0, 19.4],
  ]) {
    addW(x + r.gauss() * .60, z + r.gauss() * .65, .90, 1.10);
  }

  // Живая завеса плакучих берёз и ив позади вишнёвого сада (отчётливо читается над белыми кронами с веранды и с дорожки)
  for (const [x, z, n] of [[-11.5, -32, 3], [-2.5, -38, 3], [8.5, -34, 3], [-15, -48, 4], [-5, -56, 4], [7, -58, 4], [18, -46, 3]]) {
    for (let i = 0; i < n; i++) addB(x + r.gauss() * 2.8, z + r.gauss() * 2.8, .92, 1.18);
  }
  for (const [x, z] of [[-7.5, -27.5], [4.2, -31.0], [-14.0, -39.5], [13.2, -38.0], [-1.5, -47.5], [11.0, -50.0], [-19.5, -43.0]]) {
    addW(x + r.gauss() * 1.4, z + r.gauss() * 1.4, .88, 1.12);
  }

  for (const t of [...birches, ...willows]) group.userData.obstacles.push({ x: t.p.x, z: t.p.z, r: 2.35 });
  plantGrove(stand, birches, willows);
  onProgress?.(.76); await breathe();
  return group;
}

/** Старая скамья под веткой: плаха, спинка, чугунные ножки давно вросли в землю. */
export function buildBench(wood) {
  const g = [], r = rng(3), L = 1.62; for (let i = 0; i < 3; i++) g.push(put(beam(L, .034, .118, .006, [r() * 2, r()]), [r.range(-.012, .012), .45, -.13 + i * .13], [0, r.range(-.006, .006), r.range(-.006, .006)]));
  for (let i = 0; i < 2; i++) g.push(put(beam(L, .11, .028, .006, [r() * 2, r()]), [0, .66 + i * .165, -.225 - i * .045], [-.24, 0, r.range(-.008, .008)]));
  for (const s of [-1, 1]) g.push(put(beam(.055, .50, .06, .006), [s * .66, .22, .13]), put(beam(.055, .98, .06, .006), [s * .66, .44, -.21], [-.10, 0, 0]), put(beam(.05, .055, .40, .006), [s * .66, .415, -.03]));
  const x = .15, z = -7.75, m = mesh(merge(g), wood, { name: 'скамья' }); m.position.set(x, groundY(x, z) - .03, z); m.rotation.y = Math.PI - .42; return m;
}

/** Тёплый усадебный плед в траве под цветущей вишней — сюда можно прилечь и смотреть в крону и небо. */
export const BLANKET_AT = { x: -2.25, z: -6.55 };
export function buildMeadowBlanket() {
  const g = new THREE.Group(); g.name = 'плед в траве';
  const cx = BLANKET_AT.x, cz = BLANKET_AT.z, ry = .42, ca = Math.cos(ry), sa = Math.sin(ry);
  const W = 1.48, D = 1.12;
  const clothGeo = sheet(22, 18, (u, v) => {
    const lx = (u - .5) * W, lz = (v - .5) * D;
    const wx = cx + lx * ca - lz * sa, wz = cz + lx * sa + lz * ca;
    const fold = .012 * Math.sin(u * 11 + v * 5) * Math.sin(v * 9) + .006 * Math.cos(u * 17 - v * 13);
    const edgeLift = .010 * (1 - Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 8));
    return V(wx, groundY(wx, wz) + .028 + fold + edgeLift, wz);
  }, { uv: (u, v) => [u, v], up: true });
  const plaid = std({ color: 0xe6dac4, roughness: .94, side: THREE.DoubleSide }, {
    shade: true, soft: true,
    vPars: 'varying vec2 vPlaid;', vMain: 'vPlaid = uv;', fPars: 'varying vec2 vPlaid;',
    fColor: /* glsl */`{
      vec2 q = vPlaid * vec2(7., 5.5);
      float s1 = smoothstep(.42, .48, abs(fract(q.x) - .5)), s2 = smoothstep(.42, .48, abs(fract(q.y) - .5));
      float thin = smoothstep(.46, .49, abs(fract(q.x + .5) - .5)) + smoothstep(.46, .49, abs(fract(q.y + .5) - .5));
      vec3 c = mix(vec3(.80, .74, .62), vec3(.54, .30, .24), clamp((1. - s1) * .52 + (1. - s2) * .52, 0., 1.));
      c = mix(c, vec3(.34, .44, .36), clamp((1. - thin * .5) * .16, 0., .22));
      diffuseColor.rgb = c * (.92 + .12 * sin(vPlaid.x * 160.) * sin(vPlaid.y * 160.));
    }`,
  });
  g.add(mesh(clothGeo, plaid, { cast: false, name: 'плед' }));
  const hx = cx + .44 * ca - .30 * sa, hz = cz + .44 * sa + .30 * ca;
  const hat = mesh(lathe([[0, .092], [.082, .090], [.092, .078], [.098, .016], [.192, .006], [.196, .002], [.188, 0], [.094, .010]], 32, { smoothPts: 24 }), std({ map: straw(), roughness: .88, side: THREE.DoubleSide }, { shade: true }), { name: 'шляпка на пледе' });
  hat.position.set(hx, groundY(hx, hz) + .035, hz); hat.rotation.set(.06, -.4, -.08);
  g.add(hat);
  return g;
}
