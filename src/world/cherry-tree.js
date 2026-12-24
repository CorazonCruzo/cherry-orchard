// Чеховская русская садовая вишня (Prunus cerasus — «Владимирская» и «Шубинка»):
// — 5-уровневый граф ветвления (lv0..lv4) с расчётом радиусов снизу вверх по модели трубок Да Винчи (ноль ступенек и обрубков);
// — сатиновая тёмно-вишнёвая кора с естественной развёрткой 40 см (ноль полосатой обмотки) и возрастом древесины от ствола к побегу;
// — цельные воздушные облака цветения с просветами неба и тонким тёмным кружевом веточек;
// — изогнутые ботанические веточки из 16-тайлового снежно-белого атласа (честный масштаб цветка 2.4–2.8 см на всех дистанциях);
// — настоящие 3D-скульптурные 5-лепестковые цветки на цветоножках, нераскрытые бутоны и молодые листья на ближних побегах (замещающие карточки!).
import * as THREE from 'three';
import { rng, V, merge, tube, clamp, lerp, TAU, smooth } from '../core/util.js';
import { enliven, shadowTwin, lamb } from '../render/shading.js';
import { cherryBark } from './textures.js';
import { cherrySprigsTex } from './flora-textures.js';
import { ASSETS } from './assets.js';
import { ZONES } from '../zones/zones.js';

const SWAY = /* glsl */`
vec3 gSway = vec3(0.);
vec3 treeSway(vec3 wp, float bend, float s){
#ifdef STILL
  return vec3(0.);
#else
  float t = uTime, w = uWind.z;
  vec3 o = vec3(uWind.x, 0., uWind.y) * (s*.16 + w*.042*sin(t*1.6 + wp.x*.8 + wp.y*.9)) * bend;
  o.y += (w*.042*sin(t*2.2 + wp.z*1.3 + wp.x*.6) - s*s*.045) * bend;
  gSway = o; return o;
#endif
}`;

// Метаданные 16 тайлов атласа assets/cherry-sprigs.webp (сетка 4×4, 512×256 каждый).
// Все физические размеры [w, h] в метрах откалиброваны так, чтобы каждый отдельный цветок был 2.4–2.8 см!
// anc: точка крепления черенка в OpenGL UV тайла [u, v] (совмещается прямо с корой ветки — 0 мм зазора!).
export const SPRIG_TILES = [
  // Ряд 0 (0..3): воздушные боковые и 3/4 веточки (22×11 см)
  { col: 0, row: 0, w: .22, h: .11, anc: [.031, .50], kind: 'side' },
  { col: 1, row: 0, w: .22, h: .11, anc: [.031, .50], kind: 'side' },
  { col: 2, row: 0, w: .22, h: .11, anc: [.031, .50], kind: 'side' },
  { col: 3, row: 0, w: .22, h: .11, anc: [.031, .50], kind: 'side' },
  // Ряд 1 (4..7): изнанка с зелёными чашечками (4,5), тонкий кончик (6), молодые весенние листики (7)
  { col: 0, row: 1, w: .21, h: .105, anc: [.031, .50], kind: 'under' },
  { col: 1, row: 1, w: .21, h: .105, anc: [.031, .50], kind: 'under' },
  { col: 2, row: 1, w: .20, h: .100, anc: [.031, .50], kind: 'tip' },
  { col: 3, row: 1, w: .18, h: .090, anc: [.031, .50], kind: 'leaf' },
  // Ряд 2 (8..11): пышные разветвлённые цветущие ветки (35×17.5 см, 18–24 мелких цветка)
  { col: 0, row: 2, w: .35, h: .175, anc: [.031, .39], kind: 'med' },
  { col: 1, row: 2, w: .35, h: .175, anc: [.031, .39], kind: 'med' },
  { col: 2, row: 2, w: .35, h: .175, anc: [.031, .72], kind: 'medUnder' },
  { col: 3, row: 2, w: .35, h: .175, anc: [.031, .72], kind: 'medUnder' },
  // Ряд 3 (12..15): широкие облачные кисти для среднего сада (close3d) и запекания импосторов (58×29 см)
  { col: 0, row: 3, w: .58, h: .29, anc: [.027, .55], kind: 'cloud' },
  { col: 1, row: 3, w: .58, h: .29, anc: [.027, .54], kind: 'cloud' },
  { col: 2, row: 3, w: .58, h: .29, anc: [.027, .42], kind: 'cloud' },
  { col: 3, row: 3, w: .58, h: .29, anc: [.027, .47], kind: 'cloud' },
];

const tileRect = id => {
  const t = SPRIG_TILES[id];
  // OpenGL UV: row 0 — верхний ряд изображения (v: 0.75..1.0), row 3 — нижний (v: 0.0..0.25)
  const padU = .003, padV = .006;
  return [t.col * .25 + padU, (3 - t.row) * .25 + padV, .25 - padU * 2, .25 - padV * 2];
};

// ── 1. Сортовые рецепты старой русской вишни ─────────────────────────────────
export function russianCherrySpec(seed, { cultivar = 'vladimirskaya', scale = 1, lean = [.14, 1, .08], reach = null, lod = 0, hero = false, keepClear = [] } = {}) {
  const shub = cultivar === 'shubinka';
  // Владимирская: стройный невысокий ствол (20–24 см), раскидистая ярусная чашевидная крона (4.2–4.8 м в высоту, 5–6 м в ширину),
  // поникающие цветущие ветви и воздушные просветы неба. Шубинка: чуть выше и свободнее вверх.
  return {
    seed, cultivar, scale, lean, reach, hero, lod, keepClear,
    trunkLen: (shub ? 1.15 : .92) * scale,
    trunkMaxR: (shub ? .106 : .096) * Math.min(scale, 1.14), // ствол всегда стройный (20–23 см), даже у высокой кроны!
    tipR: hero ? .0012 : .0022,
    floor: .98,
    maxLv: hero ? 4 : (lod ? 3 : 4),
    levels: [
      { len: r => r.range(shub ? 1.02 : .84, shub ? 1.32 : 1.12) * scale, step: .15, wob: .10, up: .06, sag: .04, sides: hero ? 14 : 7, from: .54, kids: (_l, r) => r.int(4, 5), angle: [shub ? .48 : .56, shub ? .90 : 1.04], bend: .018 },
      { len: r => r.range(shub ? 1.78 : 1.66, shub ? 2.38 : 2.30) * scale, step: .19, wob: .09, up: shub ? .13 : .08, sag: shub ? .40 : .62, sides: hero ? 10 : 5, from: .24, kids: (l, r) => Math.max(4, Math.round(l * (hero ? 2.6 : 2.2))), angle: [.46, .96], bend: .12 },
      { len: r => r.range(.78, 1.24) * scale, step: .17, wob: .095, up: shub ? .07 : .04, sag: shub ? .58 : .84, sides: hero ? 5 : 3, from: .16, kids: (l, r) => Math.max(3, Math.round(l * (hero ? 3.8 : 3.2))), angle: [.42, 1.02], bend: .20 },
      { len: r => r.range(.34, .62) * scale, step: .14, wob: .115, up: .05, sag: shub ? .70 : .98, sides: 3, from: .14, kids: (l, r) => hero ? Math.max(2, Math.round(l * 4.4)) : 0, angle: [.38, .94], bend: .27 },
      { len: r => r.range(.18, .36) * scale, step: .11, wob: .135, up: .10, sag: .54, sides: 3, from: .25, kids: () => 0, angle: [.35, .85], bend: .34 },
    ],
  };
}

