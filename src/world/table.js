// Летний стол: тяжёлая льняная скатерть, фарфор, стекло, вишня, варенье, книга, пионы.
// Координаты — от середины стола; +z к дому, −z к саду.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, tube, sheet, mesh, smooth, clamp, lerp, damp, tint, TAU } from '../core/util.js';
import { TABLE as T, SAMOVAR } from './layout.js';
import { std, phys, enliven, shadowTwin, G } from '../render/shading.js';
import { M, satinSilver, specAA } from './materials.js';
import { ASSETS } from './assets.js';
import { canvas, tex, laceEdge, damaskCloth, applyRep, bookPage, letterPage, lemon } from './textures.js';
import { petalTex } from './flora-textures.js';
import { cards, cardMaterial } from './trees.js';
import { Steam } from './steam.js';
import { TAP } from './samovar.js';

const W = T.w / 2, D = T.d / 2, HANG = .29, LACE = .092, r = rng(1904);

// ── Скатерть ────────────────────────────────────────────────────────────────
const foldAt = p => .5 + .5 * Math.sin(p * 17.3 + 1.6 * Math.sin(p * 5.1) + .8) * (.65 + .35 * Math.sin(p * 7.7 + 2));
/** Точка ткани: (s, t) — метры от центра по полотну. Возвращает [точка, доля свеса, направление наружу]. */
export function drape(s, t) {
  const a = Math.max(0, Math.abs(s) - W), b = Math.max(0, Math.abs(t) - D), sx = Math.sign(s) || 1, sz = Math.sign(t) || 1;
  if (!a && !b) {
    // Едва заметные живые заломы 1–1.2 мм по свободному полотну, затухающие к краям и центру посуды
    const edge = smooth(0, .18, W - Math.abs(s)) * smooth(0, .14, D - Math.abs(t));
    const crease = (.0007 * Math.sin(s * 7.4 + t * 2.2) + .00045 * Math.cos(t * 11.2 - s * 3.1)) * edge;
    return [V(s, crease, t), 0, V()];
  }
  const ex = sx * Math.min(Math.abs(s), W), ez = sz * Math.min(Math.abs(t), D), d = Math.hypot(a, b), th = Math.atan2(b, a), k = d / HANG; let f, px;
  const side = sz > 0 ? s : -s, end = sx > 0 ? -t + 3 : t + 7; // координата вдоль края
  if (!b) f = foldAt(end); else if (!a) f = foldAt(side); else { const q = th / (Math.PI / 2), corner = .5 - .5 * Math.cos(q * TAU * 1.5 + .3); f = lerp(lerp(foldAt(sx > 0 ? -sz * D + 3 : sz * D + 7), corner * 1.5, Math.min(1, q * 4)), foldAt(sz > 0 ? sx * W : -sx * W), smooth(.75, 1, q)); }
  const round = Math.min(1, d / .025), out = .006 + .013 * Math.sqrt(1 - (1 - round) ** 2) + k * (.012 + .050 * f * Math.min(1.3, k)), dir = V(sx * Math.cos(th), 0, sz * Math.sin(th));
  px = (foldAt((b ? side : end) + .4) - .5) * .02 * k; return [V(ex + dir.x * out + (b && !a ? px : 0), -d + .010 * (1 - Math.exp(-d * 90)), ez + dir.z * out + (a && !b ? px : 0)), Math.min(1.4, k), dir];
}
function clothGeometry() {
  const axis = (half, inner, n) => { const a = []; const hang = 8; for (let i = 0; i < hang; i++) a.push(-(half + HANG) + HANG * (1 - Math.pow(1 - i / hang, 1.35))); for (let i = 0; i <= inner; i++) a.push(-half + 2 * half * i / inner); for (let i = hang - 1; i >= 0; i--) a.push(half + HANG - HANG * (1 - Math.pow(1 - i / hang, 1.35))); return a; };
  const S = axis(W, 82), Z = axis(D, 36), wt = [], out = [], put_ = (s, t) => { const [p, k, d] = drape(s, t); wt.push(k); out.push(d.x, d.z); return p; };
  const g = sheet(S.length - 1, Z.length - 1, (u, v, i, j) => put_(S[i], Z[j]), { uv: (u, v) => [S[Math.round(u * (S.length - 1))], Z[Math.round(v * (Z.length - 1))]], up: true });
  g.setAttribute('aW', new THREE.Float32BufferAttribute(wt, 1)); g.setAttribute('aO', new THREE.Float32BufferAttribute(out, 2));
  // Кайму пришиваем к тем же вершинам с теми же aW/aO. Отдельная сетка
  // с равным шагом срезала складки, оставляя просветы вдоль шва при ветре.
  const loop = [], A = W + HANG, B = D + HANG;
  const edge = (s, t) => {
    const prev = loop.at(-1);
    const length = prev ? prev[2] + Math.hypot(s - prev[0], t - prev[1]) : 0;
    loop.push([s, t, length]);
  };
  for (const s of S) edge(s, B);
  for (let j = Z.length - 2; j >= 0; j--) edge(A, Z[j]);
  for (let i = S.length - 2; i >= 0; i--) edge(S[i], -B);
  for (let j = 1; j < Z.length; j++) edge(-A, Z[j]);

  // Длина раппорта постоянна и на неравномерных шагах у углов.
  const n = loop.length - 1, per = loop[n][2], reps = Math.round(per / .37), lw = [], lo = [];
  const extend = (x, half, q) => x + Math.sign(x) * q * clamp(1 - (half - Math.abs(x)) / .03);
  const e = sheet(n, 3, (u, v, i) => {
    const [s, t] = loop[i], q = v * LACE;
    const [p, k, d] = drape(extend(s, A, q), extend(t, B, q));
    lw.push(k); lo.push(d.x, d.z); return p;
  }, { uv: (u, v) => [loop[Math.round(u * n)][2] * reps / per, 1 - v] });
  e.setAttribute('aW', new THREE.Float32BufferAttribute(lw, 1));
  e.setAttribute('aO', new THREE.Float32BufferAttribute(lo, 2));
  return [g, e];
}
function cloth() {
  const move = { vPars: 'attribute float aW; attribute vec2 aO; varying float vHang;', vMain: /* glsl */`{ vec3 wp = (modelMatrix*vec4(position,1.)).xyz; float s = swayAt(wp.xz), k = aW*aW; float w = s*.055*(.6 + .4*sin(uTime*1.9 + wp.x*3.1 + wp.z*4.3)) + uWind.z*.012*sin(uTime*3.7 + wp.x*8. - wp.z*6.); transformed.xz += (aO*w + uWind.xy*s*.035)*k; transformed.y += abs(w)*k*.22; vHang = aW; }` };
  // Камчатная костромская скатерть, тёплая палитра топлёного льна (Матюшин, табл. 27).
  const d = applyRep(damaskCloth()), [g, e] = clothGeometry();
  const clothTone = new THREE.Color(.975, .952, .912);
  const mat = specAA(std({
    map: d.map, normalMap: d.normalMap, roughnessMap: d.roughnessMap, normalScale: new THREE.Vector2(.36, .36),
    roughness: 1, color: clothTone, side: THREE.DoubleSide,
  }, {
    shade: false, ...move, glow: { back: .32, fwd: .26, pow: 3 }, fPars: 'varying float vHang;',
    fNormal: /* glsl */`{
      // Мелкий рельеф льна затухает, когда пиксель захватывает несколько нитей.
      vec2 q = vMapUv / 2.2;
      float texels = 1024. * max(length(dFdx(vMapUv)), length(dFdy(vMapUv)));
      normal = mix(normal, nonPerturbedNormal, smoothstep(1.5, 8., texels));
      // Глаженая складка — производная гауссианы. Усредняем поперёк
      // пикселя в метрах полотна, чтобы не терять её под острым углом.
      float sigma = .0085, width = fwidth(q.y);
      float variance = sigma * sigma + width * width / 12.;
      float y = q.y * inversesqrt(variance);
      float fold = -.075 * y * exp(-.5 * y * y) * (sigma * sigma / variance);
      float wave = .010 * (sin(q.x * 9.5 + 1.4 * sin(q.y * 5.2)) + sin(q.y * 12. + 1.2 * sin(q.x * 4.5)));
      normal = normalize(normal + (1. - min(1., vHang * 4.)) * mat3(viewMatrix) * vec3(wave, 0., fold + wave));
    }`,
  }), { scale: 1.25, maxVar: .22, minR: .60 });
  const m = mesh(g, mat, { name: 'скатерть' }); m.customDepthMaterial = shadowTwin(mat);
  // У сетки важна непрерывная доля покрытия в мипах. Жёсткую отсечку
  // оставляем только в карте теней, фон виден сквозь настоящие петли.
  const lace = std({
    map: laceEdge(), transparent: true, alphaTest: 1 / 255, depthWrite: false, roughness: .9,
    color: new THREE.Color(.985, .964, .926), side: THREE.DoubleSide,
  }, { shade: false, ...move, glow: { back: .42, fwd: .34, pow: 3 }, fPars: 'varying float vHang;' });
  const n = mesh(e, lace, { name: 'кружево' });
  n.renderOrder = 3;
  n.customDepthMaterial = shadowTwin(lace, { map: lace.map, alphaTest: .28 });
  return [m, n];
}

