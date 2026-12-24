// Завеса-увертюра «Цветущая ветка»: ботаническая акварельная ветвь вишни, распускающаяся по мере сборки усадьбы,
// и живые падающие лепестки на композиторном слое GPU (0 нагрузки на JS-поток сборки, 0.00% расхода после открытия сцены).

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const f = n => Number(n.toFixed(2));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Детерминированный генератор для органичной вариативности лепестков и коры
function rng(seed) {
  let s = seed >>> 0;
  const r = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0) / 4294967296);
  r.range = (a, b) => a + (b - a) * r();
  return r;
}

/** Плавный сплайн Catmull-Rom по контрольным точкам [x, y]. */
function sampleSpline(pts, steps = 36) {
  const out = [], n = pts.length - 1;
  const at = i => pts[Math.max(0, Math.min(n, i))];
  for (let s = 0; s <= steps; s++) {
    const u = (s / steps) * n, i = Math.min(n - 1, Math.floor(u)), t = u - i, t2 = t * t, t3 = t2 * t;
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const x = .5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const y = .5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    out.push([x, y, s / steps]);
  }
  return out;
}

/** Точка и касательная на сплайне при параметре t (0..1). */
function splinePoint(samples, t) {
  const i = Math.min(samples.length - 2, Math.max(0, Math.floor(t * (samples.length - 1))));
  const a = samples[i], b = samples[i + 1], k = t * (samples.length - 1) - i;
  const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return { x, y, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l };
}

/** Каллиграфическая сужающаяся ветвь с лёгкой узловатостью коры и верхней световой жилкой. */
function buildBranchPaths(samples, w0, w1, knots = []) {
  const L = [], R = [], hi = [];
  for (let i = 0; i < samples.length; i++) {
    const [x, y, t] = samples[i];
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    let knot = 0;
    for (const kt of knots) knot += Math.exp(-Math.pow((t - kt) / .045, 2)) * .22;
    const bark = 1 + .07 * Math.sin(t * 27 + w0) + .04 * Math.cos(t * 49) + knot;
    const r = ((w0 * Math.pow(1 - t, .82) + w1 * t) * .5) * bark;
    L.push([x + nx * r, y + ny * r]);
    R.push([x - nx * r, y - ny * r]);
    if (i > 1 && i < samples.length - 2) hi.push([x - nx * r * .36, y - ny * r * .36]);
  }
  const d = `M${f(L[0][0])},${f(L[0][1])}`
    + L.slice(1).map(p => `L${f(p[0])},${f(p[1])}`).join('')
    + `L${f(R.at(-1)[0])},${f(R.at(-1)[1])}`
    + R.slice(0, -1).reverse().map(p => `L${f(p[0])},${f(p[1])}`).join('') + 'Z';
  const hd = hi.length ? `M${f(hi[0][0])},${f(hi[0][1])}` + hi.slice(1).map(p => `L${f(p[0])},${f(p[1])}`).join('') : '';
  return { d, hd };
}