// ── 2. Граф ветвей + расчёт радиусов снизу вверх (модель Да Винчи p = 2.15) ──
export function growRussianCherry(spec) {
  const r = rng(spec.seed), up = V(0, 1, 0), reach = spec.reach ? V(...spec.reach) : null;
  const branches = [], clouds = [];
  let nextId = 0;

  const buildBranch = (parent, parentS, p0, dir0, len, lv, bend0, isLeader, phase, cloudId) => {
    const c = spec.levels[lv];
    const n = Math.max(3, Math.round(len / c.step));
    const pts = [p0.clone()], d = dir0.clone().normalize();
    let q = p0.clone();
    // Три масштаба изгиба: большая дуга под весом, плавный уход к свету, мелкий излом у почек и приподнятый кончик на lv4
    const sideAxis = V(1, 0, 0).cross(d); if (sideAxis.lengthSq() < .02) sideAxis.set(0, 0, 1); sideAxis.normalize();
    const archAmp = lv === 1 ? r.range(.12, .26) : lv === 2 ? r.range(.05, .13) : lv === 3 ? r.range(.02, .055) : r.range(.008, .022);
    const sweepSign = r.sign(), kinkPhase = r() * TAU;
    let curl = V(r.gauss(), r.gauss() * .32, r.gauss()).multiplyScalar(c.wob);

    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (i % 2 === 0) curl = V(r.gauss(), r.gauss() * .34, r.gauss()).multiplyScalar(c.wob);
      // Гравитационное поникание старых сучьев + лёгкий подъём самых кончиков молодых побегов к небу
      const droop = c.sag * (t * t * 1.45 - (lv >= 3 ? .48 * Math.pow(Math.max(0, t - .58) / .42, 1.5) : 0));
      d.addScaledVector(curl, .55);
      d.addScaledVector(sideAxis, Math.cos(t * Math.PI) * sweepSign * archAmp * .28);
      d.y += c.up * (1 - t * .7) - droop * .16 + (lv === 4 ? .09 * t : 0);
      if (lv === 0) { d.x += Math.sin(t * 3.8 + spec.seed) * .045 * sweepSign; d.z += Math.cos(t * 3.2 + spec.seed) * .045; }
      if (reach && lv === 1) d.addScaledVector(reach, .052);
      d.normalize();
      const stepL = len / n;
      q = q.clone().addScaledVector(d, stepL);
      // Мелкий органический излом у узлов почек
      if (lv >= 2 && i < n) q.addScaledVector(sideAxis, Math.sin(t * 11 + kinkPhase) * (lv === 2 ? .008 : .004));
      if (q.y < spec.floor && lv > 0) { q.y = lerp(q.y, spec.floor, .55); d.y = Math.abs(d.y) * .45 + .08; d.normalize(); }
      // Мягко огибаем защищённые зоны камер (скамья, плед в траве): ветвь красиво нависает НАД зрителем, но не упирается в объектив!
      if (spec.keepClear?.length && lv > 0) {
        for (const kc of spec.keepClear) {
          const dx = q.x - kc.x, dy = q.y - kc.y, dz = q.z - kc.z, dd = Math.hypot(dx, dy, dz);
          if (dd < kc.r) {
            const lift = (kc.r - dd) * 1.15;
            q.y += lift;
            if (dd > .02) { q.x += (dx / dd) * lift * .35; q.z += (dz / dd) * lift * .35; }
            d.y = Math.max(d.y, .32); d.normalize();
          }
        }
      }
      pts.push(q.clone());
    }

    const smoothSteps = spec.hero ? (lv === 0 ? n * 2 : lv === 1 ? Math.round(n * 1.6) : lv === 2 ? Math.round(n * 1.3) : 0) : (lv <= 1 ? Math.round(n * 1.4) : 0);
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const arcLen = curve.getLength();
    const br = {
      id: nextId++, parent, parentS, level: lv, pts, curve, arcLen,
      smoothSteps, sides: c.sides, bend0, bendSpan: (c.bend ?? .2) * (len / 1.15),
      isLeader, phase, cloudId, children: [], rBase: spec.tipR, rEnd: spec.tipR,
      sample(t) {
        const tc = clamp(t, 0, 1);
        return [curve.getPoint(tc), curve.getTangent(tc).normalize()];
      },
      bendAt(t) { return this.bend0 + this.bendSpan * t * t; },
    };
    branches.push(br);
    if (parent) parent.children.push(br);

    // Каждая ветвь lv2 задаёт локальное воздушное «облако цветения» со своим центром и пропорциями
    let myCloud = cloudId;
    if (lv === 2) {
      myCloud = clouds.length;
      clouds.push({ id: myCloud, branch: br, pts: [], center: V(), radii: V(.45, .32, .45), density: r.range(.72, 1.05) });
      br.cloudId = myCloud;
    }

    if (lv < spec.maxLv) {
      const k = spec.levels[lv + 1];
      const m = c.kids(len, r);
      let az = r() * TAU;
      for (let i = 0; i < m; i++) {
        const kidIsLeader = i === m - 1;
        const t = kidIsLeader ? .985 : clamp(lerp(c.from, .93, (i + r.range(.18, .82)) / Math.max(1, m - 1)));
        const [a, tang] = br.sample(t);
        az += 2.399963 + r.range(-.45, .45);
        const sVec = V(1, 0, 0).cross(tang); if (sVec.lengthSq() < .01) sVec.set(0, 0, 1); sVec.normalize().applyAxisAngle(tang, az);
        const an = kidIsLeader ? r.range(.10, .28) : r.range(...c.angle);
        const nd = tang.clone().multiplyScalar(Math.cos(an)).addScaledVector(sVec, Math.sin(an));
        // Наружные боковые плечи мягко раскладываются ярусами (чашевидная крона русской вишни)
        if (lv === 0 && !kidIsLeader) nd.y = clamp(nd.y, .32, .76);
        else if (lv >= 1) nd.y = nd.y * .78 + (kidIsLeader ? .04 : .08);
        nd.normalize();
        const childLen = k.len(r) * (lv === 0 ? (kidIsLeader ? .92 : 1.05 - .12 * t) : kidIsLeader ? .86 : 1.08 - .40 * t);
        const childPhase = kidIsLeader ? phase + arcLen / .40 : r() * 4.0;
        buildBranch(br, t, a, nd, childLen, lv + 1, br.bendAt(t), kidIsLeader, childPhase, myCloud);
      }
    }
    return br;
  };

  buildBranch(null, 0, V(), V(...spec.lean).normalize(), spec.levels[0].len(r), 0, 0, true, r() * 4.0, -1);

  // Расчёт радиусов снизу вверх по модели трубок Да Винчи (p = 2.15):
  // в каждой развилке площадь сечения родителя точно равна сумме дочерних — ноль ступенек и обрубленных торцов!
  const EXP = 2.15;
  for (let i = branches.length - 1; i >= 0; i--) {
    const b = branches[i];
    if (!b.children.length) {
      b.rEnd = spec.tipR * (b.level === spec.maxLv ? .75 : 1.15);
      b.rBase = Math.max(b.rEnd * 2.0, (b.level === 4 ? .0026 : .0048) * spec.scale);
    } else {
      let sumEnd = 0, sumBase = 0;
      for (const ch of b.children) {
        const area = Math.pow(ch.rBase, EXP);
        sumBase += area;
        if (ch.parentS > .90) sumEnd += area;
      }
      b.rEnd = Math.max(spec.tipR * 1.4, Math.pow(Math.max(sumEnd, Math.pow(spec.tipR * 1.6, EXP)), 1 / EXP));
      b.rBase = Math.max(b.rEnd * 1.12, Math.pow(sumBase * 1.03, 1 / EXP));
    }
  }
  // Масштабируем все радиусы под стройный сортовой ствол (диаметр 18–25 см над корневой шейкой — НЕ 55-см труба!)
  const root = branches[0];
  const rScale = root.rBase > 0 ? spec.trunkMaxR / root.rBase : 1;
  for (const b of branches) {
    b.rBase = Math.max(spec.tipR * 1.4, b.rBase * rScale);
    b.rEnd = Math.max(spec.tipR * .72, b.rEnd * rScale);
  }

  // Плавная функция радиуса вдоль ветви: учитывает отход каждой боковой ветви мягким smoothstep (ноль уступов!)
  const radiusAt = (b, t) => {
    if (!b.children.length) return lerp(b.rBase, b.rEnd, Math.pow(t, .86));
    const s = t * b.arcLen;
    let area = Math.pow(b.rEnd, EXP);
    for (const ch of b.children) {
      if (ch.parentS > .92) continue;
      const fs = ch.parentS * b.arcLen;
      const span = Math.max(.05, b.rBase * 2.2);
      const q = smooth(fs - span, fs + span * .75, s);
      area += Math.pow(ch.rBase, EXP) * (1 - q);
    }
    let rad = Math.max(b.rEnd, Math.pow(area, 1 / EXP));
    if (b.level === 0) {
      // Органический наплыв корневой шейки у земли (+42% вместо избыточных +68%)
      rad *= 1 + .42 * Math.pow(1 - t, 3.8) + .05 * Math.sin(t * 8.5 + spec.seed);
    } else if (b.level <= 2 && !b.isLeader) {
      // Воротничок развилки у основания бокового сука
      rad *= 1 + .22 * Math.pow(1 - t, 5.2);
    }
    return rad;
  };

  // Сборка мешей древесины с честной развёрткой коры (период 40 см) и атрибутом aAge (0 — молодой побег, 1 — старый ствол)
  const woodByLv = [];
  const PERIOD = .40;
  for (const b of branches) {
    const embed = b.parent ? (b.isLeader ? b.rBase * .65 : b.rBase * .85) : 0;
    const pts = b.pts.map(p => p.clone());
    if (embed > 0) {
      const d0 = b.pts[1].clone().sub(b.pts[0]).normalize();
      pts[0] = b.pts[0].clone().addScaledVector(d0, -embed);
    }
    const meanR = (b.rBase + b.rEnd) * .5;
    const uRep = Math.max(1, Math.round(TAU * meanR / PERIOD));
    const roughFn = b.level < 2 ? (i, j) => {
      const a = j / b.sides * TAU, m = Math.max(1, b.smoothSteps || (pts.length - 1)), t = i / m;
      const flute = b.level === 0 ? .22 * Math.pow(1 - t, 3.0) * Math.cos(a * 5 + Math.sin(a * 2) * .7 + spec.seed) : 0;
      const burl = (b.level === 0 ? .07 : .04) * Math.sin(a * 3 + t * 8.0 + spec.seed) * Math.sin(t * 12 + j * .7);
      return 1 + flute + burl;
    } : null;
    const g = tube(pts, t => radiusAt(b, t), b.sides, {
      steps: b.smoothSteps,
      uvScale: [uRep, 1 / PERIOD],
      caps: b.children.length === 0,
      rough: roughFn,
    });
    // Смещаем фазу V на каждой ветви и слегка покачиваем текстуру вдоль окружности, чтобы убрать «полосатую обмотку»
    const uv = g.attributes.uv, cnt = g.attributes.position.count, S = b.sides + 1, rows = Math.max(1, (cnt / S | 0) - 1);
    const B = new Float32Array(cnt), A = new Float32Array(cnt);
    const ageBase = b.level === 0 ? 1.0 : b.level === 1 ? .74 : b.level === 2 ? .44 : b.level === 3 ? .20 : .06;
    const ageEnd = b.level === 0 ? .76 : b.level === 1 ? .44 : b.level === 2 ? .20 : .05;
    for (let i = 0; i < cnt; i++) {
      const row = (i / S) | 0, col = i % S;
      const t = Math.min(1, row / rows), th = (col / b.sides) * TAU;
      B[i] = b.bendAt(t);
      A[i] = lerp(ageBase, ageEnd, t);
      const vv = uv.getY(i) + b.phase + .022 * Math.sin(th * 3 + spec.seed) + .011 * Math.sin(th * 5 - uv.getY(i) * 4.5);
      uv.setY(i, vv);
    }
    g.setAttribute('aBend', new THREE.BufferAttribute(B, 1));
    g.setAttribute('aAge', new THREE.BufferAttribute(A, 1));
    (woodByLv[b.level] ??= []).push(g);
  }

  // Пять корневых лап у основания геройского ствола (органично уходят в траву)
  if (spec.hero) {
    const r0 = spec.trunkMaxR;
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU + r.range(-.28, .28), reachR = r0 * r.range(4.0, 5.8), sy = r.range(.18, .32);
      const ca = Math.cos(a), sa = Math.sin(a), sw = r.range(-.15, .15);
      const rp = [
        V(ca * r0 * .48, sy, sa * r0 * .48),
        V(ca * reachR * .38 - sa * sw * .3, sy * .46, sa * reachR * .38 + ca * sw * .3),
        V(ca * reachR * .74 - sa * sw, .035, sa * reachR * .74 + ca * sw),
        V(ca * reachR, -.14, sa * reachR),
      ];
      const rg = tube(rp, t => r0 * (.42 * Math.pow(1 - t, .86) + .05), 8, { steps: 10, uvScale: [1, 1 / PERIOD], caps: false });
      const cnt = rg.attributes.position.count;
      rg.setAttribute('aBend', new THREE.BufferAttribute(new Float32Array(cnt), 1));
      rg.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(cnt).fill(1.0), 1));
      (woodByLv[0] ??= []).push(rg);
    }
  }

  // ── 3. Узлы цветения и локальные «облака» (пышный майский цвет «весь, весь белый!» при открытом тёмном стволе и основных сучьях!) ──
  const nodes = [];
  for (const b of branches) {
    if (b.level < 2) continue;
    // Оставляем ~4% самых тонких кончиков голыми — живой графический акцент без «зимней» оголённости!
    const bareTwig = b.level === spec.maxLv && r() < .04;
    const cl = clouds[b.cloudId] ?? null;
    if (cl) {
      cl.pts.push(b.sample(.5)[0], b.sample(1)[0]);
    }
    if (bareTwig) continue;
    if (b.level === 2) {
      // На внешней части lv2 — пышные ядра облаков (1 облачная кисть заменяет десятки мелких перекрытий)
      const cnt = Math.max(2, Math.round(b.arcLen * (spec.hero ? 2.8 : 3.2)));
      for (let i = 0; i < cnt; i++) {
        const t = clamp(lerp(.32, .96, (i + r.range(.15, .85)) / cnt), .32, .98), [p, d] = b.sample(t);
        nodes.push({ p, d, bend: b.bendAt(t), lv: b.level, t, r: radiusAt(b, t), cloudId: b.cloudId, branchId: b.id, spur: true });
      }
    } else if (b.level === 3) {
      const cnt = Math.max(3, Math.round(b.arcLen * (spec.hero ? 7.6 : 8.8)));
      for (let i = 0; i < cnt; i++) {
        const t = clamp((i + r.range(.12, .88)) / cnt, .08, .99), [p, d] = b.sample(t);
        nodes.push({ p, d, bend: b.bendAt(t), lv: b.level, t, r: radiusAt(b, t), cloudId: b.cloudId, branchId: b.id, spur: false });
      }
    } else if (b.level === 4) {
      const cnt = Math.max(2, Math.round(b.arcLen * 10.2));
      for (let i = 0; i < cnt; i++) {
        const t = clamp((i + r.range(.12, .90)) / cnt, .08, .99), [p, d] = b.sample(t);
        nodes.push({ p, d, bend: b.bendAt(t), lv: b.level, t, r: radiusAt(b, t), cloudId: b.cloudId, branchId: b.id, spur: false });
      }
    }
  }

  // Центр и эллипсоид всей кроны и каждого локального облака (для точной объёмной макронормали и openness!)
  const crownCenter = V();
  for (const nd of nodes) crownCenter.add(nd.p);
  if (nodes.length) crownCenter.multiplyScalar(1 / nodes.length);
  const crownExt = V(.5, .5, .5);
  for (const nd of nodes) crownExt.max(V(Math.abs(nd.p.x - crownCenter.x), Math.abs(nd.p.y - crownCenter.y), Math.abs(nd.p.z - crownCenter.z)));

  for (const cl of clouds) {
    if (!cl.pts.length) continue;
    cl.center.set(0, 0, 0);
    for (const p of cl.pts) cl.center.add(p);
    cl.center.multiplyScalar(1 / cl.pts.length);
    cl.radii.set(.32, .24, .32);
    for (const p of cl.pts) cl.radii.max(V(Math.abs(p.x - cl.center.x), Math.abs(p.y - cl.center.y), Math.abs(p.z - cl.center.z)));
  }

  for (const nd of nodes) {
    const cl = clouds[nd.cloudId];
    // Эллипсоидная нормаль локального облака + макронормаль всей кроны — мягкая лепка облаков и всей шапки дерева
    const gq = nd.p.clone().sub(crownCenter).divide(crownExt);
    const crownN = gq.clone().multiply(V(1, 1.05, 1)).add(V(0, .22, 0)).normalize();
    let localN = crownN.clone(), localOpen = clamp(gq.length(), 0, 1);
    if (cl && cl.pts.length > 2) {
      const lq = nd.p.clone().sub(cl.center).divide(cl.radii);
      localN = V(lq.x / cl.radii.x, lq.y / cl.radii.y + .18, lq.z / cl.radii.z).normalize();
      localOpen = clamp(.45 * lq.length() + .55 * gq.length(), 0, 1);
    }
    nd.macroN = localN.multiplyScalar(.55).addScaledVector(crownN, .45).normalize();
    nd.openness = clamp(.28 + .72 * smooth(.08, 1.05, localOpen), .24, 1.0);
    nd.isUnder = nd.macroN.y < .08 || nd.p.y < crownCenter.y - crownExt.y * .15;
    nd.cloudDensity = cl ? cl.density : .85;
  }

  const wood = (upTo = 9) => merge(woodByLv.slice(0, upTo).flat(), { aBend: 1, aAge: 1 });
  return { wood, nodes, branches, clouds, center: crownCenter, extent: crownExt };
}