// ── Посуда ──────────────────────────────────────────────────────────────────
const CUP = [[0, .0045], [.0185, .0042], [.0205, 0], [.0228, .0004], [.0226, .005], [.0285, .012], [.0372, .026], [.0418, .042], [.0440, .0575], [.0432, .0590], [.0420, .0578], [.0398, .042], [.0352, .0272], [.0262, .0145], [.012, .0088], [0, .0082]];
const cupR = y => { const p = [[.0082, 0], [.0088, .012], [.0145, .0262], [.0272, .0352], [.042, .0398], [.0578, .0420]]; for (let i = 1; i < p.length; i++) if (y <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (y - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return .042; };
const SAUCER = [[0, .0062], [.0215, .0060], [.0238, .0082], [.0262, .0066], [.045, .0098], [.0635, .0165], [.0700, .0212], [.0705, .0222], [.0692, .0224], [.0620, .0192]].concat([[.0440, .0072], [.0290, .0035], [.0275, 0], [.0255, 0], [.0245, .0030], [0, .0036]]);
let cupG, cupH, sauG, teaG;
const cupParts = () => {
  cupG ??= lathe(CUP, 34);
  cupH ??= tube([[0, .046, .0405], [0, .053, .054], [0, .049, .066], [0, .036, .0675], [0, .024, .058], [0, .0195, .0445], [0, .021, .0325]], t => .0026 + .0011 * Math.abs(t - .5), 6, { steps: 14, flat: 1.35 });
  sauG ??= lathe(SAUCER, 36);
  // Изогнутый капиллярный мениск чая: порядок точек снаружи к центру (1→0), чтобы нормали смотрели строго ВВЕРХ (+Y)!
  teaG ??= lathe([[1.0, .00165], [.965, .00115], [.90, .00055], [.78, .00020], [.55, .00005], [.25, 0], [0, 0]], 44);
  return [cupG, cupH, sauG, teaG];
};
/** Чашка с живым оптическим чаем: капиллярный мениск, просвет сквозь глубину, различение заварки и кипятка. */
export class Cup {
  constructor({ fill = .7, steam = false, strong = .5, saucer = true, handle = 0 } = {}) {
    const [a, h, s, tGeo] = cupParts(); this.group = new THREE.Group(); const lift = saucer ? .0062 : 0; const c = new THREE.Group(); c.position.y = lift; c.rotation.y = handle; c.add(mesh(a, M.china('cup')), mesh(h, M.white)); if (saucer) this.group.add(mesh(s, M.china('saucer'))); this.group.add(c); this.lift = lift; this.handle = handle; this.radius = .038;
    this.uTea = { value: new THREE.Color() }; this.uTeaRim = { value: new THREE.Color() }; this.uConc = { value: strong }; this.uRip = { value: 0 }; this.uImp = { value: new THREE.Vector2(0, .10) };
    const m = specAA(phys({ color: 0xffffff, roughness: .035, clearcoat: .92, clearcoatRoughness: .028, envMapIntensity: 1.28, transparent: true, depthWrite: false, side: THREE.FrontSide }, {
      shade: false, glow: { back: .58, fwd: .86, pow: 3.0 },
      uniforms: { uTea: this.uTea, uTeaRim: this.uTeaRim, uConc: this.uConc, uRip: this.uRip, uImp: this.uImp },
      vPars: 'varying vec2 vR; varying float vMen;',
      vMain: 'vR = position.xz; vMen = smoothstep(.76, 1., length(position.xz));',
      fPars: 'uniform vec3 uTea, uTeaRim; uniform float uConc, uRip; uniform vec2 uImp; varying vec2 vR; varying float vMen;',
      fColor: /* glsl */`{
        float rr = clamp(length(vR), 0., 1.);
        float fr = pow(1. - saturate(abs(dot(normalize(vViewPosition), normalize(vNormal)))), 2.2);
        // Закон Бугера–Ламберта: глубокий насыщенный центр, к белой фарфоровой стенке свет проходит сквозь тёплый янтарный слой
        float depth = sqrt(max(.04, 1. - rr * rr * .92));
        vec3 deepCol = mix(uTeaRim, uTea, smoothstep(.18, .90, depth));
        // Живая тёплая каёмка мениска и мелкие воздушные пузырьки пенки при наливании
        float foam = smoothstep(.83, .98, rr) * uRip * (.48 + .52 * sin(atan(vR.y, vR.x) * 19. + uTime * 3.5)) * smoothstep(.04, .32, uConc);
        float waterSheen = (1. - smoothstep(0., .12, uConc)) * (vMen * .35 + fr * .42 + uRip * .24);
        vec3 col = mix(deepCol, mix(vec3(.92, .75, .46), uTeaRim * 1.24, .45), foam * .50 + vMen * .16 * smoothstep(.04, .28, uConc));
        col = mix(col, vec3(.96, .95, .91), waterSheen * .48);
        // Осязаемая блестящая горячая вода с чётким мениском и насыщенный глянцевый рубиново-янтарный чай
        float waterOp = clamp(mix(.36, .68, vMen) + fr * .28 + uRip * .18, .34, .88);
        float teaOp = mix(.97, .86, smoothstep(.66, .98, rr));
        float op = mix(waterOp, teaOp, smoothstep(0., .30, uConc));
        diffuseColor = vec4(col, clamp(op + foam * .22, .34, .98));
      }`,
      fNormal: /* glsl */`{
        vec2 dp = vR - uImp; float q = length(dp);
        float rip = cos(q * 54. - uTime * 19.) * uRip * .16 * exp(-q * 2.0) + sin(vR.x * 9. + uTime * 1.5) * (uWind.z * .010 + .004);
        vec2 dir = q > 1e-4 ? dp / q : vec2(0., 1.);
        normal = normalize(normal + (viewMatrix * vec4(dir.x * rip, 0., dir.y * rip, 0.)).xyz);
      }`,
    }), { scale: 1.5, ccScale: 1.8, maxVar: .42 });
    this.tea = mesh(tGeo, m, { cast: false, name: 'чай' }); this.tea.renderOrder = 2; this.tea.userData.live = true; c.add(this.tea);
    this.steam = steam ? new Steam({ w: .086, h: .27, seed: 4, soft: true }) : null; if (this.steam) { this.steam.position.y = lift + .048; this.group.add(this.steam); }
    this.strong = strong;
    // Заварка и кипяток раздельно: fill распределяется в соответствии с исходной крепостью
    this.teaAmt = clamp(fill) * clamp(strong * .48, 0, .55);
    this.waterAmt = clamp(fill) - this.teaAmt;
    this.temp = steam ? 70 : 30;
    this.sync();
  }
  get level() { return clamp(this.teaAmt + this.waterAmt); }
  set level(v) {
    const lv = clamp(v), cur = this.teaAmt + this.waterAmt;
    if (lv <= .001) { this.teaAmt = 0; this.waterAmt = 0; return; }
    if (cur > .001) { const k = lv / cur; this.teaAmt *= k; this.waterAmt *= k; }
    else { this.teaAmt = lv * clamp(this.strong * .48, 0, .55); this.waterAmt = lv - this.teaAmt; }
  }
  /** Задать точку падения струи в координатах чашки (до поворота ручки): круги идут точно из места удара. */
  setImpact(dx, dz) {
    const ch = Math.cos(this.handle), sh = Math.sin(this.handle), R = Math.max(this.radius, .015);
    const lx = dx * ch - dz * sh, lz = dx * sh + dz * ch;
    this.uImp.value.set(clamp(lx / R, -.88, .88), clamp(lz / R, -.88, .88));
  }
  /** Пересчитать высоту мениска, посадку в стенку фарфора, источник пара и оптический цвет настоя. */
  sync() {
    const lv = this.level;
    this.tea.visible = lv > .012;
    const y = lerp(.0105, .0525, lv);
    if (this.steam) this.steam.position.y = this.lift + y + .004;
    if (!this.tea.visible) return;
    this.tea.position.y = y;
    // Радиус считается строго на высоте верхнего края мениска (y + 1.65 мм) с плотной посадкой +0.3 мм внутрь стенки фарфора
    const R = cupR(y + .00165) + .0003; this.radius = R; this.tea.scale.set(R, 1, R);
    // Доля заварки: 0 = чистый кипяток, ~0.25..0.42 = благородный янтарный чай, 0.75..1.0 = густая заварка на донышке
    const ratio = clamp(this.teaAmt / Math.max(lv, .001));
    const eff = clamp(ratio * lerp(1.35, .92, lv));
    this.uConc.value = eff;
    if (eff < .02) {
      // Кристальный горячий кипяток: заметная водяная глубина и звонкий блестящий мениск на белом фарфоре
      this.uTea.value.setRGB(.68, .72, .70);
      this.uTeaRim.value.setRGB(.95, .94, .90);
    } else {
      // От аппетитного медово-янтарного чая через глубокий коньячно-рубиновый к густой крепкой заварке
      const s = smooth(.02, .92, eff);
      this.uTea.value.setRGB(lerp(.36, .062, s), lerp(.102, .009, s), lerp(.010, .0010, s));
      this.uTeaRim.value.setRGB(lerp(.84, .34, s), lerp(.38, .072, s), lerp(.052, .007, s));
    }
  }
}

// Резцовая гравировка вишнёвой ветки. Одна карта для обоих щитков,
// серый фон — нетронутый металл, вдоль тёмной борозды светлый срез.
function cherryEngraving() {
  const [c, ctx] = canvas(200, 260);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.setTransform(10, 0, 0, 10, 100, 130);
  ctx.lineCap = ctx.lineJoin = 'round';
  const cut = (path, width = .19) => {
    ctx.lineWidth = width;
    ctx.save(); ctx.translate(.075, .135); ctx.strokeStyle = '#d1d1d1'; ctx.stroke(path); ctx.restore();
    ctx.strokeStyle = '#181818'; ctx.stroke(path);
  };
  const oval = (x, y, w, h, width) => {
    const p = new Path2D(); p.ellipse(x, y, w, h, 0, 0, TAU); cut(p, width);
  };
  oval(0, 0, 8.2, 11.6, .24);
  ctx.setLineDash([.04, .48]); oval(0, 0, 7.6, 10.9, .18); ctx.setLineDash([]);
  // Черенок, два листа, нераскрывшийся бутон.
  cut(new Path2D('M-2 9 Q.7 7 .5 3 Q.4 1 -.7 .2 M.4 3 Q3.6 -.6 3.7 -4.3'), .30);
  cut(new Path2D('M.2 6 Q1.5 1 6 -.3 Q6 4.4 .2 6 M.2 7 Q-.2 3.1 -5 2.3 Q-4.5 6.6 .2 7'));
  cut(new Path2D('M.2 6 Q3 4 5.1 1 M2.3 4.1 L2.8 2.3 M3.5 2.8 L4.8 2.3 M.2 7 L-4 3.3 M-2 5 L-3.3 4.8'), .13);
  cut(new Path2D('M3.6 -4 C1 -5 2.7 -7 4.1 -7.8 Q6.2 -5.4 3.6 -4 M3.6 -4 Q4.4 -5.3 4.1 -7.8'));
  ctx.translate(-1.8, -2.7); ctx.rotate(-.24);
  for (let i = 0; i < 5; i++) {
    cut(new Path2D('M-.52 -1 C-2.6 -3.1 -1.6 -5.4 0 -4.1 C1.7 -5 2.2 -2.7 .46 -.94'), .24);
    cut(new Path2D('M0 -.52 L.28 -2.1 M-.3 -.57 L-.68 -1.55'), .12);
    oval(.28, -2.1, .09, .09, .14);
    ctx.rotate(TAU / 5);
  }
  oval(0, 0, .66, .66, .23);
  return tex(c, { srgb: false, wrap: false });
}

// Мельхиор. Развёртка в миллиметрах, начало у ручки (+Z), картуш на противоположной стойке.
function holderGeometry() {
  const pos = [], nor = [], idx = [], row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const vertex = (x, y, z, nx, ny, nz) => {
    pos.push(x * .001, y * .001, z * .001);
    if (nx != null) nor.push(nx, ny, nz);
    return pos.length / 3 - 1;
  };
  const at = (x, y, r, nr = 1, nx = 0, ny = 0) => {
    const a = x / 32, s = Math.sin(a), c = Math.cos(a);
    return vertex(r * s, y, r * c, nr * s + nx * c, ny, nr * c - nx * s);
  };
  const stitch = (a, b, reverse = false, loop = false) => {
    if (reverse) [a, b] = [b, a];
    for (let i = 0; i < a.length - (loop ? 0 : 1); i++) {
      const j = (i + 1) % a.length;
      if (a[i] !== a[j] && a[i] !== b[i]) idx.push(a[i], a[j], b[i]);
      if (b[i] !== b[j] && a[j] !== b[j]) idx.push(b[i], a[j], b[j]);
    }
  };
  // Точёная юбка, площадка под стакан и подогнутый венчик. Последнее число — наклон нормали.
  const step = TAU * 32 / 52;
  function turn(profile) {
    let prev;
    for (const [r, y, angle] of profile) {
      const a = angle * Math.PI / 180;
      const next = r ? row(52, i => at(i * step, y, r, Math.cos(a), 0, Math.sin(a))) : Array(52).fill(at(0, y, 0, 0, 0, Math.sign(a)));
      if (prev) stitch(prev, next, false, true);
      prev = next;
    }
  }
  turn([[0,1,-90], [33,0,-90], [36.3,0,-90], [37.4,.7,-30], [37.6,1.7,8], [37,2.5,53],
    [34.6,3.4,58], [32,5.6,33], [31.1,7.8,0], [31.5,9.4,-25], [33.8,11.2,-33], [34,12.2,15], [32.8,14,0]]);
  turn([[29.5,14,180], [29.5,8,180], [28.4,7,90], [0,7,90]]);
  turn([[32.8,56.5,0], [33.9,57.8,-26], [34.1,59,13], [33.3,60.2,55], [31.9,60.6,90], [30.3,60.2,124], [29.5,59,164], [29.5,56.5,180]]);

  // По две половины соседних окон на одну стойку. Передние проёмы огибают овал, боковые имеют килевидный свод.
  const ellipse = (w, h, y, a) => [w * Math.sin(a), y + h * Math.cos(a)];
  const seat = (top, a) => ellipse(5.1, 3.1, top ? 52.7 : 17.8, a);
  const oval = (a, inset = 0) => ellipse(11 - inset, 14.5 - inset, 35.5, a);
  const P = (x, y) => new THREE.Vector2(x, y);
  function arch(front) {
    const w = step * (front ? 6 : 4);
    // Пять кубических дуг с общей касательной. Узел задаёт координаты и плечо касательной.
    const knots = front ? [
      [w,17.4,-5,0], [11.65,24.1,0,3.95], [14.4,35.5,0,4.05], [11.55,46.5,0,3.05], [18,51.1,2,.65], [w,53.7,1.8,0]
    ] : [
      [w,17.4,-4.8,0], [4.65,23.7,-2.15,4], [2.2,37.8,0,5.2], [7.45,48.45,3.1,1.65], [12.6,51.45,1.25,1.25], [w,53.7,1.4,0]
    ];
    const edge = [[w, 17.4, 0, 1]];
    [8,6,7,4,3].forEach((steps, j) => {
      const [x, y, u, v] = knots[j], [p, q, a, b] = knots[j+1];
      const arc = new THREE.CubicBezierCurve(P(x, y), P(x+u, y+v), P(p-a, q-b), P(p, q));
      for (let k = 1; k <= steps; k++) {
        const t = k/steps, pt = arc.getPoint(t), dir = arc.getTangent(t);
        edge.push([pt.x, pt.y, dir.y, -dir.x]);
      }
    });
    edge[edge.length-1] = [w, 53.7, 0, -1];
    return edge;
  }
  const sideArch = arch(false), frontArch = arch(true);
  for (const [i, centre] of [0, 8, 16, 26, 36, 44].entries()) for (const side of [-1, 1]) {
    const front = i === 3, edge = front ? frontArch : sideArch;
    const X = x => centre * step + side * x;
    // Откос и обе фаски обходят проём по нормали к его контуру.
    let prev;
    for (const [d, r, nr, nw] of [[1.1,32.8,1,0], [.34,32.94,.85,.53], [0,32.2,0,1], [0,30.05,0,1], [.55,29.5,-1,0]]) {
      const line = edge.map(([x, y, u, v]) => [x - d*u, y - d*v]);
      const next = line.map(([x, y], j) => at(X(x), y, r, nr, side*nw*edge[j][2], nw*edge[j][3]));
      if (prev) stitch(prev, next, side > 0);
      prev = next;
      if (nw) continue;
      // На лицевой стороне — посадочные места щитка и двух пяток ручки.
      const plaque = front && nr > 0, handle = i === 0 && nr > 0;
      const inset = front && !plaque ? 2 : 0, n = plaque ? 6 : 4;
      const border = row(n+1, j => [(inset+n-j)*step, 14]);
      if (plaque) border.push(...row(29, j => oval(Math.PI * (1-j/28))));
      else if (handle) for (const top of [false, true]) border.push(...row(9, j => seat(top, Math.PI * (1-j/8))));
      else border.push(...[20,25,31,36,41,46].map(y => [inset*step, y]));
      border.push(...row(n+1, j => [(inset+j)*step, 56.5]));
      const ids = border.map(([x, y]) => at(X(x), y, r, nr)), reverse = side*nr > 0;
      // Ещё две полосы на изнанке картуша сохраняют зазор до стакана.
      if (inset) {
        const strip = j => [14,56.5].map(y => at(X(j*step), y, r, nr));
        const mid = strip(1);
        stitch(strip(0), mid, reverse);
        stitch(row(8, j => mid[j < 4 ? 0 : 1]), ids.slice(4,12), reverse);
      }
      // Диагонали между вырезом и кантом дробят широкие поля на короткие хорды.
      const cuts = plaque
        ? [[2,3], [3,5], [4,7], [12,8], [16,10], [17,11], [21,14], [27,17], [29,21], [31,22], [38,22], [40,25], [42,28]]
        : handle ? [[2,4], [9,4], [11,7], [13,10], [14,18], [25,21], [25,22], [26,23], [26,24], [26,26], [27,28]]
        : [[2,4], [4,7], [6,11], [7,12], [10,18], [12,21], [13,22], [13,23], [14,24], [14,26], [15,28]];
      let u = 0, v = 0;
      for (const [j, k] of cuts) {
        const points = border.slice(u, j+1).concat(line.slice(v, k+1).reverse()).map(([x, y]) => P(x, y));
        const t = ids.slice(u, j+1).concat(next.slice(v, k+1).reverse());
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points, [])) idx.push(t[a], t[reverse ? b : c], t[reverse ? c : b]);
        u = j; v = k;
      }
    }
  }

  // Выколотая овальная рамка. Поле для резца лежит на том же цилиндре, без накладок.
  let last;
  for (const [d, r, slope] of [[0,32.8,0], [.5,33.95,50], [1,34.25,0], [1.5,34.08,-45], [2,33.5,0]]) {
    const ring = row(56, j => {
      const a = TAU * j / 56, [x, y] = oval(a, d), b = slope*Math.PI/180;
      return at(Math.PI * 32 + x, y, r, Math.cos(b), Math.sin(b) * Math.sin(a), Math.sin(b) * Math.cos(a));
    });
    if (last) stitch(last, ring, true, true);
    last = ring;
  }
  const upper = row(29, j => last[(j+42)%56]), lower = row(29, j => last[42-j]);
  stitch(lower, upper);

  // Упор-лист с выпуклой жилкой переходит в выгнутую ленту и нижний завиток.
  // Сечения от верхней пятки: z, высота, полуширина, полутолщина, рельеф спинки.
  const grip = [
    [32.8,52.7,5.1,3.1], [34.2,52.7,4.9,2.95], [36,53.3,4.3,2.7], [37.7,54.7,3.7,2.45],
    [39.6,57.6,3.35,2.3,.3], [41.3,61.3,4,2.05,.9], [43.7,65.3,5.8,1.95,1.25],
    [46.6,68,7.5,1.95,1.45], [50.1,69.4,8.2,2.05,1.5], [54,69.4,7.8,2.15,1.4],
    [58.2,68.2,6.2,2.25,1.15], [61.5,66.4,4.6,2.4,.75], [64.5,63.6,3.9,2.45,.35],
    [66.6,60.1,3.75,2.45], [67.9,56,3.8,2.5], [68.1,51.5,3.9,2.55], [67.1,46.4,4,2.65],
    [64.8,41.1,4.15,2.7], [61.5,35.2,4.3,2.75], [58.4,29.9,4.25,2.7], [56.4,25.2,4.1,2.65],
    [55,20.8,3.8,2.6], [53.3,17.4,3.6,2.55], [50.9,15.1,3.4,2.45], [47.9,14.2,3.4,2.35],
    [44.9,14.5,3.5,2.3], [41.3,15.9,3.65,2.25], [38.1,17.1,4.1,2.45], [35.1,17.8,4.7,2.85], [32.8,17.8,5.1,3.1]
  ];
  const path = new THREE.SplineCurve(grip.map(([z, y]) => P(z, y)));
  const size = new THREE.CatmullRomCurve3(grip.map(([, , w, h, k=0]) => new THREE.Vector3(w, h, k)), false, 'catmullrom');
  last = null;
  for (let j = 0; j <= 46; j++) {
    const t = j/46, { x:z, y } = path.getPoint(t), tangent = path.getTangent(t);
    const { x:w, y:h, z:k } = size.getPoint(t);
    const ring = row(16, i => {
      const a = TAU * i / 16, c = Math.cos(a), lift = h*c + k*Math.max(0, c)**12;
      if (!j || j === 46) {
        const [u, v] = seat(!j, j ? Math.PI - a : a);
        return vertex(z*Math.sin(u/32), v, z*Math.cos(u/32));
      }
      return vertex(w*Math.sin(a), y + lift*tangent.x, z - lift*tangent.y);
    });
    if (last) stitch(last, ring, true, true);
    last = ring;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // У ручки нормали по сетке, у точёных и чеканных поверхностей — по профилю.
  g.attributes.normal.array.set(nor);
  g.normalizeNormals();
  return g;
}

function spoon(len = .128) {
  // Серебряная ложечка с плоским черенком и мягкими гранями.
  const bowl = put(new THREE.SphereGeometry(.0128, 18, 12), [0, .0036, -len * .5 + .020], [0, 0, 0], [.96, .25, 1.50]);
  return merge([bowl, tube([[0, .0045, -len * .5 + .036], [0, .0078, -len * .5 + .052], [0, .0070, 0], [0, .0056, len * .35], [0, .0062, len * .5]], t => .0019 + .0021 * smooth(.56, .92, t) * (1 - .38 * smooth(.92, 1, t)), 12, { steps: 20, flat: 1.65 })]);
}
function cherriesPile(n, R, base, { stems = .8, spread = 1 } = {}) { // насыпь ягод: кладём сверху вниз по высоте уже лежащих
  const pts = [], rad = .0104; for (let i = 0; i < n; i++) { let best = null; for (let k = 0; k < 26; k++) { const a = r() * TAU, d = Math.sqrt(r()) * R * spread, x = Math.cos(a) * d, z = Math.sin(a) * d; let y = base(d) + rad; for (const p of pts) { const h = Math.hypot(p.x - x, p.z - z); if (h < rad * 1.94) y = Math.max(y, p.y + Math.sqrt((rad * 1.94) ** 2 - h * h)); } if (!best || y < best.y) best = V(x, y, z); } pts.push(best); }
  return pts;
}
const cherryG = () => lathe([[0, -.0100], [.0048, -.0092], [.0086, -.0056], [.0104, -.0002], [.0098, .0048], [.0070, .0084], [.0040, .0092], [.0016, .0082], [0, .0074]], 10, { smoothPts: 9, shape: a => 1 + .018 * Math.cos(a) });
const cherryM = () => phys({ color: new THREE.Color(.165, .006, .012), roughness: .17, clearcoat: .9, clearcoatRoughness: .06 }, { shade: false, glow: { back: .22, fwd: .45, pow: 3 }, glowTint: [.30, .006, .008] });
const stemM = () => std({ color: 0x5f7030, roughness: .7 }, { shade: false });
function crystal(profile, facets = 16, k = .035) { return lathe(profile, facets * 3, { shape: (a, t, p) => 1 + k * (Math.abs(Math.sin(a * facets / 2)) - .6) * smooth(.012, .02, p.y) }); }

/** Пион: снаружи широкие чаши, внутри плотная мягко гофрированная сердцевина. Плавные скруглённые лепестки без острых граней. */
// Подмосковные пионы: у края лепесток нежный, пыльно-розовый, к сердцевине гуще, до малинового. Цвета линейные; blush: 0 — кремово-розовый, 1 — густо-розовый.
const PETAL = [[[.73, .51, .49], [.64, .30, .37]], [[.62, .29, .33], [.48, .12, .22]], [[.42, .085, .145], [.26, .022, .082]]];
function peony(seed, size = 1, blush = .5) {
  const q = rng(seed), parts = [];
  const tip = v => (.32 + .68 * smooth(0, .58, v)) * (v > .70 ? Math.sqrt(Math.max(0, 1 - ((v - .70) / .315) ** 2)) : 1);
  const layers = [[6, .072, 1.48, .50, .068, 0], [7, .067, 1.20, .18, .062, .002], [8, .061, .94, -.12, .055, .004], [9, .054, .72, -.34, .047, .006], [10, .047, .52, -.38, .038, .008], [10, .040, .34, -.26, .030, .010], [8, .034, .18, -.08, .023, .012]];
  layers.forEach(([n, R, o0, o1, w, y0], L) => { for (let i = 0; i < n; i++) {
    const a = i / n * TAU + L * .47 + q.range(-.15, .15), sh = q.range(-.09, .09), shy = q.range(-.07, .07), len = R * q.range(.90, 1.12), ww = w * q.range(.90, 1.14), ruf = q() * TAU;
    const S = L < 2 ? 5 : 4, NU = L < 2 ? 9 : 7, path = [[0, y0]];
    for (let k = 1; k <= S; k++) { const v = k / S, an = lerp(o0, o1, v * v * (3 - 2 * v)) + sh; path.push([path[k - 1][0] + Math.sin(an) * len / S, path[k - 1][1] + Math.cos(an) * len / S]); }
    const amp = .0014 + .00065 * L, g = sheet(NU, S, (u, v, iu, iv) => {
      const t = (u - .5) * 2, notch = 1 - .045 * Math.exp(-t * t * 14) * smooth(.72, 1, v);
      const x = (u - .5) * ww * tip(v), [z, y] = path[iv], ed = v * v * smooth(.25, 1, v);
      const wave = (.65 * Math.sin(u * 5.2 + ruf) + .35 * Math.sin(u * 8.2 + ruf * 1.6)) * (1 - .35 * t * t);
      const cup = (1 - t * t) * ww * .21 * tip(v);
      return V(x, y * notch + amp * wave * ed + t * t * .0055 * v, z + .004 + cup - ww * .21 * tip(v) + amp * .65 * Math.cos(u * 6.0 + ruf * 1.4) * ed);
    });
    const c = new Float32Array(g.attributes.position.count * 3), uv = g.attributes.uv;
    for (let k = 0; k < c.length / 3; k++) {
      const v = uv.getY(k), u = Math.abs(uv.getX(k) - .5) * 2;
      const ao = .78 + .22 * smooth(0, .75, v) * (.65 + .35 * (1 - L / 6));
      const t = clamp(.08 + shy + .52 * Math.pow(L / 6, 1.2) + .58 * Math.pow(1 - v, 1.3) * (.55 + .45 * L / 6) - .14 * smooth(.55, 1, u) * v) * 2;
      const a0 = Math.min(1, t), b0 = Math.max(0, t - 1);
      for (let j = 0; j < 3; j++) { const [e, m, h] = PETAL.map(p => lerp(p[0][j], p[1][j], blush)); c[k * 3 + j] = lerp(lerp(e, m, a0), h, b0) * ao; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(put(g, [0, -.012, 0], [0, a, 0]));
  } });
  return put(merge(parts), [0, 0, 0], [0, 0, 0], size);
}
function peonyCalyx(size = 1) {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + .2;
    const g = sheet(5, 4, (u, v) => {
      const w = .018 * size * Math.sin(Math.pow(v, .65) * Math.PI);
      return V((u - .5) * w, -.016 * size + v * .014 * size - v * v * .004 * size, .006 * size + v * .026 * size);
    });
    parts.push(put(g, [0, 0, 0], [0, a, 0]));
  }
  return merge(parts);
}

/** Вишнёвый пирог под золотистой плетёной решёткой с рубиновой вишней; один кусок уже отрезан. */
function buildPie() {
  const g = new THREE.Group(), R = .096, cut0 = .35, cut1 = cut0 + .92, q = rng(61), seg = (nu, nv, f) => sheet(nu, nv, (u, v) => f(lerp(cut1, cut0 + TAU, u), v), { up: true });
  const crust = std({ color: 0xe6b974, roughness: .56, side: THREE.DoubleSide }, {
    shade: true,
    fColor: /* glsl */`{
      vec2 p = vWPos.xz;
      float n = sin(p.x*260. + 1.8*sin(p.y*170.))*sin(p.y*240. + 1.8*sin(p.x*150.));
      float crumb = sin(p.x*760. + p.y*520.) * sin(p.y*680. - p.x*410.);
      float bake = smoothstep(.792, .812, vWPos.y + n*.0022);
      float edgeToast = smoothstep(.786, .808, vWPos.y) * .45;
      vec3 gold = mix(vec3(1.04, .99, .90), vec3(.86, .64, .38), clamp(bake*.78 + edgeToast*.35, 0., 1.));
      float dust = smoothstep(.55, .95, crumb) * smoothstep(.790, .806, vWPos.y) * .08;
      diffuseColor.rgb = diffuseColor.rgb * gold * (.96 + .06*n + .03*crumb) + vec3(dust);
    }`,
    fRough: 'roughnessFactor = clamp(roughnessFactor - .20*smoothstep(.794,.810,vWPos.y), .28, .72);',
  });
  const rim = [[R - .021, .0210], [R - .016, .0275], [R - .007, .0312], [R + .002, .0285], [R + .006, .0195], [R + .002, .0085], [R - .007, .0008]];
  const body = [seg(76, rim.length - 1, (a, v) => {
    const [r0, y] = rim[Math.round(v * (rim.length - 1))];
    const c = Math.sin(a * 22 + .35 * Math.sin(a * 5)), k = smooth(.008, .024, y);
    return V(Math.sin(a) * (r0 + c * .0028 * k), y + c * .0020 * k + .0008 * Math.sin(a * 7), Math.cos(a) * (r0 + c * .0028 * k));
  })];
  const inside = (x, z) => { let a = Math.atan2(x, z); a = ((a - cut0) % TAU + TAU) % TAU; return Math.hypot(x, z) < R - .011 && a > cut1 - cut0; };
  for (let d = 0; d < 2; d++) for (let k = -3; k <= 3; k++) {
    const off = k * .0265 + q.range(-.0012, .0012), th = .52 + d * 1.48, dx = Math.cos(th), dz = -Math.sin(th);
    const P = t => [dx * t - dz * (off + .0010 * Math.sin(t * 28 + k)), dz * t + dx * (off + .0010 * Math.sin(t * 28 + k))];
    let a = null;
    for (let t = -R; t <= R + .002; t += .004) {
      const ok = t <= R && inside(...P(t));
      if (ok && a === null) a = t;
      if (!ok && a !== null) {
        const t0 = a, t1 = t - .004; a = null; if (t1 - t0 < .012) continue;
        body.push(sheet(Math.max(5, Math.ceil((t1 - t0) / .008)), 6, (u, v) => {
          const s = lerp(t0, t1, u), w = (v - .5) * 2, [x, z] = P(s);
          const dome = .0030 * Math.max(0, 1 - (x * x + z * z) / (R * R));
          const weave = Math.cos((s / .0265) * Math.PI + (k + d) * Math.PI) * .0018;
          return V(x - dz * w * .0074, .0242 + dome + weave + .0045 * Math.sqrt(Math.max(0, 1 - w * w)), z + dx * w * .0074);
        }, { up: true }));
      }
    }
  }
  g.add(mesh(merge(body), crust, { name: 'пирог: корка' }));
  const fillM = phys({ color: new THREE.Color(.32, .018, .032), roughness: .14, clearcoat: .85, clearcoatRoughness: .08, side: THREE.DoubleSide }, {
    shade: true, glow: { back: .30, fwd: .50, pow: 2.8 }, glowTint: [.52, .022, .030],
    fNormal: '{ vec2 p = vWPos.xz*280.; normal = normalize(normal + (viewMatrix*vec4(sin(p.x + 1.8*sin(p.y*.7)), 0., cos(p.y + 1.8*sin(p.x*.6)), 0.)).xyz*.24); }',
  });
  g.add(mesh(seg(36, 5, (a, v) => {
    const d = v * (R - .011), dome = .0028 * (1 - v * v);
    return V(Math.sin(a) * d, .0222 + dome + .0014 * Math.sin(d * 340 + a * 5) * Math.sin(a * 14), Math.cos(a) * d);
  }), fillM, { name: 'пирог: вишня' }));
  const bakedBerries = [];
  for (let i = 0; i < 32; i++) {
    const a = lerp(cut1 + .06, cut0 + TAU - .06, q()), d = Math.sqrt(q()) * (R - .018);
    const bx = Math.sin(a) * d, bz = Math.cos(a) * d, dome = .0028 * Math.max(0, 1 - (d / R) ** 2);
    bakedBerries.push(put(new THREE.SphereGeometry(q.range(.0055, .0074), 10, 8), [bx, .0218 + dome, bz], [q() * 3, q() * 6, 0], [1.05, .74, .95]));
  }
  g.add(mesh(merge(bakedBerries), phys({ color: new THREE.Color(.28, .012, .022), roughness: .12, clearcoat: .95, clearcoatRoughness: .05 }, { shade: true, glow: { back: .25, fwd: .48, pow: 3 }, glowTint: [.48, .015, .022] }), { cast: false, name: 'пирог: ягоды' }));
  const faces = []; for (const a of [cut0, cut1]) faces.push(sheet(12, 6, (u, v) => { const d = u * (R - .003), h = lerp(.0255, .0295, smooth(.72, .95, u)); return V(Math.sin(a) * d, .0008 + h * v, Math.cos(a) * d); }));
  g.add(mesh(merge(faces), std({ color: 0x620c14, roughness: .26, side: THREE.DoubleSide }, {
    shade: true,
    fColor: /* glsl */`{
      float h = clamp((vWPos.y - .7745)/.0275, 0., 1.);
      float n = sin(vWPos.x*620.)*sin(vWPos.z*580.)*.06;
      float isFill = smoothstep(.20, .30, h + n) * (1. - smoothstep(.84, .96, h + n));
      vec3 pastry = vec3(.82, .62, .35) * (.94 + .08*sin(vWPos.x*420. + vWPos.z*390.));
      vec3 ruby = vec3(.40, .035, .055) * (.85 + .30*smoothstep(-.2, .6, sin(vWPos.x*320. + vWPos.y*280.)));
      diffuseColor.rgb = mix(pastry, ruby, isFill);
    }`,
  }), { name: 'пирог: срез' }));
  const juice = sheet(10, 6, (u, v) => { const a = lerp(cut0 + .12, cut1 - .14, u), d = .012 + v * .058; return V(Math.sin(a) * d, .0008, Math.cos(a) * d); }, { up: true });
  g.add(mesh(juice, phys({ color: new THREE.Color(.34, .018, .032), roughness: .08, clearcoat: 1, transparent: true, opacity: .62 }, { shade: true }), { cast: false }));
  const crumbs = []; for (let i = 0; i < 18; i++) { const a = lerp(cut0 + .08, cut1 - .08, q()), d = .018 + q() * .068; crumbs.push(put(new THREE.DodecahedronGeometry(q.range(.0010, .0024), 0), [Math.sin(a) * d, .0014, Math.cos(a) * d], [q() * 6, q() * 6, 0])); } g.add(mesh(merge(crumbs), crust)); return g;
}

export async function buildTable(breathe) {
  const root = new THREE.Group(); root.name = 'стол'; root.position.set(T.x, T.y, T.z);
  const detail = new THREE.Group(); detail.name = 'мелочи стола'; root.add(detail);
  const add = (g, m, p, ry = 0, o = {}, parent = root) => { const q = mesh(Array.isArray(g) ? merge(g) : g, m, o); if (p) q.position.set(...p); q.rotation.y = ry; parent.add(q); return q; };
  // Стол под скатертью: точёные ореховые ножки с продольным ходом волокна вдоль оси ножки и бесшовной развёрткой по окружности
  const legs = [beam(T.w - .01, .032, T.d - .01, .006)]; legs[0].translate(0, -.0195, 0); legs.push(put(beam(T.w - .22, .09, .024), [0, -.08, D - .12]), put(beam(T.w - .22, .09, .024), [0, -.08, -D + .12]));
  const legProf = [[.020, 0], [.025, .005], [.028, .013], [.026, .022], [.0235, .032], [.029, .046], [.034, .062], [.033, .082], [.029, .102], [.023, .122], [.022, .135], [.025, .21], [.029, .30], [.034, .39], [.038, .46], [.034, .51], [.030, .54], [.041, .565], [.042, .595], [.036, .61], [.036, .74]];
  const vTile = ASSETS.walnut ? 1 / 1.15 : 1;
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z], idx) => {
    const lg = lathe(legProf, 28);
    const uv = lg.attributes.uv, uOff = idx * .23, vOff = idx * .19;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * .74 + uOff, uv.getX(i) * vTile + vOff);
    legs.push(put(lg, [x * (W - .14), -T.y + .001, z * (D - .13)]));
  });
  add(legs, M.dark, null, 0, { name: 'столешница и ножки' });
  root.add(...cloth()); const Y = .0012; await breathe();

  // ── Чашки ──
  const cups = {}; const setCup = (name, p, o, spoonAt) => { const c = new Cup(o); c.group.position.set(p[0], Y, p[1]); c.group.rotation.y = p[2] ?? 0; root.add(c.group); cups[name] = c; if (spoonAt) { const s = mesh(spoonG, M.silver); s.position.set(p[0] + Math.sin(spoonAt) * .048, Y + .0135, p[1] + Math.cos(spoonAt) * .048); s.rotation.set(-.055, spoonAt + Math.PI / 2 + .25, 0); detail.add(s); } return c; }; const spoonG = spoon();
  setCup('guest', [-.20, .335, .3], { fill: .56, strong: .55, handle: 1.2 }, 2.35); setCup('far', [-.66, -.385, 2], { fill: .22, strong: .7, handle: .4 }, .7); setCup('near', [.52, .40, .6], { fill: .40, strong: .4, handle: 2.0 }, 2.6); setCup('garden', [.46, -.40, 0], { fill: .82, strong: .62, handle: -1.9 }, -.5);
  // Чашка под краником стоит на подносе — сначала пустая: заварка льётся из верхнего чайника, затем кипяток из самовара
  const sv = { x: SAMOVAR.x - T.x, z: SAMOVAR.z - T.z, ry: .22 }; const trayY = Y + .0075; const pour = new Cup({ fill: 0, strong: .92, steam: true, saucer: false, handle: 1.5 }); pour.group.position.set(sv.x + Math.sin(sv.ry) * TAP.z, trayY, sv.z + Math.cos(sv.ry) * TAP.z); pour.group.rotation.y = sv.ry; root.add(pour.group); cups.pour = pour;
  add(latheHard([[0, 0], [.222, 0], [.236, .006], [.243, .016], [.2455, .018, 1], [.2435, .020], [.239, .017], [.232, .010], [.220, .0062], [.206, .0062, 1], [.204, .0072], [.200, .0062, 1], [0, .0062]], 56), M.brassDull, [sv.x + .012, Y, sv.z + .015], 0, { name: 'поднос' });
  // Полоскательница, молочник, сахарница
  add(lathe([[0, .004], [.027, .004], [.029, 0], [.032, 0], [.033, .006], [.052, .020], [.066, .042], [.0705, .062], [.0692, .0632], [.0640, .044], [.050, .023], [.030, .0105], [0, .009]], 36), M.china('cup'), [.665, Y, .20], 0, { name: 'полоскательница' });
  add([lathe([[0, .003], [.020, .003], [.022, 0], [.025, .001], [.026, .006], [.034, .020], [.0355, .034], [.0290, .052], [.0225, .064], [.0245, .078], [.0290, .087], [.0278, .0874], [.0232, .079], [.0210, .065], [.0275, .052], [.0338, .034], [.032, .021], [0, .008]], 32, { smoothPts: 32, shape: (a, t, p) => 1 + .30 * Math.pow(Math.max(0, Math.cos(a)), 14) * smooth(.062, .088, p.y) })], M.china('pot'), [.50, Y, .125], 1.9, { name: 'молочник' }); add([tube([[0, .080, -.024], [0, .088, -.040], [0, .074, -.053], [0, .050, -.050], [0, .032, -.034]], .0031, 6, { steps: 12 })], M.white, [.50, Y, .125], 1.9); add(new THREE.CircleGeometry(.0225, 20).rotateX(-Math.PI / 2), std({ color: 0xf6efdf, roughness: .3 }, { shade: false }), [.50, Y + .066, .125]);
  add([lathe([[0, .003], [.026, .003], [.028, 0], [.031, .001], [.032, .007], [.046, .024], [.050, .044], [.0450, .060], [.0462, .0625], [.0445, .063], [.0430, .060], [.0478, .044], [.044, .026], [0, .010]], 32, { smoothPts: 28 })], M.china('pot'), [.36, Y, -.135], .3, { name: 'сахарница' });
  const lumps = []; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * .036; lumps.push(put(new THREE.DodecahedronGeometry(r.range(.007, .0125), 0), [Math.cos(a) * d, .034 + (.036 - d) * .75 + r() * .012, Math.sin(a) * d], [r() * 6, r() * 6, r() * 6], [1, r.range(.6, 1), r.range(.7, 1.1)])); } lumps.push(put(new THREE.DodecahedronGeometry(.0095, 0), [.082, .0066, .030], [1, 2, 0])); add(lumps, std({ color: 0xf4f0e8, roughness: .55 }, { shade: false, glow: { back: .35, fwd: .3 } }), [.36, Y, -.135], 0, { name: 'колотый сахар' }, detail);
  await breathe();

  // ── Вишни ──
  const cg = cherryG(), cm = cherryM(), sm = stemM(), berries = [], stems = []; const berry = (p, stem = true, dir = null) => { berries.push(put(cg.clone(), [p.x, p.y, p.z], [r.range(-.6, .6), r() * 6, r.range(-.6, .6)])); if (stem) { const d = dir ?? V(r.gauss() * .8, .9, r.gauss() * .8).normalize(), a = p.clone().addScaledVector(d, .0078), b = p.clone().addScaledVector(d, .028).add(V(r.gauss() * .004, .004, 0)), c = p.clone().addScaledVector(d, .046).add(V(r.gauss() * .008, .003, r.gauss() * .008)); stems.push(tube([a, b, c], t => .00062 + .0006 * smooth(.85, 1, t), 4, { steps: 6 })); return c; } };
  const pair = (x, z, a) => { const p1 = V(x, .0112, z), p2 = V(x + Math.cos(a) * .024, .0112, z + Math.sin(a) * .024), top = V(x + Math.cos(a) * .012 - Math.sin(a) * .042, .0050, z + Math.sin(a) * .012 + Math.cos(a) * .042); for (const p of [p1, p2]) { berries.push(put(cg.clone(), [p.x, p.y, p.z], [.9, a, .3])); stems.push(tube([p.clone().add(V(0, .006, 0)), p.clone().lerp(top, .5).add(V(0, .012, 0)), top], .0006, 4, { steps: 8 })); } };
  const VS = [.10, .055], bowlFoot = crystal([[0, .001], [.040, .001], [.043, .004], [.030, .008], [.010, .014], [.0075, .030], [.0105, .040], [.0075, .050], [.012, .060], [.050, .070], [.082, .086], [.098, .106], [.1015, .112], [.0995, .1125], [.094, .106], [.078, .090], [.048, .0745], [0, .068]], 18, .05); add(bowlFoot, M.glass({ min: .04, max: .50, pow: 2.5, env: 1.0 }), [VS[0], Y, VS[1]], 0, { name: 'ваза с вишней', cast: true });
  for (const p of cherriesPile(92, .080, d => .070 + d * d * 4.4)) { p.x += VS[0]; p.z += VS[1]; p.y += Y; berry(p, r() < .42); }
  for (const [x, z, a] of [[-.055, .215, .4], [.235, .235, 2.2], [-.335, .155, 5.1], [.02, -.33, 3.3], [-1.02, .255, 1.2]]) pair(x, z, a); for (const [x, z] of [[.195, .205], [-.02, .275], [-.36, .20]]) berry(V(x, .0112, z), true, V(r.gauss(), .25, r.gauss()).normalize());
  add(berries, cm, null, 0, { name: 'вишни' }, detail); add(stems, sm, null, 0, { name: 'черешки' }, detail);
  // ── Варенье в вазочке и розетках ──
  const jamM = phys({ color: new THREE.Color(.20, .008, .012), roughness: .09, clearcoat: 1, clearcoatRoughness: .03 }, { shade: false, glow: { back: .22, fwd: .5, pow: 3 }, glowTint: [.30, .005, .006], fNormal: '{ vec2 q = vWPos.xz*210.; normal = normalize(normal + (viewMatrix*vec4(sin(q.x + 2.*sin(q.y*.7)), 0., cos(q.y + 2.*sin(q.x*.6)), 0.)).xyz*.13); }' }); const jam = [], glassSmall = []; const jar = (x, z, s) => { glassSmall.push(put(crystal([[0, .001], [.024, .001], [.026, .004], [.014, .009], [.030, .016], [.042, .030], [.0465, .046], [.0448, .0465], [.040, .031], [.028, .0195], [0, .014]], 14, .05), [x, Y, z], [0, 0, 0], s)); jam.push(put(lathe([[0, .0345], [.02, .0348], [.0385, .0332], [.036, .026], [.026, .0185], [0, .0150]], 28), [x, Y, z], [0, 0, 0], s)); }; jar(.305, .165, 1.42); jar(-.385, .40, .82); jar(-.86, -.34, .82);
  add(jam, jamM, null, 0, { cast: true, name: 'варенье' }); add(glassSmall, M.glass({ min: .04, max: .50, pow: 2.5, env: 1.0 }), null, 0, { cast: false, name: 'розетки' });
  // Ложечка к варенью: ручка лежит на свободной скатерти, черпачок опирается прямо на край вазочки (отвёрнута от молочника)
  const js = mesh(spoonG, M.silver, { cast: false }); js.position.set(.347, Y + .0365, .259); js.rotation.set(.565, .42, 0, 'YXZ'); detail.add(js);
  // Два стакана в резных мельхиоровых подстаканниках. Ручка обращена по +Z.
  const holderG = holderGeometry();
  const holderSilverM = satinSilver(new THREE.Color(.91, .89, .835), {
    uniforms: { tEngraving: { value: cherryEngraving() } },
    vPars: 'varying vec3 vLoc, vObjN;',
    vMain: 'vLoc = position; vObjN = normal;',
    fPars: 'varying vec3 vLoc, vObjN; uniform sampler2D tEngraving;',
    fColor: /* glsl */`{
      // Патина остаётся в загибах. Мелкие детали теряют контраст
      // по размеру следа пикселя на металле, в миллиметрах.
      vec3 p = vLoc * 1000.;
      float px = max(.05, max(length(dFdx(p)), length(dFdy(p))));
      float inside = saturate(-dot(p.xz, vObjN.xz) / max(length(p.xz), 1.));
      float patina = .13 * (1. - smoothstep(6., 16., p.y)) + .06 * smoothstep(54., 60., p.y);
      patina += .21 * inside * (1. - smoothstep(.7, 5., px));
      vec2 uv = vec2(-.96 * p.x, p.y - 35.5) / vec2(20., 26.) + .5;
      float cut = texture2D(tEngraving, uv).r - .502;
      float face = (1. - smoothstep(-32., -31., p.z)) * (1. - smoothstep(.25, 1.35, px));
      diffuseColor.rgb *= (1. - patina) * (1. + 1.32 * cut * face);
    }`,
  });
  const glassG = lathe([
    [.0272, .007], [.0278, .025], [.0286, .062], [.0296, .1055],
    [.0299, .1071], [.0296, .1079], [.0289, .1081], [.0283, .1076], [.0281, .1068],
  ], 48);
  const glassM = specAA(std({
    color: 0xf4f6f4, roughness: .145, envMapIntensity: 1.10, transparent: true, depthWrite: false,
  }, {
    glass: { min: .09, max: .48, pow: 2.1, spec: .64 },
    vPars: 'centroid varying float vHeight;', vMain: 'vHeight = position.y;',
    fPars: 'centroid varying float vHeight; uniform vec3 uAmbSky, uAmbGnd;',
    fEnd: /* glsl */`{
      // Мягкое отражение на утолщённом устье хрусталя. На расстоянии
      // оптическая толщина края убывает вместе с его экранной шириной.
      float px = length(dFdx(vViewPosition.xy / vViewPosition.z)) * vViewPosition.z;
      float lip = smoothstep(.1045, .1076, vHeight) * (1. - smoothstep(.0005, .0022, px));
      float up = inverseTransformDirection(normal, viewMatrix).y;
      vec3 reflection = mix(.25 * uAmbGnd, 1.22 * uAmbSky, smoothstep(.20, .85, up));
      outgoingLight = mix(outgoingLight, reflection, .82 * lip);
      diffuseColor.a = mix(diffuseColor.a, max(.56, diffuseColor.a), lip);
    }`,
  }), { scale: 2.8, maxVar: .56, minR: .145, grazing: .38, centroid: true });
  const amber = specAA(phys({
    color: 0xffffff, roughness: .16, clearcoat: .42, clearcoatRoughness: .19, transparent: true, depthWrite: false,
  }, {
    shade: false, glow: { back: .24, fwd: .44, pow: 3.4 }, glowTint: [.42, .085, .007],
    vPars: 'varying vec3 vTeaP; varying vec3 vTeaN;',
    vMain: 'vTeaP = position; vTeaN = normal;',
    fPars: 'varying vec3 vTeaP; varying vec3 vTeaN;',
    fColor: /* glsl */`{
      float rr = clamp(length(vTeaP.xz) / .0268, 0., 1.);
      float isTop = smoothstep(.65, .92, vTeaN.y);
      vec3 deep = vec3(.076, .013, .0016), edge = vec3(.29, .064, .0065);
      vec3 sideCol = mix(deep * .84, edge * .92, smoothstep(.012, .072, vTeaP.y));
      vec3 topCol = mix(deep * .92, edge * 1.05, smoothstep(.44, .98, rr));
      float op = mix(.90, mix(.95, .84, smoothstep(.58, .98, rr)), isTop);
      diffuseColor = vec4(mix(sideCol, topCol, isTop), op);
    }`,
  }), { scale: 2.6, ccScale: 2.8, maxVar: .54, minR: .16, grazing: .37, centroid: true });
  const teaGlass = (x, z, ry, fill) => {
    const g = new THREE.Group(); g.position.set(x, Y, z); g.rotation.y = ry;
    const hTea = .008 + .082 * fill;
    // Вращаем мениск со скруглённым переходом от стенки к поверхности.
    const teaM = mesh(lathe([
      [0, .0085], [.0244, .0085], [.0258, .012], [.0268, hTea - .001],
      [.0268, hTea + .0004], [.0263, hTea + .0008], [.0242, hTea + .0002], [.016, hTea], [0, hTea],
    ], 40), amber, { cast: false, receive: false });
    teaM.renderOrder = 3; teaM.userData.live = true;
    // Прозрачные слои остаются вне общей сетки стекла с записью глубины.
    const gl = mesh(glassG, glassM, { cast: false, receive: false });
    gl.renderOrder = 4; gl.userData.live = true;
    const sp = mesh(spoonG, M.silver, { cast: false, receive: false });
    sp.position.set(.010, .078, -.004); sp.rotation.set(-1.30, .8, 0, 'YXZ');
    g.add(mesh(holderG, holderSilverM, { name: 'подстаканник' }), teaM, gl, sp);
    root.add(g);
  };
  teaGlass(-.13, -.345, .9, .74); teaGlass(-1.08, .06, 2.2, .52);
  // Тяжёлый старинный хрустальный графин вишнёвой наливки (выразительное толстое стекло, кольцевые грани на горлышке, хрустальная пробка) и две рюмки
  {
    const g = new THREE.Group(); g.position.set(-.115, Y, -.135);
    const carafeGlass = M.glass({ color: 0xf4f6f4, min: .16, max: .82, pow: 1.85, spec: 1.28, env: 1.55, rough: .028, depth: false });
    const stopperGlass = M.glass({ color: 0xf6f8f8, min: .26, max: .88, pow: 1.55, spec: 1.40, env: 1.75, rough: .025, depth: false });
    const rimGlass = M.glass({ color: 0xf2f5f4, min: .13, max: .74, pow: 2.0, spec: 1.15, env: 1.40, rough: .03, depth: false });
    const cordial = mesh(lathe([[0, .011], [.041, .011], [.0475, .018], [.0495, .042], [.046, .066], [.030, .090], [0, .092]], 36, { smoothPts: 24 }), phys({ color: new THREE.Color(.17, .006, .012), roughness: .05, clearcoat: .95, clearcoatRoughness: .03 }, { shade: false, glow: { back: .34, fwd: .8, pow: 3 }, glowTint: [.30, .004, .007] }), { cast: false });
    // Толстое массивное донце + плавное тулово с гранями + 2 хрустальных кольца на горлышке + расширенный венчик
    const body = mesh(lathe([
      [0, .001], [.045, .001], [.047, .005], [.0505, .012], [.0532, .040], [.0492, .070], [.031, .099],
      [.0162, .122], [.0145, .134], [.0172, .137], [.0140, .140], [.0136, .150], [.0166, .153], [.0136, .156],
      [.0144, .176], [.0228, .186], [.0212, .1878], [.0128, .176], [.0118, .150], [.0140, .123], [.028, .100], [0, .097],
    ], 48, { smoothPts: 42, shape: (a, t, p) => 1 + .032 * (Math.abs(Math.sin(a * 6)) - .5) * smooth(.008, .024, p.y) * smooth(.086, .060, p.y) }), carafeGlass, { cast: true });
    body.renderOrder = 4;
    const baseDisc = mesh(lathe([[0, .001], [.0445, .001], [.0460, .009], [.0420, .011], [0, .011]], 44), stopperGlass, { cast: false });
    baseDisc.renderOrder = 3;
    const stopper = mesh(put(lathe([[.0108, 0], [.0116, .014], [.0068, .021], [.0162, .034], [.0192, .046], [.0142, .059], [0, .064]], 10), [0, .172, 0]), stopperGlass, { cast: false });
    stopper.renderOrder = 5;
    g.add(cordial, baseDisc, body, stopper);
    root.add(g);
    for (const [x, z, f] of [[-.245, -.075, 1], [-.055, -.235, 0]]) {
      const q = new THREE.Group(); q.position.set(x, Y, z);
      const rg = mesh(lathe([[0, .001], [.0185, .001], [.0200, .0035], [.0052, .007], [.0032, .018], [.0038, .028], [.0115, .036], [.0160, .048], [.0175, .064], [.0165, .0645], [.0148, .049], [.0098, .0375], [0, .034]], 28), rimGlass, { cast: false });
      rg.renderOrder = 4; q.add(rg);
      if (f) q.add(mesh(lathe([[0, .0345], [.0096, .038], [.0142, .049], [.0148, .053], [0, .053]], 20), phys({ color: new THREE.Color(.20, .007, .013), roughness: .05, clearcoat: .9 }, { shade: false, glow: { back: .4, fwd: .8, pow: 3 }, glowTint: [.34, .006, .008] }), { cast: false }));
      root.add(q);
    }
  }
  await breathe();

  // ── Лимон, пирог, баранки ──
  const plate = lathe([[0, .0062], [.052, .0060], [.058, .0088], [.084, .0146], [.0892, .0160], [.0912, .0170], [.0914, .0180], [.0896, .0188], [.0835, .0172]].concat([[.057, .0048], [.050, 0], [.047, 0], [.046, .0030], [0, .0034]]), 56); add(plate, M.china('saucer'), [.115, Y, .385], .5, { name: 'тарелочка с лимоном' });
  { const lt = lemon(), rind = std({ color: 0xe3b524, roughness: .45 }, { shade: false }), flesh = std({ map: lt, roughness: .3 }, { shade: false, glow: { back: .7, fwd: .8, pow: 3 } }); const slice = (x, y, z, rx, ry) => { const g = new THREE.Group(); g.add(mesh(put(new THREE.CylinderGeometry(.0265, .0265, .0036, 24, 1, true), [0, 0, 0]), rind), mesh(put(new THREE.CircleGeometry(.0265, 24), [0, .0018, 0], [-Math.PI / 2, 0, 0]), flesh, { cast: false }), mesh(put(new THREE.CircleGeometry(.0265, 24), [0, -.0018, 0], [Math.PI / 2, 0, 0]), flesh, { cast: false })); g.position.set(.115 + x, Y + y, .385 + z); g.rotation.set(rx, ry, 0); root.add(g); }; slice(-.026, .0085, .012, .05, 0); slice(-.006, .0128, .016, .20, .5); slice(.016, .0175, .020, .30, 1.0); const half = new THREE.Group(); half.add(mesh(put(new THREE.SphereGeometry(.0272, 20, 10, 0, TAU, 0, Math.PI / 2), [0, 0, 0], [0, 0, 0], [1, 1.12, 1]), rind), mesh(put(new THREE.CircleGeometry(.0268, 24), [0, 0, 0], [Math.PI / 2, 0, 0]), flesh, { cast: false })); half.position.set(.120, Y + .0290, .352); half.rotation.set(-1.85, .3, 0, 'YXZ'); root.add(half); }
  add(put(plate.clone(), [0, 0, 0], [0, 0, 0], 1.42), M.china('saucer'), [-.96, Y, -.19], 0, { name: 'блюдо' });
  { const pie = buildPie(); pie.position.set(-.96, Y + .0118, -.19); root.add(pie); }
  { const bag = std({ color: 0xc58a43, roughness: .42 }, { shade: false, fColor: 'diffuseColor.rgb *= .80 + .38*smoothstep(-.4, 1., normalize(vWPos - vec3(0.)).y) + .10*sin(vWPos.x*300.);' }), g = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i < 6 ? .040 : .016; g.push(put(new THREE.TorusGeometry(.0225, .0082, 8, 18), [Math.cos(a) * d, .017 + (i < 6 ? (i % 2) * .009 : .026 + (i - 6) * .005), Math.sin(a) * d], [Math.PI / 2 + r.range(-.38, .38), 0, r.range(-.38, .38)])); } add(g, bag, [.755, Y + .004, -.30], 0, { name: 'баранки' }); add(put(plate.clone(), [0, 0, 0], [0, 0, 0], .95), M.china('saucer'), [.755, Y, -.30]); }

  // ── Книга, пенсне, письмо (плоские листы не отбрасывают тень сами на себя и лежат чисто выше складок скатерти — ноль артефактов!) ──
  const book = buildBook(); book.group.position.set(-.60, Y, .245); book.group.rotation.y = .16; root.add(book.group);
  { const g = [], wire = .00095; for (const s of [-1, 1]) g.push(put(new THREE.TorusGeometry(.0185, wire, 5, 24), [s * .0265, 0, 0], [0, 0, 0], [1, .86, 1])); g.push(tube([[-.0095, .006, 0], [-.006, .0135, .001], [0, .0158, .002], [.006, .0135, .001], [.0095, .006, 0]], .0011, 5, { steps: 10 })); for (const s of [-1, 1]) g.push(tube([[s * .0085, .004, 0], [s * .0062, -.002, -.004], [s * .0066, -.009, -.006]], .0011, 4, { steps: 6 })); g.push(put(new THREE.TorusGeometry(.0026, .0006, 4, 10), [.0465, .003, 0])); const p = new THREE.Group(); p.add(mesh(merge(g), M.brass, { name: 'пенсне' })); const lens = []; for (const s of [-1, 1]) lens.push(put(new THREE.CircleGeometry(.0182, 20), [s * .0265, 0, 0], [0, 0, 0], [1, .86, 1])); p.add(mesh(merge(lens), M.glass({ min: .04, max: .50, env: 1.0 }), { cast: false })); const cord = []; let c = V(.0465, 0, 0); const pts = [c]; for (let i = 1; i < 18; i++) pts.push(V(.0465 + i * .0088 + .010 * Math.sin(i * .7), -.0008, .018 * Math.sin(i * .52) + i * .0019)); cord.push(put(tube(pts, .00085, 4, { steps: 32 }), [0, 0, 0])); p.position.set(-.375, Y + .0045, .285); p.rotation.set(-Math.PI / 2 + .13, 0, .35, 'YXZ'); p.rotation.order = 'YXZ'; p.rotation.set(-Math.PI / 2 + .12, -.5, 0); detail.add(p); const cm_ = mesh(merge(cord), std({ color: 0x17120f, roughness: .8 }, { shade: false }), { name: 'шнурок', cast: false }); cm_.position.set(-.375, Y + .0024, .285); cm_.rotation.y = -.5; detail.add(cm_); }
  { const lp = letterPage(), g = sheet(8, 16, (u, v) => { const x = (u - .5) * .128, z = (v - .5) * .182, k = Math.abs(((v * 3) % 1) - .5) * 2; return V(x, .0016 + .0072 * (1 - k) * (v < .34 || v > .67 ? 1 : .25) + .010 * smooth(.72, 1, v), z); }, { uv: (u, v) => [u, 1 - v], up: true }); add(g, std({ map: lp, roughness: .9, side: THREE.DoubleSide }, { shade: false, glow: { back: .26, fwd: .18 } }), [-1.10, Y + .0065, .265], .62, { name: 'письмо', cast: false }, detail); const env = sheet(1, 1, (u, v) => V((u - .5) * .155, 0, (v - .5) * .10), { up: true }); add([env, put(tube([[-.0775, .0012, -.05], [0, .0016, .006], [.0775, .0012, -.05]], .0007, 4))], std({ color: 0xd9cbab, roughness: .92, side: THREE.DoubleSide }, { shade: false }), [-1.16, Y + .0048, .335], .2, { name: 'конверт', cast: false }, detail); }

  // ── Салфетки (слои чисто выше shadow-bias скатерти — ноль самопересечений и тёмных штрихов!) ──
  const napkin = (x, z, ry, kind) => {
    const g = sheet(16, 14, (u, v) => {
      const a = u - .5, b = v - .5;
      if (kind) {
        const q = Math.exp(-(a * a * 9 + b * b * 14));
        return V(a * .19 + .010 * Math.sin(b * 16), .0078 + q * .034 * (1 + .5 * Math.sin(a * 24 + b * 9)) + .009 * Math.abs(Math.sin(a * 13 - b * 19)) * (1 - q), b * .17 + .012 * Math.sin(a * 15));
      }
      return V(a * .19, .0126 + .0016 * Math.sin(b * 5 + a * 3) + .0022 * smooth(.28, .5, Math.abs(a)) * Math.sin(b * 8) + .0020 * smooth(.3, .5, b), b * .135 + .003 * Math.sin(a * 9));
    }, { uv: (u, v) => [u * .19, v * .15], up: true });
    add(g, M.cloth(0xf3ecdc, { shade: false }), [x, Y + .0014, z], ry, { name: 'салфетка', cast: false });
    if (!kind) {
      const bot = sheet(10, 8, (u, v) => {
        const a = u - .5, b = v - .5;
        return V(a * .194 + .006, .0078 + .0007 * Math.sin(a * 6 + b * 4), b * .140 + .007);
      }, { uv: (u, v) => [u * .19, v * .15], up: true });
      add(bot, M.cloth(0xeee6d4, { shade: false }), [x, Y + .0014, z], ry + .04, { cast: false });
    }
  }; napkin(-.985, .40, -.2, 0); napkin(.285, -.415, .5, 1); napkin(.73, .445, .1, 0);
  // ── Пионы и пышные живые 3D-ветки вишни в вазе ──
  root.add(buildBouquet(r)); root.children.at(-1).position.set(-.445, Y, -.16);
  // Лепестки, упавшие на скатерть (мягкое смешивание + polygonOffset, без ряби)
  const fall = []; for (let i = 0; i < 54; i++) { const x = r.range(-1.25, 1.2), z = r.range(-.52, .52); fall.push({ p: V(x + T.x, T.y + .0042, z + T.z), face: V(r.gauss() * .04, 1, r.gauss() * .04).normalize(), roll: r() * TAU, size: r.range(.013, .019), bend: 0, ao: 1, phase: r(), n: V(0, 1, 0), tile: [r() < .5 ? .01 : .51, .01, .48, .98] }); }
  const fallMat = cardMaterial(petalTex(), { px: '256., 128.', glow: { back: .20, fwd: .24, pow: 4 } });
  fallMat.transparent = true; fallMat.alphaTest = .04; fallMat.alphaToCoverage = false; fallMat.depthWrite = false; fallMat.polygonOffset = true; fallMat.polygonOffsetFactor = -2; fallMat.polygonOffsetUnits = -2;
  const fm = cards(fall, fallMat, { cast: false, bowl: false }); fm.renderOrder = 2; fm.position.copy(root.position).negate(); detail.add(fm);
  return { root, detail, cups, book, samovarAt: [sv.x, trayY - .0010, sv.z, sv.ry], lampAt: [.20, Y, -.265] };
}

