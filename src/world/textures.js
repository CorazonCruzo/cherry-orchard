// Процедурные материалы: дерево, краска, лён, кружево, кора, латунь, гравий, бумага. Всё рисуется при открытии.
import * as THREE from 'three';
import { rng, tileNoise, clamp, lerp, smooth, TAU } from '../core/util.js';
import { ASSETS } from './assets.js';

export let ANISO = 8;
export const setAniso = n => { ANISO = Math.min(8, n); };
const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
export function tex(c, { srgb = true, repeat = null, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = ANISO;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  return t;
}
export function dataTex(data, w, h, { srgb = false, wrap = true, repeat = null } = {}) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = ANISO;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.needsUpdate = true; return t;
}
export function normalFrom(H, w, h, k = 1) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = H[y * w + (x + w - 1) % w], r = H[y * w + (x + 1) % w], u = H[((y + h - 1) % h) * w + x], b = H[((y + 1) % h) * w + x];
    let nx = (l - r) * k, ny = (u - b) * k; const m = 1 / Math.hypot(nx, ny, 1), o = (y * w + x) * 4;
    d[o] = (nx * m * .5 + .5) * 255; d[o + 1] = (ny * m * .5 + .5) * 255; d[o + 2] = (m * .5 + .5) * 255; d[o + 3] = 255;
  }
  return dataTex(d, w, h);
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Сосна вдоль оси U: годовые слои, волокно, сучки. В альфе — шум стойкости краски. Плитка 2 × 0.5 м. */
export const wood = () => once('wood', () => {
  const w = 1024, h = 512, warp = tileNoise(w, h, 3, 4, 3, 5), fib = tileNoise(w, h, 6, 170, 2, 9), fib2 = tileNoise(w, h, 24, 256, 1, 19), blot = tileNoise(w, h, 5, 3, 4, 3), peel = tileNoise(w, h, 14, 22, 5, 77, .62), r = rng(12);
  const knots = [...Array(7)].map(() => ({ x: r() * w, y: r() * h, r: r.range(5, 13), k: r.sign() }));
  const col = new Uint8Array(w * h * 4), H = new Float32Array(w * h), rough = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let f = y / h * 34 + (warp[i] - .5) * 16, kn = 0;
    for (const q of knots) {
      let dx = Math.abs(x - q.x); dx = Math.min(dx, w - dx) * .34; let dy = y - q.y; if (dy > h / 2) dy -= h; if (dy < -h / 2) dy += h;
      const d = Math.hypot(dx, dy); f += q.k * 5.5 * Math.exp(-(d * d) / (q.r * q.r * 7)); kn = Math.max(kn, smooth(q.r, q.r * .55, d) * (.75 + .25 * Math.sin(d * 1.6)));
    }
    const ring = Math.pow(.5 + .5 * Math.sin(f * TAU * .5), 3), fb = fib[i] * .7 + fib2[i] * .3;
    const crack = smooth(.30, .22, fib[i]) * smooth(.45, .6, blot[i]);
    let c = mix3([171, 144, 112], [121, 92, 64], ring * .75); c = mix3(c, [150, 143, 132], .45 * blot[i] + .15); c = mix3(c, [66, 44, 30], kn * .85);
    const s = .80 + .34 * fb - crack * .5; const o = i * 4;
    col[o] = clamp(c[0] * s, 0, 255); col[o + 1] = clamp(c[1] * s, 0, 255); col[o + 2] = clamp(c[2] * s, 0, 255); col[o + 3] = clamp(peel[i] * .8 + fb * .2 - crack * .45 - ring * .05) * 255;
    H[i] = fb * .55 - ring * .22 - crack * 1.2 - kn * .2; const q = clamp(.72 + .2 * (1 - fb) - kn * .2) * 255; rough[o] = rough[o + 1] = rough[o + 2] = q; rough[o + 3] = 255;
  }
  const rep = [.5, 2];
  return { map: dataTex(col, w, h, { srgb: true, repeat: rep }), normalMap: Object.assign(normalFrom(H, w, h, 1.5), {}), roughnessMap: dataTex(rough, w, h, { repeat: rep }), rep };
});

/** Гнутый прямослойный европейский бук без сучков и трещин: тонкое продольное волокно вдоль U и деликатные сердцевинные лучики. Плитка 1 × 1 (бесшовный оборот по V). */
export const bentwood = () => once('bentwood', () => {
  const w = 1024, h = 512;
  const warp = tileNoise(w, h, 2, 3, 3, 101), band = tileNoise(w, h, 2, 10, 3, 107);
  const fib1 = tileNoise(w, h, 6, 112, 3, 113), fib2 = tileNoise(w, h, 22, 232, 2, 127), sheen = tileNoise(w, h, 3, 4, 3, 131);
  const r = rng(1904), flecks = new Float32Array(w * h);
  for (let k = 0; k < 900; k++) {
    const cx = r() * w, cy = r() * h, rx = r.range(6, 19), ry = r.range(.85, 1.8), inten = r.range(.32, .85);
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1), y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let yy = y0; yy <= y1; yy++) {
      const dy = (yy - cy) / ry; if (dy * dy >= 1) continue;
      const row = ((yy % h) + h) % h * w;
      for (let xx = x0; xx <= x1; xx++) {
        const dx = (xx - cx) / rx, q = 1 - dx * dx - dy * dy;
        if (q > 0) { const i = row + (((xx % w) + w) % w), v = q * q * inten; if (v > flecks[i]) flecks[i] = v; }
      }
    }
  }
  const col = new Uint8Array(w * h * 4), H = new Float32Array(w * h), rough = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const f = y / h * 14 + (warp[i] - .5) * 2.2 + (band[i] - .5) * .75;
    const ring = Math.pow(.5 + .5 * Math.sin(f * TAU), 1.8), fb = fib1[i] * .68 + fib2[i] * .32, fl = flecks[i];
    let c = mix3([182, 141, 102], [144, 102, 68], ring * .60);
    c = mix3(c, [108, 70, 42], fl * .36);
    const s = .90 + .16 * fb + .08 * (sheen[i] - .5), o = i * 4;
    col[o] = clamp(c[0] * s, 0, 255); col[o + 1] = clamp(c[1] * s, 0, 255); col[o + 2] = clamp(c[2] * s, 0, 255); col[o + 3] = 255;
    H[i] = fb * .32 - ring * .12 - fl * .18;
    const q = clamp(.38 + .10 * (1 - fb) + fl * .08) * 255;
    rough[o] = rough[o + 1] = rough[o + 2] = q; rough[o + 3] = 255;
  }
  const rep = [1, 1];
  return { map: dataTex(col, w, h, { srgb: true, repeat: rep }), normalMap: normalFrom(H, w, h, .55), roughnessMap: dataTex(rough, w, h, { repeat: rep }), rep };
});