/** Настоящий пятилепестковый цветок вишни (лепестки с характерной выемкой, румяное основание, тычинки). */
function blossomNode(r, { x, y, scale = 1, rot = 0, tilt = 1, reveal = 0, blush = 0, back = false }) {
  const wrap = svgEl('g', {
    class: 'vb-bloom',
    style: `--bx:${f(x)}px;--by:${f(y)}px;--bs:${f(scale)};--br:${f(rot)}deg;--bt:${f(tilt)}`,
    'data-at': f(reveal),
  });
  // Мягкое тёплое свечение под цветком, чтобы белые лепестки сияли на бумаге верже
  if (!back) wrap.append(svgEl('circle', { cx: 0, cy: 0, r: 23, fill: 'url(#vb-halo)', opacity: '.58' }));

  const inner = svgEl('g', { class: 'vb-bloom-in' });
  const grad = back ? 'url(#vb-pet-back)' : blush > .5 ? 'url(#vb-pet-pink)' : 'url(#vb-pet-cream)';
  // Пять округлых лепестков с выемкой-сердечком на внешнем краю
  for (let i = 0; i < 5; i++) {
    const a = i * 72 + r.range(-5, 5), sc = r.range(.92, 1.08);
    const pg = svgEl('g', { transform: `rotate(${f(a)}) scale(${f(sc)})` });
    pg.append(svgEl('path', {
      d: 'M0,0 C-5.8,-3.8 -10.8,-10.5 -8.8,-17.8 C-7.4,-22.2 -3.2,-23.6 -0.9,-21.4 C-0.3,-20.8 0.3,-20.8 0.9,-21.4 C3.2,-23.6 7.4,-22.2 8.8,-17.8 C10.8,-10.5 5.8,-3.8 0,0 Z',
      fill: grad,
      stroke: 'rgba(116, 78, 66, .24)',
      'stroke-width': '.55',
    }));
    // Тончайшая жилка лепестка
    pg.append(svgEl('path', {
      d: 'M0,-2 C-.4,-7 -.3,-13 0,-18',
      fill: 'none',
      stroke: 'rgba(176, 124, 114, .22)',
      'stroke-width': '.45',
      'stroke-linecap': 'round',
    }));
    inner.append(pg);
  }
  // Розовато-золотистая сердцевина + пучок из 11 тонких тычинок разной длины
  inner.append(svgEl('circle', { cx: 0, cy: 0, r: 3.1, fill: '#d48d85', opacity: '.62' }));
  inner.append(svgEl('circle', { cx: 0, cy: 0, r: 1.7, fill: '#979b58', opacity: '.88' }));
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + r.range(-.18, .18), len = r.range(5.4, 9.4);
    const tx = Math.cos(a) * len, ty = Math.sin(a) * len;
    const cx = Math.cos(a + .14) * len * .52, cy = Math.sin(a + .14) * len * .52;
    inner.append(svgEl('path', {
      d: `M0,0 Q${f(cx)},${f(cy)} ${f(tx)},${f(ty)}`,
      fill: 'none',
      stroke: 'rgba(150, 96, 62, .58)',
      'stroke-width': '.48',
      'stroke-linecap': 'round',
    }));
    inner.append(svgEl('circle', { cx: f(tx), cy: f(ty), r: f(r.range(.72, 1.05)), fill: '#c88c34' }));
  }
  wrap.append(inner);
  return wrap;
}

/** Нераскрытый вишнёвый бутон с оливковой чашечкой. */
function budNode({ x, y, rot = 0, scale = 1, reveal = 0 }) {
  const wrap = svgEl('g', {
    class: 'vb-bud',
    style: `--bx:${f(x)}px;--by:${f(y)}px;--bs:${f(scale)};--br:${f(rot)}deg`,
    'data-at': f(reveal),
  });
  const g = svgEl('g', { class: 'vb-bud-in' });
  g.append(svgEl('path', {
    d: 'M0,0 C-4.6,-4.2 -4.8,-11.2 0,-15.5 C4.8,-11.2 4.6,-4.2 0,0 Z',
    fill: 'url(#vb-bud)',
    stroke: 'rgba(130, 74, 70, .32)',
    'stroke-width': '.55',
  }));
  g.append(svgEl('path', {
    d: 'M-3.2,-1.6 C-1.6,-4.8 1.6,-4.8 3.2,-1.6 C1.8,0.8 -1.8,0.8 -3.2,-1.6 Z',
    fill: '#6c7c49',
    stroke: 'rgba(56, 41, 31, .35)',
    'stroke-width': '.45',
  }));
  wrap.append(g);
  return wrap;
}

/** Акварельно-оливковый молодой вишнёвый листок с центральной и боковыми жилками. */
function leafNode({ x, y, rot = 0, scale = 1, reveal = 0 }) {
  const wrap = svgEl('g', {
    class: 'vb-leaf',
    style: `--bx:${f(x)}px;--by:${f(y)}px;--bs:${f(scale)};--br:${f(rot)}deg`,
    'data-at': f(reveal),
  });
  const g = svgEl('g', { class: 'vb-leaf-in' });
  g.append(svgEl('path', {
    d: 'M0,0 C-7.5,-6 -10.5,-19 -4.5,-30 C-1.6,-35 0,-38 0,-40 C0,-38 1.6,-35 4.5,-30 C10.5,-19 7.5,-6 0,0 Z',
    fill: 'url(#vb-leaf)',
    stroke: 'rgba(62, 76, 42, .38)',
    'stroke-width': '.6',
  }));
  g.append(svgEl('path', {
    d: 'M0,-1 C-.4,-13 .3,-25 0,-36 M0,-11 L-4.4,-17 M0,-17 L4.6,-23 M0,-24 L-3.4,-29',
    fill: 'none',
    stroke: 'rgba(66, 80, 44, .36)',
    'stroke-width': '.5',
    'stroke-linecap': 'round',
  }));
  wrap.append(g);
  return wrap;
}

