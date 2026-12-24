// Посадка: 4 геройские русские вишни у веранды (Владимирская и Шубинка) с 5-уровневым скелетом и 3D-цветками,
// 3 сортовых варианта ближних 3D-вишен и 180 импосторов в единой чеховской оптике, берёзы, липы, скамья и плед.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, sheet, mesh, TAU } from '../core/util.js';
import { groundY, pathX } from './layout.js';
import { grow, birchSpec, lindenSpec, farTree, instanced, treeMaterials, Stand } from './trees.js';
import { russianCherrySpec, growRussianCherry, cherryMaterials, buildCherrySprays, selectHeroDetailNodes, buildHeroSculptedCherry } from './cherry-tree.js';
import { bakeTreeImpostor } from './impostor.js';
import { cherryBark, birchBark, straw } from './textures.js';
import { cherrySprigsTex, cherrySprigsMatTex, birchTex, lindenTex } from './flora-textures.js';
import { ASSETS } from './assets.js';
import { std } from '../render/shading.js';

const at = (x, z) => V(x, groundY(x, z) - .04, z);
export const HEROES = [
  // Владимирская слева от пледа и веранды: широкая раскидистая крона шатром нависает над травой и верандой
  { x: -3.75, z: -5.7, seed: 11, s: 1.22, cultivar: 'vladimirskaya', lean: [.18, 1, .16], reach: [.52, .22, .38], ry: 0 },
  // Владимирская над скамьёй и правым краем пледа: живописно наклонённый ствол и нависающие ВЫШЕ головы ветви (обходит камеру скамьи!)
  { x: 1.05, z: -6.5, seed: 27, s: 1.20, cultivar: 'vladimirskaya', lean: [-.20, 1, .10], reach: [-.34, .18, .44], ry: 0 },
  // Шубинка справа у дорожки: чуть выше и свободнее вверх, обрамляет крыльцо и вход в сад
  { x: 6.5, z: -5.9, seed: 8, s: 1.16, cultivar: 'shubinka', lean: [-.18, 1, .06], reach: [-.42, .16, .28], ry: 0 },
  // Владимирская на левом краю у веранды: замыкает композицию за белой балюстрадой
  { x: -8.3, z: -4.4, seed: 63, s: 1.18, cultivar: 'vladimirskaya', lean: [.18, 1, -.04], reach: [.36, .14, .10], ry: 0 },
];

export function plan() {
  const r = rng(5), near = [], mid = [], far = [];
  for (let row = 0; row < 12; row++) for (let i = -8; i <= 8; i++) {
    const z = -11.4 - row * 4.9 + r.range(-.7, .7), x = i * 4.7 + (row % 2) * 2.2 + r.range(-.8, .8); if (Math.abs(x - pathX(z)) < 2.05 || r() < .07) continue;
    const s = r.range(.90, 1.16), t = { p: at(x, z), ry: r() * TAU, s, sy: r.range(.92, 1.08) }, d = Math.hypot(x, z); (d < 19 ? near : d < 34 ? mid : far).push(t);
  }
  for (const [x, z] of [[-11.5, -7.5], [-12.5, -.5], [10.8, -8.2], [11.6, -2.8], [-12.2, 8.8], [-13.6, 5.4]]) near.push({ p: at(x, z), ry: r() * TAU, s: r.range(.92, 1.12), sy: 1 });
  return { near, mid, far, heroes: HEROES.map(h => ({ p: at(h.x, h.z), s: h.s })) };
}