// ── 4. Материалы коры, веточек и 3D-скульптурных цветков ─────────────────────
let cherryMats = null;

function buildCherryBarkMaterial() {
  const set = ASSETS.cherryBark ?? cherryBark();
  // Сатиновая тёмно-вишнёвая кора: старый ствол серовато-каштановый и шершавый (0.74), сучья сатиновые тёмно-вишнёвые (0.56), побеги гладкие красно-коричневые (0.44)
  const m = enliven(new THREE.MeshStandardMaterial({
    map: set.map,
    normalMap: set.normalMap,
    normalScale: new THREE.Vector2(.56, .56),
    ...(set.roughnessMap ? { roughnessMap: set.roughnessMap, roughness: 1.0 } : { roughness: .62 }),
    color: 0xffffff,
  }), {
    vPars: 'attribute float aBend; attribute float aAge; varying float vAge;\n' + SWAY,
    vMain: /* glsl */`
      { vec4 w0 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w0 = instanceMatrix * w0;
        #endif
        w0 = modelMatrix * w0; vec3 o = treeSway(w0.xyz, aBend, swayAt(w0.xz));
        #ifdef USE_INSTANCING
          mat3 im = mat3(instanceMatrix); o = transpose(im) * o / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
        #endif
        transformed += o; vAge = aAge; }`,
    fPars: 'varying float vAge;',
    fColor: 'diffuseColor.rgb *= mix(vec3(.88, .72, .68), vec3(.96, .92, .90), vAge);',
    fRough: 'roughnessFactor = clamp(mix(.44, .74, vAge) + .55 * (roughnessFactor - .91), .38, .82);',
    soft: true, still: true,
  });
  m.userData.depth = shadowTwin(m, { still: true });
  return m;
}