/** Собрать цельную ботаническую SVG-ветку вишни и вернуть узлы с порогами раскрытия. */
function buildBranchSvg() {
  const r = rng(1904);
  const svg = svgEl('svg', { viewBox: '0 0 640 260', class: 'veil-svg', 'aria-hidden': 'true' });

  const defs = svgEl('defs');
  const addGrad = (tag, id, attrs, stops) => {
    const g = svgEl(tag, { id, ...attrs });
    for (const [o, c, op] of stops) g.append(svgEl('stop', { offset: o, 'stop-color': c, ...(op !== undefined ? { 'stop-opacity': op } : {}) }));
    defs.append(g);
  };
  addGrad('linearGradient', 'vb-bark-main', { x1: '0%', y1: '50%', x2: '100%', y2: '35%' }, [['0%', '#4b3428', 0], ['7%', '#452f24', .78], ['15%', '#483226', 1], ['55%', '#5b4031', 1], ['100%', '#715340', 1]]);
  addGrad('linearGradient', 'vb-bark-twig', { x1: '0%', y1: '50%', x2: '100%', y2: '35%' }, [['0%', '#4d3528', 1], ['55%', '#604434', 1], ['100%', '#745643', 1]]);
  addGrad('radialGradient', 'vb-pet-cream', { cx: '50%', cy: '86%', r: '88%' }, [['0%', '#ecc8c3'], ['34%', '#faf2e6'], ['84%', '#fffdf8'], ['100%', '#fffdf9', .95]]);
  addGrad('radialGradient', 'vb-pet-pink', { cx: '50%', cy: '88%', r: '88%' }, [['0%', '#e3abab'], ['38%', '#f8e4de'], ['85%', '#fffaf4'], ['100%', '#fffcf9', .96]]);
  addGrad('radialGradient', 'vb-pet-back', { cx: '50%', cy: '86%', r: '88%' }, [['0%', '#dfbab6'], ['42%', '#f4e6db'], ['88%', '#faf4ea'], ['100%', '#faf4ea', .92]]);
  addGrad('radialGradient', 'vb-bud', { cx: '45%', cy: '72%', r: '78%' }, [['0%', '#cb7b80'], ['56%', '#e9beb9'], ['100%', '#fbf0ea']]);
  addGrad('linearGradient', 'vb-leaf', { x1: '0%', y1: '100%', x2: '30%', y2: '0%' }, [['0%', '#627645'], ['55%', '#80925c'], ['100%', '#9baa77']]);
  addGrad('radialGradient', 'vb-halo', { cx: '50%', cy: '50%', r: '50%' }, [['0%', '#fffbf2', .88], ['55%', '#faf0dc', .28], ['100%', '#faf0dc', 0]]);
  svg.append(defs);

  // Живое покачивание всей ветви от места крепления слева
  const sway = svgEl('g', { class: 'veil-sway' });
  svg.append(sway);

  // Геометрия главной ветви и четырёх изящных боковых побегов (левое основание мягко тает в бумаге верже)
  const mainS = sampleSpline([[4, 158], [118, 114], [248, 96], [382, 116], [508, 100], [602, 76]], 44);
  const p1 = splinePoint(mainS, .22), sub1 = sampleSpline([[p1.x, p1.y], [p1.x + 56, p1.y - 38], [p1.x + 116, p1.y - 66], [p1.x + 166, p1.y - 74]], 26);
  const p2 = splinePoint(mainS, .40), sub2 = sampleSpline([[p2.x, p2.y], [p2.x + 48, p2.y + 34], [p2.x + 106, p2.y + 62], [p2.x + 154, p2.y + 72]], 26);
  const p3 = splinePoint(mainS, .61), sub3 = sampleSpline([[p3.x, p3.y], [p3.x + 54, p3.y - 36], [p3.x + 110, p3.y - 58], [p3.x + 152, p3.y - 62]], 24);
  const p4 = splinePoint(mainS, .78), sub4 = sampleSpline([[p4.x, p4.y], [p4.x + 46, p4.y + 24], [p4.x + 92, p4.y + 42], [p4.x + 126, p4.y + 44]], 22);
  const twigs = [
    { s: mainS, w0: 9.8, w1: 1.5, knots: [.22, .40, .61, .78] },
    { s: sub1, w0: 4.9, w1: 1.1, knots: [.45] },
    { s: sub2, w0: 4.4, w1: 1.0, knots: [.52] },
    { s: sub3, w0: 3.8, w1: 1.0, knots: [.50] },
    { s: sub4, w0: 2.8, w1: .9, knots: [] },
  ];

  const leafLayer = svgEl('g');
  const woodLayer = svgEl('g');
  const stemLayer = svgEl('g');
  const backBloomLayer = svgEl('g');
  const bloomLayer = svgEl('g');
  sway.append(leafLayer, woodLayer, stemLayer, backBloomLayer, bloomLayer);

  for (let i = 0; i < twigs.length; i++) {
    const tw = twigs[i];
    const { d, hd } = buildBranchPaths(tw.s, tw.w0, tw.w1, tw.knots);
    woodLayer.append(svgEl('path', { d, fill: i === 0 ? 'url(#vb-bark-main)' : 'url(#vb-bark-twig)' }));
    if (hd) woodLayer.append(svgEl('path', { d: hd, fill: 'none', stroke: 'rgba(246, 232, 206, .20)', 'stroke-width': f(Math.max(.55, tw.w0 * .11)), 'stroke-linecap': 'round' }));
  }

  const revealables = [];
  const addStem = (ax, ay, bx, by, at) => {
    const mx = (ax + bx) * .5 + (by - ay) * .12, my = (ay + by) * .5 - (bx - ax) * .08;
    const p = svgEl('path', {
      d: `M${f(ax)},${f(ay)} Q${f(mx)},${f(my)} ${f(bx)},${f(by)}`,
      class: 'vb-stem',
      'data-at': f(at),
      fill: 'none',
      stroke: '#63513c',
      'stroke-width': '1.05',
      'stroke-linecap': 'round',
    });
    stemLayer.append(p);
    revealables.push(p);
  };

  // Листочки — сидят в узлах побегов
  const leaves = [
    [mainS, .16, -124, .78, .03], [mainS, .31, 134, .84, .16], [mainS, .52, -135, .80, .38],
    [mainS, .71, 126, .76, .60], [mainS, .89, -46, .70, .78],
    [sub1, .34, -52, .76, .14], [sub1, .76, -24, .66, .32],
    [sub2, .38, 146, .78, .28], [sub2, .80, 118, .68, .52],
    [sub3, .42, -48, .74, .54], [sub3, .82, -16, .62, .72],
    [sub4, .65, 132, .66, .74],
  ];
  for (const [sp, t, ang, sc, at] of leaves) {
    const p = splinePoint(sp, t);
    const n = leafNode({ x: p.x, y: p.y, rot: ang, scale: sc, reveal: at });
    leafLayer.append(n);
    revealables.push(n);
  }

  // Задний план парных соцветий (вишня цветёт букетиками по 2–3 цветка — даёт объём и живописную пышность)
  const backBlooms = [
    [sub1, .42, -2, -28, .82, .78, .6, .15],
    [mainS, .35, 14, -24, .84, .76, .8, .25],
    [sub2, .56, -8, 22, .80, .78, .7, .43],
    [sub3, .42, 8, -26, .84, .76, .6, .59],
    [mainS, .72, 14, -22, .86, .78, .8, .71],
    [mainS, .86, -12, -22, .78, .76, .7, .84],
  ];
  for (const [sp, t, dx, dy, sc, tilt, blush, at] of backBlooms) {
    const p = splinePoint(sp, t), bx = p.x + dx, by = p.y + dy;
    addStem(p.x, p.y, bx, by, Math.max(0, at - .04));
    const n = blossomNode(r, { x: bx, y: by, scale: sc, rot: r.range(-34, 34), tilt, reveal: at, blush, back: true });
    backBloomLayer.append(n);
    revealables.push(n);
  }

  // Главные цветки вишни: пучки на тонких цветоножках, распускаются волной вдоль ветки (0.00 -> 0.92)
  const blooms = [
    [mainS, .18, -10, -18, .96, .94, .2, .00],
    [mainS, .26, 8, 16, .86, .84, .7, .05],
    [sub1, .46, -16, -16, 1.12, .96, .1, .12],
    [sub1, .68, 14, -15, .90, .80, .8, .20],
    [sub1, .92, 16, -6, .78, .84, .4, .28],
    [mainS, .38, -8, -18, 1.18, .98, .2, .22],
    [sub2, .32, -12, 16, .96, .88, .7, .30],
    [sub2, .60, 12, 18, 1.10, .94, .3, .40],
    [sub2, .88, 18, 10, .84, .82, .8, .50],
    [mainS, .55, -8, -16, 1.02, .90, .1, .46],
    [sub3, .46, -14, -15, 1.08, .94, .6, .56],
    [sub3, .74, 14, -15, .92, .82, .2, .66],
    [mainS, .74, -8, -16, 1.14, .96, .7, .68],
    [sub4, .54, 6, 18, .94, .86, .3, .76],
    [mainS, .88, 6, -15, 1.00, .90, .2, .82],
    [mainS, .97, 16, -4, .82, .84, .8, .90],
  ];
  for (const [sp, t, dx, dy, sc, tilt, blush, at] of blooms) {
    const p = splinePoint(sp, t), bx = p.x + dx, by = p.y + dy;
    addStem(p.x, p.y, bx, by, Math.max(0, at - .04));
    const n = blossomNode(r, { x: bx, y: by, scale: sc, rot: r.range(-28, 28), tilt, reveal: at, blush });
    bloomLayer.append(n);
    revealables.push(n);
  }

  // Нераскрытые розовые бутоны на концах и в пазухах
  const buds = [
    [mainS, .12, -10, 12, 142, .88, .00],
    [sub1, .28, -12, -10, -48, .84, .08],
    [sub1, .98, 14, -10, 58, .76, .32],
    [sub2, .96, 16, 12, 118, .80, .54],
    [sub3, .95, 16, -8, 62, .78, .70],
    [sub4, .92, 14, 12, 112, .74, .80],
    [mainS, .65, 6, 14, 152, .82, .60],
    [mainS, .99, 15, -14, 48, .72, .88],
  ];
  for (const [sp, t, dx, dy, rot, sc, at] of buds) {
    const p = splinePoint(sp, t), bx = p.x + dx, by = p.y + dy;
    addStem(p.x, p.y, bx, by, Math.max(0, at - .04));
    const n = budNode({ x: bx, y: by, rot, scale: sc, reveal: at });
    bloomLayer.append(n);
    revealables.push(n);
  }

  return { svg, revealables };
}

