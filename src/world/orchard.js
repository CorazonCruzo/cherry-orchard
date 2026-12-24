// Посадка: геройские вишни у веранды, ряды старого сада на склоне, берёзы и липы по краю, скамья.
import * as THREE from 'three';
import { rng, V, merge, put, beam, mesh, TAU } from '../core/util.js';
import { groundY, pathX } from './layout.js';
import { grow, cherrySpec, birchSpec, lindenSpec, blossomCards, cards, farTree, instanced, treeMaterials, Stand } from './trees.js';

const at = (x, z) => V(x, groundY(x, z) - .04, z);
export const HEROES = [
  { x: -3.75, z: -5.7, seed: 11, s: 1.20, lean: [.16, 1, .22], reach: [.35, .05, .75], ry: 0 },
  { x: 1.05, z: -6.5, seed: 27, s: 1.24, lean: [-.2, 1, .1], reach: [-.25, .1, .5], ry: 0 },
  { x: 6.5, z: -5.9, seed: 8, s: 1.10, lean: [-.22, 1, .05], reach: [-.5, .15, .35], ry: 0 },
  { x: -8.3, z: -4.4, seed: 63, s: 1.15, lean: [.2, 1, -.05], reach: [.4, .1, .1], ry: 0 },
];

export function plan() {
  const r = rng(5), near = [], mid = [], far = [];
  for (let row = 0; row < 12; row++) for (let i = -8; i <= 8; i++) {
    const z = -11.4 - row * 4.9 + r.range(-.7, .7), x = i * 4.7 + (row % 2) * 2.2 + r.range(-.8, .8); if (Math.abs(x - pathX(z)) < 2.05 || r() < .07) continue;
    const s = r.range(.92, 1.24), t = { p: at(x, z), ry: r() * TAU, s, sy: r.range(.9, 1.08) }, d = Math.hypot(x, z); (d < 19 ? near : d < 34 ? mid : far).push(t);
  }
  for (const [x, z] of [[-11.5, -7.5], [-12.5, -.5], [10.8, -8.2], [11.6, -2.8]]) near.push({ p: at(x, z), ry: r() * TAU, s: r.range(.9, 1.1), sy: 1 });
  return { near, mid, far, heroes: HEROES.map(h => ({ p: at(h.x, h.z), s: h.s })) };
}

export async function buildOrchard(layout, breathe) {
  const group = new THREE.Group(), M = treeMaterials(); group.name = 'сад';
  // Четыре вишни у веранды: каждая сама по себе, чтобы та, что за спиной, не рисовалась
  for (const h of HEROES) {
    const t = grow(cherrySpec(h.seed, { scale: h.s, lean: h.lean, reach: h.reach, dense: 1 })), p = at(h.x, h.z), wood = mesh(merge([put(t.wood(), [p.x, p.y, p.z])], { aBend: 1 }), M.cherryWood, { name: 'вишня у веранды: ветви' }); // aBend сохраняется
    wood.customDepthMaterial = M.cherryWood.userData.depth; wood.geometry.computeBoundingSphere(); wood.geometry.boundingSphere.radius += .6; group.add(wood);
    for (const s of t.sites) s.p.add(p); const bloom = cards(blossomCards(t.sites, h.seed + 1), M.blossom); bloom.name = 'вишня у веранды: цвет'; group.add(bloom); await breathe();
  }
  const stand = group.userData.stand = new Stand(); group.add(stand); const third = (a, k) => a.filter((_, i) => i % 3 === k), half = (a, k) => a.filter((_, i) => i % 2 === k);
  // Сад на склоне: три породы одного сорта, каждая размножена
  for (let k = 0; k < 3; k++) {
    const t = grow(cherrySpec(140 + k * 7, { lod: 1, scale: 1, lean: [.12 * (k - 1), 1, .08] })), close = third(layout.near, k);
    group.add(instanced(t.wood(), M.cherryWood, close), instanced(farTree(t, k + 40, { size: [.41, .67], spread: .11 }), M.spray, close, { cast: true }));
    stand.plant(third(layout.mid, k), [t.wood(3), M.cherryWood], [farTree(t, k + 50, { size: [.74, 1.16], count: 180, spread: .15 }), M.spray]);
    stand.plant(third(layout.far, k), [t.wood(2), M.cherryWood], [farTree(t, k + 60, { size: [1.16, 1.80], count: 112, spread: .18 }), M.spray]); await breathe();
  }
  // Берёзы и липы по краю усадьбы
  const r = rng(9), birches = [], limes = []; for (const [x, z, n] of [[-17, -15, 5], [-22, -27, 5], [15.5, -20, 4], [24, -36, 5], [-13.5, 8, 2], [-9, -58, 4], [9, -62, 4]]) for (let i = 0; i < n; i++) birches.push({ p: at(x + r.gauss() * 3.2, z + r.gauss() * 3.4), ry: r() * TAU, s: r.range(.82, 1.12), sy: r.range(.95, 1.12) });
  for (const [x, z] of [[17, -9], [18, -2], [18.5, 5], [-17, 2], [-18, 9.5], [21, -15], [-24, -8], [13, 15], [-5, 17], [4, 18.5], [-13, 15], [30, -24], [-32, -20]]) limes.push({ p: at(x, z), ry: r() * TAU, s: r.range(.85, 1.12), sy: r.range(.92, 1.1) });
  for (let k = 0; k < 2; k++) {
    const b = grow(birchSpec(31 + k * 5)); stand.plant(half(birches, k), [b.wood(2), M.birchWood], [farTree(b, 70 + k, { size: [.78, 2.1], tiles: 4, tile: i => [i * .25 + .004, .004, .242, .992], count: 440, hang: true, spread: .24 }), M.birch]); await breathe();
    const l = grow(lindenSpec(51 + k * 5)); stand.plant(half(limes, k), [l.wood(2), M.lindenWood], [farTree(l, 80 + k, { size: [.84, 1.45], tiles: 4, tile: i => [i / 4 + .003, .005, .244, .99], count: 580, spread: .36 }), M.linden]); await breathe();
  }
  return group;
}

/** Старая скамья под веткой: плаха, спинка, чугунные ножки давно вросли в землю. */
export function buildBench(wood) {
  const g = [], r = rng(3), L = 1.62; for (let i = 0; i < 3; i++) g.push(put(beam(L, .034, .118, .006, [r() * 2, r()]), [r.range(-.012, .012), .45, -.13 + i * .13], [0, r.range(-.006, .006), r.range(-.006, .006)]));
  for (let i = 0; i < 2; i++) g.push(put(beam(L, .11, .028, .006, [r() * 2, r()]), [0, .66 + i * .165, -.225 - i * .045], [-.24, 0, r.range(-.008, .008)]));
  for (const s of [-1, 1]) g.push(put(beam(.055, .50, .06, .006), [s * .66, .22, .13]), put(beam(.055, .98, .06, .006), [s * .66, .44, -.21], [-.10, 0, 0]), put(beam(.05, .055, .40, .006), [s * .66, .415, -.03]));
  const x = .15, z = -7.75, m = mesh(merge(g), wood, { name: 'скамья' }); m.position.set(x, groundY(x, z) - .03, z); m.rotation.y = Math.PI - .42; return m;
}