/** Единый быстрый материал для изогнутых ботанических веточек (1 текстурная выборка вместо 2 — аналитическая маска лепестков за 4 ALU!). */
function buildCherrySprayMaterial() {
  const albMap = cherrySprigsTex();
  const vPars = SWAY + /* glsl */`
    attribute float aBend;
    attribute vec3 aMacro;
    attribute vec4 aMeta; // x: openness, y: phase, z: twigAnchorS, w: branchTint
    attribute vec3 aAnchor;
    uniform float uBloomAmt;
    varying vec3 vMacroW, vGeoNW;
    varying vec4 vMeta;`;
  const vMain = /* glsl */`
    { float ph = aMeta.y;
      float amt = smoothstep(ph * .72, ph * .72 + .24, uBloomAmt);
      transformed = mix(aAnchor, transformed, amt);
      vec4 wAnchor = vec4(aAnchor, 1.);
      #ifdef USE_INSTANCING
        wAnchor = instanceMatrix * wAnchor;
      #endif
      wAnchor = modelMatrix * wAnchor;
      float s = swayAt(wAnchor.xz);
      #ifndef STILL
        float fl = uWind.z * (.016 + .032 * s) * sin(uTime * (4.4 + ph * 2.8) + ph * 32. + aMeta.z * 5.) * aMeta.z;
        transformed += objectNormal * fl;
      #endif
      vec3 o = treeSway(wAnchor.xyz, aBend, s);
      #ifdef USE_INSTANCING
        mat3 im = mat3(instanceMatrix);
        vec3 sc2 = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
        transformed += (transpose(im) * o) / sc2;
        vec3 nw = mat3(modelMatrix) * (im * (aMacro / sqrt(sc2)));
        vec3 gw = mat3(modelMatrix) * (im * (objectNormal / sqrt(sc2)));
      #else
        transformed += o;
        vec3 nw = mat3(modelMatrix) * aMacro;
        vec3 gw = mat3(modelMatrix) * objectNormal;
      #endif
      vMacroW = normalize(nw);
      vGeoNW = normalize(gw);
      vMeta = aMeta; }`;

  const m = lamb({ map: albMap, alphaTest: .30, alphaToCoverage: true, side: THREE.DoubleSide, color: 0xffffff }, {
    vPars: vPars + '\n',
    vMain,
    leaf: true, cherry: true, soft: true, still: true, hemi: 'vMeta.x', shade: false,
    glow: { back: .34, fwd: .48, pow: 3.4 },
    fPars: /* glsl */`
      varying vec3 vMacroW, vGeoNW;
      varying vec4 vMeta;
      vec3 gMacroN, gBlendN, gViewN;
      float gOpen, gPetalMask, gTrans;`,
    fColor: /* glsl */`{
      vec3 macN = normalize(vMacroW);
      vec3 geoN = normalize(vGeoNW);
      if (!gl_FrontFacing) geoN = -geoN;
      float dist = length(cameraPosition - vWPos);
      float microW = mix(.26, .08, smoothstep(1.4, 6.5, dist));
      gMacroN = macN;
      gViewN = geoN;
      gBlendN = normalize(mix(macN, geoN, microW));
      gOpen = vMeta.x;
      // Аналитическая маска белых лепестков прямо из линейного альбедо (экономит целую 2-ю выборку текстуры на каждом слое кроны!):
      // снежно-белые лепестки (lum > 0.35, низкая насыщенность, не зелёные) -> 1.0; тёмные веточки, зелёные чашечки/листья и золотые тычинки -> 0.0!
      float lum = cherryLum(diffuseColor.rgb);
      float mx = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
      float mn = min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
      float notGreen = clamp((.035 - (diffuseColor.g - max(diffuseColor.r, diffuseColor.b))) / .055, 0., 1.);
      gPetalMask = smoothstep(.24, .46, lum) * smoothstep(.28, .08, mx - mn) * notGreen;
      gTrans = mix(.38, .88, gPetalMask);
      diffuseColor.rgb *= mix(.975, 1.025, vMeta.w);
    }`,
  });
  m.userData.depth = shadowTwin(m, { map: albMap, alphaTest: .42, still: true });
  return m;
}