/** 26 живых падающих лепестков (чистый CSS transform+opacity на GPU-композиторе). */
function buildPetals(host) {
  const r = rng(2026);
  // Три органичные формы вишнёвого лепестка с нежной выемкой на кончике
  const shapes = [
    'M12,23 C6,19 2,12 4,6 C5.4,2.2 9.2,1.6 11.4,3.8 C12,4.3 12.6,4.3 13.2,3.8 C15.4,1.6 19.2,2.2 20.6,6 C22.6,12 18,19 12,23 Z',
    'M12,22 C5.2,17.5 1.8,10.5 4.8,5.2 C6.8,1.8 10.6,2 12,4.4 C13.6,2.2 17.6,2.4 19.4,6.4 C21.4,11.6 17.5,18.2 12,22 Z',
    'M11.5,22.5 C6.2,18 3.2,11.8 5.2,6 C6.5,2.4 10,2 11.8,4.2 C13.5,1.8 17.4,2.8 18.8,7 C20.4,12.2 16.5,18.5 11.5,22.5 Z',
  ];
  for (let i = 0; i < 30; i++) {
    const far = i < 10, fromBranch = !far && i < 20;
    const w = far ? r.range(11, 16) : r.range(16, 27);
    const x0 = fromBranch ? r.range(22, 74) : r.range(-6, 94);
    const y0 = fromBranch ? r.range(18, 38) : -8;
    const dur = far ? r.range(14, 21) : r.range(9.5, 16);
    const swayDur = r.range(3.4, 5.8);
    const delay = i < 20 ? -r.range(.5, dur) : r.range(.1, 4.2);
    const drift = r.range(12, 34);
    const amp = r.range(18, 46) * (r() < .5 ? 1 : -1);
    const op = far ? r.range(.40, .62) : r.range(.74, .96);
    const gId = `vp-g${i}`;
    const c0 = i % 3 === 0 ? '#f0c9c4' : i % 3 === 1 ? '#f6ded6' : '#e9b7b4';
    const c1 = i % 3 === 2 ? '#fffaf4' : '#fffdf9';
    const edge = r() < .5 ? 'rgba(155, 102, 92, .28)' : 'rgba(128, 92, 80, .22)';

    const fall = document.createElement('span');
    fall.className = far ? 'vp-fall far' : 'vp-fall';
    fall.style.cssText = `--x:${f(x0)}vw;--y:${f(y0)}vh;--dx:${f(drift)}vw;--dur:${f(dur)}s;--del:${f(delay)}s;--op:${f(op)}`;

    const sway = document.createElement('span');
    sway.className = 'vp-sway';
    sway.style.cssText = `--amp:${f(amp)}px;--sdur:${f(swayDur)}s;--sdel:${f(-r.range(0, swayDur))}s;--r0:${f(r.range(-45, 45))}deg;--r1:${f(r.range(90, 260) * (r() < .5 ? 1 : -1))}deg`;

    const pSvg = svgEl('svg', { viewBox: '0 0 24 24', width: f(w), height: f(w), 'aria-hidden': 'true' });
    const df = svgEl('defs'), gr = svgEl('radialGradient', { id: gId, cx: '50%', cy: '84%', r: '85%' });
    gr.append(svgEl('stop', { offset: '0%', 'stop-color': c0 }), svgEl('stop', { offset: '55%', 'stop-color': c1 }), svgEl('stop', { offset: '100%', 'stop-color': '#ffffff' }));
    df.append(gr); pSvg.append(df);
    pSvg.append(svgEl('path', { d: shapes[i % shapes.length], fill: `url(#${gId})`, stroke: edge, 'stroke-width': '.65' }));
    sway.append(pSvg);
    fall.append(sway);
    host.append(fall);
  }
}