function buildBook() {
  const group = new THREE.Group(); group.name = 'книга'; const w = .128, h = .186, thick = .013;
  const curve = (s, lift = 1) => (u, v) => { const x = u * w, y = .0042 + thick * lift * (.42 + .58 * Math.pow(Math.sin(Math.min(1, u * 1.25 + .06) * Math.PI * .5), .7)) * (1 - .34 * u * u) - thick * .5 * lift * Math.exp(-u * 16); return V(s * x, y, (v - .5) * h); };
  const page = s => sheet(26, 6, curve(s), { uv: (u, v) => [s > 0 ? u : 1 - u, 1 - v], up: true }), paperM = i => std({ map: bookPage(i), roughness: .92, side: THREE.DoubleSide }, { shade: false, glow: { back: .12, fwd: .1 } }); group.add(mesh(page(-1), paperM(0), { name: 'титул' }), mesh(page(1), paperM(1), { name: 'первое действие' }));
  const edge = []; for (const s of [-1, 1]) { const f = curve(s); for (const e of [0, 1]) edge.push(sheet(26, 1, (u, v) => { const p = f(u, e); return V(p.x, lerp(.0034, p.y, v), p.z); })); edge.push(sheet(6, 1, (u, v) => { const p = f(1, u); return V(p.x, lerp(.0034, p.y, v), p.z); })); } group.add(mesh(merge(edge), std({ color: 0xd9c9a2, roughness: .95, side: THREE.DoubleSide }, { shade: false, fColor: '{ float py = vWPos.y * 1500., fw = fwidth(py); float pg = mix(.5, smoothstep(.5 - fw, .5 + fw, fract(py)), 1. - smoothstep(.35, .95, fw)); diffuseColor.rgb *= .84 + .16 * pg; }' }), { cast: false })); const cover = []; for (const s of [-1, 1]) cover.push(put(beam(w + .007, .0026, h + .011, .001), [s * (w / 2 + .0035), .0020, 0])); cover.push(put(beam(.016, .0022, h + .011, .001), [0, .0014, 0])); group.add(mesh(merge(cover), std({ color: 0x3f2a22, roughness: .62 }, { shade: false }), { name: 'переплёт' }));
  // живая страница: приподнимается по порыву
  const leafG = sheet(22, 8, (u, v) => V(u * w * .985, 0, (v - .5) * h * .995), { uv: (u, v) => [u, 1 - v], up: true }), uLift = { value: 0 }, f = 'vec3 pg(vec3 p, float L, float t){ float u = p.x/.126, a = L*(.25 + 1.25*u) + .05*L*sin(t*9. + p.z*26.)*u; float base = .0042 + .013*(.42 + .58*pow(sin(min(1., u*1.25 + .06)*1.5708), .7))*(1. - .34*u*u) - .0065*exp(-u*16.); return vec3(p.x*cos(a*.72), base + .0005 + sin(a*.72)*p.x*.92, p.z + .004*L*u*sin(t*4.)); }';
  const lm = std({ map: bookPage(1), roughness: .92, side: THREE.DoubleSide }, { shade: false, glow: { back: .4, fwd: .35 }, uniforms: { uLift }, vPars: 'uniform float uLift;\n' + f, vMain: 'transformed = pg(position, uLift, uTime);', vNormal: '{ vec3 a = pg(position, uLift, uTime), b = pg(position + vec3(.004,0.,0.), uLift, uTime), c = pg(position + vec3(0.,0.,.004), uLift, uTime); objectNormal = normalize(cross(c - a, b - a)); }' }); const leaf = mesh(leafG, lm, { name: 'живая страница' }); leaf.customDepthMaterial = shadowTwin(lm); group.add(leaf); return { group, uLift, lift: 0 };
}