/** Лён: редкие утолщённые нити, тёплая неотбеленная основа. Плитка 0.2 м. */
export const linen = () => once('linen', () => {
  const n = 1024, th = 128, r = rng(4), H = new Float32Array(n * n), col = new Uint8Array(n * n * 4);
  const wx = [...Array(th)].map(() => .75 + .5 * r() + (r() < .07 ? .5 : 0)), wy = [...Array(th)].map(() => .75 + .5 * r() + (r() < .07 ? .5 : 0));
  const sx = tileNoise(n, n, 128, 6, 2, 8), sy = tileNoise(n, n, 6, 128, 2, 18), p = n / th;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x / p | 0, j = y / p | 0, u = (x % p) / p - .5, v = (y % p) / p - .5, over = (i + j) & 1, k = y * n + x;
    const a = Math.sqrt(Math.max(0, 1 - 4 * u * u)) * wx[i], b = Math.sqrt(Math.max(0, 1 - 4 * v * v)) * wy[j];
    const ha = a * (.62 + (over ? .38 : -.1) * Math.cos(v * Math.PI)) * (.7 + .6 * sx[k]), hb = b * (.62 + (over ? -.1 : .38) * Math.cos(u * Math.PI)) * (.7 + .6 * sy[k]);
    const q = Math.max(ha, hb); H[k] = q; const s = .82 + .17 * clamp(q); const o = k * 4;
    col[o] = 250 * s; col[o + 1] = 244 * s; col[o + 2] = 230 * s; col[o + 3] = 255;
  }
  return { map: dataTex(col, n, n, { srgb: true, repeat: [5, 5] }), normalMap: Object.assign(normalFrom(H, n, n, 1.1), {}), rep: [5, 5] };
});

// ── Кружево ─────────────────────────────────────────────────────────────────
function rosette(c, x, y, r, petals = 8, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  for (let i = 0; i < petals; i++) { c.rotate(TAU / petals); c.beginPath(); c.ellipse(0, -r * .62, r * .2, r * .38, 0, 0, TAU); c.fill(); c.stroke(); }
  c.beginPath(); c.arc(0, 0, r * .2, 0, TAU); c.fill(); c.restore();
}
function sprig(c, x, y, s, rot = 0, flower = true) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(0, 60); c.bezierCurveTo(-14, 30, 14, 4, 0, -28); c.stroke();
  for (const [px, py, a] of [[-10, 36, -1], [11, 24, 1], [-9, 6, -1.1], [9, -8, 1.1]]) { c.save(); c.translate(px, py); c.rotate(a); c.beginPath(); c.ellipse(0, -11, 5.4, 13, 0, 0, TAU); c.fill(); c.restore(); }
  if (flower) rosette(c, 0, -40, 21, 6); c.restore();
}
function net(c, x0, y0, w, h, s, lw) {
  c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); c.lineWidth = lw; c.beginPath();
  for (let d = -h; d < w + h; d += s) { c.moveTo(x0 + d, y0); c.lineTo(x0 + d + h, y0 + h); c.moveTo(x0 + d, y0 + h); c.lineTo(x0 + d + h, y0); }
  c.stroke(); c.restore();
}
/** Кайма скатерти: повтор 0.36 м по длине, 0.10 м по высоте (верх — v = 1). Сеточка заполняет все фестоны до самого нижнего края без горизонтального обрыва. */
export const laceEdge = () => once('laceEdge', () => {
  const [cv, c] = canvas(1024, 256);
  // Лёгкая кисейно-вязаная основа + полная ромбовидная сетка до самого низа (y = 256), обрезаемая точно по дуге каждого фестона
  c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, 24, 1024, 232);
  c.strokeStyle = c.fillStyle = '#fff';
  c.fillRect(0, 0, 1024, 26);
  net(c, 0, 20, 1024, 236, 18, 3.8);
  for (let i = 0; i < 4; i++) {
    const x = 128 + i * 256;
    // Вырезаем ровно всё, что ниже дуги фестона (r = 114 от центра y = 126 → нижняя точка y = 240, есть место под пико)
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.moveTo(x - 128, 256);
    c.lineTo(x - 128, 152);
    c.arc(x, 126, 114, Math.PI - .20, .20, true);
    c.lineTo(x + 128, 152);
    c.lineTo(x + 128, 256);
    c.closePath();
    c.fill();
    // Внутренний медальон очищаем мягко, затем вплетаем в него тонкую паутинку и розетку
    c.beginPath(); c.arc(x, 122, 60, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    c.save(); c.beginPath(); c.arc(x, 122, 60, 0, TAU); c.clip();
    c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(x - 62, 60, 124, 124);
    c.strokeStyle = 'rgba(255,255,255,.68)'; net(c, x - 62, 60, 124, 124, 22, 2.4);
    c.restore();
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 9.5; c.beginPath(); c.arc(x, 126, 114, .18, Math.PI - .18); c.stroke();
    c.lineWidth = 5.5; c.beginPath(); c.arc(x, 122, 60, 0, TAU); c.stroke();
    c.lineWidth = 4.0; rosette(c, x, 122, 52, 8);
    // Краевые петли пико вдоль дуги фестона (полностью внутри высоты холста)
    for (let k = 0; k < 13; k++) { const a = .24 + k / 12 * (Math.PI - .48); c.beginPath(); c.arc(x + Math.cos(a) * 122, 126 + Math.sin(a) * 120, 6.2, 0, TAU); c.lineWidth = 3.4; c.stroke(); }
    c.save(); c.lineWidth = 3.4; sprig(c, x + 128, 88, .78, Math.PI, false); c.restore();
  }
  c.lineWidth = 3.4; c.beginPath(); for (let x = 8; x < 1024; x += 16) { c.moveTo(x, 26); c.lineTo(x, 44); } c.stroke(); c.fillRect(0, 44, 1024, 6.5);
  const t = alphaTex(cv); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t;
});
/** Кисейная занавеска 1.15 × 2.6 м: лёгкая мережка, веточки и широкая кружевная кромка. В альфе плотность. */
export const curtainLace = () => once('curtain', () => {
  const [cv, c] = canvas(1024, 2048);
  c.fillStyle = 'rgba(255,255,255,.50)'; c.fillRect(0, 0, 1024, 2048);
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < 1024; i += 5) { c.moveTo(i, 0); c.lineTo(i, 2048); } for (let i = 0; i < 2048; i += 5) { c.moveTo(0, i); c.lineTo(1024, i); } c.stroke();
  c.strokeStyle = c.fillStyle = 'rgba(255,255,255,.9)';
  for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) sprig(c, 90 + i * 170 + (j % 2) * 85, 90 + j * 128, .62, (i * 7 + j * 3) % 5 * .1 - .2);
  const y0 = 1560; c.clearRect(0, y0, 1024, 488);
  c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(0, y0, 1024, 488); c.strokeStyle = 'rgba(255,255,255,.8)'; net(c, 0, y0, 1024, 430, 15, 2.2); c.fillStyle = c.strokeStyle = '#fff';
  c.fillRect(0, y0, 1024, 12); c.fillRect(0, y0 + 26, 1024, 5);
  for (let i = 0; i < 4; i++) {
    const x = 128 + i * 256; c.lineWidth = 6; c.beginPath(); c.ellipse(x, y0 + 190, 88, 118, 0, 0, TAU); c.stroke(); c.lineWidth = 4; rosette(c, x, y0 + 176, 66, 10); sprig(c, x, y0 + 290, .7, 0, false);
    c.lineWidth = 5; sprig(c, x + 128, y0 + 170, 1.35, 0); sprig(c, x + 128, y0 + 300, .9, Math.PI);
    c.lineWidth = 9; c.beginPath(); c.moveTo(x - 128, y0 + 392); c.quadraticCurveTo(x, y0 + 520, x + 128, y0 + 392); c.stroke();
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(x - 128, y0 + 402); c.quadraticCurveTo(x, y0 + 532, x + 128, y0 + 402); c.lineTo(x + 128, 2048); c.lineTo(x - 128, 2048); c.fill(); c.globalCompositeOperation = 'source-over';
  }
  c.lineWidth = 8; c.beginPath(); c.moveTo(1012, 0); c.lineTo(1012, y0 + 400); c.stroke();
  const t = alphaTex(cv); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
});
/** Белая текстура, где важна только альфа: без чёрной каймы от предумноженного canvas. */
export function alphaTex(cv, rgb = [255, 252, 244]) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = src[a + 3]; }
  return dataTex(d, w, h, { srgb: true });
}