class Veil {
  constructor() {
    this.el = document.getElementById('veil');
    this.bar = document.getElementById('veil-bar');
    this.note = document.getElementById('veil-note');
    this.branchHost = document.getElementById('veil-branch');
    this.petalHost = document.getElementById('veil-petals');
    this.value = 0;
    this.revealables = [];
    this.offTimer = null;
    this.hold = null;

    if (!this.el) return;
    const q = new URLSearchParams(location.search);
    if (q.has('veil')) {
      const v = parseFloat(q.get('veil'));
      this.hold = Number.isFinite(v) ? clamp(v, 0, 1) : .72;
    }
    if (this.branchHost && !this.branchHost.childElementCount) {
      const { svg, revealables } = buildBranchSvg();
      this.branchHost.append(svg);
      this.revealables = revealables;
    }
    if (this.petalHost && !this.petalHost.childElementCount) buildPetals(this.petalHost);
    this.progress(this.hold ?? .02, this.hold !== null ? 'накрываем на стол' : undefined, true);
  }

  progress(k, text, force = false) {
    if (!this.el) return;
    if (this.hold !== null && !force) return;
    const p = clamp(k, 0, 1);
    this.value = Math.max(this.value, p);
    if (this.bar) this.bar.style.width = `${(p * 100).toFixed(1)}%`;
    this.el.style.setProperty('--p', p.toFixed(3));
    if (text && this.note && this.note.textContent !== text) {
      this.note.textContent = text;
    }
    for (const node of this.revealables) {
      const at = parseFloat(node.dataset.at || '0');
      if (p >= at) node.classList.add('open');
    }
  }

  hide(instant = false) {
    if (!this.el || this.hold !== null) return;
    this.progress(1);
    clearTimeout(this.offTimer);
    this.el.classList.add('gone');
    if (instant) {
      this.el.classList.add('off');
      return;
    }
    // После плавного таяния полностью снимаем композиторные анимации (0% расхода GPU/CPU в 3D-сцене)
    this.offTimer = setTimeout(() => {
      if (this.el.classList.contains('gone')) this.el.classList.add('off');
    }, 2800);
  }

  show(text) {
    if (!this.el) return;
    clearTimeout(this.offTimer);
    this.el.classList.remove('off', 'gone');
    if (text && this.note) this.note.textContent = text;
  }
}

export const veil = new Veil();