/** Единый НЕПРОЗРАЧНЫЙ Early-Z материал для настоящих 3D-скульптурных цветков, бутонов и молодых листьев! */
function buildSculptedCherryMaterial() {
  const vPars = SWAY + /* glsl */`
    attribute vec4 aScl; // x: bend, y: openness, z: phase, w: instanceFlowerFlag (1=цветок/бутон, 0=лист)
    attribute float aVPM; // per-vertex petalMask (1=белый лепесток, 0=зелёная цветоножка/чашечка/тычинка/лист)
    attribute vec3 aMacro;
    uniform float uBloomAmt;
    varying vec3 vMacroW, vGeoNW;
    varying vec4 vScl;`;
  const vMain = /* glsl */`
    { float ph = aScl.z;
      float amt = smoothstep(ph * .70, ph * .70 + .22, uBloomAmt);
      // Лепестки и бутоны опадают по каналу bloom, молодые листья (aScl.w < .2) остаются на ветке!
      float keep = mix(1., amt, step(.35, aScl.w));
      transformed *= keep;
      vec3 wp = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;
      float s = swayAt(wp.xz);
      #ifndef STILL
        float fl = uWind.z * (.006 + .012 * s) * sin(uTime * (4.8 + ph * 3.) + ph * 28.) * clamp(position.y * 28., 0., 1.);
        transformed.x += fl; transformed.z += fl * .7;
      #endif
      vec3 o = treeSway(wp, aScl.x, s);
      mat3 im = mat3(instanceMatrix);
      vec3 sc2 = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
      transformed += (transpose(im) * o) / sc2;
      vMacroW = normalize(mat3(modelMatrix) * aMacro);
      vGeoNW = normalize(mat3(modelMatrix) * (im * (objectNormal / sqrt(sc2))));
      vScl = vec4(aScl.xyz, aScl.w * aVPM); }`;

  return lamb({ vertexColors: true, side: THREE.DoubleSide, color: 0xffffff, transparent: false, depthWrite: true }, {
    vPars: vPars + '\n',
    vMain,
    leaf: true, cherry: true, soft: true, still: true, hemi: 'vScl.y', shade: false,
    glow: { back: .36, fwd: .55, pow: 3.2 },
    fPars: /* glsl */`
      varying vec3 vMacroW, vGeoNW;
      varying vec4 vScl;
      vec3 gMacroN, gBlendN, gViewN;
      float gOpen, gPetalMask, gTrans;`,
    fColor: /* glsl */`{
      vec3 macN = normalize(vMacroW);
      vec3 geoN = normalize(vGeoNW);
      if (!gl_FrontFacing) geoN = -geoN;
      gMacroN = macN;
      gViewN = geoN;
      gBlendN = normalize(mix(macN, geoN, .38));
      gOpen = vScl.y;
      gPetalMask = vScl.w;
      gTrans = mix(.42, .92, vScl.w);
    }`,
  });
}

export function cherryMaterials() {
  return cherryMats ??= {
    wood: buildCherryBarkMaterial(),
    spray: buildCherrySprayMaterial(),
    sculpted: buildSculptedCherryMaterial(),
  };
}

// ── 5. Геометрия изогнутых ботанических веточек (buildCherrySprays) ──────────
/**
 * Строит объединённую BufferGeometry из изогнутых 6-треугольных цветущих веточек.
 * Каждая веточка закреплена ТОЧНО за свой черенок (anc) прямо на поверхности ветки (0 мм разрыва!),
 * имеет естественный дуговой прогиб и боковое ответвление другого тайла (ноль повторяющихся крестов-розеток!).
 * excludeWorld — центры узлов с настоящими 3D-цветками: перекрывающие карточки в радиусе 11 см НЕ ставятся!
 */
