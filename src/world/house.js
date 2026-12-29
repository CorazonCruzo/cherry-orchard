// Веранда и фасад: настил, точёные столбы, пропильная резьба, двери в столовую, ступени, крыша, мезонин.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, sawn, tube, sheet, mesh, lerp, TAU } from '../core/util.js';
import { HOUSE as H, groundY } from './layout.js';
import { std, lamb } from '../render/shading.js';
import { M } from './materials.js';

const { x0, x1, front, wall, ceil, beam: BEAM } = H, r = rng(2024);
const plank = (w, h, d, p, rot = [0, 0, 0], b = .004) => put(beam(w, h, d, b, [r() * 2, r()]), p, rot);
const hole = (s, f) => { const p = new THREE.Path(); f(p); s.holes.push(p); };
const drop = (s, x, y, w, h, a = 0) => hole(s, p => { const c = Math.cos(a), n = Math.sin(a), q = (u, v) => [x + u * c - v * n, y + u * n + v * c]; p.moveTo(...q(0, h / 2)); p.bezierCurveTo(...q(w * .2, h * .2), ...q(w * .62, -h * .1), ...q(w * .42, -h * .36)); p.bezierCurveTo(...q(w * .22, -h * .55), ...q(-w * .22, -h * .55), ...q(-w * .42, -h * .36)); p.bezierCurveTo(...q(-w * .62, -h * .1), ...q(-w * .2, h * .2), ...q(0, h / 2)); });
const dot = (s, x, y, q) => hole(s, p => p.absarc(x, y, q, 0, TAU, true));

// ── Резьба ──────────────────────────────────────────────────────────────────
function bracketShape() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.70, 0); s.lineTo(.70, -.05); s.quadraticCurveTo(.60, -.045, .565, -.085); s.quadraticCurveTo(.545, -.135, .49, -.125); s.bezierCurveTo(.40, -.115, .375, -.16, .37, -.215); s.quadraticCurveTo(.365, -.27, .31, -.268); s.bezierCurveTo(.225, -.265, .205, -.32, .205, -.375); s.quadraticCurveTo(.205, -.43, .155, -.435); s.bezierCurveTo(.08, -.44, .082, -.53, 0, -.53); s.closePath();
  dot(s, .105, -.105, .050); drop(s, .235, -.105, .075, .13, 1.35); drop(s, .105, -.245, .075, .13, .22); drop(s, .235, -.205, .05, .085, .8); dot(s, .375, -.075, .024); drop(s, .465, -.062, .036, .07, 1.5); drop(s, .070, -.405, .036, .10, .1); dot(s, .045, -.473, .012); dot(s, .58, -.036, .011); return s;
}
function friezeShape(w, h) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, -h * .46); s.quadraticCurveTo(w * .93, -h * .58, w * .84, -h * .52); s.bezierCurveTo(w * .74, -h * .48, w * .72, -h * .70, w * .62, -h * .76); s.quadraticCurveTo(w * .55, -h * .82, w * .5, -h); s.quadraticCurveTo(w * .45, -h * .82, w * .38, -h * .76); s.bezierCurveTo(w * .28, -h * .70, w * .26, -h * .48, w * .16, -h * .52); s.quadraticCurveTo(w * .07, -h * .58, 0, -h * .46); s.closePath();
  dot(s, w * .5, -h * .40, w * .115); for (const q of [-1, 1]) { drop(s, w * (.5 + q * .24), -h * .34, w * .11, h * .26, q * -.35); dot(s, w * (.5 + q * .40), -h * .23, w * .045); } drop(s, w * .5, -h * .69, w * .085, h * .17, Math.PI); return s;
}
const lace = (len, w, h, depth = .024, curve = 3, bevel = 0) => { const n = Math.round(len / w), k = len / n, g = sawn(friezeShape(k, h), depth, curve, bevel); return [...Array(n)].map((_, i) => put(g.clone(), [-len / 2 + i * k, 0, 0])); };

/** Точёное дерево: волокно идёт вверх по столбу, а не поперёк. */
const turned = (profile, seg, girth) => { const g = lathe(profile, seg), p = g.attributes.position, u = g.attributes.uv, s = r() * 2; for (let i = 0; i < u.count; i++) u.setXY(i, p.getY(i) + s, u.getX(i) * girth); return g; };
const POST = [[.056, 0], [.074, .012], [.076, .03], [.060, .046], [.056, .062], [.070, .085], [.072, .10], [.053, .125], [.050, .16], [.058, .30], [.064, .46], [.062, .62], [.054, .86], [.047, 1.02], [.050, 1.035], [.063, 1.05], [.064, 1.066], [.048, 1.084], [.050, 1.11], [.066, 1.14], [.070, 1.17], [.058, 1.19]];
const BAL = [[.021, 0], [.021, .035], [.012, .05], [.0205, .068], [.0215, .085], [.012, .105], [.0135, .13], [.022, .20], [.0235, .245], [.019, .32], [.0125, .42], [.0115, .46], [.0205, .485], [.0205, .505], [.012, .525], [.0125, .555], [.0205, .58], [.021, .635]];