function buildBouquet(q) {
  const g = new THREE.Group(); g.name = 'букет пионов';
  const vase = mesh(lathe([[0, .003], [.034, .003], [.036, 0], [.039, .001], [.040, .008], [.050, .034], [.0525, .066], [.045, .102], [.0325, .130], [.0310, .148], [.0400, .166], [.0385, .1668], [.0295, .148], [.031, .130], [.043, .101], [.0500, .066], [.047, .036], [0, .012]], 36, { smoothPts: 36 }), phys({ color: new THREE.Color(.40, .50, .56), roughness: .24, clearcoat: .55, clearcoatRoughness: .16 }, { shade: true, fColor: 'diffuseColor.rgb *= .84 + .22*sin(vWPos.y*70. + sin(vWPos.x*50.)*1.2);' })); g.add(vase);
  const pm = std({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }, { shade: true, glow: { back: .38, fwd: .30, pow: 3.2 }, thin: .30 });
  const fl = [], st = [], cal = [], stam = [];
  const orient = (x, y, z) => { const d = V(x, y - .13, z).normalize(); return new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(d.x * .9, d.y + .25, d.z * .9).normalize()), 'YXZ'); };
  const at = (x, y, z, s, seed, bl, open = false) => {
    const e = orient(x, y, z);
    fl.push(put(peony(seed, s, bl), [x, y, z], [e.x, e.y, e.z]));
    cal.push(put(peonyCalyx(s), [x, y, z], [e.x, e.y, e.z]));
    if (open) stam.push(put(new THREE.SphereGeometry(.010 * s, 10, 8), [x, y + .012 * s, z], [e.x, e.y, e.z], [1, .6, 1]));
    st.push(tube([[x * .1, .07, z * .1], [x * .32, .16, z * .32], [x * .75, y * .72 + .03, z * .75], [x, y + .002, z]], .0026, 6, { steps: 12 }));
  };
  // Пышный, собранный, живописный букет садовых пионов (без торчащих веток — только нежные цветы и глянцевые листья!)
  at(-.078, .236, .054, 1.04, 5, .28, true);
  at(.068, .248, .056, 1.00, 8, .10, true);
  at(-.012, .306, -.018, 1.08, 12, .38);
  at(.048, .292, -.058, .94, 17, .06);
  at(-.064, .288, -.056, .92, 27, .18, true);
  at(.004, .202, .108, .92, 21, .20);
  at(-.108, .204, -.044, .88, 33, .12);
  at(.108, .216, -.042, .88, 41, .34);
  at(.014, .244, -.106, .88, 52, .24);
  g.add(mesh(merge(fl), pm, { name: 'лепестки пионов' }));
  if (stam.length) g.add(mesh(merge(stam), std({ color: 0xe6ba42, roughness: .75 }, { shade: true }), { cast: false, name: 'тычинки пионов' }));
  // Скульптурные глянцевые листья пиона, мягко обрамляющие букет вокруг горлышка вазы
  const leafGeo = (len, w) => sheet(6, 5, (u, v) => {
    const t = (u - .5) * 2, wid = Math.sin(Math.pow(v, .68) * Math.PI) * w;
    return V(t * wid, Math.sin(v * Math.PI * .78) * len * .28 - v * v * len * .36 + t * t * .0035, v * len);
  });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996 + q.range(-.15, .15), r0 = .026 + q() * .022, y0 = .156 + q() * .062;
    const len = q.range(.064, .108), w = len * q.range(.24, .34);
    cal.push(put(leafGeo(len, w), [Math.sin(a) * r0, y0, Math.cos(a) * r0], [q.range(-.30, .24), a, q.range(-.22, .22)]));
  }
  g.add(mesh(merge(cal), std({ color: 0x395129, roughness: .48, side: THREE.DoubleSide }, { shade: true, glow: { back: .24, fwd: .20, pow: 3 } }), { name: 'листья и чашелистики пионов' }));
  g.add(mesh(merge(st), std({ color: 0x455329, roughness: .78 }, { shade: true }), { cast: false, name: 'стебли' }));
  return g;
}