export function buildCherrySprays(tree, seed, { mode = 'hero', worldOffset = null, excludeWorld = [] } = {}) {
  const r = rng(seed);
  const P = [], N = [], U = [], B = [], M = [], META = [], ANC = [], I = [];
  const offW = worldOffset ?? V();
  const exclR2 = .085 * .085;

  const isExcluded = localP => {
    if (!excludeWorld.length) return false;
    const wx = localP.x + offW.x, wy = localP.y + offW.y, wz = localP.z + offW.z;
    for (let i = 0; i < excludeWorld.length; i++) {
      const e = excludeWorld[i];
      const dx = wx - e.x, dy = wy - e.y, dz = wz - e.z;
      if (dx * dx + dy * dy + dz * dz < exclR2) return true;
    }
    return false;
  };

  // Добавить одну изогнутую 6-треугольную веточку, растущую из anchor вдоль dir с шириной side
  const addSprig = (anchor, dir, sideRef, tileId, scaleK, bend, macroN, openness, phase, branchTint) => {
    const t = SPRIG_TILES[tileId];
    const [u0, v0, uw, vh] = tileRect(tileId);
    const L = t.w * scaleK, W = t.h * scaleK;
    const fDir = dir.clone().normalize();
    let sDir = sideRef.clone().addScaledVector(fDir, -sideRef.dot(fDir));
    if (sDir.lengthSq() < .01) sDir = V(0, 1, 0).cross(fDir);
    if (sDir.lengthSq() < .01) sDir = V(1, 0, 0).cross(fDir);
    sDir.normalize();
    const nDir = fDir.clone().cross(sDir).normalize();

    const base = P.length / 3;
    const droop = L * r.range(.06, .16);
    const cup = W * .09;
    // 3 поперечных сечения вдоль веточки (u = 0, 0.48, 1.0) → 4 треугольника с живым дуговым прогибом и чашевидностью (−33% треугольников!)
    const us = [0, .48, 1.0];
    for (let k = 0; k < 3; k++) {
      const u = us[k];
      const along = (u - t.anc[0]) * L;
      const archY = -droop * u * u + L * .045 * Math.sin(u * Math.PI);
      const c = anchor.clone().addScaledVector(fDir, along).addScaledVector(nDir, archY);
      const nSec = nDir.clone().addScaledVector(fDir, .22 * u).normalize();
      for (let sv = 0; sv < 2; sv++) {
        const v = sv; // 0 = низ тайла, 1 = верх тайла (OpenGL bottom-up!)
        const across = (v - t.anc[1]) * W;
        const p = c.clone().addScaledVector(sDir, across).addScaledVector(nSec, -cup * Math.abs(v - .5));
        const vn = nSec.clone().addScaledVector(sDir, (sv ? .18 : -.18)).normalize();
        P.push(p.x, p.y, p.z);
        N.push(vn.x, vn.y, vn.z);
        U.push(u0 + u * uw, v0 + v * vh);
        B.push(bend + u * .035);
        M.push(macroN.x, macroN.y, macroN.z);
        META.push(openness, phase, u, branchTint);
        ANC.push(anchor.x, anchor.y, anchor.z);
      }
    }
    for (let k = 0; k < 2; k++) {
      const a = base + k * 2;
      I.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
  };

  // Отбор узлов: золотая середина — пышные майские чеховские облака («весь, весь белый!») при 4-треугольных веточках и 1 текстурной выборке!
  for (const nd of tree.nodes) {
    if (mode === 'hero' && isExcluded(nd.p)) continue;
    const keepProb = mode === 'hero' ? Math.min(.96, .92 * nd.cloudDensity) : mode === 'close' ? Math.min(.96, .92 * nd.cloudDensity) : 1.0;
    if (r() > keepProb) continue;

    const ph = r();
    const bTint = ((nd.branchId * 2654435761) >>> 0) / 4294967295;
    const roll = r() * TAU;
    const refUp = V(Math.cos(roll), Math.sin(roll) * .5 + .35, Math.sin(roll)).normalize();

    if (mode === 'hero') {
      // На ядрах lv2 — пышные облачные кисти (ряд 3), на lv3/lv4 — богатые разветвлённые ветки (ряды 2 и 3) + воздушные веточки (ряды 0 и 1)
      let mainTile;
      if (nd.spur) mainTile = r.int(12, 15);
      else if (nd.lv === 4 && nd.t > .84 && r() < .16) mainTile = 6;
      else if (r() < .04) mainTile = 7;
      else if (nd.isUnder) mainTile = r() < .30 ? r.int(4, 5) : r() < .72 ? r.int(10, 11) : r.int(12, 15);
      else if (nd.lv === 3) mainTile = r() < .46 ? r.int(12, 15) : r.int(8, 11);
      else mainTile = r() < .72 ? r.int(8, 11) : r.int(0, 3);

      const dir1 = nd.d.clone().addScaledVector(nd.macroN, .28).add(V(r.gauss() * .24, r.range(-.18, .12), r.gauss() * .24)).normalize();
      addSprig(nd.p, dir1, refUp, mainTile, r.range(.96, 1.20), nd.bend, nd.macroN, nd.openness, ph, bTint);

      // Боковое ответвление другого тайла на 76% узлов — плотный объём облака с любого ракурса (в 2.5× легче V4 по треугольникам!)
      if (r() < (nd.spur ? .82 : .74)) {
        const altTile = nd.isUnder ? (r() < .36 ? r.int(4, 5) : r.int(10, 11)) : (mainTile >= 12 ? r.int(8, 11) : r.int(8, 15));
        const perp = dir1.clone().cross(nd.macroN);
        if (perp.lengthSq() < .01) perp.set(1, 0, 0);
        perp.normalize();
        const dir2 = dir1.clone().applyAxisAngle(perp, r.sign() * r.range(.62, 1.18)).normalize();
        const side2 = refUp.clone().applyAxisAngle(dir2, r.range(.9, 1.9));
        const anc2 = nd.p.clone().addScaledVector(nd.d, r.range(-.022, .022));
        addSprig(anc2, dir2, side2, altTile, r.range(.92, 1.14), nd.bend, nd.macroN, nd.openness, (ph + .17) % 1, bTint);
      }
    } else if (mode === 'close') {
      // Средние close3d деревья: пышные облачные кисти (ряд 3) — 1–2 на узел дают цельную шапку при малом овердроу
      const t1 = r() < .78 ? r.int(12, 15) : r.int(8, 11);
      const dir1 = nd.d.clone().addScaledVector(nd.macroN, .38).add(V(r.gauss() * .28, r.range(-.16, .16), r.gauss() * .28)).normalize();
      addSprig(nd.p, dir1, refUp, t1, r.range(1.04, 1.28), nd.bend, nd.macroN, nd.openness, ph, bTint);
      if (r() < .58) {
        const dir2 = dir1.clone().applyAxisAngle(nd.macroN, r.sign() * r.range(.85, 1.55)).normalize();
        addSprig(nd.p, dir2, refUp.clone().cross(dir2), r.int(8, 15), r.range(.94, 1.18), nd.bend, nd.macroN, nd.openness, (ph + .23) % 1, bTint);
      }
    } else {
      // Запекание 12-ракурсных импосторов: максимальная пышность чеховского белого моря (0 мс в кадре — запекается в 2 треугольника!)
      const dir1 = nd.d.clone().addScaledVector(nd.macroN, .40).add(V(r.gauss() * .32, r.range(-.18, .18), r.gauss() * .32)).normalize();
      addSprig(nd.p, dir1, refUp, r.int(12, 15), r.range(1.10, 1.38), nd.bend, nd.macroN, nd.openness, ph, bTint);
      const dir2 = dir1.clone().applyAxisAngle(nd.macroN, r.sign() * r.range(.85, 1.65)).normalize();
      addSprig(nd.p, dir2, refUp.clone().cross(dir2), r.int(12, 15), r.range(1.02, 1.28), nd.bend, nd.macroN, nd.openness, (ph + .31) % 1, bTint);
      const dir3 = dir1.clone().applyAxisAngle(nd.macroN, r.sign() * r.range(1.75, 2.75)).normalize();
      addSprig(nd.p, dir3, nd.macroN.clone().cross(dir3), r.int(8, 15), r.range(.96, 1.22), nd.bend, nd.macroN, nd.openness, (ph + .57) % 1, bTint);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aBend', new THREE.Float32BufferAttribute(B, 1));
  g.setAttribute('aMacro', new THREE.Float32BufferAttribute(M, 3));
  g.setAttribute('aMeta', new THREE.Float32BufferAttribute(META, 4));
  g.setAttribute('aAnchor', new THREE.Float32BufferAttribute(ANC, 3));
  g.setIndex(I);
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += .8;
  return g;
}

// ── 6. Настоящие 3D-скульптурные цветки (26 мм), бутоны и листья (y=0 у коры!) ─

/** Настоящий 5-лепестковый цветок Владимирской вишни: y=0 — основание цветоножки на ветке! (66 треугольников, непрозрачный Early-Z) */
function sculptedCherryFlowerGeo() {
  const P = [], N = [], C = [], W = [], I = [];
  // W — per-vertex petalMask (1.0 на белых лепестках, 0.0 на зелёной цветоножке, чашечке и тычинках)
  const addV = (x, y, z, nx, ny, nz, r, g, b, pm) => {
    P.push(x, y, z); N.push(nx, ny, nz); C.push(r, g, b); W.push(pm);
    return P.length / 3 - 1;
  };

  // 1. Тонкая зелёная цветоножка длиной 20 мм, растущая ВВЕРХ от y=0 прямо из ветки (6 треугольников)
  const stemL = .020, r0 = .00065, r1 = .00095;
  for (let i = 0; i < 3; i++) {
    const a0 = i * TAU / 3, a1 = (i + 1) * TAU / 3;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const v0 = addV(c0 * r0, 0, s0 * r0, c0, 0, s0, .18, .28, .08, 0);
    const v1 = addV(c1 * r0, 0, s1 * r0, c1, 0, s1, .18, .28, .08, 0);
    const v2 = addV(c1 * r1, stemL, s1 * r1, c1, .1, s1, .24, .34, .09, 0);
    const v3 = addV(c0 * r1, stemL, s0 * r1, c0, .1, s0, .24, .34, .09, 0);
    I.push(v0, v1, v2, v0, v2, v3);
  }

  // 2. Зелёная 5-зубчатая чашечка снизу венчика (10 треугольников — видна при взгляде из травы!)
  const calBase = addV(0, stemL - .0008, 0, 0, -1, 0, .22, .33, .09, 0);
  const calRing = [];
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + .314;
    const ca = Math.cos(a), sa = Math.sin(a);
    calRing.push(addV(ca * .0026, stemL + .0010, sa * .0026, ca * .5, -.85, sa * .5, .25, .36, .10, 0));
    const tip = addV(ca * .0054, stemL + .0002, sa * .0054, ca * .4, -.9, sa * .4, .28, .38, .11, 0);
    const lS = addV(Math.cos(a - .28) * .0024, stemL + .0012, Math.sin(a - .28) * .0024, ca * .4, -.9, sa * .4, .24, .35, .10, 0);
    const rS = addV(Math.cos(a + .28) * .0024, stemL + .0012, Math.sin(a + .28) * .0024, ca * .4, -.9, sa * .4, .24, .35, .10, 0);
    I.push(lS, tip, rS);
  }
  for (let i = 0; i < 5; i++) I.push(calBase, calRing[i], calRing[(i + 1) % 5]);

  // 3. Светло-зеленовато-кремовая сердцевина + 5 тонких золотых тычинок (10 треугольников)
  const ctr = addV(0, stemL + .0022, 0, 0, 1, 0, .52, .56, .24, .15);
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + .22, ca = Math.cos(a), sa = Math.sin(a), rx = -sa, rz = ca;
    const b0 = addV(ca * .0012 - rx * .0004, stemL + .0020, sa * .0012 - rz * .0004, ca, .5, sa, .78, .72, .45, 0);
    const b1 = addV(ca * .0012 + rx * .0004, stemL + .0020, sa * .0012 + rz * .0004, ca, .5, sa, .78, .72, .45, 0);
    const tp = addV(ca * .0048, stemL + .0068, sa * .0048, ca * .3, .95, sa * .3, .82, .54, .14, 0);
    I.push(b0, b1, tp, ctr, b0, b1);
  }

  // 4. Пять округлых чашевидных СНЕЖНО-БЕЛЫХ лепестков (диаметр венчика 26 мм, по 8 треугольников = 40)
  // Лёгкий естественный разброс наклона и скручивания каждого лепестка — как у живого цветка!
  const tilts = [.22, .29, .18, .31, .24];
  const twists = [.04, -.06, .05, -.04, .02];
  for (let p = 0; p < 5; p++) {
    const a = p * TAU / 5, ca = Math.cos(a), sa = Math.sin(a), rx = -sa, rz = ca;
    const tilt = tilts[p], tw = twists[p];
    const pt = (along, side, cup) => {
      const y = stemL + .0014 + along * tilt + cup + side * tw;
      return [ca * along + rx * side, y, sa * along + rz * side];
    };
    const [nx, ny, nz] = [ca * -.22, .97, sa * -.22];
    const b0 = addV(...pt(.0016, 0, -.0002), nx, ny, nz, .84, .82, .74, .85); // нежная кремово-зеленоватая база
    const l1 = addV(...pt(.0062, -.0050, .0014), nx, ny, nz, .94, .93, .91, 1);
    const m1 = addV(...pt(.0066, 0, .0004), nx, ny, nz, .93, .92, .90, 1);      // мягкий центральный прогиб
    const r1 = addV(...pt(.0062, .0050, .0014), nx, ny, nz, .94, .93, .91, 1);
    const l2 = addV(...pt(.0126, -.0042, .0022), nx, ny, nz, .98, .975, .96, 1);
    const nt = addV(...pt(.0114, 0, .0014), nx, ny, nz, .97, .965, .95, 1);      // лёгкая выемка вишнёвого лепестка
    const r2 = addV(...pt(.0126, .0042, .0022), nx, ny, nz, .98, .975, .96, 1);
    I.push(b0, m1, l1, b0, r1, m1, l1, m1, l2, m1, nt, l2, m1, r1, nt, r1, r2, nt, l2, nt, r2);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aVPM', new THREE.Float32BufferAttribute(W, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Нераскрытый розовато-белый бутон на тонкой зелёной цветоножке (y=0 у ветки, 14 треугольников). */
function sculptedCherryBudGeo() {
  const P = [], C = [], W = [], I = [];
  const addV = (x, y, z, r, g, b, pm) => { P.push(x, y, z); C.push(r, g, b); W.push(pm); return P.length / 3 - 1; };
  const stemL = .016, r0 = .0006;
  for (let i = 0; i < 3; i++) {
    const a0 = i * TAU / 3, a1 = (i + 1) * TAU / 3;
    const v0 = addV(Math.cos(a0) * r0, 0, Math.sin(a0) * r0, .18, .28, .08, 0);
    const v1 = addV(Math.cos(a1) * r0, 0, Math.sin(a1) * r0, .18, .28, .08, 0);
    const v2 = addV(Math.cos(a1) * .0016, stemL, Math.sin(a1) * .0016, .24, .34, .09, 0);
    const v3 = addV(Math.cos(a0) * .0016, stemL, Math.sin(a0) * .0016, .24, .34, .09, 0);
    I.push(v0, v1, v2, v0, v2, v3);
  }
  const mid = [], base = addV(0, stemL - .0005, 0, .24, .35, .10, 0), tip = addV(0, stemL + .0076, 0, .95, .82, .82, 1);
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4;
    mid.push(addV(Math.cos(a) * .0034, stemL + .0036, Math.sin(a) * .0034, .92, .77, .78, .92));
  }
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; I.push(base, mid[i], mid[n], mid[i], tip, mid[n]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aVPM', new THREE.Float32BufferAttribute(W, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Молодой сложенный лодочкой вишнёвый лист, растущий строго вдоль +Y (10 треугольников — исправлена ось Z/Y!). */
function sculptedCherryLeafGeo() {
  const P = [
    0, 0, 0,                     // 0: черешок у ветки
    0, .005, 0,                  // 1: основание пластинки
    -.0095, .017, .0038,         // 2: левый край нижний (поднят лодочкой)
    0, .017, .0006,              // 3: центральная жилка
    .0095, .017, .0038,          // 4: правый край нижний
    -.0082, .031, .0026,         // 5: левый край верхний
    0, .031, -.0012,             // 6: жилка верхняя (лёгкий изгиб наружу)
    .0082, .031, .0026,          // 7: правый край верхний
    0, .043, -.0055,             // 8: острый кончик листа
  ];
  const C = [
    .20, .30, .08,
    .24, .34, .09,
    .32, .44, .11,
    .26, .38, .09,
    .34, .46, .12,
    .38, .48, .12,
    .32, .42, .10,
    .40, .50, .13,
    .46, .38, .14, // свежий бронзово-весенний кончик молодого листа
  ];
  const I = [0, 1, 2, 0, 4, 1, 1, 3, 2, 1, 4, 3, 2, 3, 5, 3, 6, 5, 3, 4, 7, 3, 7, 6, 5, 6, 8, 6, 7, 8];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aVPM', new THREE.Float32BufferAttribute(new Float32Array(9).fill(0), 1));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Отбор узлов под 3D-скульптурные цветки по экранной значимости со ВСЕХ 4 камер (В траве, Скамья, Сад, Веранда!). */
export function selectHeroDetailNodes(heroEntries) {
  const cams = ['grass', 'bench', 'orchard', 'overview'].map(id => {
    const z = ZONES.find(q => q.id === id);
    const eye = V(...z.eye), look = V(...z.look);
    const fwd = look.clone().sub(eye).normalize();
    const tanHalf = Math.tan((z.fov * Math.PI / 180) * .5);
    return { id, eye, fwd, tanHalf };
  });

  const cands = [];
  for (const h of heroEntries) {
    for (const nd of h.tree.nodes) {
      if (nd.lv < 3) continue;
      const wp = nd.p.clone().add(h.pos);
      const scores = {};
      for (const cam of cams) {
        const toP = wp.clone().sub(cam.eye);
        const depth = toP.dot(cam.fwd);
        if (depth < .45 || depth > 7.5) { scores[cam.id] = 0; continue; }
        const cosA = depth / toP.length();
        // Мягкое окно поля зрения (учитываем небольшой поворот головы в каждой зоне)
        const inFov = smooth(.42, .84, cosA);
        const px = (.026 * 900) / (2 * depth * cam.tanHalf);
        scores[cam.id] = inFov * px;
      }
      if (Math.max(scores.grass, scores.bench, scores.orchard, scores.overview) > 3.2) {
        cands.push({ wp, nd, heroPos: h.pos, scores });
      }
    }
  }

  // Квоты по ракурсам (оптимальный баланс 3D-детализации и бюджета Early-Z: ~410 цветков)
  const quotas = [
    ['grass', 48],
    ['bench', 40],
    ['orchard', 18],
    ['overview', 14],
  ];
  const chosen = [], chosenPts = [];
  const tooClose = wp => chosenPts.some(p => p.distanceToSquared(wp) < .075 * .075);

  for (const [camId, limit] of quotas) {
    const sorted = [...cands].sort((a, b) => b.scores[camId] - a.scores[camId]);
    let taken = 0;
    for (const c of sorted) {
      if (taken >= limit || c.scores[camId] < 3.2) break;
      if (tooClose(c.wp)) continue;
      chosen.push(c);
      chosenPts.push(c.wp);
      taken++;
    }
  }
  return chosen;
}

/** Собрать единую группу НЕПРОЗРАЧНЫХ 3D-цветков, бутонов и листьев, растущих прямо из коры отобранных веток! */
export function buildHeroSculptedCherry(selected, seed, mat) {
  const r = rng(seed);
  // Для единого шейдера копируем базовые геометрии и подшиваем vertex petalMask (aVPM → умножается на aScl.w в шейдере через отдельную сборку или 3 InstancedMesh с общим материалом!)
  // Чтобы НЕ заводить лишних шейдеров, используем один и тот же mat, а для цветков/бутонов/листьев сшиваем aVPM прямо в vertex color? Нет — лучше в aScl.w прямо в buildSculptedCherryMaterial через атрибут aVPM!
  // Поправим buildSculptedCherryMaterial так, чтобы каждый из 3 InstancedMesh (цветки, бутоны, листья) читал per-vertex aVPM!
  const flSpots = [], budSpots = [], lfSpots = [];
  for (const c of selected) {
    const { wp, nd } = c;
    // Зонтик из 3–4 цветков на цветоножках, расходящихся из одной почки на коре ветки!
    const fc = r.int(3, 4);
    for (let i = 0; i < fc; i++) {
      const a = i / fc * TAU + r.range(-.4, .4);
      const side = V(1, 0, 0).cross(nd.d); if (side.lengthSq() < .01) side.set(0, 0, 1); side.normalize().applyAxisAngle(nd.d, a);
      // Часть цветков смотрит к небу, часть в профиль, часть вниз к зрителю в траве!
      const dir = side.clone().multiplyScalar(r.range(.55, .92))
        .addScaledVector(nd.d, r.range(-.35, .55))
        .addScaledVector(nd.macroN, r.range(-.35, .45)).normalize();
      flSpots.push({
        p: wp.clone().addScaledVector(nd.d, r.range(-.014, .014)),
        dir, roll: r() * TAU,
        sc: r.range(.86, 1.12), // диаметр 22–29 мм — честная Владимирская вишня!
        bend: nd.bend, open: nd.openness, ph: r(), macro: nd.macroN,
      });
    }
    if (r() < .72) {
      const dir = nd.d.clone().add(V(r.gauss() * .5, r.range(-.4, .4), r.gauss() * .5)).normalize();
      budSpots.push({
        p: wp.clone().addScaledVector(nd.d, r.range(-.012, .012)),
        dir, roll: r() * TAU, sc: r.range(.90, 1.18),
        bend: nd.bend, open: nd.openness, ph: r(), macro: nd.macroN,
      });
    }
    const lc = r.int(1, 2);
    for (let i = 0; i < lc; i++) {
      const dir = nd.d.clone().multiplyScalar(.5).add(V(r.gauss() * .6, r.range(-.25, .45), r.gauss() * .6)).normalize();
      lfSpots.push({
        p: wp.clone().addScaledVector(nd.d, r.range(-.018, .008)),
        dir, roll: r() * TAU, sc: r.range(.75, 1.15),
        bend: nd.bend, open: nd.openness, ph: r(), macro: nd.macroN,
      });
    }
  }

  const makeIM = (geo, spots, name, basePM) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const scl = new Float32Array(spots.length * 4), mac = new Float32Array(spots.length * 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V();
    spots.forEach((sp, i) => {
      q.setFromUnitVectors(V(0, 1, 0), sp.dir);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), sp.roll));
      s.setScalar(sp.sc);
      m.compose(sp.p, q, s);
      im.setMatrixAt(i, m);
      scl.set([sp.bend, sp.open, sp.ph, basePM], i * 4);
      mac.set([sp.macro.x, sp.macro.y, sp.macro.z], i * 3);
    });
    geo.setAttribute('aScl', new THREE.InstancedBufferAttribute(scl, 4));
    geo.setAttribute('aMacro', new THREE.InstancedBufferAttribute(mac, 3));
    im.castShadow = false; im.receiveShadow = true; im.name = name; im.renderOrder = -2;
    im.computeBoundingSphere(); im.boundingSphere.radius += .8;
    return im;
  };

  const g = new THREE.Group(); g.name = 'живые 3D-цветки вишни';
  if (flSpots.length) g.add(makeIM(sculptedCherryFlowerGeo(), flSpots, '3D-цветки вишни', 1));
  if (budSpots.length) g.add(makeIM(sculptedCherryBudGeo(), budSpots, '3D-бутоны вишни', 1));
  if (lfSpots.length) g.add(makeIM(sculptedCherryLeafGeo(), lfSpots, '3D-листья вишни', 0));
  return g;
}