// ── Кора ────────────────────────────────────────────────────────────────────
export const cherryBark = () => once('bark', () => {
  const w = 512, h = 1024, a = tileNoise(w, h, 11, 9, 6, 21, .62), b = tileNoise(w, h, 9, 60, 3, 22), g = tileNoise(w, h, 40, 22, 3, 23), r = rng(31);
  const col = new Uint8Array(w * h * 4), H = new Float32Array(w * h), len = new Float32Array(w * h);
  for (let i = 0; i < 260; i++) { const x = r() * w | 0, y = r() * h | 0, l = r.range(8, 42), t = r.range(1.5, 4.2);
    for (let dy = -6; dy <= 6; dy++) for (let dx = -l; dx <= l; dx++) { const q = 1 - Math.hypot(dx / l, dy / t); if (q > 0) { const k = ((y + dy + h) % h) * w + ((x + dx + w * 2 | 0) % w); len[k] = Math.max(len[k], q); } } }
  for (let i = 0; i < w * h; i++) {
    const crack = smooth(.40, .30, a[i]) * smooth(.3, .6, g[i]), l = smooth(0, .5, len[i]);
    let c = mix3([78, 68, 66], [128, 116, 112], b[i]); c = mix3(c, [70, 74, 62], smooth(.55, .8, a[i]) * .5); c = mix3(c, [182, 154, 132], l * .8); const s = .6 + .65 * g[i] - crack * .5, o = i * 4;
    col[o] = clamp(c[0] * s, 0, 255); col[o + 1] = clamp(c[1] * s, 0, 255); col[o + 2] = clamp(c[2] * s, 0, 255); col[o + 3] = 255; H[i] = b[i] * .7 + g[i] * .8 - crack * 2 + l * .9;
  }
  return { map: dataTex(col, w, h, { srgb: true }), normalMap: normalFrom(H, w, h, 1.6) };
});
export const birchBark = () => once('birch', () => {
  const w = 512, h = 1024, a = tileNoise(w, h, 5, 5, 4, 41), g = tileNoise(w, h, 5, 90, 3, 42), r = rng(43); const [cv, c] = canvas(w, h);
  c.fillStyle = '#e9e4da'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 330; i++) { const x = r() * w, y = r() * h, l = r.range(4, 46), t = r.range(.8, 3); c.fillStyle = `rgba(${r.pick(['58,50,46', '92,80,72', '150,120,96'])},${r.range(.3, .9)})`; for (const s of [-w, 0, w]) { c.beginPath(); c.ellipse(x + s, y, l, t, 0, 0, TAU); c.fill(); } }
  for (let i = 0; i < 15; i++) { const x = r() * w, y = r() * h, s = r.range(14, 48); c.fillStyle = 'rgba(38,32,30,.93)'; for (const q of [-w, 0, w]) { c.beginPath(); c.moveTo(x + q - s * 1.5, y); c.quadraticCurveTo(x + q - s * .2, y - s * .25, x + q, y - s * .8); c.quadraticCurveTo(x + q + s * .2, y - s * .2, x + q + s * 1.5, y); c.quadraticCurveTo(x + q, y + s * .5, x + q - s * 1.5, y); c.fill(); } }
  const im = c.getImageData(0, 0, w, h), d = im.data, H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const s = .82 + .16 * a[i] + .1 * g[i], o = i * 4; H[i] = d[o] / 255 * .8 + g[i] * .5; d[o] *= s; d[o + 1] *= s * (.97 + .03 * a[i]); d[o + 2] *= s * (.93 + .08 * g[i]); }
  c.putImageData(im, 0, 0); return { map: tex(cv), normalMap: normalFrom(H, w, h, 1.1) };
});