export async function buildOrchard(layout, breathe, renderer, onProgress) {
  const group = new THREE.Group(), M = treeMaterials(), CM = cherryMaterials(); group.name = 'сад';

  // 1. Строим скелеты всех 4 геройских русских вишен и сразу отбираем лучшие ближние узлы для 3D-цветков (В траве, Скамья, Сад, Веранда)
  // Защищённые зоны камер (скамья и плед), чтобы низкие сучья изящно нависали НАД головой зрителя и никогда не входили в объектив!
  const clearWorld = [
    { x: -.16, y: .42, z: -7.45, r: 1.38 }, // скамья (включая ближайший передний план к дому)
    { x: -.22, y: .55, z: -6.45, r: 1.15 }, // коридор взгляда со скамьи на веранду
    { x: -2.18, y: -.15, z: -6.58, r: 1.05 }, // плед «В траве»
  ];
  const heroEntries = [];
  for (let hi = 0; hi < HEROES.length; hi++) {
    const h = HEROES[hi], pos = at(h.x, h.z);
    const keepClear = clearWorld.map(c => ({ x: c.x - pos.x, y: c.y - pos.y, z: c.z - pos.z, r: c.r }));
    const tree = growRussianCherry(russianCherrySpec(h.seed, { cultivar: h.cultivar, scale: h.s, lean: h.lean, reach: h.reach, hero: true, keepClear }));
    heroEntries.push({ h, tree, pos });
    onProgress?.(.54 + hi * .012); await breathe();
  }
  const detailNodes = selectHeroDetailNodes(heroEntries);
  const excludeWorld = detailNodes.map(d => d.wp);

  // 2. Собираем меши древесины (renderOrder -3) и изогнутых ботанических веточек (renderOrder -1),
  //    замещая перекрывающие карточки вокруг выбранных 3D-цветков!
  for (let hi = 0; hi < heroEntries.length; hi++) {
    const { h, tree, pos } = heroEntries[hi];
    const wood = mesh(merge([put(tree.wood(), [pos.x, pos.y, pos.z])], { aBend: 1, aAge: 1 }), CM.wood, { name: 'вишня у веранды: ветви' });
    wood.customDepthMaterial = CM.wood.userData.depth;
    wood.renderOrder = -3;
    wood.geometry.computeBoundingSphere(); wood.geometry.boundingSphere.radius += .6;
    group.add(wood);

    const sprayGeo = buildCherrySprays(tree, h.seed + 101, { mode: 'hero', worldOffset: pos, excludeWorld });
    const spray = mesh(sprayGeo, CM.spray, { name: 'вишня у веранды: цвет' });
    spray.position.copy(pos);
    spray.customDepthMaterial = CM.spray.userData.depth;
    spray.renderOrder = -1;
    group.add(spray);
    onProgress?.(.59 + hi * .012); await breathe();
  }

  // 3. Непрозрачные 3D-скульптурные 5-лепестковые цветки (26 мм), бутоны и молодые листья (renderOrder -2 для Early-Z!)
  if (detailNodes.length) group.add(buildHeroSculptedCherry(detailNodes, 1904, CM.sculpted));

  const stand = group.userData.stand = new Stand(), impostorMats = group.userData.impostorMats = []; group.add(stand);
  const third = (a, k) => a.filter((_, i) => i % 3 === k), half = (a, k) => a.filter((_, i) => i % 2 === k);

  // 4. Ближние 3D-вишни вдоль дорожки и у окон дома (разбиты на 3 сортовых варианта!) + 180 импосторов тех же 3 вариантов
  const safeFromOrchard = t => Math.hypot(t.p.x - 4.5, t.p.z + 10.5) > 2.4;
  const nearWindow = t => (Math.hypot(t.p.x + 12.2, t.p.z - 8.8) < 1.5) || (Math.hypot(t.p.x - 11.6, t.p.z + 2.8) < 1.5);
  const nearSafe = layout.near.filter(safeFromOrchard);
  const winCherries = nearSafe.filter(nearWindow), otherNear = nearSafe.filter(t => !nearWindow(t)).sort((a, b) => Math.hypot(a.p.x, a.p.z + 6) - Math.hypot(b.p.x, b.p.z + 6));
  const close3d = [...otherNear.slice(0, 7), ...winCherries], restCherries = [...otherNear.slice(7), ...layout.mid, ...layout.far];

  group.userData.obstacles = [
    ...close3d.map(t => ({ x: t.p.x, z: t.p.z, r: .55 })),
    ...restCherries.map(t => ({ x: t.p.x, z: t.p.z, r: 2.15 })),
  ];

  // Три живых разновидности русской вишни: низкая широкая Владимирская, наклонная поникающая Владимирская и более высокая Шубинка
  const variants = [
    { seed: 141, cultivar: 'vladimirskaya', scale: 1.00, lean: [-.12, 1, .06] },
    { seed: 157, cultivar: 'vladimirskaya', scale: .96, lean: [.16, 1, .09] },
    { seed: 173, cultivar: 'shubinka', scale: 1.05, lean: [-.06, 1, -.06] },
  ];
  const cb = (ASSETS.cherryBark ?? cherryBark()).map, bb = birchBark().map;
  const sp = cherrySprigsTex(), spMat = cherrySprigsMatTex(), bt = birchTex(), lt = lindenTex();

  for (let k = 0; k < 3; k++) {
    const v = variants[k];
    const t = growRussianCherry(russianCherrySpec(v.seed, { cultivar: v.cultivar, scale: v.scale, lean: v.lean, lod: 1 }));
    const wG = t.wood(3);
    const closeSlice = third(close3d, k);
    if (closeSlice.length) {
      const cF = buildCherrySprays(t, v.seed + 30, { mode: 'close' });
      const wIM = instanced(wG, CM.wood, closeSlice, { cast: true }); wIM.renderOrder = -3;
      const fIM = instanced(cF, CM.spray, closeSlice, { cast: true }); fIM.renderOrder = -1;
      group.add(wIM, fIM);
    }
    const impW = t.wood(4);
    const impF = buildCherrySprays(t, v.seed + 60, { mode: 'impostor' });
    const imp = await bakeTreeImpostor(renderer, {
      woodGeo: impW, woodMap: cb, woodTint: 0xd8cec8,
      foliageGeo: impF, foliageMap: sp, foliageMatMap: spMat, foliageTint: 0xffffff,
      bgColor: 0xe6e5e0, tile: 448, glow: [.34, .48, 3.4], bloom: true, cut: .30, swayK: 1.0,
    });
    if (!closeSlice.length) wG.dispose();
    impW.dispose(); impF.dispose();
    impostorMats.push(imp.mat);
    stand.plant(third(restCherries, k), [imp.geo, imp.mat, true]);
    onProgress?.(.64 + k * .022); await breathe();
  }

  // 5. Берёзы и липы по краю усадьбы (проверенный генератор)
  const r = rng(9), birches = [], limes = [];
  for (const [x, z, n] of [[-17, -15, 5], [-22, -27, 5], [15.5, -20, 4], [24, -36, 5], [-13.5, 8, 2], [-9, -58, 4], [9, -62, 4]]) for (let i = 0; i < n; i++) birches.push({ p: at(x + r.gauss() * 3.2, z + r.gauss() * 3.4), ry: r() * TAU, s: r.range(.82, 1.12), sy: r.range(.95, 1.12) });
  for (const [x, z] of [[17, -9], [18, -2], [18.5, 5], [-17, 2], [-18, 9.5], [21, -15], [-24, -8], [13, 15], [-5, 17], [4, 18.5], [-13, 15], [30, -24], [-32, -20]]) limes.push({ p: at(x, z), ry: r() * TAU, s: r.range(.85, 1.12), sy: r.range(.92, 1.1) });
  const closeLimes = limes.filter(t => t.p.x > 16 && t.p.z > -4 && t.p.z < 7), farLimes = limes.filter(t => !closeLimes.includes(t));
  for (const t of [...birches, ...farLimes]) group.userData.obstacles.push({ x: t.p.x, z: t.p.z, r: 2.35 });
  for (let k = 0; k < 2; k++) {
    const b = grow(birchSpec(31 + k * 5)), bw = b.wood(2), bf = farTree(b, 70 + k, { size: [.88, 2.2], tiles: 4, tile: i => [i * .25 + .004, .004, .242, .992], count: 480, hang: true, spread: .24 });
    const bi = await bakeTreeImpostor(renderer, { woodGeo: bw, woodMap: bb, woodTint: 0xebe6dd, foliageGeo: bf, foliageMap: bt, foliageTint: 0xa5b092, bgColor: 0x6f7c54, tile: 384, glow: [.18, .28, 4.5], cut: .28, swayK: 1.35 });
    bw.dispose(); bf.dispose(); impostorMats.push(bi.mat);
    stand.plant(half(birches, k), [bi.geo, bi.mat, true]); onProgress?.(.71 + k * .025); await breathe();

    const l = grow(lindenSpec(51 + k * 5)), lw = l.wood(2), lf = farTree(l, 80 + k, { size: [.92, 1.56], tiles: 4, tile: i => [i / 4 + .003, .005, .244, .99], count: 540, spread: .36 });
    if (k === 0 && closeLimes.length) stand.plant(closeLimes, [lw, M.lindenWood, true], [lf, M.linden, true]);
    const li = await bakeTreeImpostor(renderer, { woodGeo: lw, woodMap: cb, woodTint: 0x9a948a, foliageGeo: lf, foliageMap: lt, foliageTint: 0xa2ae92, bgColor: 0x566842, tile: 384, glow: [.20, .36, 4.5], cut: .30, swayK: .85 });
    if (!(k === 0 && closeLimes.length)) { lw.dispose(); lf.dispose(); }
    impostorMats.push(li.mat);
    stand.plant(half(farLimes, k), [li.geo, li.mat, true]); onProgress?.(.73 + k * .025); await breathe();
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