export function buildHouse() {
  const root = new THREE.Group(); root.name = 'усадьба'; const add = (list, mat, name, o) => { const m = mesh(merge(list), mat, { name, ...o }); root.add(m); return m; };
  // ── Настил ──
  const floor = [], W = .1415, gap = .0065, n = Math.floor((wall - front + .05) / (W + gap));
  for (let i = 0; i <= n; i++) { const z = front - .05 + (W + gap) * (i + .5); let x = x0; const cuts = i % 3 === 0 ? [.38, .77] : i % 3 === 1 ? [.55] : [.24, .66]; for (const c of [...cuts, 1]) { const e = lerp(x0, x1, c === 1 ? 1 : c + r.range(-.03, .03)), l = e - x - .003; floor.push(plank(l, .036, W, [x + l / 2, -.018 + r.range(-.0014, .0008), z], [r.range(-.006, .006), 0, r.range(-.0004, .0004)], .005)); x = e; } }
  add(floor, M.floor, 'настил');
  // Тёмная подложка заканчивается внутри обвязки, не пересекая её лицо.
  add([put(new THREE.PlaneGeometry(x1 - x0, wall - front + .02), [0, -.11, (wall + front - .02) / 2], [-Math.PI / 2, 0, 0])], M.void, 'подпол', { cast: false });
  const fascia = [plank(x1 - x0 + .1, .15, .04, [0, -.115, front - .02])], skirt = [];
  for (let x = x0 + .06; x < x1; x += .125) {
    if (x < H.steps.x0 - .02 || x > H.steps.x1 + .02) skirt.push(plank(.105, .55, .022, [x, -.44, front + .03]));
  }
  for (const s of [x0, x1]) {
    fascia.push(plank(.04, .15, wall - front - .045, [s, -.115, (wall + front - .045) / 2]));
    for (let z = front + .08; z < wall; z += .125) skirt.push(plank(.022, .55, .105, [s, -.44, z]));
  }
  // За щелями — утопленная доска. У земли побелка темнеет в тени травы.
  skirt.push(put(new THREE.PlaneGeometry(x1 - x0, .53), [0, -.435, front + .055], [0, Math.PI, 0]));
  for (const s of [x0, x1]) {
    skirt.push(put(new THREE.PlaneGeometry(wall - front, .53), [s - Math.sign(s) * .025, -.435, (wall + front) / 2], [0, Math.sign(s) * Math.PI / 2, 0]));
  }
  add(skirt, std({ map: M.trim.map, roughness: .78 }, {
    fColor: `{
      float foot = smoothstep(-.63, -.18, vWPos.y);
      float recess = smoothstep(.012, .022, min(vWPos.z - (${front + .019}), ${x1 + .011} - abs(vWPos.x)));
      diffuseColor.rgb = vec3(.71, .64, .50) * (.91 + .24 * diffuseColor.g)
        * mix(.14, .94, foot) * mix(1., .46, recess);
    }`,
  }), 'обшивка цоколя');
  // ── Столбы, перила, кронштейны ──
  const posts = fascia, carved = [], zP = front + .1, bracket = sawn(bracketShape(), .034, 4, .003);
  const sides = [H.posts[0], H.posts.at(-1)], halfPost = .0625, cap = 2.19;
  const post = (x, z) => posts.push(
    plank(.15, .155, .15, [x, .0775, z], undefined, .006),
    plank(.125, .785, .125, [x, .5475, z], undefined, .008),
    plank(.146, .03, .146, [x, .955, z], undefined, .006),
    put(turned(POST, 16, .38), [x, .97, z]),
    plank(.125, BEAM - cap, .125, [x, (cap + BEAM) / 2, z], undefined, .008),
    plank(.155, .03, .155, [x, cap - .015, z], undefined, .006));
  for (const x of H.posts) post(x, zP);
  for (const x of sides) { post(x, wall - .1); post(x, .1); }

  // Свет пролёта между гранями столбов. Кронштейны стоят по оси бруса,
  // фриз пришит к его наружному краю (9 мм воздуха между слоями резьбы).
  const bal = [], balG = turned(BAL, 8, .12);
  const bay = (ax, az, bx, bz, railing = true) => {
    const L = Math.hypot(bx - ax, bz - az) - 2 * halfPost, a = -Math.atan2(bz - az, bx - ax);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2, side = ax === bx;
    for (const s of [-1, 1]) {
      const d = s * L / 2;
      carved.push(put(bracket.clone(), [cx + (side ? 0 : d), BEAM, cz + (side ? d : 0)], [0, a + (s > 0 ? Math.PI : 0), 0]));
    }
    const at = side ? [cx + Math.sign(cx) * .038, BEAM, cz] : [cx, BEAM, cz - .038];
    for (const g of lace(L, .222, .235)) carved.push(put(g, at, [0, a, 0]));
    if (!railing) return;
    posts.push(plank(L, .042, .082, [cx, .905, cz], [0, a, 0], .012),
      plank(L, .03, .05, [cx, .869, cz], [0, a, 0]),
      plank(L, .055, .055, [cx, .1825, cz], [0, a, 0], .008));
    const k = Math.round((L - .13) / .128);
    for (let i = 0; i < k; i++) {
      const t = (halfPost + (i + .5) * L / k) / (L + 2 * halfPost);
      bal.push(put(balG.clone(), [lerp(ax, bx, t), .21, lerp(az, bz, t)], [0, r() * TAU, 0], [1, (.854 - .21) / .635, 1]));
    }
  };
  for (const [i, x] of H.posts.slice(0, -1).entries()) bay(x, zP, H.posts[i + 1], zP, H.posts[i + 1] < H.steps.x0);
  for (const x of sides) { bay(x, zP, x, .1); bay(x, .1, x, wall - .1); }

  // Передние доски идут насквозь. Каждая боковая упирается торцом в
  // тыльную грань своей передней, в том числе на нижней плоскости свеса.
  const width = x1 - x0, beamBack = zP + .07, crownBack = zP + .10;
  const crownFront = zP - .16, faceBack = front - .505;
  const sideBoard = (x, y, w, h, from) => plank(w, h, wall - from, [x, y, (wall + from) / 2]);
  posts.push(
    plank(width, .20, .14, [0, BEAM + .10, zP]),
    plank(width + .10, .06, crownBack - crownFront, [0, ceil - .03, (crownBack + crownFront) / 2]),
    plank(width + .80, .13, .03, [0, 3.015, faceBack - .015]),
    plank(width + .82, .035, .06, [0, 3.0975, faceBack]));
  for (const x of sides) {
    const s = Math.sign(x);
    posts.push(sideBoard(x, BEAM + .10, .14, .20, beamBack),
      sideBoard(x + s * .05, ceil - .03, .24, .06, crownBack),
      sideBoard(x + s * .505, 3.015, .03, .13, faceBack),
      sideBoard(x + s * .33, 2.965, .32, .02, crownFront));
  }
  for (const g of lace(width + .8, .16, .13, .018)) carved.push(put(g, [0, 2.95, front - .52]));
  add(posts, M.trim, 'столбы и перила'); add(carved, M.trimFine, 'пропильная резьба'); add(bal, M.trimFine, 'балясины');
  // Вагонка потолка и сплошная подложка над ней.
  const cl = [];
  for (let x = x0 + .06; x < x1; x += .128) cl.push(plank(.126, .02, wall - front + .1, [x, ceil + .01, (wall + front) / 2], undefined, .003));
  cl.push(plank(width + .2, .016, wall - front + .16, [0, ceil + .028, (wall + front) / 2], undefined, .002),
    plank(width + .74, .02, crownFront - faceBack, [0, 2.965, (crownFront + faceBack) / 2]));
  add(cl, M.ceiling, 'потолок');
  // ── Стена дома: тёс вокруг проёмов ──
  const D = H.door, open = [{ a: D.x - D.w / 2 - .1, b: D.x + D.w / 2 + .1, y0: -1, y1: 2.86 }, ...[[-2.55, 1.12], [3.62, 1.04], [-6.2, .98], [6.3, .98]].map(([x, w]) => ({ a: x - w / 2 - .08, b: x + w / 2 + .08, y0: .70, y1: 2.40, win: x, w }))];
  const boards = [], XL = -7.6, XR = 7.6, row = .152; for (let y = -.1; y < 4.72; y += row) { let segs = [[XL, XR]]; for (const o of open) if (y + row > o.y0 && y < o.y1) segs = segs.flatMap(([a, b]) => o.a > a && o.b < b ? [[a, o.a], [o.b, b]] : [[a, b]]); for (const [a, b] of segs) boards.push(plank(b - a, row + .012, .022, [(a + b) / 2, y + row / 2, wall + .012], [.075, 0, 0], .003)); }
  for (const [s, c, w, y0, y1] of [[XL, 8.35, 1.18, .66, 2.50], [XR, 4.86, .92, -1, 2.24]]) for (let y = -.1; y < 4.72; y += row) for (const [a, b] of y + row > y0 && y < y1 ? [[wall, c - w / 2], [c + w / 2, wall + 9]] : [[wall, wall + 9]]) boards.push(plank(.022, row + .012, b - a, [s, y + row / 2, (a + b) / 2], [0, 0, s < 0 ? -.075 : .075], .003)); add(boards, M.wall, 'тёс');
  add([put(new THREE.BoxGeometry(15.3, .62, 9.1), [0, -.40, wall + 4.62])], std({ color: 0x8b8378, roughness: .95 }), 'цоколь');
  const trim = [], fine = [], glassy = [];
  for (const x of [XL, XR]) trim.push(plank(.17, 4.9, .05, [x, 2.3, wall - .03]));
  trim.push(plank(15.03, .088, .07, [0, -.061, wall - .01]),
    plank(5.52, .2, .06, [-4.755, 4.66, wall - .05]), plank(5.52, .2, .06, [4.755, 4.66, wall - .05]));
  // На обоих отрезках одной доски продолжается общий рисунок волокон.
  const splitBoard = (x, y, z, h, d, spans) => {
    const u = r() * 2, v = r();
    for (const [a, b] of spans) {
      const cx = (a + b) / 2;
      trim.push(put(beam(b - a, h, d, .004, [u + cx - x, v]), [cx, y, z]));
    }
  };
  // Плинтус заканчивается у наружных граней наличника, проход остаётся свободным.
  const doorHalf = D.w / 2 + .12;
  splitBoard(0, .07, wall - .012, .14, .025, [[x0, D.x - doorHalf], [D.x + doorHalf, x1]]);
  const sash = (x, w, y0_, y1_, z) => {
    const h = y1_ - y0_, cy = (y0_ + y1_) / 2, paneW = w / 2 - .055 - .03;
    for (const s of [-1, 1]) trim.push(plank(.055, h - .11, .045, [x + s * (w / 2 - .0275), cy, z]));
    trim.push(plank(.06, h - .11, .045, [x, cy, z]),
      plank(w, .055, .045, [x, y0_ + .0275, z]), plank(w, .055, .045, [x, y1_ - .0275, z]));
    splitBoard(x, y0_ + h * .70, z, .035, .04, [[x - w / 2 + .055, x - .03], [x + .03, x + w / 2 - .055]]);
    for (const s of [-1, 1]) trim.push(plank(paneW, .022, .03, [x + s * (.03 + paneW / 2), y0_ + h * .36, z]));
    glassy.push(put(new THREE.PlaneGeometry(w - .06, h - .06), [x, cy, z + .004], [0, Math.PI, 0]));
  };
  const casing = (x, w, y0_, y1_, z) => { // наличник: доска, очелье с волютами, фартук
    const h = y1_ - y0_ + .03, cy = y1_ - h / 2;
    for (const s of [-1, 1]) trim.push(plank(.085, h, .036, [x + s * (w / 2 + .0425), cy, z]),
      plank(.03, h, .05, [x + s * (w / 2 + .10), cy, z]));
    trim.push(plank(w + .36, .05, .13, [x, y0_ - .055, z - .03]),
      plank(w + .30, .13, .04, [x, y1_ + .065, z]), plank(w + .44, .035, .11, [x, y1_ + .1475, z - .025]));
    const s = new THREE.Shape(), k = w / 2 + .17; s.moveTo(-k, 0); s.bezierCurveTo(-k, .11, -k * .74, .13, -k * .66, .06); s.bezierCurveTo(-k * .52, .10, -k * .42, .26, -k * .16, .20); s.quadraticCurveTo(-k * .08, .32, 0, .36); s.quadraticCurveTo(k * .08, .32, k * .16, .20); s.bezierCurveTo(k * .42, .26, k * .52, .10, k * .66, .06); s.bezierCurveTo(k * .74, .13, k, .11, k, 0); s.closePath(); dot(s, 0, .13, .045); for (const q of [-1, 1]) { drop(s, q * k * .28, .10, .05, .12, q * -.9); drop(s, q * k * .52, .055, .035, .08, q * -1.4); dot(s, q * k * .84, .055, .022); } drop(s, 0, .255, .035, .08); fine.push(put(sawn(s, .026, 4), [x, y1_ + .165, z]));
    fine.push(...lace(w + .24, .15, .14, .022, 3).map(g => put(g, [x, y0_ - .08, z]))); };
  for (const o of open) if (o.win !== undefined) { sash(o.win, o.w, .78, 2.32, wall - .004); casing(o.win, o.w, .78, 2.32, wall - .025); }
  // ── Двери ──
  const dz = wall + .02, leafW = D.w / 2 - .01, leafH = D.h, clearW = D.w - .02;
  const sillY = .013, topY = 2.79, transomY = D.h + .065, jambH = topY - sillY;
  for (const s of [-1, 1]) {
    trim.push(plank(.13, jambH, .045, [D.x + s * (D.w / 2 + .055), sillY + jambH / 2, wall - .028]),
      plank(.05, jambH, .13, [D.x + s * (D.w / 2 + .015), sillY + jambH / 2, wall + .06]));
  }
  trim.push(plank(D.w + .34, .14, .05, [D.x, topY + .07, wall - .03]),
    plank(D.w + .46, .04, .13, [D.x, topY + .16, wall - .05]),
    plank(clearW, .06, .09, [D.x, transomY - .03, wall + .04]),
    plank(doorHalf * 2, .03, .34, [D.x, sillY - .015, wall + .08]));
  for (let i = 0; i <= 4; i++) trim.push(plank(.026, topY - transomY, .035,
    [D.x + (i / 4 - .5) * (clearW - .026), (transomY + topY) / 2, wall + .04]));
  glassy.push(put(new THREE.PlaneGeometry(clearW, topY - transomY), [D.x, (transomY + topY) / 2, wall + .045], [0, Math.PI, 0]));
  const leaf = side => { const g = new THREE.Group(), t = [], w = leafW, th = .044, X = x => side * x; const px = .095 + (w - .18) / 2; t.push(plank(.095, leafH, th, [X(.0475), leafH / 2, 0]), plank(.085, leafH, th, [X(w - .0425), leafH / 2, 0]), plank(w, .11, th, [X(w / 2), leafH - .055, 0]), plank(w, .20, th, [X(w / 2), .10, 0]), plank(w, .10, th, [X(w / 2), .74, 0]), plank(w - .15, .53, .018, [X(px), .445, 0], undefined, .002), plank(w - .24, .40, .030, [X(px), .445, 0], undefined, .010), plank(w - .18, .022, .036, [X(px), .208, 0], undefined, .003), plank(w - .18, .022, .036, [X(px), .682, 0], undefined, .003), plank(.022, .49, .036, [X(.104), .445, 0], undefined, .003), plank(.022, .49, .036, [X(w - .094), .445, 0], undefined, .003)); const gw = w - .18, gx = .095 + gw / 2, y0_ = .79, y1_ = leafH - .11; t.push(plank(.022, y1_ - y0_, .032, [X(gx), (y0_ + y1_) / 2, 0])); for (let i = 1; i < 4; i++) t.push(plank(gw, .022, .032, [X(gx), lerp(y0_, y1_, i / 4), 0]));
    g.add(mesh(merge(t), M.trim)); const pane = mesh(put(new THREE.PlaneGeometry(gw, y1_ - y0_), [X(gx), (y0_ + y1_) / 2, 0]), M.glass({ min: .10, max: .85, pow: 2.2, shade: true, env: 1.4, depth: false }), { cast: false }); g.add(pane); for (const s of [-1, 1]) { const k = mesh(merge([put(lathe([[.004, 0], [.010, .006], [.007, .02], [.017, .034], [.019, .046], [.012, .056], [0, .058]], 14), [0, 0, 0], [s * Math.PI / 2, 0, 0]), plank(.034, .15, .005, [0, .02, s * .002])]), M.brassDull); k.position.set(X(w - .043), 1.02, s * .023); g.add(k); } g.position.set(D.x - side * (D.w / 2 - .005), 0, dz + .05); return g; };
  const left = leaf(1), right = leaf(-1); left.rotation.y = -2.25; right.rotation.y = 1.86; left.name = 'створка левая'; right.name = 'створка правая'; root.add(left, right);
  add(trim, M.trim, 'обвязка'); add(fine, M.trimFine, 'наличники');
  add(glassy, M.glass({ min: .12, max: .56, pow: 2.4, shade: true, env: .85, side: THREE.FrontSide, depth: false }), 'стёкла', { cast: false, receive: false });
  // ── Ступени ──
  const st = H.steps, steps = [], sw = st.x1 - st.x0, sx = (st.x0 + st.x1) / 2;
  for (let i = 0; i < st.n; i++) {
    const y = -st.rise * (i + 1), z = front - .06 - st.run * (i + .5);
    // Торцы проступей и подступенков входят в тетивы, не пробивая их снаружи.
    for (let k = 0; k < 2; k++) steps.push(plank(sw - .06, .04, .158, [sx, y - .02 + r.range(-.002, .001), z + .08 - k * .163], [r.range(-.008, .008), 0, r.range(-.0025, .0025)], .009));
    steps.push(plank(sw - .06, st.rise - .04, .022, [sx, y - .04 - (st.rise - .04) / 2, z - .13], undefined, .003));
    steps.push(plank(sw - .06, st.rise - .04, .022, [sx, y + (st.rise - .04) / 2, z + .165], undefined, .003));
  }
  for (const s of [st.x0 + .03, st.x1 - .03]) {
    steps.push(plank(.05, .22, Math.hypot(st.n * st.run, st.n * st.rise) + .1, [s, -.42, front - .06 - st.n * st.run / 2], [-Math.atan2(st.rise, st.run), 0, 0]));
    // Боковой щит в тени тетивы закрывает просвет под лестницей.
    steps.push(sheet(1, 1, (u, v) => {
      const d = (s < sx ? u : 1 - u) * (st.run * (st.n - 1) + .12) - .10;
      return V(s, lerp(H.ground - .04, -.16 - d * st.rise / st.run, v), front - .06 - d);
    }));
  }
  add(steps, M.grey, 'ступени');
  // ── Крыша, верх дома, мезонин (усадебная фальцевая кровля «ярь-медянка», подшивные свесы с кобылками, водосточные трубы с воронками и русские кирпичные трубы с выдрой, распушкой и просечным дымником) ──
  const roofM = std({ color: 0x3b5346, roughness: .64, metalness: .22, side: THREE.DoubleSide }, {
    fPars: 'float rh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); } float rn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y); }',
    fColor: /* glsl */`{
      // Живописная ровная покраска листового кровельного железа (традиционная русская зелёная «ярь-медянка» без грязно-коричневых пятен)
      float sheetTone = rh(vec2(floor(vWPos.x / .62), floor(vWPos.z * .78 + .15)));
      float k = rn(vWPos.xz * vec2(.65, .45)) * .55 + rn(vWPos.xz * vec2(2.4, 1.6)) * .45;
      // Мягкие лежачие фальцы листов (шаг ~1.28 м) с защитой от ряби на дистанции
      float fwz = fwidth(vWPos.z * .78);
      float lap = abs(fract(vWPos.z * .78 + .15) - .5);
      float seam = (1. - smoothstep(.0, max(.014, fwz * 1.6), .5 - lap)) * smoothstep(.32, .10, fwz);
      diffuseColor.rgb *= (.88 + .12 * sheetTone + .10 * k) * (1. - .14 * seam);
      // Благородное лёгкое выгорание краски на солнце к коньку (сизовато-зелёная патина, а не коричневая ржавчина)
      float sunFade = smoothstep(4.6, 7.6, vWPos.y) * .16;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .34, .29), sunFade);
    }`,
  });
  const roof = [], ironParts = [], eaveTrim = [];
  const slope = (xa, xb, za, ya, zb, yb) => {
    const L = Math.hypot(zb - za, yb - ya), a = Math.atan2(yb - ya, zb - za), w = xb - xa;
    roof.push(put(new THREE.BoxGeometry(w, .036, L), [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2], [-a, 0, 0]));
    // Настоящие двойные стоячие фальцы с шагом 62 см (классическая русская усадебная фальцевая картина)
    for (let x = xa + .06; x <= xb - .04; x += .62) {
      roof.push(put(new THREE.BoxGeometry(.018, .026, L), [x, (ya + yb) / 2 + .024, (za + zb) / 2], [-a, 0, 0]));
    }
  };
  // Кровля веранды (односкатная железная с фальцами) и двускатная вальмово-фронтонная крыша главного дома
  slope(x0 - .42, x1 + .42, front - .56, 3.135, wall + .05, 3.92);
  slope(-8.15, -1.96, wall - .60, 4.70, wall + 4.6, 7.46);
  slope(1.96, 8.15, wall - .60, 4.70, wall + 4.6, 7.46);
  slope(-8.15, 8.15, wall + 9.75, 4.70, wall + 4.5, 7.46);
  // Карнизная подшивка главного дома, ветровые лобовые доски и резные кобылки под свесом
  for (const [xa, xb] of [[-8.14, -1.98], [1.98, 8.14]]) {
    const w = xb - xa, cx = (xa + xb) / 2;
    eaveTrim.push(
      plank(w, .026, .62, [cx, 4.65, wall - .29]),          // белая подшивка карнизного свеса
      plank(w, .14, .028, [cx, 4.66, wall - .60]),          // лобовая доска свеса
      plank(w + .04, .042, .085, [cx, 4.745, wall - .61]),  // верхний профиль карниза
    );
    for (let x = xa + .26; x <= xb - .22; x += .68) {
      eaveTrim.push(plank(.052, .11, .56, [x, 4.59, wall - .30], [-.08, 0, 0], .006)); // кобылки-кронштейны
    }
  }
  // Торцевые фронтонные карнизы (левый и правый торцы крыши не выглядят обрубленными!)
  const mainPitch = Math.atan2(7.46 - 4.70, 5.20), mainLen = Math.hypot(7.46 - 4.70, 5.20), gableBoards = [];
  for (const sx of [-1, 1]) {
    const ex = sx * 8.14;
    eaveTrim.push(
      plank(.036, .16, mainLen, [ex, (4.70 + 7.46) / 2 - .05, wall + 2.00], [-mainPitch, 0, 0]),
      plank(.036, .16, mainLen, [ex, (4.70 + 7.46) / 2 - .05, wall + 7.12], [mainPitch, 0, 0]),
    );
    // Фронтонные треугольные щипцы из тёса (закрывают чердак с торцов дома)
    const gShape = new THREE.Shape();
    gShape.moveTo(0, 0); gShape.lineTo(9.1, 0); gShape.lineTo(4.55, 2.74); gShape.closePath();
    gableBoards.push(put(sawn(gShape, .04, 1), [sx < 0 ? -7.62 : 7.58, 4.70, wall + 9.1], [0, Math.PI / 2, 0]));
    // Водосточные трубы по углам усадьбы: штампованная конусная воронка, колено, круглая труба и нижний отмёт
    // Воронка под желобом, стояк за угловой доской на торцевой стене.
    const end = sx < 0 ? XL : XR, dx = end + sx * .10, dzPipe = wall + .22;
    const hopper = end + sx * .16;
    roof.push(
      // Конусная декоративная воронка с ободком
      put(lathe([[.052, 0], [.060, .06], [.095, .20], [.118, .28], [.126, .30], [.112, .30]], 16), [hopper, 4.38, wall - .63]),
      put(new THREE.TorusGeometry(.118, .009, 6, 16), [hopper, 4.68, wall - .63], [Math.PI / 2, 0, 0]),
      // Прямой участок без сплайна проходит точно через центры хомутов.
      tube([
        [hopper, 4.40, wall - .63], [hopper, 4.32, wall - .63],
        [hopper, 4.26, wall - .59], [hopper, 3.92, wall],
        [dx, 3.80, dzPipe - .05], [dx, 3.74, dzPipe], [dx, 3.66, dzPipe],
        [dx, .16, dzPipe], [dx, .06, dzPipe], [dx + sx * .04, -.015, dzPipe],
        [dx + sx * .16, -.12, dzPipe], [dx + sx * .30, -.18, dzPipe],
      ], .046, 12),
    );
    for (const hy of [.85, 2.15, 3.45]) {
      ironParts.push(
        put(new THREE.TorusGeometry(.054, .008, 6, 14), [dx, hy, dzPipe], [Math.PI / 2, 0, 0]),
        put(new THREE.BoxGeometry(.055, .021, .022), [end + sx * .029, hy, dzPipe]),
      );
    }
  }
  add(gableBoards, M.wall, 'фронтоны');
  // Конёк основной крыши (вальцованный колпак с двойным ребром) и полукруглые водосточные желоба вдоль свесов
  roof.push(
    put(new THREE.BoxGeometry(16.36, .065, .20), [0, 7.50, wall + 4.55]),
    put(new THREE.BoxGeometry(16.34, .055, .07), [0, 7.55, wall + 4.55]),
    put(new THREE.CylinderGeometry(.054, .054, 6.22, 10, 1, true, 0, Math.PI), [-5.06, 4.65, wall - .63], [0, 0, Math.PI / 2]),
    put(new THREE.CylinderGeometry(.054, .054, 6.22, 10, 1, true, 0, Math.PI), [5.06, 4.65, wall - .63], [0, 0, Math.PI / 2]),
    put(new THREE.CylinderGeometry(.044, .044, x1 - x0 + .84, 10, 1, true, 0, Math.PI), [0, 3.10, front - .58], [0, 0, Math.PI / 2]),
  );
  add(eaveTrim, M.trim, 'карниз кровли');
  const mz = wall - .02, mw = 1.95, mBoards = [], mTrim = [], mFine = []; for (let y = 3.7; y < 7.3; y += row) { const k = y < 6.05 ? mw : mw * (1 - (y - 6.05) / 1.32); if (k < .1) break; const cut = y > 4.35 && y < 5.75; for (const [a, b] of cut ? [[-k, -1.18], [1.18, k]] : [[-k, k]]) mBoards.push(plank(b - a, row + .012, .022, [(a + b) / 2, y + row / 2, mz - .06], [.075, 0, 0], .003)); } for (const s of [-1, 1]) { for (let y = 3.7; y < 6.05; y += row) mBoards.push(plank(.022, row + .012, 4.4, [s * mw, y + row / 2, mz + 2.1], [0, 0, 0])); mTrim.push(plank(.14, 2.4, .05, [s * (mw - .03), 4.9, mz - .09])); }
  add(mBoards, M.wall, 'тёс мезонина'); const mGlass = []; { const keepT = trim.length, keepG = glassy.length; for (const x of [-.78, 0, .78]) { sash(x, .66, 4.45, 5.68, mz - .04); } mTrim.push(...trim.splice(keepT)); mGlass.push(...glassy.splice(keepG)); mTrim.push(plank(2.6, .06, .14, [0, 4.39, mz - .10]), plank(2.6, .16, .05, [0, 5.80, mz - .09]), plank(2.8, .04, .14, [0, 5.90, mz - .10])); for (const x of [-1.17, -.39, .39, 1.17]) mTrim.push(plank(.10, 1.36, .05, [x, 5.05, mz - .08])); mFine.push(...lace(2.6, .15, .16, .02, 3, 0).map(g => put(g, [0, 4.36, mz - .09]))); }
  const gab = Math.atan2(1.42, mw + .35);
  for (const s of [-1, 1]) {
    const L = Math.hypot(1.42, mw + .35) + .1;
    mTrim.push(plank(L, .17, .035, [s * (mw + .35) / 2, 6.02 + .71 + .02, mz - .42], [0, 0, -s * gab]));
    mFine.push(...lace(L, .16, .14, .018, 3, 0).map(g => put(g, [s * (mw + .35) / 2 - s * .05, 6.69 + .0, mz - .415], [0, 0, -s * gab])));
    roof.push(put(new THREE.BoxGeometry(L + .06, .032, 4.82), [s * (mw + .35) / 2, 6.86, mz + 1.9], [0, 0, -s * gab]));
    // Стоячие фальцы и на скатах мезонина
    for (let z = mz - .35; z <= mz + 4.18; z += .62) {
      roof.push(put(new THREE.BoxGeometry(L + .04, .022, .016), [s * (mw + .35) / 2, 6.882, z], [0, 0, -s * gab]));
    }
  }
  // Конёк крыши мезонина
  roof.push(put(new THREE.BoxGeometry(.14, .065, 4.88), [0, 7.515, mz + 1.90]));
  { const s = new THREE.Shape(); s.absarc(0, 0, .30, 0, TAU); dot(s, 0, 0, .06); for (let i = 0; i < 8; i++) drop(s, Math.cos(i * TAU / 8) * .165, Math.sin(i * TAU / 8) * .165, .07, .15, i * TAU / 8 + Math.PI / 2); mFine.push(put(sawn(s, .03, 8), [0, 6.46, mz - .10])); mFine.push(put(lathe([[.05, 0], [.03, .08], [.055, .16], [.02, .26], [.035, .34], [.004, .56]], 10), [0, 7.42, mz - .42])); }
  add(mTrim, M.trim, 'обвязка мезонина'); add(mFine, M.trimFine, 'резьба мезонина'); add(mGlass, M.glass({ min: .5, max: .95, pow: 1.8, shade: true, env: 1.1, side: THREE.FrontSide, depth: false }), 'стёкла мезонина', { cast: false, receive: false });
  add([put(new THREE.PlaneGeometry(2.4, 1.3), [0, 5.05, mz + .2], [0, Math.PI, 0])], M.void, 'темнота мезонина', { cast: false }); add(roof, roofM, 'кровля');
  // Традиционные русские оштукатуренные и белёные известью усадебные печные трубы:
  // спокойный тёплый известковый тон в единстве с белыми наличниками и верандой, мягкая фактура штукатурки, лёгкая проседь и дымок у самого устья,
  // ступенчатая выдра, классическая распушка и зелёный железный зонт-дымник в цвет кровли (правая труба выровнена по голландке в столовой!)
  const chimneyM = std({ color: 0xffffff, roughness: .92 }, {
    fPars: 'float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); } float bn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y); }',
    fColor: /* glsl */`{
      // Живая известковая побелка по старинной штукатурке (тёплое топлёное молоко в духе наличников и резьбы веранды)
      float big = bn(vWPos.xy * 1.8 + vWPos.z * 1.4) * .6 + bn(vWPos.xz * 4.5 + vWPos.y * 3.8) * .4;
      float fine = bn(vWPos.xy * 11. + vWPos.z * 9.);
      vec3 lime = mix(vec3(.64, .60, .53), vec3(.78, .74, .66), big) * (.94 + .10 * fine);
      // Едва заметная тёплая патина у основания на скате кровли и деликатный налёт дымка у самого верха оголовка
      float dampBase = (1. - smoothstep(6.65, 7.15, vWPos.y)) * .16;
      float sootTop = smoothstep(7.78, 8.16, vWPos.y) * .18;
      diffuseColor.rgb = mix(lime, vec3(.48, .44, .38), dampBase) * (1. - sootTop);
    }`,
  });
  const ch = [], capGreen = [];
  for (const x of [-4.35, 4.45]) {
    const cz = wall + 3.95;
    // Железный воротник-фартук по наклону ската кровли
    capGreen.push(put(new THREE.BoxGeometry(.84, .06, .76), [x, 6.94, cz], [-mainPitch, 0, 0]));
    // Ступенчатая белёная выдра (плотно сидит в скате кровли), стройный стояк и 3-ярусная классическая распушка оголовка
    ch.push(
      put(new THREE.BoxGeometry(.76, .34, .66), [x, 6.92, cz]),
      put(new THREE.BoxGeometry(.70, .14, .60), [x, 7.15, cz]),
      put(new THREE.BoxGeometry(.62, .88, .52), [x, 7.64, cz]),
      // Ордерный поясок и 3-ступенчатая русская распушка оголовка
      put(new THREE.BoxGeometry(.70, .068, .60), [x, 8.08, cz]),
      put(new THREE.BoxGeometry(.80, .074, .70), [x, 8.152, cz]),
      put(new THREE.BoxGeometry(.72, .060, .62), [x, 8.218, cz]),
    );
    // Оклад оголовка с отливом и русский просечной дымник на кованых дуговых стойках в цвет зелёной кровли
    capGreen.push(
      put(new THREE.BoxGeometry(.76, .028, .66), [x, 8.258, cz]),
      put(new THREE.BoxGeometry(.42, .044, .34), [x, 8.274, cz]),
    );
    // 4 изогнутые кованые стойки по углам оголовка
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      ironParts.push(tube([
        [x + sx * .26, 8.265, cz + sz * .21],
        [x + sx * .30, 8.385, cz + sz * .24],
        [x + sx * .28, 8.495, cz + sz * .22],
      ], .010, 6, { steps: 6 }));
    }
    // 4 точных трапециевидных вогнутых ската зонта-дымника
    const hoodW = .84, hoodD = .74, baseY = 8.49, topY = 8.74, ridgeW = .22;
    const hw = hoodW * .5, hd = hoodD * .5, rw = ridgeW * .5, rd = .018;
    const hoodFace = (b0, b1, t0, t1) => sheet(4, 6, (u, v) => {
      const curve = Math.pow(v, 1.38);
      const bx = lerp(b0[0], b1[0], u), bz = lerp(b0[1], b1[1], u);
      const tx = lerp(t0[0], t1[0], u), tz = lerp(t0[1], t1[1], u);
      return V(x + lerp(bx, tx, v), lerp(baseY, topY, curve), cz + lerp(bz, tz, v));
    }, { up: true });
    capGreen.push(
      hoodFace([-hw, -hd], [hw, -hd], [-rw, -rd], [rw, -rd]),
      hoodFace([hw, hd], [-hw, hd], [rw, rd], [-rw, rd]),
      hoodFace([-hw, hd], [-hw, -hd], [-rw, rd], [-rw, -rd]),
      hoodFace([hw, -hd], [hw, hd], [rw, -rd], [rw, rd]),
    );
    // Ажурный просечной подзор по свесу дымника
    const valance = (len, px, pz, ry) => {
      const s = new THREE.Shape(), n = 8, seg = len / n;
      s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, -.024);
      for (let i = n - 1; i >= 0; i--) {
        const x1_ = -len / 2 + (i + 1) * seg, xm = x1_ - seg * .5, x0_ = x1_ - seg;
        s.lineTo(xm, -.062); s.lineTo(x0_, -.024);
      }
      s.closePath();
      for (let i = 0; i < n; i++) dot(s, -len / 2 + (i + .5) * seg, -.026, .010);
      return put(sawn(s, .010, 3), [px, baseY + .004, pz], [0, ry, 0]);
    };
    ironParts.push(
      valance(hoodW, x, cz - hoodD * .5, 0),
      valance(hoodW, x, cz + hoodD * .5, Math.PI),
      valance(hoodD, x - hoodW * .5, cz, -Math.PI / 2),
      valance(hoodD, x + hoodW * .5, cz, Math.PI / 2),
      put(new THREE.BoxGeometry(ridgeW + .08, .022, .034), [x, topY + .004, cz]),
      put(lathe([[.020, 0], [.011, .032], [.022, .066], [.009, .098], [.014, .128], [.004, .23]], 10), [x, topY + .010, cz]),
    );
  }
  add(ch, chimneyM, 'трубы');
  add(capGreen, roofM, 'зонты дымников');
  add(ironParts, M.iron, 'ковка дымников');
  root.userData = { left, right }; return root;
}

/** Высота пола/ступеней/земли под точкой — для лепестков и шага. null — под домом. */
export function supportY(x, z) {
  const s = H.steps; if (x > x0 && x < x1 && z > front - .06 && z < wall) return 0;
  if (x >= 7.45 && x <= 9.35 && z >= 4.24 && z <= 5.48) return 0;
  if (x > s.x0 && x < s.x1 && z <= front - .06 && z > front - .06 - s.n * s.run) return -s.rise * (Math.floor((front - .06 - z) / s.run) + 1);
  if (z > wall - .1 && Math.abs(x) < 7.7) return null; return groundY(x, z);
}