// ── Латунь: благородная тульская полировка с мягкой патиной (без 1px-царапин, искрящих рябью на самоваре) ──
export const brass = () => once('brass', () => {
  const n = 512, a = tileNoise(n, n, 7, 7, 6, 51, .6), b = tileNoise(n, n, 3, 64, 2, 52), s = tileNoise(n, n, 18, 18, 3, 53), d = new Uint8Array(n * n * 4), c = new Uint8Array(n * n * 4), H = new Float32Array(n * n), r = rng(6);
  for (let i = 0; i < n * n; i++) {
    const pat = smooth(.40, .82, a[i]), sp = smooth(.72, .85, s[i]) * pat, o = i * 4, q = clamp(.24 + .16 * a[i] + .04 * b[i] + pat * .14 + sp * .16) * 255;
    d[o] = 255; d[o + 1] = q; d[o + 2] = 255; d[o + 3] = 255; H[i] = b[i] * .16 + a[i] * .45 - sp * .14;
    const t = mix3([255, 255, 255], [224, 204, 182], pat * .68 + sp * .14); c[o] = t[0]; c[o + 1] = t[1]; c[o + 2] = t[2]; c[o + 3] = 255;
  }
  for (let k = 0; k < 42; k++) { let x = r() * n, y = r() * n; const an = r() * TAU, l = r.int(10, 46); for (let i = 0; i < l; i++) { const o = ((y | 0) & 511) * n + ((x | 0) & 511); H[o] -= .045; d[o * 4 + 1] = Math.min(255, d[o * 4 + 1] + 10); x += Math.cos(an + i * .01); y += Math.sin(an + i * .01); } }
  return { map: dataTex(c, n, n, { srgb: true }), roughnessMap: dataTex(d, n, n), normalMap: normalFrom(H, n, n, .16) };
});

// ── Земля ───────────────────────────────────────────────────────────────────
export const gravel = () => once('gravel', () => {
  const n = 1024, a = tileNoise(n, n, 6, 6, 5, 61), g = tileNoise(n, n, 120, 120, 2, 62), r = rng(63), H = new Float32Array(n * n), T = new Float32Array(n * n), col = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) H[i] = a[i] * .5 + g[i] * .25;
  for (let k = 0; k < 5200; k++) { const x = r() * n, y = r() * n, s = 1.6 + r() ** 3 * 9, e = r.range(.6, 1), t = r() * TAU, ct = Math.cos(t), st = Math.sin(t), v = r.range(-1, 1);
    for (let dy = -s | 0; dy <= s; dy++) for (let dx = -s | 0; dx <= s; dx++) { const u = (dx * ct + dy * st) / s, w = (dy * ct - dx * st) / (s * e), q = 1 - u * u - w * w; if (q > 0) { const i = ((y + dy + n | 0) % n) * n + ((x + dx + n | 0) % n), hh = .55 + Math.sqrt(q) * s * .085; if (hh > H[i]) { H[i] = hh; T[i] = v || .01; } } } }
  for (let i = 0; i < n * n; i++) { const v = T[i]; let c = mix3([128, 104, 78], [164, 140, 110], a[i]); if (v) c = mix3(c, v > 0 ? [186, 170, 146] : [122, 108, 98], Math.abs(v) * .8); const s = .62 + .3 * g[i] + clamp(H[i]) * .22, o = i * 4; col[o] = c[0] * s; col[o + 1] = c[1] * s; col[o + 2] = c[2] * s; col[o + 3] = clamp(H[i] * .7) * 255; }
  return { map: dataTex(col, n, n, { srgb: true }), normalMap: normalFrom(H, n, n, 2.2) };
});
export const turf = () => once('turf', () => {
  const n = 1024, [cv, c] = canvas(n, n), r = rng(71); c.fillStyle = '#4a5228'; c.fillRect(0, 0, n, n);
  for (let k = 0; k < 15000; k++) { const x = r() * n, y = r() * n, l = r.range(12, 44), a = r() * TAU, h = r.range(62, 88), li = r.range(16, 40) * (.5 + k / 15000 * .7); c.strokeStyle = `hsla(${h},${r.range(28, 52)}%,${li}%,.9)`; c.lineWidth = r.range(1, 2.8); for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { if (x + ox < -50 || x + ox > n + 50 || y + oy < -50 || y + oy > n + 50) continue; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l * .6, y + oy + Math.sin(a) * l * .6, x + ox + Math.cos(a + .5) * l, y + oy + Math.sin(a + .5) * l); c.stroke(); } }
  return { map: tex(cv) };
});

/** Камчатный костромской столовый лён для главной скатерти веранды: тончайшее переплетение неотбеленного льна +
 * деликатный жаккардовый «тон-в-тон» дамаст (атласный блеск узора против матового полотна — благородно играет на солнце!). */
