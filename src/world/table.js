// Летний стол: тяжёлая льняная скатерть, фарфор, стекло, вишня, варенье, книга, пионы.
// Координаты — от середины стола; +z к дому, −z к саду.
import * as THREE from 'three';
import { rng, V, merge, put, beam, lathe, latheHard, tube, sheet, mesh, smooth, clamp, lerp, damp, tint, TAU } from '../core/util.js';
import { TABLE as T, SAMOVAR } from './layout.js';
import { std, phys, enliven, shadowTwin, G } from '../render/shading.js';
import { M } from './materials.js';
import { laceEdge, linen, applyRep, bookPage, letterPage, lemon } from './textures.js';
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
  // кружевная кайма по периметру
  const loop = [], A = W + HANG, B = D + HANG, step = .024; for (let s = -A; s < A; s += step) loop.push([s, B, 0, 1]); for (let t = B; t > -B; t -= step) loop.push([A, t, 1, 0]); for (let s = A; s > -A; s -= step) loop.push([s, -B, 0, -1]); for (let t = -B; t < B; t += step) loop.push([-A, t, -1, 0]); loop.push(loop[0]);
  const per = (loop.length - 1) * step, reps = Math.round(per / .37), lw = [], lo = []; const e = sheet(loop.length - 1, 3, (u, v, i, j) => { const [s, t, ds, dt] = loop[i], near = 1 - Math.min(1, (A - Math.abs(s)) / .03), near2 = 1 - Math.min(1, (B - Math.abs(t)) / .03), q = v * LACE; const [p, k, d] = drape(s + Math.sign(s) * q * (ds ? 1 : near), t + Math.sign(t) * q * (dt ? 1 : near2)); lw.push(k); lo.push(d.x, d.z); return p; }, { uv: (u, v) => [u * reps, 1 - v] }); e.setAttribute('aW', new THREE.Float32BufferAttribute(lw, 1)); e.setAttribute('aO', new THREE.Float32BufferAttribute(lo, 2)); return [g, e];
}
function cloth() {
  const move = { vPars: 'attribute float aW; attribute vec2 aO; varying float vHang;', vMain: /* glsl */`{ vec3 wp = (modelMatrix*vec4(position,1.)).xyz; float s = swayAt(wp.xz), k = aW*aW; float w = s*.055*(.6 + .4*sin(uTime*1.9 + wp.x*3.1 + wp.z*4.3)) + uWind.z*.012*sin(uTime*3.7 + wp.x*8. - wp.z*6.); transformed.xz += (aO*w + uWind.xy*s*.035)*k; transformed.y += abs(w)*k*.22; vHang = aW; }` };
  const l = applyRep(linen()), [g, e] = clothGeometry();
  const mat = std({ map: l.map, normalMap: l.normalMap, normalScale: new THREE.Vector2(.42, .42), roughness: .93, color: new THREE.Color(1, .985, .955), side: THREE.DoubleSide }, { shade: false, taps: [9, 18], ...move, glow: { back: .30, fwd: .24, pow: 3 }, fPars: 'varying float vHang;',
    fNormal: /* glsl */`{ vec2 q = vMapUv/5.; vec2 c = (fract(q/vec2(.44,.375) + .5) - .5)*vec2(.44,.375); vec2 n = -c/.0042*exp(-c*c/(2.*.0042*.0042))*.16; float wv = sin(q.x*21. + 2.*sin(q.y*9.))*.012 + sin(q.y*27. + 1.7*sin(q.x*7.))*.012; normal = normalize(normal + (1. - min(1., vHang*4.))*((viewMatrix*vec4(1.,0.,0.,0.)).xyz*(n.x + wv) + (viewMatrix*vec4(0.,0.,1.,0.)).xyz*(n.y + wv))); }` });
  const m = mesh(g, mat, { name: 'скатерть' }); m.customDepthMaterial = shadowTwin(mat);
  const lace = std({ map: laceEdge(), transparent: true, alphaTest: .03, depthWrite: false, roughness: .9, color: new THREE.Color(1, .985, .955), side: THREE.DoubleSide }, { shade: false, ...move, glow: { back: .42, fwd: .34, pow: 3 }, fPars: 'varying float vHang;' });
  const n = mesh(e, lace, { name: 'кружево' }); n.renderOrder = 3; n.customDepthMaterial = shadowTwin(lace, { map: laceEdge(), alphaTest: .28 }); return [m, n];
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
    const m = phys({ color: 0xffffff, roughness: .04, clearcoat: .38, clearcoatRoughness: .03, envMapIntensity: .68, transparent: true, side: THREE.FrontSide }, {
      shade: false, glow: { back: .52, fwd: .78, pow: 3.2 },
      uniforms: { uTea: this.uTea, uTeaRim: this.uTeaRim, uConc: this.uConc, uRip: this.uRip, uImp: this.uImp },
      vPars: 'varying vec2 vR; varying float vMen;',
      vMain: 'vR = position.xz; vMen = smoothstep(.78, 1., length(position.xz));',
      fPars: 'uniform vec3 uTea, uTeaRim; uniform float uConc, uRip; uniform vec2 uImp; varying vec2 vR; varying float vMen;',
      fColor: /* glsl */`{
        float rr = clamp(length(vR), 0., 1.);
        // Закон Бугера–Ламберта: в центре чашка глубже и гуще, к фарфоровой стенке свет проходит сквозь тонкий янтарный слой
        float depth = sqrt(max(.04, 1. - rr * rr * .92));
        vec3 deepCol = mix(uTeaRim, uTea, smoothstep(.20, .92, depth));
        // Лёгкая тёплая каёмка мениска и микро-пенка при наливании
        float foam = smoothstep(.85, .98, rr) * uRip * (.45 + .55 * sin(atan(vR.y, vR.x) * 19. + uTime * 3.5)) * smoothstep(.05, .35, uConc);
        vec3 col = mix(deepCol, mix(vec3(.88, .70, .42), uTeaRim * 1.22, .45), foam * .45 + vMen * .14 * smoothstep(.05, .3, uConc));
        // Чистый кипяток почти прозрачен с едва тёплым отблеском фарфора; заваренный чай — насыщенный прозрачный рубин-янтарь
        float op = mix(mix(.20, .46, vMen), mix(.96, .80, smoothstep(.65, .98, rr)), smoothstep(0., .38, uConc));
        diffuseColor = vec4(col, clamp(op + foam * .22, .18, .98));
      }`,
      fNormal: /* glsl */`{
        vec2 dp = vR - uImp; float q = length(dp);
        float rip = cos(q * 54. - uTime * 19.) * uRip * .14 * exp(-q * 2.2) + sin(vR.x * 8. + uTime * 1.4) * uWind.z * .008;
        vec2 dir = q > 1e-4 ? dp / q : vec2(0., 1.);
        normal = normalize(normal + (viewMatrix * vec4(dir.x * rip, 0., dir.y * rip, 0.)).xyz);
      }`,
    });
    this.tea = mesh(tGeo, m, { cast: false, name: 'чай' }); c.add(this.tea);
    this.steam = steam ? new Steam({ w: .095, h: .21, seed: 4, soft: true }) : null; if (this.steam) { this.steam.position.y = lift + .048; this.group.add(this.steam); }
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
      // Кристальный кипяток в белой фарфоровой чашке
      this.uTea.value.setRGB(.84, .82, .77);
      this.uTeaRim.value.setRGB(.94, .92, .88);
    } else {
      // От медового лёгкого чая через богатый рубиново-янтарный к тёмной густой заварке
      const s = smooth(.02, .95, eff);
      this.uTea.value.setRGB(lerp(.46, .075, s), lerp(.155, .012, s), lerp(.018, .0015, s));
      this.uTeaRim.value.setRGB(lerp(.84, .36, s), lerp(.42, .085, s), lerp(.085, .009, s));
    }
  }
}
function spoon(len = .128) {
  // Цельная старинная серебряная ложечка с гладким плоским черенком (12 сегментов — 0 ступенек и бликов-ряби в стакане!)
  const bowl = put(new THREE.SphereGeometry(.0135, 18, 12), [0, .0038, -len * .5 + .020], [0, 0, 0], [1.0, .26, 1.52]);
  return merge([bowl, tube([[0, .0048, -len * .5 + .037], [0, .0084, -len * .5 + .052], [0, .0076, 0], [0, .0060, len * .35], [0, .0066, len * .5]], t => .0028 + .0026 * smooth(.58, .94, t) * (1 - .42 * smooth(.94, 1, t)), 12, { steps: 18, flat: 1.85 })]);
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
  // Стол под скатертью
  const legs = [beam(T.w - .01, .032, T.d - .01, .006)]; legs[0].translate(0, -.0195, 0); legs.push(put(beam(T.w - .22, .09, .024), [0, -.08, D - .12]), put(beam(T.w - .22, .09, .024), [0, -.08, -D + .12])); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) legs.push(put(lathe([[.020, 0], [.028, .012], [.024, .03], [.034, .06], [.030, .10], [.022, .13], [.028, .3], [.038, .46], [.030, .54], [.042, .57], [.042, .60], [.036, .61], [.036, .74]], 20), [x * (W - .14), -T.y + .001, z * (D - .13)])); add(legs, M.dark, null, 0, { name: 'столешница и ножки' });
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
  // ── Стаканы в подстаканниках: гладкий мельхиоровый подстаканник с мягким чернением (0 ряби при вращении!), чёткое стекло и спокойная ложечка ──
  const holderBandM = std({ color: new THREE.Color(.88, .86, .82), metalness: .78, roughness: .40, envMapIntensity: .82 }, {
    shade: false,
    vPars: 'varying vec3 vLoc;',
    vMain: 'vLoc = position;',
    fPars: 'varying vec3 vLoc;',
    fColor: /* glsl */`{
      // Спокойный старинный ампирный поясок с мягким fwidth-сглаживанием и плавным исчезновением вдали — ноль ряби!
      float ang = atan(vLoc.x, vLoc.z);
      float band = smoothstep(.018, .023, vLoc.y) * smoothstep(.054, .049, vLoc.y);
      float u = ang * 1.27324; // 8 спокойных широких арок вместо 12 мелких зубцов
      float fy = clamp((vLoc.y - .021) / .030, 0., 1.);
      float arch = abs(fy - (.24 + .52 * sqrt(max(0., 1. - pow(fract(u) * 2. - 1., 2.)))));
      float fw = max(.09, fwidth(u) * 2.2 + fwidth(fy) * 2.2);
      float fade = smoothstep(.32, .08, fw);
      float engrave = (1. - smoothstep(.065, .065 + fw, arch)) * band * fade;
      diffuseColor.rgb *= mix(1., .64, engrave * .55);
    }`,
  });
  const teaGlass = (x, z, ry, fill) => {
    const g = new THREE.Group(); g.position.set(x, Y, z); g.rotation.y = ry;
    const hTea = .008 + .082 * fill;
    const amber = phys({ color: 0xffffff, roughness: .04, clearcoat: .88, clearcoatRoughness: .025, envMapIntensity: 1.0, transparent: true, side: THREE.FrontSide }, {
      shade: false, glow: { back: .14, fwd: .24, pow: 4.5 }, glowTint: [.18, .028, .002],
      vPars: 'varying vec3 vTeaP; varying vec3 vTeaN;',
      vMain: 'vTeaP = position; vTeaN = normal;',
      fPars: 'varying vec3 vTeaP; varying vec3 vTeaN;',
      fColor: /* glsl */`{
        float rr = clamp(length(vTeaP.xz) / .0255, 0., 1.);
        float isTop = smoothstep(.65, .92, vTeaN.y);
        vec3 deep = vec3(.048, .008, .0010), edge = vec3(.165, .038, .0045);
        vec3 sideCol = mix(deep * .85, edge * .78, smoothstep(.014, .078, vTeaP.y));
        vec3 topCol = mix(deep * .92, edge * 1.05, smoothstep(.46, .98, rr));
        float op = mix(.88, mix(.94, .80, smoothstep(.58, .98, rr)), isTop);
        diffuseColor = vec4(mix(sideCol, topCol, isTop), op);
      }`,
    });
    const teaM = mesh(latheHard([[0, .0085], [.0232, .0085], [.0242, .012], [.0254, hTea - .0010, 1], [.0254, hTea + .0010, 1], [.0238, hTea + .0002], [.016, hTea], [0, hTea]], 36), amber, { cast: false, receive: false });
    teaM.renderOrder = 3; g.add(teaM);
    // Гладкий точёный корпус подстаканника (без 12-реберного муара на боках!)
    const body = lathe([[0, .001], [.0352, .001], [.0370, .0035], [.0356, .0075], [.0326, .0115], [.0340, .0155], [.0336, .019], [.0342, .036], [.0348, .054], [.0368, .0575], [.0358, .0612], [.0330, .0592], [.0326, .014], [0, .006]], 48);
    g.add(mesh(body, holderBandM));
    const trim = [
      put(new THREE.TorusGeometry(.0354, .0023, 10, 44), [0, .0590, 0], [Math.PI / 2, 0, 0]),
      put(new THREE.TorusGeometry(.0342, .0020, 10, 44), [0, .0146, 0], [Math.PI / 2, 0, 0]),
      tube([[0, .057, .0350], [0, .066, .052], [0, .050, .066], [0, .028, .058], [0, .015, .0350]], t => .0030 + .0012 * Math.sin(t * Math.PI), 10, { steps: 20 }),
      put(new THREE.SphereGeometry(.0042, 10, 8), [0, .066, .048], [0, 0, 0], [1.2, .75, 1.1]),
    ];
    g.add(mesh(merge(trim), M.silver));
    // Однослойное тонкостенное стекло с чётким ободком (0 сортировочной ряби!)
    const gl = mesh(lathe([[.0274, .008], [.0282, .036], [.0292, .072], [.0300, .1068], [.0294, .1080], [.0286, .1068]], 48), M.glass({ min: .07, max: .48, pow: 2.3, env: 1.0, depth: false, side: THREE.FrontSide }), { cast: false, receive: false });
    gl.renderOrder = 4; g.add(gl);
    const sp = mesh(spoonG, M.silver, { cast: false, receive: false }); sp.position.set(.010, .078, -.004); sp.rotation.set(-1.30, .8, 0, 'YXZ'); g.add(sp); root.add(g); return g;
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
  const plate = lathe([[0, .0062], [.052, .0060], [.058, .0088], [.084, .0146], [.0908, .0160], [.0912, .0178], [.0894, .0186], [.0835, .0172]].concat([[.057, .0048], [.050, 0], [.047, 0], [.046, .0030], [0, .0034]]), 48); add(plate, M.china('saucer'), [.115, Y, .385], .5, { name: 'тарелочка с лимоном' });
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
  const g = new THREE.Group(); g.name = 'пионы и вишнёвые ветки';
  const vase = mesh(lathe([[0, .003], [.034, .003], [.036, 0], [.039, .001], [.040, .008], [.050, .034], [.0525, .066], [.045, .102], [.0325, .130], [.0310, .148], [.0400, .166], [.0385, .1668], [.0295, .148], [.031, .130], [.043, .101], [.0500, .066], [.047, .036], [0, .012]], 36, { smoothPts: 36 }), phys({ color: new THREE.Color(.40, .50, .56), roughness: .24, clearcoat: .55, clearcoatRoughness: .16 }, { shade: true, fColor: 'diffuseColor.rgb *= .84 + .22*sin(vWPos.y*70. + sin(vWPos.x*50.)*1.2);' })); g.add(vase);
  const pm = std({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }, { shade: true, glow: { back: .38, fwd: .30, pow: 3.2 }, thin: .30 });
  const fl = [], st = [], cal = [], stam = [], chWood = [], chPet = [], chCore = [], chLeaf = [];
  const orient = (x, y, z) => { const d = V(x, y - .13, z).normalize(); return new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(d.x * .9, d.y + .25, d.z * .9).normalize()), 'YXZ'); };
  const at = (x, y, z, s, seed, bl, open = false) => {
    const e = orient(x, y, z);
    fl.push(put(peony(seed, s, bl), [x, y, z], [e.x, e.y, e.z]));
    cal.push(put(peonyCalyx(s), [x, y, z], [e.x, e.y, e.z]));
    if (open) stam.push(put(new THREE.SphereGeometry(.010 * s, 10, 8), [x, y + .012 * s, z], [e.x, e.y, e.z], [1, .6, 1]));
    st.push(tube([[x * .1, .07, z * .1], [x * .32, .16, z * .32], [x * .75, y * .72 + .03, z * .75], [x, y + .002, z]], .0026, 6, { steps: 12 }));
  };
  // Нежные пастельные садовые пионы (без ярко-розовых бутонов)
  at(-.078, .236, .052, 1.04, 5, .28, true); at(.066, .248, .056, 1.00, 8, .12, true); at(-.014, .292, -.026, 1.06, 12, .42);
  at(.004, .202, .108, .90, 21, .20); at(-.108, .202, -.048, .86, 33, .14); at(.108, .218, -.044, .86, 41, .34); at(.020, .234, -.104, .84, 52, .26);
  g.add(mesh(merge(fl), pm, { name: 'лепестки пионов' }));
  if (stam.length) g.add(mesh(merge(stam), std({ color: 0xe6ba42, roughness: .75 }, { shade: true }), { cast: false, name: 'тычинки пионов' }));
  // Скульптурные глянцевые листья пиона вокруг горлышка вазы (0 альфа-тестовых карточек — 0 ряби!)
  const leafGeo = (len, w) => sheet(6, 5, (u, v) => {
    const t = (u - .5) * 2, wid = Math.sin(Math.pow(v, .68) * Math.PI) * w;
    return V(t * wid, Math.sin(v * Math.PI * .78) * len * .28 - v * v * len * .36 + t * t * .0035, v * len);
  });
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996 + q.range(-.15, .15), r0 = .026 + q() * .020, y0 = .156 + q() * .056;
    const len = q.range(.062, .102), w = len * q.range(.24, .34);
    cal.push(put(leafGeo(len, w), [Math.sin(a) * r0, y0, Math.cos(a) * r0], [q.range(-.30, .26), a, q.range(-.22, .22)]));
  }
  g.add(mesh(merge(cal), std({ color: 0x395129, roughness: .48, side: THREE.DoubleSide }, { shade: true, glow: { back: .24, fwd: .20, pow: 3 } }), { name: 'листья и чашелистики пионов' }));

  // ── Живые плавные ботанические ветки цветущей вишни (Prunus cerasus): мягко поникающие дуги, округлые 5-лепестковые чашечки в зонтиках по 2–3, бутоны и изогнутые листочки! ──
  const addCherryBlossom = (anchor, dir, sz) => {
    const stemLen = q.range(.011, .020);
    const mid = anchor.clone().addScaledVector(dir, stemLen * .55).add(V(q.gauss() * .002, .002, q.gauss() * .002));
    const c = anchor.clone().addScaledVector(dir, stemLen);
    chLeaf.push(tube([anchor, mid, c], .00072, 5, { steps: 5 }));
    const m = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), spin = q() * TAU;
    // Зелёная звёздочка-чашелистик у основания цветка
    chLeaf.push(put(new THREE.SphereGeometry(sz * .22, 6, 5), [c.x - dir.x * sz * .06, c.y - dir.y * sz * .06, c.z - dir.z * sz * .06], [0, 0, 0], [1, .6, 1]));
    // 5 по-настоящему округлых обратнояйцевидных лепестков вишни с нежной выемкой на кончике и тёплым румянцем у основания!
    for (let pi = 0; pi < 5; pi++) {
      const a = spin + pi * TAU / 5 + q.range(-.06, .06);
      const pg = sheet(6, 5, (u, v) => {
        const t = (u - .5) * 2;
        // Классический округлый профиль лепестка вишни: узкий ноготок у центра → широкая округлая пластинка → нежная выемка на вершинке
        const widen = Math.pow(Math.sin(Math.pow(v, .55) * Math.PI), .72) * (.42 + .58 * smooth(0, .48, v));
        const notch = 1 - .13 * Math.exp(-t * t * 11) * smooth(.65, 1, v);
        const w = sz * .60 * widen;
        const r_ = sz * (.06 + v * .96 * notch);
        const cup = sz * (.30 * Math.sin(v * Math.PI * .70) + .09 * (1 - t * t) * Math.sin(v * Math.PI));
        return V(t * w, cup + pi * .00022, r_);
      });
      const col = new Float32Array(pg.attributes.position.count * 3), uv = pg.attributes.uv;
      for (let k = 0; k < col.length / 3; k++) {
        const vv = uv.getY(k);
        // Нежнейший кремово-розоватый оттенок в глубине венчика → чистый белый к краю лепестка
        const f = smooth(.05, .62, vv);
        col[k * 3]     = lerp(.94, .99, f);
        col[k * 3 + 1] = lerp(.84, .97, f);
        col[k * 3 + 2] = lerp(.83, .95, f);
      }
      pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      pg.rotateY(a); pg.applyQuaternion(m); pg.translate(c.x, c.y, c.z); chPet.push(pg);
    }
    // Пышный пучок тонких тычинок с золотистыми пыльниками
    for (let si = 0; si < 6; si++) {
      const sa = si * TAU / 6 + q.range(-.2, .2), spread = sz * .30;
      const tip = V(Math.cos(sa) * spread, sz * .38, Math.sin(sa) * spread).applyQuaternion(m).add(c);
      chCore.push(put(new THREE.SphereGeometry(sz * .078, 5, 4), [tip.x, tip.y, tip.z]));
    }
    chCore.push(put(new THREE.SphereGeometry(sz * .15, 6, 5), [c.x + dir.x * sz * .10, c.y + dir.y * sz * .10, c.z + dir.z * sz * .10], [0, 0, 0], [1, .6, 1]));
  };
  const addCherryUmbel = (node, mainDir, count, scale = 1) => {
    for (let u = 0; u < count; u++) {
      // Направляем цветки в естественной чашеобразной полусфере (немного наружу и вверх к зрителю, не сплющенно в небо)
      const d = mainDir.clone().add(V(q.gauss() * .68, q.range(-.08, .55), q.range(-.35, .65))).normalize();
      if (u === count - 1 && q() < .22) {
        // Округлый кремово-розовый нераспустившийся бутон на тонкой ножке
        const bp = node.clone().addScaledVector(d, .012);
        chLeaf.push(tube([node, bp], .0007, 4, { steps: 3 }));
        const bg = put(new THREE.SphereGeometry(.0062 * scale, 10, 8), [bp.x, bp.y, bp.z], [0, 0, 0], [1, 1.22, 1]);
        const bc = new Float32Array(bg.attributes.position.count * 3);
        for (let k = 0; k < bc.length / 3; k++) { bc[k * 3] = .96; bc[k * 3 + 1] = .86; bc[k * 3 + 2] = .86; }
        bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
        chPet.push(bg);
      } else {
        addCherryBlossom(node, d, q.range(.0165, .0220) * scale);
      }
    }
  };
  // 5 изящно восходящих, естественно изогнутых веток вишни компактного букетного силуэта (пышное живое соцветие над пионами, без торчащих вбок «усов»!)
  const cherrySpecs = [
    [[0, .10, 0], [.012, .22, -.016], [.042, .33, -.032], [.088, .42, -.026], [.138, .465, -.008], [.172, .458, .010]],
    [[0, .10, 0], [-.014, .22, -.014], [-.048, .32, -.034], [-.098, .40, -.042], [-.146, .430, -.032], [-.174, .412, -.018]],
    [[0, .10, 0], [.014, .21, .018], [.056, .30, .042], [.104, .36, .048], [.148, .372, .036], [.170, .354, .024]],
    [[0, .10, 0], [-.008, .23, -.010], [-.014, .35, -.026], [.014, .45, -.038], [.048, .505, -.042], [.076, .502, -.034]],
    [[0, .10, 0], [-.018, .21, .014], [-.062, .295, .034], [-.112, .352, .042], [-.148, .354, .030]],
  ];
  for (let bi = 0; bi < cherrySpecs.length; bi++) {
    const pts = cherrySpecs[bi].map(p => V(...p)), crv = new THREE.CatmullRomCurve3(pts);
    chWood.push(tube(pts, t => .0028 - .0019 * Math.pow(t, .85), 7, { steps: 26 }));
    // 2 коротких естественных боковых веточки, плотно усыпанных цветущими зонтиками
    for (const [t0, sideSign, lift] of [[.44, bi % 2 ? -1 : 1, .048], [.70, bi % 2 ? 1 : -1, .038]]) {
      const a = crv.getPoint(t0), tang = crv.getTangent(t0);
      const out = V(tang.x * .38 + sideSign * .034, lift, tang.z * .38 + q.range(-.024, .024));
      const b = a.clone().add(out), mid = a.clone().lerp(b, .52).add(V(0, .012, 0));
      const tip = b.clone().add(V(sideSign * .014, -.004, q.range(-.010, .010)));
      chWood.push(tube([a, mid, b, tip], t => .0016 - .0009 * t, 6, { steps: 12 }));
      const sub = new THREE.CatmullRomCurve3([a, mid, b, tip]);
      for (const st_ of [.30, .62, .94]) {
        const p = sub.getPoint(st_), td = sub.getTangent(st_);
        addCherryUmbel(p, V(td.x * .35, .75, .28).normalize(), st_ > .8 ? 3 : 3, .95);
      }
      for (const lt_ of [.48, .86]) {
        const p = sub.getPoint(lt_), ld = V(q.gauss() * .7, q.range(.2, .8), q.gauss() * .7).normalize();
        const lm = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ld);
        const lf = leafGeo(q.range(.032, .046), q.range(.010, .014));
        lf.rotateX(-Math.PI / 2); lf.applyQuaternion(lm); lf.translate(p.x, p.y, p.z); chLeaf.push(lf);
      }
    }
    // Пышные букетные соцветия-зонтики вдоль всей цветущей части дуги ветки
    for (const mt of [.32, .45, .58, .71, .84, .96]) {
      const p = crv.getPoint(mt), td = crv.getTangent(mt);
      addCherryUmbel(p, V(td.x * .30, .78, .32).normalize(), mt > .90 ? 3 : 4, mt > .88 ? .90 : 1.0);
    }
    // 2 юных листочка у верхушки главной ветки
    for (const lt of [.72, .94]) {
      const p = crv.getPoint(lt), ld = V(q.gauss() * .8, q.range(.15, .75), q.gauss() * .8).normalize();
      const lm = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ld);
      const lf = leafGeo(q.range(.038, .054), q.range(.012, .016));
      lf.rotateX(-Math.PI / 2); lf.applyQuaternion(lm); lf.translate(p.x, p.y, p.z); chLeaf.push(lf);
    }
  }
  g.add(mesh(merge(st), std({ color: 0x455329, roughness: .78 }, { shade: true }), { cast: false, name: 'стебли' }));
  g.add(mesh(merge(chWood), std({ color: 0x4d3428, roughness: .72 }, { shade: true }), { cast: false, name: 'вишнёвые ветки' }));
  g.add(mesh(merge(chPet), std({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }, { shade: true, glow: { back: .46, fwd: .38, pow: 3.0 } }), { cast: false, name: 'цветки вишни в вазе' }));
  g.add(mesh(merge(chCore), std({ color: 0xe8bf52, roughness: .74 }, { shade: true }), { cast: false, name: 'тычинки вишни' }));
  g.add(mesh(merge(chLeaf), std({ color: 0x5c7838, roughness: .54, side: THREE.DoubleSide }, { shade: true, glow: { back: .28, fwd: .22, pow: 3 } }), { cast: false, name: 'листья вишни в вазе' }));
  return g;
}