export const damaskCloth = () => once('damaskCloth', () => {
  const n = 1024, r = rng(1896);
  const [cv, c] = canvas(n, n), [rcv, rc] = canvas(n, n), [hcv, hc] = canvas(n, n);
  // 1. Тёплая матовая основа костромского льна (мягкий оттенок топлёного льна по палитре Матюшина, табл. 27)
  c.fillStyle = '#eee6d6'; c.fillRect(0, 0, n, n);
  rc.fillStyle = '#efeff0'; rc.fillRect(0, 0, n, n); // ~0.94 матовое полотно
  hc.fillStyle = '#707070'; hc.fillRect(0, 0, n, n);

  // Живая тонкая льняная нить (уток + основа с редкими утолщениями натурального волокна)
  for (let i = 0; i < n; i += 4) {
    const a = r.range(.025, .075) + (r() < .08 ? .045 : 0);
    c.fillStyle = r() < .5 ? `rgba(176,162,138,${a})` : `rgba(255,252,244,${a * .9})`;
    c.fillRect(i, 0, 2, n);
    hc.fillStyle = r() < .5 ? 'rgba(138,138,138,.22)' : 'rgba(92,92,92,.22)';
    hc.fillRect(i, 0, 2, n);
  }
  for (let j = 0; j < n; j += 4) {
    const a = r.range(.025, .075) + (r() < .08 ? .045 : 0);
    c.fillStyle = r() < .5 ? `rgba(176,162,138,${a})` : `rgba(255,252,244,${a * .9})`;
    c.fillRect(0, j, n, 2);
    hc.fillStyle = r() < .5 ? 'rgba(134,134,134,.20)' : 'rgba(94,94,94,.20)';
    hc.fillRect(0, j, n, 2);
  }

  // 2. Благородный жаккардовый дамаст «тон-в-тон» (атласное плетение: чуть светлее на 3.5%, заметно шелковистее в roughness ~0.62!)
  const drawMotif = (ctx, col, lw = 1) => {
    ctx.fillStyle = col; ctx.strokeStyle = col;
    const drawAt = (cx, cy, s = 1) => {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
      // Центральный цветочный ромб-медальон в духе русских усадебных камчатных скатертей конца XIX века
      for (let k = 0; k < 8; k++) {
        ctx.save(); ctx.rotate(k * TAU / 8);
        ctx.beginPath(); ctx.ellipse(0, -34, 9.5, 22, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, -68, 5.5, 11, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill();
      // Четыре тонких растительных завитка-листа по диагоналям медальона
      for (let k = 0; k < 4; k++) {
        ctx.save(); ctx.rotate(k * Math.PI / 2 + Math.PI / 4);
        ctx.lineWidth = 5 * lw;
        ctx.beginPath(); ctx.moveTo(0, -82); ctx.quadraticCurveTo(32, -108, 0, -144); ctx.quadraticCurveTo(-32, -108, 0, -82); ctx.stroke();
        for (const side of [-1, 1]) {
          ctx.beginPath(); ctx.ellipse(side * 24, -102, 7.5, 18, side * .65, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(side * 16, -132, 6, 14, side * .45, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      // Тонкая ажурная ромбическая решётка, мягко связывающая медальоны
      ctx.lineWidth = 3.2 * lw;
      ctx.beginPath(); ctx.moveTo(0, -172); ctx.lineTo(172, 0); ctx.lineTo(0, 172); ctx.lineTo(-172, 0); ctx.closePath(); ctx.stroke();
      ctx.restore();
    };
    // Шахматная бесшовная раскладка по 512×512 (повтор 2×2 на 1024px)
    const pts = [[256, 256], [768, 256], [256, 768], [768, 768], [0, 0], [512, 0], [1024, 0], [0, 512], [512, 512], [1024, 512], [0, 1024], [512, 1024], [1024, 1024]];
    for (const [x, y] of pts) drawAt(x, y, .86);
  };
  // В цвете — едва уловимая шёлковая жемчужность (+3.5% тона), в шероховатости — шелковистый атласный перелив (0.64 vs 0.94), в рельефе — мягкая тканая выпуклость!
  drawMotif(c, 'rgba(255,251,242,.38)', 1.0);
  drawMotif(rc, '#a2a2a2', 1.0);
  drawMotif(hc, 'rgba(182,182,182,.55)', 1.0);

  // Мягкая продольная атласная полоска-«мережка» в ткани (классика русского камчатного льна)
  for (const x of [128, 384, 640, 896]) {
    c.fillStyle = 'rgba(255,252,245,.20)'; c.fillRect(x - 6, 0, 12, n);
    rc.fillStyle = 'rgba(168,168,168,.55)'; rc.fillRect(x - 6, 0, 12, n);
    hc.fillStyle = 'rgba(155,155,155,.35)'; hc.fillRect(x - 6, 0, 12, n);
  }
  const hd = hc.getImageData(0, 0, n, n).data, H = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) H[i] = hd[i * 4] / 255;
  const rep = [2.2, 2.2];
  return {
    map: tex(cv, { srgb: true, repeat: rep }),
    roughnessMap: tex(rcv, { srgb: false, repeat: rep }),
    normalMap: Object.assign(normalFrom(H, n, n, .55), {}),
    rep,
  };
});

// ── Плетёное сиденье венского стула (цельный непрозрачный 1024px ротанг в спокойном сцепляющем тоне zorved #C9AA87 — 0 резкого акцента и 0 альфа-ряби!), солома ──
export const cane = () => once('cane', () => {
  const n = 1024, [cv, c] = canvas(n, n), [hcv, hc] = canvas(n, n);
  const s = n / 4; c.lineCap = 'butt'; hc.lineCap = 'butt';
  // Спокойная тёплая тень под плетением (мягкий тауп вместо резкого чёрного — сиденье гармонично растворяется в остове стула!)
  c.fillStyle = '#5e4e3d'; c.fillRect(0, 0, n, n);
  hc.fillStyle = '#141414'; hc.fillRect(0, 0, n, n);
  const drawStrip = (x0, y0, x1, y1, w, col, hi, hval) => {
    c.strokeStyle = 'rgba(84,68,52,.72)'; c.lineWidth = w + 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = hi; c.lineWidth = w * .34; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    hc.strokeStyle = hval; hc.lineWidth = w; hc.beginPath(); hc.moveTo(x0, y0); hc.lineTo(x1, y1); hc.stroke();
  };
  // Приглушённый белёный антикварный ротанг по сцепляющему цвету Матюшина (#C9AA87 / #BBAFA1 — без кричащей жёлтой горчицы!)
  for (let i = -5; i < 10; i++) {
    drawStrip(i * s, 0, i * s + n, n, 30, '#b9a68b', 'rgba(232,220,198,.34)', '#888');
    drawStrip(i * s, n, i * s + n, 0, 30, '#c2b096', 'rgba(238,226,204,.36)', '#a0a0a0');
  }
  for (let i = 0; i < 4; i++) for (const d of [-28, 28]) {
    drawStrip(0, i * s + s / 2 + d, n, i * s + s / 2 + d, 26, '#c8b89d', 'rgba(242,232,212,.38)', '#c8c8c8');
    drawStrip(i * s + s / 2 + d, 0, i * s + s / 2 + d, n, 26, '#bda98e', 'rgba(234,222,200,.34)', '#e0e0e0');
  }
  const hd = hc.getImageData(0, 0, n, n).data, H = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) H[i] = hd[i * 4] / 255;
  return { map: tex(cv), normalMap: normalFrom(H, n, n, .65) };
});
export const straw = () => once('straw', () => {
  const w = 512, h = 256, [cv, c] = canvas(w, h), r = rng(9); c.fillStyle = '#b98f4e'; c.fillRect(0, 0, w, h);
  const rows = 16, p = h / rows; for (let j = 0; j < rows; j++) for (let i = 0; i < 64; i++) { const x = i * 8, l = r.range(56, 76); c.fillStyle = `hsl(${r.range(36, 43)},${r.range(44, 60)}%,${l}%)`; c.beginPath(); c.moveTo(x, j * p + 1); c.lineTo(x + 8, j * p + p * .5); c.lineTo(x + 8, j * p + p - 1); c.lineTo(x, j * p + p * .5); c.fill(); }
  for (let j = 0; j < rows; j++) { const g = c.createLinearGradient(0, j * p, 0, j * p + p); g.addColorStop(0, 'rgba(60,30,0,.5)'); g.addColorStop(.3, 'rgba(60,30,0,0)'); g.addColorStop(1, 'rgba(60,30,0,.25)'); c.fillStyle = g; c.fillRect(0, j * p, w, p); }
  return tex(cv);
});

// ── Фарфор (2048×1024): чёткая кузнецовская кобальтовая и золотая отводка, ювелирная цветочная веточка по гладкому костяному фарфору ──
export const porcelain = (kind = 'cup') => once('porc' + kind, () => {
  const w = 2048, h = 1024, [cv, c] = canvas(w, h), r = rng(kind.length * 7);
  c.fillStyle = '#faf6ee'; c.fillRect(0, 0, w, h);
  const cob = '#1e2f6e', cobSoft = '#2d458d', gold = '#be903b', goldHi = '#d8b460';
  const band = (y, t, col) => { c.fillStyle = col; c.fillRect(0, y * h - t / 2, w, t); };
  const flower = (x, y, s) => {
    c.save(); c.translate(x, y); c.rotate(r.range(-.35, .35)); c.scale(s, s);
    c.strokeStyle = cobSoft; c.fillStyle = cobSoft; c.lineWidth = 3.2; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-46, 44); c.quadraticCurveTo(-12, 16, 0, 0);
    c.moveTo(44, 48); c.quadraticCurveTo(16, 22, 0, 0);
    c.stroke();
    for (const [a, b, t] of [[-34, 28, -.7], [32, 32, .8], [-46, 50, -1.2], [50, 48, 1.1]]) {
      c.beginPath(); c.ellipse(a, b, 6.2, 15.5, t, 0, TAU); c.fill();
    }
    for (let i = 0; i < 5; i++) {
      c.save(); c.rotate(i * TAU / 5);
      c.fillStyle = i % 2 ? cob : cobSoft;
      c.beginPath(); c.ellipse(0, -15, 9.6, 12.2, 0, 0, TAU); c.fill();
      c.restore();
    }
    c.fillStyle = gold; c.beginPath(); c.arc(0, 0, 6.2, 0, TAU); c.fill();
    c.fillStyle = goldHi; c.beginPath(); c.arc(-1.5, -1.5, 2.4, 0, TAU); c.fill();
    c.restore();
  };
  if (kind === 'cup') {
    band(.485, 9, gold); band(.52, 34, cob); band(.552, 6, gold); band(.80, 9, gold); band(.43, 5, gold);
    for (let i = 0; i < 6; i++) flower(170 + i * 342, .67 * h, 1.05);
  } else if (kind === 'saucer') {
    band(.525, 11, gold); band(.555, 32, cob); band(.59, 6, gold); band(.86, 6, gold);
    for (let i = 0; i < 9; i++) flower(114 + i * 228, .70 * h, .82);
  } else {
    band(.03, 11, gold); band(.09, 34, cob); band(.13, 6, gold); band(.95, 11, gold);
    for (let i = 0; i < 5; i++) flower(200 + i * 410, .50 * h, 1.68);
  }
  const t = tex(cv); t.flipY = true; return t;
});

// ── Бумага ──────────────────────────────────────────────────────────────────
const paper = (c, w, h, seed, a = '#efe3c6', edge = 'rgba(146,104,52,') => {
  c.fillStyle = a; c.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(${r() < .5 ? '120,90,50' : '255,248,226'},${r() * .05})`; const s = r.range(1, 26); c.beginPath(); c.arc(r() * w, r() * h, s, 0, TAU); c.fill(); }
  for (const [x0, y0, x1, y1] of [[0, 0, w * .12, 0], [w, 0, w * .88, 0], [0, 0, 0, h * .07], [0, h, 0, h * .93]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, edge + '.26)'); g.addColorStop(1, edge + '0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
};
const SERIF = '"Liberation Serif", "Times New Roman", Tinos, "PT Serif", Georgia, serif';
function justify(c, text, x, y, w, lh, indent = 0) {
  const words = text.split(' '); let line = [], first = true;
  const flush = last => { const ww = w - (first ? indent : 0), sx = x + (first ? indent : 0), tot = line.reduce((s, q) => s + c.measureText(q).width, 0), gap = last ? c.measureText(' ').width : (ww - tot) / Math.max(1, line.length - 1); let cx = sx; for (const q of line) { c.fillText(q, cx, y); cx += c.measureText(q).width + gap; } y += lh; line = []; first = false; };
  for (const q of words) { if (c.measureText([...line, q].join(' ')).width > w - (first ? indent : 0) && line.length) flush(false); line.push(q); }
  flush(true); return y;
}
/** Разворот первого издания: титул действия и начало пьесы в старой орфографии. */
export const bookPage = side => once('page' + side, () => {
  const w = 1024, h = 1448, [cv, c] = canvas(w, h); paper(c, w, h, side + 3); const ink = 'rgba(38,28,20,.92)';
  const g = c.createLinearGradient(side ? 0 : w, 0, side ? w * .16 : w * .84, 0); g.addColorStop(0, 'rgba(70,42,18,.55)'); g.addColorStop(1, 'rgba(70,42,18,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = ink; const L = side ? 150 : 120, W = w - 270; c.textAlign = 'center'; const cx = L + W / 2;
  if (side === 0) {
    c.font = `30px ${SERIF}`; c.fillText('А. П. ЧЕХОВЪ', cx, 200); c.fillRect(cx - 60, 236, 120, 2);
    c.font = `bold 84px ${SERIF}`; c.fillText('ВИШНЕВЫЙ', cx, 420); c.fillText('САДЪ', cx, 520); c.font = `italic 38px ${SERIF}`; c.fillText('Комедія въ четырехъ дѣйствіяхъ', cx, 612);
    c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 3; c.save(); c.translate(cx, 850); c.scale(1.5, 1.5); sprig(c, 0, 0, 1.4, 0); c.restore();
    c.font = `28px ${SERIF}`; c.fillText('С.-ПЕТЕРБУРГЪ', cx, 1220); c.fillText('1904', cx, 1262);
  } else {
    c.font = `26px ${SERIF}`; c.fillText('— 3 —', cx, 118); c.font = `bold 40px ${SERIF}`; c.fillText('ДѢЙСТВІЕ ПЕРВОЕ', cx, 214); c.fillRect(cx - 46, 244, 92, 2);
    c.textAlign = 'left'; c.font = `italic 30px ${SERIF}`; let y = 310;
    y = justify(c, 'Комната, которая до сихъ поръ называется дѣтскою. Одна изъ дверей ведетъ въ комнату Ани. Разсвѣтъ, скоро взойдетъ солнце. Уже май, цвѣтутъ вишневыя деревья, но въ саду холодно, утренникъ. Окна въ комнатѣ закрыты.', L, y, W, 41, 46);
    y = justify(c, 'Входятъ Дуняша со свѣчой и Лопахинъ съ книгой въ рукѣ.', L, y + 8, W, 41, 46); c.font = `32px ${SERIF}`; y += 26;
    for (const [n, t] of [['Лопахинъ.', 'Пришелъ поѣздъ, слава Богу. Который часъ?'], ['Дуняша.', 'Скоро два. (Тушитъ свѣчу.) Уже свѣтло.'], ['Лопахинъ.', 'На сколько же это опоздалъ поѣздъ? Часа на два, по крайней мѣрѣ. (Зѣваетъ и потягивается.) Я-то хорошъ, какого дурака свалялъ! Нарочно пріѣхалъ сюда, чтобы на станціи встрѣтить, и вдругъ проспалъ… Сидя уснулъ. Досада… Хоть бы ты меня разбудила.'], ['Дуняша.', 'Я думала, что вы уѣхали. (Прислушивается.) Вотъ, кажется, уже ѣдутъ.']]) y = justify(c, n + ' ' + t, L, y, W, 43, 46) + 8;
  }
  return tex(cv, { wrap: false });
});
const CURSIVE = '"Z003", "URW Chancery L", "Snell Roundhand", "Segoe Script", "Apple Chancery", "Liberation Serif", cursive';
/** Настоящее рукописное письмо XIX века русским курсивом на сложенной втрое почтовой бумаге. */
export const letterPage = () => once('letter', () => {
  if (ASSETS.letterPage) return ASSETS.letterPage;
  const w = 1024, h = 1440, [cv, c] = canvas(w, h);
  paper(c, w, h, 8, '#f0e7d0');
  c.fillStyle = 'rgba(38,28,46,.88)';
  c.font = `italic 46px ${CURSIVE}`;
  c.fillText('17 мая, полдень', 596, 118);
  c.font = `italic 52px ${CURSIVE}`;
  c.fillText('Милый мой другъ,', 130, 212);
  const body = [
    'Пишу тебѣ съ веранды — самоваръ',
    'уже шумитъ, а садъ нынче весь',
    'бѣлый, точно въ снѣгу. Вчера',
    'прошёлъ тёплый дождь, и теперь',
    'воздухъ пахнетъ мокрой вишней',
    'и старымъ паркетомъ въ столовой.',
    'Ветерокъ приноситъ лепестки',
    'прямо на скатерть, въ чашки,',
    'и всё кажется такимъ тихимъ,',
    'что хочется остановить время',
    'хотя бы до вечера. Пріѣзжай',
    'скорѣе — безъ тебя садъ пустъ.',
  ];
  let y = 304;
  body.forEach((ln, i) => {
    if (i === 6) y += 22;
    c.save(); c.translate(i === 0 || i === 6 ? 108 : 86, y); c.rotate(-.010);
    c.fillText(ln, 0, 0); c.restore();
    y += 74;
  });
  c.fillText('Обнимаю крѣпко,', 400, y + 28);
  c.font = `italic 58px ${CURSIVE}`;
  c.fillText('Ваша А.', 558, y + 104);
  c.fillStyle = 'rgba(90,60,30,.12)'; c.fillRect(0, h / 3 - 2, w, 4); c.fillRect(0, h * 2 / 3 - 2, w, 4);
  return tex(cv, { wrap: false });
});
/** Пейзаж в глубине гостиной: пашня, река, вечерняя полоса. Этюд, а не копия. */
export const painting = () => once('painting', () => {
  const w = 768, h = 512, [cv, c] = canvas(w, h), r = rng(33); const g = c.createLinearGradient(0, 0, 0, h * .6); g.addColorStop(0, '#5d6a78'); g.addColorStop(.7, '#c6a878'); g.addColorStop(1, '#d9b27a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const dab = (x, y, l, t, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, l, t, 0, 0, TAU); c.fill(); c.restore(); };
  for (let i = 0; i < 400; i++) dab(r() * w, r() * h * .55, r.range(14, 60), r.range(3, 10), r.range(-.12, .12), `hsla(${r.pick([212, 34, 28, 260])},${r.range(14, 40)}%,${r.range(44, 76)}%,.22)`);
  for (let i = 0; i < 900; i++) { const y = lerp(h * .57, h, r()); dab(r() * w, y, r.range(10, 44), r.range(2, 7), r.range(-.1, .1), `hsla(${r.range(38, 92)},${r.range(22, 42)}%,${r.range(14, 36)}%,.6)`); }
  for (let i = 0; i < 90; i++) dab(w * .3 + i * 5, h * .72 + Math.sin(i * .07) * 14, 16, 4, 0, 'rgba(214,190,150,.45)');
  for (let i = 0; i < 260; i++) dab(r.range(40, 210) + r.gauss() * 16, h * .5 - r() * 130, r.range(4, 14), r.range(3, 9), r() * 3, `hsla(${r.range(60, 100)},24%,${r.range(9, 24)}%,.75)`);
  return tex(cv, { wrap: false });
});
export const wallpaper = () => once('wallpaper', () => {
  const n = 512, [cv, c] = canvas(n, n); c.fillStyle = '#5b5a48'; c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(160,146,104,.30)'; c.strokeStyle = 'rgba(160,146,104,.34)'; for (let i = 0; i < 4; i++) c.fillRect(i * 128, 0, 5, n); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { c.lineWidth = 3; sprig(c, 66 + i * 128, 64 + j * 128 + (i % 2) * 64, .8, 0); } return tex(cv);
});
/** Чай сверху и срез лимона. */
export const lemon = () => once('lemon', () => {
  const n = 256, [cv, c] = canvas(n, n), m = n / 2; c.fillStyle = '#e8bf2c'; c.beginPath(); c.arc(m, m, 126, 0, TAU); c.fill(); c.fillStyle = '#f7efc9'; c.beginPath(); c.arc(m, m, 114, 0, TAU); c.fill();
  for (let i = 0; i < 9; i++) { c.save(); c.translate(m, m); c.rotate(i * TAU / 9); const g = c.createRadialGradient(0, -60, 6, 0, -60, 60); g.addColorStop(0, '#f6de6e'); g.addColorStop(1, '#ecc842'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(-40, -70, -30, -100); c.quadraticCurveTo(0, -112, 30, -100); c.quadraticCurveTo(40, -70, 0, -12); c.fill(); c.strokeStyle = 'rgba(255,248,210,.6)'; c.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 2, -26); c.lineTo(k * 10, -96); c.stroke(); } c.restore(); }
  return tex(cv, { wrap: false });
});
export const bookSpines = () => once('spines', () => {
  const w = 1024, h = 512, [cv, c] = canvas(w, h), r = rng(5); c.fillStyle = '#0c0805'; c.fillRect(0, 0, w, h);
  for (let s = 0; s < 4; s++) { let x = 4; const y1 = (s + 1) * 128 - 8; while (x < w - 12) { const t = r.range(12, 30), hh = r.range(84, 112), l = r.range(12, 30); c.fillStyle = `hsl(${r.pick([14, 26, 4, 96, 210, 34])},${r.range(18, 44)}%,${l}%)`; c.fillRect(x, y1 - hh, t, hh); c.fillStyle = 'rgba(196,152,76,.6)'; c.fillRect(x + 2, y1 - hh * .84, t - 4, 2); c.fillRect(x + 2, y1 - hh * .7, t - 4, 2); c.fillRect(x + 2, y1 - hh * .16, t - 4, 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + t - 3, y1 - hh, 3, hh); x += t + 1; } c.fillStyle = '#2a1a0f'; c.fillRect(0, y1, w, 8); }
  return tex(cv, { wrap: false });
});
export function applyRep(set) { for (const k of ['map', 'normalMap', 'roughnessMap']) if (set[k] && set.rep) set[k].repeat.set(...set.rep); return set; }

/** Клеймо фабрики на стенке самовара: гравировка тёмным по латуни без поджатой нижней полосы и тёмной каймы мипов. */
export const stamp = () => once('stamp', () => {
  const w = 1024, h = 256, [cv, c] = canvas(w, h); c.textAlign = 'center'; c.fillStyle = c.strokeStyle = 'rgba(42,22,7,1)';
  c.font = `bold 46px ${SERIF}`; c.fillText('НАСЛѢДНИКИ', w / 2, 66);
  c.font = `bold 58px ${SERIF}`; c.fillText('САМОВАРНОЙ ФАБРИКИ', w / 2, 134);
  c.font = `44px ${SERIF}`; c.fillText('въ  ТУЛѢ', w / 2, 194);
  c.lineWidth = 2.8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(310, 214); c.quadraticCurveTo(w / 2, 234, w - 310, 214); c.stroke();
  // Все пиксели хранят цвет гравировки (различается только альфа) — мипы и билинейка не дают чёрной полосы по краям UV
  const t = alphaTex(cv, [42, 22, 7]);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
});
/** Чеканная медаль: профиль в венке. */
export const medal = () => once('medal', () => {
  const n = 128, [cv, c] = canvas(n, n), H = new Float32Array(n * n); c.fillStyle = '#777'; c.fillRect(0, 0, n, n); c.fillStyle = '#aaa'; c.beginPath(); c.arc(64, 64, 58, 0, TAU); c.fill(); c.fillStyle = '#666'; c.beginPath(); c.arc(64, 64, 52, 0, TAU); c.fill(); c.fillStyle = '#ddd'; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; c.save(); c.translate(64 + Math.cos(a) * 43, 64 + Math.sin(a) * 43); c.rotate(a + .7); c.beginPath(); c.ellipse(0, 0, 8, 3, 0, 0, TAU); c.fill(); c.restore(); } c.beginPath(); c.ellipse(63, 52, 14, 18, .1, 0, TAU); c.fill(); c.beginPath(); c.moveTo(48, 90); c.quadraticCurveTo(52, 70, 60, 66); c.quadraticCurveTo(76, 70, 82, 90); c.fill(); c.beginPath(); c.ellipse(78, 56, 5, 4, 0, 0, TAU); c.fill();
  const d = c.getImageData(0, 0, n, n).data; for (let i = 0; i < n * n; i++) H[i] = d[i * 4] / 255; return normalFrom(H, n, n, 2.4);
});
