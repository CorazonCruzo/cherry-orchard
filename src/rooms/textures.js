// Рисованные поверхности комнат: дубовый паркет, обои, корешки, картины, ковры, вышивка. Всё рождается при открытии.
import * as THREE from 'three';
import { rng, tileNoise, clamp, lerp, smooth, TAU } from '../core/util.js';
import { canvas, tex, dataTex, normalFrom } from '../world/textures.js';

const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const SERIF = '"Liberation Serif", "Times New Roman", Tinos, "PT Serif", Georgia, serif';
const CURSIVE = '"Z003", "URW Chancery L", "Snell Roundhand", "Segoe Script", "Liberation Serif", cursive';

/** Дубовый паркет «ёлочкой»: мягкий старый натёртый воском дуб без графичной чёрной сетки и резких контрастов плашек. Плитка 1.68 м. */
export const PARQUET = 1.68;
export const parquet = () => once('parquet', () => {
  const n = 1024, C = 24, px = n / C, col = new Uint8Array(n * n * 4), H = new Float32Array(n * n), ro = new Uint8Array(n * n * 4), fib = tileNoise(n, n, 5, 190, 2, 91), big = tileNoise(n, n, 4, 26, 3, 92), por = tileNoise(n, n, 26, 256, 1, 93), dirt = tileNoise(n, n, 9, 9, 4, 94), r = rng(95);
  const ids = [...Array(C * C * 2)].map(() => ({ tone: .92 + .15 * r(), warm: (r() - .5) * .65, ox: r() * n | 0, oy: r() * n | 0, tx: (r() - .5) * .010, ty: (r() - .5) * .010 })), tilt = new Float32Array(n * n * 2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x / px | 0, j = y / px | 0, fx = x / px - i, fy = y / px - j, d = ((i - j) % 12 + 12) % 12, hor = d < 6; let id, along, across; if (hor) { id = ((i - d + C) % C) * C + j; along = (d + fx) / 6; across = fy; } else { id = C * C + i * C + ((j - (11 - d) + C) % C); along = (11 - d + fy) / 6; across = fx; }
    const q = ids[id], u = ((along * 6 * px | 0) + q.ox) % n, v = ((across * px | 0) + q.oy) % n, k = v * n + u, o = y * n + x, f = fib[k], b = big[k], p = smooth(.36, .22, por[k]);
    const edge = Math.min(across, 1 - across) * px, end = Math.min(along, 1 - along) * px * 6, e = Math.min(edge, end), gap = smooth(1.25, .25, e), bev = smooth(3.4, .8, e);
    const s = q.tone * (.88 + .22 * f) * (.94 + .12 * b) * (1 - .14 * p);
    const m = o * 4;
    col[m]     = clamp(188 * s * (1 + .045 * q.warm) * (1 - .28 * gap), 0, 255);
    col[m + 1] = clamp(144 * s * (1 - .27 * gap), 0, 255);
    col[m + 2] = clamp(98  * s * (1 - .07 * q.warm) * (1 - .25 * gap), 0, 255);
    col[m + 3] = clamp(dirt[o]) * 255;
    H[o] = f * .14 - p * .16 - gap * .58 - bev * .14; tilt[o * 2] = q.tx; tilt[o * 2 + 1] = q.ty;
    ro[m] = ro[m + 1] = ro[m + 2] = clamp(.44 + .12 * (1 - f) + p * .10 + gap * .18 + .10 * dirt[o]) * 255; ro[m + 3] = 255;
  }
  const nm = normalFrom(H, n, n, .26), a = nm.image.data; for (let o = 0; o < n * n; o++) { a[o * 4] = clamp(a[o * 4] / 255 + tilt[o * 2] * .5) * 255; a[o * 4 + 1] = clamp(a[o * 4 + 1] / 255 + tilt[o * 2 + 1] * .5) * 255; } nm.needsUpdate = true;
  return { map: dataTex(col, n, n, { srgb: true }), normalMap: nm, roughnessMap: dataTex(ro, n, n) };
});

// ── Обои ─────────────────────────────────────────────────────────────────────
function age(c, n, seed, k = 1) { // бумага живёт: мелкая сыпь печати, мягкие пятна
  const im = c.getImageData(0, 0, n, n), d = im.data, a = tileNoise(n, n, 5, 5, 4, seed), g = tileNoise(n, n, 160, 160, 2, seed + 1), l = tileNoise(n, n, 200, 8, 2, seed + 2); for (let i = 0; i < n * n; i++) { const s = 1 + k * ((a[i] - .5) * .13 + (g[i] - .5) * .12 + (l[i] - .5) * .05), o = i * 4; d[o] = clamp(d[o] * s, 0, 255); d[o + 1] = clamp(d[o + 1] * s, 0, 255); d[o + 2] = clamp(d[o + 2] * (s - (a[i] - .5) * .05 * k), 0, 255); } c.putImageData(im, 0, 0);
}
const wrapDraw = (c, n, f) => { for (const x of [-n, 0, n]) for (const y of [-n, 0, n]) { c.save(); c.translate(x, y); f(); c.restore(); } };
function leaf(c, x, y, l, w, a) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w, -l * .5, 0, -l); c.quadraticCurveTo(-w, -l * .5, 0, 0); c.fill(); c.restore(); }
/** Столовая: выгоревший дамаск тон в тон и тонкая двойная полоса. Плитка .54 м. */
export const damask = () => once('damask', () => {
  const n = 1024, [cv, c] = canvas(n, n); c.fillStyle = '#d8ccab'; c.fillRect(0, 0, n, n); for (let i = 0; i < 2; i++) { c.fillStyle = 'rgba(226,217,190,.65)'; c.fillRect(i * 512 + 128, 0, 256, n); }
  const motif = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); for (const m of [1, -1]) { c.save(); c.scale(m, 1); c.fillStyle = 'rgba(176,157,112,.62)'; c.strokeStyle = 'rgba(170,150,104,.66)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -150); c.bezierCurveTo(26, -118, 44, -96, 30, -62); c.bezierCurveTo(22, -44, 6, -40, 0, -26); c.fill(); for (const [px, py, l, w, a] of [[8, -30, 86, 24, .92], [6, -4, 96, 22, 1.42], [6, 24, 84, 24, 1.98], [4, 58, 66, 20, 2.5], [4, 84, 60, 18, 2.95]]) leaf(c, px, py, l, w, a); c.beginPath(); c.moveTo(4, 128); c.bezierCurveTo(60, 116, 104, 74, 100, 20); c.bezierCurveTo(98, -10, 70, -18, 62, 2); c.stroke(); c.beginPath(); c.arc(68, 8, 9, 0, TAU); c.fill(); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(112 - i * 7, -44 - i * 22, 5.5 - i * .6, 0, TAU); c.fill(); } c.restore(); } c.fillStyle = 'rgba(228,219,194,.9)'; c.beginPath(); c.ellipse(0, -84, 9, 26, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, 10, 7, 15, 0, 0, TAU); c.fill(); c.restore(); };
  wrapDraw(c, n, () => { motif(256, 256, 1.05); motif(768, 256, 1.05); motif(256, 768, 1.05); motif(768, 768, 1.05); }); c.fillStyle = 'rgba(158,133,82,.72)'; for (const x of [0, 512]) { c.fillRect(x - 9, 0, 3, n); c.fillRect(x + 6, 0, 3, n); c.fillRect(x + n - 9, 0, 3, n); } age(c, n, 301, 1); return tex(cv);
});
/** Детская: по сливочному полю голубовато-серые веточки и бледные цветы — ситцевые обои восьмидесятых годов. Плитка .48 м. */
export const nurseryPaper = () => once('nurseryPaper', () => {
  const n = 1024, [cv, c] = canvas(n, n), r = rng(311); c.fillStyle = '#e5decb'; c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(150,166,170,.42)'; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { c.beginPath(); c.arc(x * 32 + (y % 2) * 16, y * 32, 1.9, 0, TAU); c.fill(); }
  const flower = (x, y, s, pal) => { c.save(); c.translate(x, y); c.rotate(r.range(-.4, .4)); c.scale(s, s); for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6 + k * .5); c.fillStyle = k ? pal[1] : pal[0]; c.beginPath(); c.ellipse(0, -(k ? 8 : 15), k ? 5.5 : 8.5, k ? 8 : 11, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = pal[2]; c.beginPath(); c.arc(0, 0, 4.4, 0, TAU); c.fill(); c.restore(); };
  const rose = ['rgba(196,154,144,.72)', 'rgba(214,180,168,.8)', 'rgba(170,132,84,.8)'], blue = ['rgba(128,150,168,.74)', 'rgba(164,180,190,.82)', 'rgba(178,152,98,.8)'];
  const spray = (x, y, s, a, pal) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.strokeStyle = 'rgba(122,136,120,.75)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 118); c.bezierCurveTo(-30, 60, 26, 20, 2, -46); c.moveTo(-4, 66); c.quadraticCurveTo(34, 44, 52, 6); c.moveTo(4, 30); c.quadraticCurveTo(-34, 16, -48, -16); c.stroke(); c.fillStyle = 'rgba(130,146,126,.70)'; for (const [px, py, l, w, q] of [[-10, 96, 34, 11, -1], [-8, 84, 36, 11, 1.1], [-2, 58, 34, 11, -1.2], [16, 46, 30, 10, 1.7], [36, 28, 28, 9, .3], [8, 14, 34, 11, .9], [-20, 14, 28, 9, -1.7], [-36, 2, 26, 9, -.2], [4, -14, 30, 10, -.8]]) leaf(c, px, py, l, w, q); flower(2, -58, 1.35, pal); flower(56, -4, .95, pal === rose ? blue : rose); flower(-52, -26, .85, pal); for (const [px, py] of [[26, -44], [-24, -66], [74, 22]]) { c.fillStyle = pal[0]; c.beginPath(); c.ellipse(px, py, 5, 8, .4, 0, TAU); c.fill(); } c.restore(); };
  const list = [[256, 250, .1, rose], [768, 250, -.12, blue], [0, 760, -.1, blue], [512, 760, .12, rose]].map(q => [...q, r() * 1e6]); wrapDraw(c, n, () => { for (const [x, y, a, p] of list) spray(x, y, 1.05, a, p); }); age(c, n, 321, .9); return tex(cv);
});
/** Кабинет: выцветшая светло-шалфейная и кремовая полоса с тонкой охряной и сизой нитью — в едином дачном ключе со всем домом. Плитка .44 м. */
export const stripes = () => once('stripes', () => {
  const n = 512, [cv, c] = canvas(n, n); c.fillStyle = '#d4d5c6'; c.fillRect(0, 0, n, n); for (let i = 0; i < 4; i++) { const x = i * 128; c.fillStyle = '#c1c8ba'; c.fillRect(x, 0, 64, n); c.fillStyle = 'rgba(176,154,104,.58)'; c.fillRect(x - 1, 0, 2.5, n); c.fillRect(x + 62, 0, 2.5, n); c.fillStyle = 'rgba(130,146,148,.42)'; c.fillRect(x + 6, 0, 3, n); c.fillRect(x + 55, 0, 3, n); c.fillStyle = 'rgba(154,162,138,.42)'; for (let j = 0; j < 8; j++) { leaf(c, x + 96, j * 64 + 46, 24, 8, 0); leaf(c, x + 96, j * 64 + 44, 18, 6.5, 1.0); leaf(c, x + 96, j * 64 + 44, 18, 6.5, -1.0); c.fillRect(x + 31, j * 64 + 28, 2, 7); } } age(c, n, 331, .95); return tex(cv);
});

// ── Печатный лист: корешки, холсты, бумаги, циферблат ────────────────────────
export const SHEET = 2048;
export const AT = { // [x, y, w, h] в пикселях листа
  spine: i => [i * 85 + 3, 3, 79, 294], still: [472, 312, 636, 446], clock: [1122, 312, 326, 326], water: [1462, 312, 496, 356], block: i => [472 + i * 122, 772, 118, 118], letter: [1122, 652, 326, 236], label: [1462, 680, 240, 200], marble: [1712, 680, 330, 200],
  spread: [2, 902, 716, 476], herb: [732, 902, 336, 476], script: [1082, 902, 336, 476], news: [1432, 902, 336, 476], hide: [1782, 902, 262, 476], globe: [2, 1392, 1308, 652], box: [1322, 1392, 360, 320], pages: [1692, 1392, 352, 320], engraving: [1322, 1722, 360, 320], shade: [1692, 1722, 352, 320],
};
export const uvOf = ([x, y, w, h]) => [x / SHEET, 1 - (y + h) / SHEET, w / SHEET, h / SHEET];
function speck(c, [x, y, w, h], seed, n, dark, light, k) { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${r() < .55 ? dark : light},${r() * k})`; const s = r.range(1, 15); c.beginPath(); c.ellipse(x + r() * w, y + r() * h, s, s * r.range(.3, 1), r() * 3, 0, TAU); c.fill(); } }
const inBox = (c, [x, y, w, h], f) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); f(w, h); c.restore(); };
const lines = (c, x, y, w, n, lh, r, ink = 'rgba(48,38,54,.72)') => { c.strokeStyle = ink; for (let l = 0; l < n; l++) { let px = x + (l % 6 === 0 ? 26 : 0); const end = x + w - (l % 6 === 5 ? w * .4 : r.range(0, 24)); c.lineWidth = 1.25; while (px < end) { c.beginPath(); c.moveTo(px, y + l * lh); const k = r.int(3, 7); for (let i = 0; i < k; i++) { const up = r() < .16 ? 10 : r.range(3, 6), dn = r() < .1 ? 8 : 0; c.bezierCurveTo(px + 1, y + l * lh - up, px + 4, y + l * lh - up, px + 3.4, y + l * lh + dn); px += 5.4; } c.stroke(); px += r.range(5, 9); } } };
export const sheet_ = () => once('sheet', () => {
  const [cv, c] = canvas(SHEET, SHEET), r = rng(401); c.fillStyle = '#3a2a1e'; c.fillRect(0, 0, SHEET, SHEET);
  // корешки: кожа, коленкор, тиснение
  const skins = ['#4a2417', '#5b3018', '#3a2a1a', '#20302a', '#5a1f1c', '#6b4a26', '#2a2b38', '#7a5a34', '#432018', '#2e3a26', '#6a2a20', '#8a6a42']; for (let i = 0; i < 24; i++) inBox(c, AT.spine(i), (w, h) => { const g = c.createLinearGradient(0, 0, w, 0); c.fillStyle = skins[(i * 5) % 12]; c.fillRect(0, 0, w, h); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.18, 'rgba(0,0,0,.05)'); g.addColorStop(.42, 'rgba(255,230,190,.16)'); g.addColorStop(.8, 'rgba(0,0,0,.10)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); speck(c, [0, 0, w, h], 500 + i, 70, '20,10,4', '190,140,90', .16); const gold = `rgba(${r.pick(['206,164,84', '190,148,72', '176,140,84'])},${r.range(.55, .92)})`; c.fillStyle = gold; const bands = r.int(3, 5); for (let b = 0; b <= bands; b++) { const y = 14 + b * (h - 30) / bands; c.fillRect(4, y, w - 8, 2); c.fillRect(4, y + 6, w - 8, 1.2); if (i % 3 === 0) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, y + 8, w, 3); c.fillStyle = gold; } } if (i % 4 !== 3) { c.fillStyle = i % 2 ? 'rgba(90,24,18,.9)' : 'rgba(22,26,22,.9)'; const y = 14 + (h - 30) / bands + 12, k = (h - 30) / bands - 16; c.fillRect(7, y, w - 14, k); c.fillStyle = gold; c.textAlign = 'center'; c.font = `bold 13px ${SERIF}`; const t = ['ПУШКИНЪ', 'СОЧИНЕНІЯ', 'ИСТОРІЯ', 'ГОГОЛЬ', 'VOLTAIRE', 'ШИЛЛЕРЪ', 'ЖУРНАЛЪ', 'BYRON', 'ЗАКОНЫ', 'КАРАМЗИНЪ', 'ХОЗЯЙСТВО', 'ГОМЕРЪ'][i % 12]; c.save(); c.translate(w / 2, y + k / 2 + 4); c.scale(Math.min(1, (w - 18) / c.measureText(t).width), 1); c.fillText(t, 0, 0); c.restore(); } else for (let b = 0; b < bands; b++) leaf(c, w / 2, 14 + (b + .75) * (h - 30) / bands, 26, 9, 0); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(150,120,84,.5)'; c.fillRect(0, 0, w, r.range(1, 5)); });
  // место фамильного портрета: сам он теперь на своём холсте (portrait.js); зерно случайности прокручено, чтобы соседние картины остались собой
  for (let i = 0; i < 2000; i++) r();
  // натюрморт: вишни, кувшин, скатерть
  inBox(c, AT.still, (w, h) => { let g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#4b4232'); g.addColorStop(.6, '#2b2418'); g.addColorStop(1, '#171209'); c.fillStyle = g; c.fillRect(0, 0, w, h); g = c.createLinearGradient(0, h * .66, 0, h); g.addColorStop(0, '#a89468'); g.addColorStop(1, '#6c5a38'); c.fillStyle = g; c.beginPath(); c.moveTo(0, h * .70); c.quadraticCurveTo(w * .5, h * .64, w, h * .70); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.filter = 'blur(2px)'; c.fillStyle = 'rgba(30,20,10,.5)'; c.beginPath(); c.ellipse(w * .60, h * .83, 200, 22, 0, 0, TAU); c.fill();
    g = c.createLinearGradient(w * .22, 0, w * .44, 0); g.addColorStop(0, '#3a4a52'); g.addColorStop(.35, '#8fa3a6'); g.addColorStop(1, '#1f282c'); c.fillStyle = g; c.beginPath(); c.moveTo(w * .28, h * .22); c.quadraticCurveTo(w * .30, h * .36, w * .235, h * .52); c.quadraticCurveTo(w * .22, h * .80, w * .33, h * .82); c.quadraticCurveTo(w * .45, h * .80, w * .43, h * .52); c.quadraticCurveTo(w * .37, h * .36, w * .39, h * .22); c.fill(); g = c.createLinearGradient(w * .46, h * .6, w * .82, h * .8); g.addColorStop(0, '#e6dcc2'); g.addColorStop(1, '#8c8064'); c.fillStyle = g; c.beginPath(); c.moveTo(w * .46, h * .64); c.quadraticCurveTo(w * .50, h * .84, w * .64, h * .84); c.quadraticCurveTo(w * .80, h * .84, w * .84, h * .64); c.fill(); for (let i = 0; i < 46; i++) { const a = r() * Math.PI, q = Math.sqrt(r()), x = w * .65 + Math.cos(a) * 118 * q, y = h * .64 - Math.sin(a) * 60 * q, k = r.range(11, 15); g = c.createRadialGradient(x - k * .35, y - k * .4, 1, x, y, k); g.addColorStop(0, '#d8685a'); g.addColorStop(.35, '#8a1c1c'); g.addColorStop(1, '#2c0708'); c.fillStyle = g; c.beginPath(); c.arc(x, y, k, 0, TAU); c.fill(); } for (const [x, y] of [[.50, .88], [.545, .90], [.87, .82]]) { g = c.createRadialGradient(w * x - 4, h * y - 5, 1, w * x, h * y, 13); g.addColorStop(0, '#d8685a'); g.addColorStop(.4, '#80191a'); g.addColorStop(1, '#2c0708'); c.fillStyle = g; c.beginPath(); c.arc(w * x, h * y, 13, 0, TAU); c.fill(); } c.strokeStyle = '#5d6a34'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(w * .33, h * .24); c.quadraticCurveTo(w * (.24 + i * .024), h * .1, w * (.16 + i * .046), h * (.10 + .06 * Math.sin(i * 2))); c.stroke(); } for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(${r.pick(['238,228,206', '220,204,176', '244,238,224'])},.85)`; c.beginPath(); c.ellipse(w * r.range(.12, .58), h * r.range(.03, .26), r.range(5, 10), r.range(4, 7), r() * 3, 0, TAU); c.fill(); } c.filter = 'none'; speck(c, [0, 0, w, h], 72, 600, '30,20,8', '214,176,110', .09); g = c.createRadialGradient(w * .5, h * .45, h * .3, w / 2, h / 2, w * .62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(12,7,2,.6)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  // циферблат
  inBox(c, AT.clock, (w, h) => { c.fillStyle = '#6b4a24'; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); let g = c.createRadialGradient(0, 0, 20, 0, 0, 160); g.addColorStop(0, '#efe6cd'); g.addColorStop(.8, '#e2d5b2'); g.addColorStop(1, '#b89a62'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 160, 0, TAU); c.fill(); c.strokeStyle = '#2a1c10'; c.lineWidth = 2.5; for (const R of [152, 140]) { c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); } c.fillStyle = '#20150c'; for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * TAU / 60); c.fillRect(-1, -152, 2, 12); c.restore(); } c.textAlign = 'center'; c.font = `bold 34px ${SERIF}`; 'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((t, i) => { c.save(); c.rotate(i * TAU / 12); c.scale(.8, 1); c.fillText(t, 0, -104); c.restore(); }); c.font = `italic 15px ${SERIF}`; c.fillText('Павелъ Буре', 0, -44); speck(c, [-160, -160, 320, 320], 73, 160, '120,86,40', '255,250,230', .10); });
  // акварель: наша подмосковная усадьба с верандой, мезонином, зелёной кровлей, кирпичными трубами и цветущими вишнями
  inBox(c, AT.water, (w, h) => {
    c.fillStyle = '#e8dfc6'; c.fillRect(0, 0, w, h);
    inBox(c, [28, 26, w - 56, h - 54], (W, H_) => {
      // Вечернее майское небо и далёкая роща
      let g = c.createLinearGradient(0, 0, 0, H_ * .62);
      g.addColorStop(0, '#8ea9bc'); g.addColorStop(.55, '#cad6d6'); g.addColorStop(1, '#e8e0c8');
      c.fillStyle = g; c.fillRect(0, 0, W, H_);
      // Мягкие живописные акварельные облака (полупрозрачные размытые мазки, не геометрические овалы)
      for (const [cx, cy, sp] of [[.20, .17, 44], [.74, .15, 52], [.48, .21, 32]]) {
        for (let i = 0; i < 16; i++) {
          c.fillStyle = `rgba(252,248,238,${r.range(.12, .28).toFixed(2)})`;
          c.beginPath(); c.ellipse(W * cx + r.gauss() * sp * .55, H_ * cy + r.gauss() * 7, r.range(14, 30), r.range(5, 11), r.range(-.15, .15), 0, TAU); c.fill();
        }
      }
      // Задний план: силуэты плакучих берёз и ив позади дома
      for (let i = 0; i < 65; i++) {
        c.fillStyle = `hsla(${r.range(72, 102)},${r.range(16, 26)}%,${r.range(42, 60)}%,.26)`;
        c.beginPath(); c.ellipse(W * r.range(.02, .98), H_ * r.range(.30, .54), r.range(16, 44), r.range(12, 28), 0, 0, TAU); c.fill();
      }
      // Луг перед усадьбой
      g = c.createLinearGradient(0, H_ * .56, 0, H_);
      g.addColorStop(0, '#9ea874'); g.addColorStop(.55, '#7e8e56'); g.addColorStop(1, '#617242');
      c.fillStyle = g; c.fillRect(0, H_ * .56, W, H_ * .44);
      // Изогнутая песчаная дорожка от ступеней веранды в сад
      c.fillStyle = 'rgba(202,182,146,.76)';
      c.beginPath(); c.moveTo(W * .41, H_ * .61); c.quadraticCurveTo(W * .38, H_ * .80, W * .25, H_);
      c.lineTo(W * .46, H_); c.quadraticCurveTo(W * .48, H_ * .78, W * .48, H_ * .61); c.closePath(); c.fill();
      // НАШ ДОМ: шалфейно-серый тёс, зелёная фальцевая крыша «ярь-медянка», центральный мезонин с фронтоном и две красные кирпичные трубы!
      const hx0 = W * .25, hx1 = W * .75, hyBase = H_ * .59, hyEave = H_ * .42;
      // Главный фасад (шалфейный тёс)
      c.fillStyle = '#c4ccc0'; c.fillRect(hx0, hyEave, hx1 - hx0, hyBase - hyEave);
      c.strokeStyle = 'rgba(92,102,90,.28)'; c.lineWidth = 1;
      for (let y = hyEave + 4; y < hyBase; y += 4.5) { c.beginPath(); c.moveTo(hx0, y); c.lineTo(hx1, y); c.stroke(); }
      // Основная зелёная крыша с фальцами
      c.fillStyle = '#476354';
      c.beginPath(); c.moveTo(hx0 - 12, hyEave + 2); c.lineTo(hx0 + 18, H_ * .27); c.lineTo(hx1 - 18, H_ * .27); c.lineTo(hx1 + 12, hyEave + 2); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(34,48,40,.35)'; c.lineWidth = 1;
      for (let x = hx0 + 6; x < hx1 - 4; x += 12) { c.beginPath(); c.moveTo(x, hyEave); c.lineTo(x + (W * .5 - x) * .12, H_ * .27); c.stroke(); }
      // Две красные кирпичные трубы с распушкой и тёмными дымниками
      for (const cx of [W * .35, W * .65]) {
        c.fillStyle = '#924432'; c.fillRect(cx - 5.5, H_ * .17, 11, H_ * .13);
        c.fillStyle = '#7c3626'; c.fillRect(cx - 7, H_ * .17, 14, 3.5);
        c.fillStyle = '#2d3a34'; c.beginPath(); c.moveTo(cx - 8, H_ * .165); c.lineTo(cx, H_ * .135); c.lineTo(cx + 8, H_ * .165); c.closePath(); c.fill();
      }
      // Центральный деревянный мезонин с треугольным фронтоном и тройным окном
      const mx0 = W * .425, mw = W * .15, myTop = H_ * .30;
      c.fillStyle = '#ccd4c8'; c.fillRect(mx0, myTop, mw, hyEave - myTop + 4);
      c.fillStyle = '#435e4f';
      c.beginPath(); c.moveTo(mx0 - 7, myTop + 2); c.lineTo(W * .5, H_ * .185); c.lineTo(mx0 + mw + 7, myTop + 2); c.closePath(); c.fill();
      c.fillStyle = '#d4dcd0';
      c.beginPath(); c.moveTo(mx0, myTop + 2); c.lineTo(W * .5, H_ * .205); c.lineTo(mx0 + mw, myTop + 2); c.closePath(); c.fill();
      c.strokeStyle = '#f2ede2'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(mx0 - 6, myTop + 2); c.lineTo(W * .5, H_ * .19); c.lineTo(mx0 + mw + 6, myTop + 2); c.stroke();
      // Тройное окно мезонина и окна нижнего этажа с белыми наличниками
      c.fillStyle = '#536268';
      for (let i = 0; i < 3; i++) c.fillRect(mx0 + 11 + i * 16, myTop + 8, 11, 20);
      c.strokeStyle = '#f2ede0'; c.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) c.strokeRect(mx0 + 11 + i * 16, myTop + 8, 11, 20);
      for (const wx of [W * .29, W * .355, W * .63, W * .695]) {
        c.fillStyle = '#4e5d64'; c.fillRect(wx - 7, H_ * .47, 14, 24);
        c.strokeStyle = '#f4efe2'; c.lineWidth = 1.8; c.strokeRect(wx - 7, H_ * .47, 14, 24);
      }
      // Белая деревянная веранда с колонками, балюстрадой, резным подзором и тёмными ступенями
      const vx0 = W * .34, vx1 = W * .66, vyTop = H_ * .455;
      c.fillStyle = '#4a6456'; c.fillRect(vx0 - 4, vyTop - 9, vx1 - vx0 + 8, 9);
      c.fillStyle = '#f4efe4'; c.fillRect(vx0 - 3, vyTop, vx1 - vx0 + 6, 4.5);
      // Колонны и белая балюстрада веранды
      for (let i = 0; i <= 4; i++) c.fillRect(vx0 + i * (vx1 - vx0) / 4 - 1.8, vyTop + 3, 3.6, hyBase - vyTop - 1);
      c.fillRect(vx0 + 28, hyBase - 14, vx1 - vx0 - 28, 3);
      for (let bx = vx0 + 32; bx < vx1 - 3; bx += 5.5) c.fillRect(bx, hyBase - 13, 1.8, 12);
      // Тёмные ступени крыльца веранды слева
      c.fillStyle = '#524942'; c.fillRect(vx0 + 2, hyBase - 3, 28, 11);
      // Пышные облака цветущих вишен слева и справа (живые многослойные бело-розовые кроны и ветвистые тёмные стволы)
      for (const [tx, ty, rad, s] of [[.12, .50, 58, 1.0], [.22, .53, 44, .88], [.86, .49, 58, 1.0], [.74, .54, 42, .85], [.58, .57, 30, .72]]) {
        c.strokeStyle = 'rgba(72,54,44,.78)'; c.lineWidth = 4.2 * s;
        c.beginPath(); c.moveTo(W * tx, H_ * .72); c.quadraticCurveTo(W * tx + 4, H_ * .62, W * tx - 3, H_ * (ty + .03)); c.stroke();
        c.lineWidth = 2.4 * s;
        c.beginPath(); c.moveTo(W * tx, H_ * .61); c.lineTo(W * tx - 14 * s, H_ * (ty + .01)); c.moveTo(W * tx, H_ * .60); c.lineTo(W * tx + 15 * s, H_ * (ty + .02)); c.stroke();
        // Мягкая тень в глубине кроны
        for (let i = 0; i < 42; i++) {
          c.fillStyle = 'rgba(202,196,184,.42)';
          c.beginPath(); c.arc(W * tx + r.gauss() * rad * .50, H_ * ty + 5 + r.gauss() * rad * .32, r.range(4, 10), 0, TAU); c.fill();
        }
        // Светлые лепестки вишни
        for (let i = 0; i < 95; i++) {
          c.fillStyle = `rgba(${r.pick(['252,249,243', '246,240,234', '238,226,222'])},${r.range(.50, .86).toFixed(2)})`;
          c.beginPath(); c.arc(W * tx + r.gauss() * rad * .56, H_ * ty + r.gauss() * rad * .36, r.range(3, 8.5), 0, TAU); c.fill();
        }
      }
      // Тонкий абрис рамы акварели
      c.strokeStyle = 'rgba(120,104,82,.35)'; c.lineWidth = 1.2; c.strokeRect(.5, .5, W - 1, H_ - 1);
    });
    speck(c, [0, 0, w, h], 74, 240, '150,110,60', '255,248,230', .05);
    c.fillStyle = 'rgba(66,50,34,.72)'; c.font = `italic 14px ${SERIF}`; c.textAlign = 'right';
    c.fillText('Вишнёвый садъ. Май', w - 32, h - 9);
  });
  // кубики: буквы старой азбуки
  ['Ѣ', 'А', 'В', 'Ж', 'Ѳ', 'І'].forEach((t, i) => inBox(c, AT.block(i), (w, h) => { c.fillStyle = ['#d8c49a', '#d2c0a0', '#dac8a2'][i % 3]; c.fillRect(0, 0, w, h); const k = ['#8a2f26', '#2f4c66', '#4c5f34', '#8a5a22', '#2f4c66', '#8a2f26'][i]; c.strokeStyle = k; c.lineWidth = 6; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = k; c.textAlign = 'center'; c.font = `bold 84px ${SERIF}`; c.fillText(t, w / 2, h / 2 + 29); speck(c, [0, 0, w, h], 80 + i, 60, '120,88,50', '236,222,186', .34); }));
  const paper = (box, seed, a = '#e6d9b8') => { const [x, y, w, h] = box; c.fillStyle = a; c.fillRect(x, y, w, h); speck(c, box, seed, 260, '140,104,56', '255,248,228', .07); };
  paper(AT.letter, 90, '#e3d5b2'); inBox(c, AT.letter, (w, h) => {
    c.fillStyle = 'rgba(42,32,48,.86)'; c.font = `italic 24px ${CURSIVE}`;
    c.fillText('Ея Высокоблагородію', 34, 118);
    c.fillText('Л. А. Раневской', 64, 152);
    c.font = `italic 20px ${CURSIVE}`;
    c.fillText('Имѣніе «Вишнёвый садъ»', 46, 186);
    c.fillStyle = '#8a3a30'; c.fillRect(w - 62, 16, 44, 52);
    c.strokeStyle = 'rgba(40,30,24,.6)'; c.lineWidth = 2; for (const R of [24, 30]) { c.beginPath(); c.arc(w - 76, 62, R, 0, TAU); c.stroke(); }
  });
  paper(AT.label, 91, '#e9dfc4'); inBox(c, AT.label, (w, h) => { c.strokeStyle = '#6a3a28'; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#43281c'; c.textAlign = 'center'; c.font = `italic 44px ${SERIF}`; c.fillText('Вишня', w / 2, 92); c.font = `italic 30px ${SERIF}`; c.fillText('1903 г.', w / 2, 146); });
  inBox(c, AT.marble, (w, h) => { c.fillStyle = '#4b3a34'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = r.pick(['rgba(150,96,60,.5)', 'rgba(60,78,88,.5)', 'rgba(190,164,120,.5)', 'rgba(110,40,34,.5)']); c.beginPath(); c.ellipse(r() * w, r() * h, r.range(4, 18), r.range(3, 10), r() * 3, 0, TAU); c.fill(); } });
  // раскрытая детская книга: картинка и крупная печать
  paper(AT.spread, 92); inBox(c, AT.spread, (w, h) => { const g = c.createLinearGradient(w * .42, 0, w * .58, 0); g.addColorStop(0, 'rgba(80,50,20,0)'); g.addColorStop(.5, 'rgba(70,42,16,.55)'); g.addColorStop(1, 'rgba(80,50,20,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); inBox(c, [38, 44, 282, 250], (W, H_) => { c.fillStyle = '#c9d2c4'; c.fillRect(0, 0, W, H_); c.fillStyle = '#9aa66c'; c.fillRect(0, H_ * .66, W, H_); for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(248,240,232,.8)'; c.beginPath(); c.arc(W * .70 + r.gauss() * 34, H_ * .30 + r.gauss() * 26, r.range(3, 8), 0, TAU); c.fill(); } c.strokeStyle = '#5a4030'; c.lineWidth = 7; c.beginPath(); c.moveTo(W * .70, H_ * .80); c.quadraticCurveTo(W * .66, H_ * .56, W * .70, H_ * .34); c.stroke(); c.fillStyle = '#a8442e'; c.beginPath(); c.moveTo(W * .30, H_ * .46); c.lineTo(W * .42, H_ * .82); c.lineTo(W * .17, H_ * .82); c.fill(); c.fillStyle = '#e2c09a'; c.beginPath(); c.arc(W * .295, H_ * .41, 14, 0, TAU); c.fill(); c.fillStyle = '#d8cfae'; c.beginPath(); c.ellipse(W * .295, H_ * .37, 20, 9, 0, 0, TAU); c.fill(); }); c.strokeStyle = '#6a4a30'; c.lineWidth = 2; c.strokeRect(38, 44, 282, 250); c.fillStyle = 'rgba(40,28,20,.9)'; c.textAlign = 'center'; c.font = `italic 24px ${SERIF}`; c.fillText('Въ саду вишня зацвѣла.', 180, 346); c.font = `23px ${SERIF}`; c.textAlign = 'left'; 'Жили-были старикъ|со старухой. Былъ у|нихъ домъ, а подъ|окномъ росла бѣлая|вишня. Весной она|цвѣла, лѣтомъ на ней|пѣли птицы, а зимой|она спала подъ снѣ-|гомъ и ждала тепла.'.split('|').forEach((t, i) => c.fillText(t, 398, 128 + i * 34)); c.font = `bold 32px ${SERIF}`; c.textAlign = 'center'; c.fillText('СКАЗКА', 540, 76); });
  // гербарий: засушенная веточка вишни
  paper(AT.herb, 93, '#dfd2b2'); inBox(c, AT.herb, (w, h) => { c.strokeStyle = '#6b5236'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(w * .44, h * .86); c.bezierCurveTo(w * .40, h * .6, w * .62, h * .45, w * .54, h * .14); c.moveTo(w * .49, h * .55); c.quadraticCurveTo(w * .3, h * .46, w * .24, h * .32); c.stroke(); c.fillStyle = 'rgba(112,112,62,.85)'; for (const [x, y, l, a] of [[.47, .74, 70, -1.1], [.48, .66, 74, 1.2], [.52, .5, 66, .9], [.28, .4, 52, -1.2], [.56, .3, 56, 1.1]]) leaf(c, w * x, h * y, l, 18, a); for (const [x, y] of [[.54, .13], [.62, .20], [.46, .20], [.24, .30], [.17, .37], [.60, .40]]) for (let i = 0; i < 5; i++) { c.save(); c.translate(w * x, h * y); c.rotate(i * TAU / 5 + x * 9); c.fillStyle = 'rgba(206,182,142,.92)'; c.beginPath(); c.ellipse(0, -12, 8, 12, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = 'rgba(236,226,196,.95)'; c.save(); c.translate(w * .46, h * .8); c.rotate(.2); c.fillRect(-26, -5, 52, 10); c.restore(); c.fillStyle = 'rgba(56,40,28,.85)'; c.font = `italic 21px ${SERIF}`; c.fillText('Prunus cerasus', w * .36, h * .955); });
  paper(AT.script, 94); inBox(c, AT.script, (w, h) => {
    c.fillStyle = 'rgba(44,34,48,.80)'; c.font = `italic 17px ${CURSIVE}`;
    const txt = ['14 мая 1903 г.', 'Милостивый государь,', 'Довожу до Вашего свѣдѣнія,', 'что сроки уплаты процентовъ', 'по закладной на имѣніе', 'наступаютъ 22 августа.', 'Садъ нынче цвѣтётъ дивно,', 'но въ конторѣ ждутъ отвѣта', 'относительно арендныхъ бумагъ', 'и счетовъ за прошлый годъ.', 'Остаюсь съ почтеніемъ,', 'Вашъ покорный слуга.'];
    txt.forEach((ln, i) => c.fillText(ln, i === 0 ? 175 : 24, 54 + i * 32));
  });
  paper(AT.news, 95, '#d8ccaa'); inBox(c, AT.news, (w, h) => { c.fillStyle = 'rgba(34,26,20,.88)'; c.textAlign = 'center'; c.font = `bold 30px ${SERIF}`; c.fillText('ОБЪЯВЛЕНІЕ', w / 2, 52); c.font = `19px ${SERIF}`; c.fillText('о торгахъ на имѣніе', w / 2, 84); c.fillRect(30, 98, w - 60, 1.6); c.fillStyle = 'rgba(40,30,24,.55)'; for (let k = 0; k < 2; k++) for (let i = 0; i < 30; i++) c.fillRect(28 + k * 146, 116 + i * 11.4, i % 9 === 8 ? 70 : r.range(122, 132), 3.4); c.font = `bold 22px ${SERIF}`; c.fillStyle = 'rgba(34,26,20,.88)'; c.fillText('22-го августа', w / 2, 466); });
  inBox(c, AT.hide, (w, h) => { c.fillStyle = '#6a4024'; c.fillRect(0, 0, w, h); speck(c, [0, 0, w, h], 96, 900, '34,16,6', '176,120,74', .16); });
  // глобус: материки по старой карте, пергамент потемнел
  inBox(c, AT.globe, (w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8d8662'); g.addColorStop(.5, '#a3996e'); g.addColorStop(1, '#847a54'); c.fillStyle = g; c.fillRect(0, 0, w, h); const P = (lon, lat) => [(lon + 180) / 360 * w, (90 - lat) / 180 * h], land = [[[-168, 66], [-140, 70], [-95, 72], [-80, 64], [-62, 58], [-56, 50], [-70, 42], [-81, 30], [-82, 26], [-90, 30], [-97, 26], [-97, 19], [-88, 16], [-83, 9], [-79, 8], [-95, 15], [-106, 22], [-118, 33], [-125, 44], [-134, 57], [-155, 59]], [[-80, 8], [-62, 10], [-50, 1], [-35, -7], [-40, -22], [-56, -36], [-66, -46], [-70, -54], [-74, -46], [-71, -20], [-81, -5]], [[-9, 43], [-9, 37], [4, 43], [16, 39], [23, 37], [29, 41], [36, 36], [35, 30], [43, 13], [58, 23], [68, 24], [77, 8], [81, 16], [92, 22], [98, 9], [104, 2], [106, 11], [110, 21], [121, 31], [122, 40], [130, 42], [141, 53], [156, 60], [163, 69], [140, 73], [104, 77], [70, 72], [44, 67], [30, 71], [12, 64], [8, 58], [12, 55], [4, 52], [-4, 48]], [[-17, 21], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -4], [35, -24], [20, -35], [13, -18], [9, 2], [-8, 5], [-17, 14]], [[114, -22], [130, -12], [142, -11], [153, -27], [147, -38], [136, -34], [116, -34]]]; land.forEach((q, i) => { c.beginPath(); q.forEach(([a, b], k) => c[k ? 'lineTo' : 'moveTo'](...P(a, b))); c.closePath(); c.fillStyle = ['#8a6a40', '#7c7444', '#9a7a4c', '#8f6f3c', '#7f6a48'][i]; c.fill(); c.strokeStyle = 'rgba(48,30,14,.8)'; c.lineWidth = 3; c.stroke(); }); c.strokeStyle = 'rgba(60,40,20,.35)'; c.lineWidth = 1.4; for (let i = 0; i <= 24; i++) { c.beginPath(); c.moveTo(i * w / 24, 0); c.lineTo(i * w / 24, h); c.stroke(); } for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(0, i * h / 12); c.lineTo(w, i * h / 12); c.stroke(); } c.fillStyle = 'rgba(40,24,12,.8)'; c.font = `italic 40px ${SERIF}`; c.fillText('Россія', ...P(62, 58)); c.fillText('Африка', ...P(2, 8)); c.fillText('Атлантическій ок.', ...P(-56, 28)); speck(c, [0, 0, w, h], 97, 1100, '40,24,8', '220,196,140', .12); });
  // полосатая бумага старинных шляпных картонок (крем, тонкая пыльно-сиреневая и охристая полоса, старинная бумага)
  inBox(c, AT.box, (w, h) => { c.fillStyle = '#ddd2bc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = i * 32; c.fillStyle = i % 2 ? 'rgba(138,124,154,.44)' : 'rgba(154,116,86,.30)'; c.fillRect(x, 0, 12, h); c.fillStyle = 'rgba(120,104,132,.36)'; c.fillRect(x + 15, 0, 2.2, h); } speck(c, [0, 0, w, h], 98, 420, '96,74,52', '242,232,210', .14); }); inBox(c, AT.pages, (w, h) => { c.fillStyle = '#d6c69e'; c.fillRect(0, 0, w, h); for (let i = 0; i < h; i += 3) { c.fillStyle = `rgba(120,92,54,${r.range(.05, .34)})`; c.fillRect(0, i, w, 1.4); } });
  paper(AT.engraving, 99, '#d9ccab'); inBox(c, AT.engraving, (w, h) => { c.strokeStyle = 'rgba(48,38,30,.75)'; c.lineWidth = 1; c.strokeRect(34, 30, w - 68, h - 86); for (let i = 0; i < 900; i++) { const x = r.range(38, w - 38), y = r.range(40, h - 62), k = y > h * .5 ? .8 : .28; if (r() < k) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + r.range(5, 18), y + r.range(-2, 2)); c.stroke(); } } c.font = `italic 19px ${SERIF}`; c.fillStyle = 'rgba(48,38,30,.8)'; c.textAlign = 'center'; c.fillText('Видъ Москвы-рѣки', w / 2, h - 26); });
  // детский акварельный этюд вишнёвого сада и домика (для столика и рамы в детской)
  paper(AT.shade, 104, '#ede4ce'); inBox(c, AT.shade, (w, h) => {
    const pad = 22, W = w - pad * 2, H_ = h - pad * 2;
    inBox(c, [pad, pad, W, H_], (bw, bh) => {
      const sky = c.createLinearGradient(0, 0, 0, bh * .68); sky.addColorStop(0, '#9eb9cc'); sky.addColorStop(.65, '#d6e0e0'); sky.addColorStop(1, '#ece6d4');
      c.fillStyle = sky; c.fillRect(0, 0, bw, bh);
      // мягкие акварельные облачка
      for (const [cx, cy, rx, ry] of [[.24, .18, 42, 16], [.72, .15, 52, 18], [.50, .26, 36, 12]]) { c.fillStyle = 'rgba(252,248,238,.62)'; c.beginPath(); c.ellipse(bw * cx, bh * cy, rx, ry, 0, 0, TAU); c.fill(); }
      // зелёный луг и дорожка
      const gr = c.createLinearGradient(0, bh * .56, 0, bh); gr.addColorStop(0, '#a6b682'); gr.addColorStop(1, '#7e945a'); c.fillStyle = gr; c.fillRect(0, bh * .56, bw, bh * .44);
      c.fillStyle = 'rgba(218,200,162,.75)'; c.beginPath(); c.moveTo(bw * .52, bh * .62); c.quadraticCurveTo(bw * .46, bh * .80, bw * .34, bh); c.lineTo(bw * .58, bh); c.quadraticCurveTo(bw * .58, bh * .80, bw * .57, bh * .62); c.fill();
      // усадебный домик с мезонином и зелёной крышей
      c.fillStyle = '#c8d4c8'; c.fillRect(bw * .40, bh * .43, bw * .30, bh * .20);
      c.fillStyle = '#5c7566'; c.beginPath(); c.moveTo(bw * .37, bh * .44); c.lineTo(bw * .55, bh * .29); c.lineTo(bw * .73, bh * .44); c.closePath(); c.fill();
      c.fillStyle = '#9c5c40'; c.fillRect(bw * .61, bh * .24, 12, 26);
      c.fillStyle = '#f2ece0'; for (let i = 0; i < 3; i++) c.fillRect(bw * .44 + i * 28, bh * .48, 13, 18);
      // пышные детские цветущие вишни с розово-белыми мазками по бокам
      for (const [tx, ty, rad] of [[.19, .48, 48], [.84, .47, 44], [.31, .51, 30]]) {
        c.strokeStyle = '#634636'; c.lineWidth = 6; c.beginPath(); c.moveTo(bw * tx, bh * .76); c.quadraticCurveTo(bw * tx - 4, bh * .62, bw * tx, bh * ty); c.stroke();
        for (let i = 0; i < 65; i++) {
          c.fillStyle = i % 3 ? 'rgba(252,248,242,.74)' : 'rgba(238,214,216,.66)';
          c.beginPath(); c.arc(bw * tx + r.gauss() * rad * .52, bh * ty + r.gauss() * rad * .38, r.range(4, 11), 0, TAU); c.fill();
        }
      }
      // маленькие красные и голубые цветочки на лугу
      for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? 'rgba(196,94,88,.72)' : 'rgba(98,136,184,.72)'; c.beginPath(); c.arc(bw * r.range(.08, .92), bh * r.range(.68, .95), 3.2, 0, TAU); c.fill(); }
    });
    c.strokeStyle = 'rgba(116,96,72,.35)'; c.lineWidth = 1.5; c.strokeRect(pad, pad, W, H_);
  });
  const t = tex(cv, { wrap: false }); return t;
});

// ── Ткани: ковры, половик, вышивка, лоскутное одеяло ─────────────────────────
export const CLOTH_AT = { dining: [2, 2, 1016, 720], study: [1030, 2, 1016, 720], hoop: [2, 734, 250, 250], runner: [260, 734, 1784, 250], towel: [2, 996, 1300, 300], quilt: [2, 1308, 736, 736], spread: [752, 1308, 736, 736], mat: [1502, 1308, 544, 330], stitch: [1502, 1650, 544, 394], hand: [1316, 996, 730, 300] };
export const weave = () => once('weave', () => {
  const [cv, c] = canvas(SHEET, SHEET), r = rng(601); c.fillStyle = '#8a7a62'; c.fillRect(0, 0, SHEET, SHEET);
  const rug = (box, pal, seed) => inBox(c, box, (w, h) => { const [ground, border, a, b, cream] = pal, q = rng(seed); c.fillStyle = border; c.fillRect(0, 0, w, h); const frame = (m, col) => { c.fillStyle = col; c.fillRect(m, m, w - m * 2, h - m * 2); }; frame(18, cream); frame(24, border); frame(92, cream); frame(98, a); frame(112, cream); frame(118, ground);
    const palm = (x, y, s, rot, c1, c2) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.fillStyle = c1; for (let i = -3; i <= 3; i++) leaf(c, 0, 8, 34 - Math.abs(i) * 4, 8, i * .42); c.fillStyle = c2; for (let i = -1; i <= 1; i++) leaf(c, 0, 6, 20, 5, i * .5); c.beginPath(); c.arc(0, 8, 5, 0, TAU); c.fill(); c.restore(); }, star = (x, y, R, c1, c2, n = 8) => { for (const [k, col] of [[1, c1], [.62, c2], [.3, c1]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 2; i++) { const t = i * Math.PI / n, R2 = R * k * (i % 2 ? .68 : 1); c.lineTo(x + Math.sin(t) * R2, y - Math.cos(t) * R2); } c.fill(); } };
    for (let i = 0; i < 17; i++) { const x = 58 + i * (w - 116) / 16; for (const [y, t] of [[58, 0], [h - 58, Math.PI]]) i % 2 ? star(x, y, 22, a, cream) : palm(x, y, .95, t, cream, a); } for (let i = 1; i < 11; i++) { const y = 58 + i * (h - 116) / 11; for (const [x, t] of [[58, -Math.PI / 2], [w - 58, Math.PI / 2]]) i % 2 ? star(x, y, 22, a, cream) : palm(x, y, .95, t, cream, a); }
    for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) { const x = 160 + i * (w - 320) / 11, y = 160 + j * (h - 320) / 6; palm(x, y, .72, (i + j) % 2 ? 0 : Math.PI, (i * 3 + j) % 4 ? b : cream, a); } c.fillStyle = border; for (const [x, y, sx, sy] of [[118, 118, 1, 1], [w - 118, 118, -1, 1], [118, h - 118, 1, -1], [w - 118, h - 118, -1, -1]]) { c.save(); c.translate(x, y); c.scale(sx, sy); c.beginPath(); c.moveTo(0, 0); c.lineTo(176, 0); c.quadraticCurveTo(120, 34, 104, 82); c.quadraticCurveTo(46, 92, 0, 140); c.fill(); palm(48, 44, 1.2, 2.3, cream, a); c.restore(); }
    c.save(); c.translate(w / 2, h / 2); c.fillStyle = cream; c.beginPath(); for (let i = 0; i < 48; i++) { const t = i * TAU / 48, R = 1 + .085 * Math.cos(t * 8); c.lineTo(Math.cos(t) * 252 * R, Math.sin(t) * 166 * R); } c.fill(); c.fillStyle = border; c.beginPath(); for (let i = 0; i < 48; i++) { const t = i * TAU / 48, R = 1 + .085 * Math.cos(t * 8); c.lineTo(Math.cos(t) * 242 * R, Math.sin(t) * 157 * R); } c.fill(); for (let i = 0; i < 16; i++) { const t = i * TAU / 16; palm(Math.cos(t) * 176, Math.sin(t) * 112, .95, t + Math.PI / 2, i % 2 ? cream : b, a); } star(0, 0, 84, a, cream, 10); star(0, 0, 44, ground, cream, 8); c.restore();
    const im = c.getImageData(box[0], box[1], w, h), d = im.data, n1 = tileNoise(512, 512, 6, 6, 4, seed + 3), n2 = tileNoise(512, 512, 128, 200, 2, seed + 4); void q; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, wear = smooth(.50, .74, n1[(y & 511) * 512 + (x & 511)] + .16 * Math.exp(-(((x - w * .5) / 300) ** 2 + ((y - h * .5) / 210) ** 2))), s = (.82 + .34 * n2[(y & 511) * 512 + (x & 511)]) * (y % 4 < 1 ? .9 : 1); for (let k = 0; k < 3; k++) d[o + k] = clamp(lerp(d[o + k], [172, 152, 122][k], wear * .55) * s, 0, 255); } c.putImageData(im, box[0], box[1]); });
  rug(CLOTH_AT.dining, ['#7d4437', '#3f4650', '#a8794c', '#50606a', '#c6b592'], 611); rug(CLOTH_AT.study, ['#825b4b', '#4d5b5a', '#b39062', '#6e7b6a', '#cfc2a2'], 621);
  // Детская вышивка крестиком в пяльцах: тонкий белёный лён, круговой веночек из листочков и веточка вишни с двумя рубиновыми ягодами и цветками
  inBox(c, CLOTH_AT.hoop, (w, h) => {
    c.fillStyle = '#ede5d2'; c.fillRect(0, 0, w, h);
    // Мелкая фактура льняной канвы
    for (let i = 0; i < w; i += 4) { c.fillStyle = 'rgba(156,140,112,.14)'; c.fillRect(i, 0, 1, h); }
    for (let j = 0; j < h; j += 4) { c.fillStyle = 'rgba(156,140,112,.14)'; c.fillRect(0, j, w, 1); }
    const cx = w / 2, cy = h / 2, gs = 4;
    // Настоящий крестик (×) на сетке канвы 4×4 px
    const xst = (gx, gy, col) => {
      const px = Math.round(cx + gx * gs), py = Math.round(cy + gy * gs);
      c.strokeStyle = col; c.lineWidth = 1.55; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px + .6, py + .6); c.lineTo(px + gs - .6, py + gs - .6);
      c.moveTo(px + gs - .6, py + .6); c.lineTo(px + .6, py + gs - .6);
      c.stroke();
    };
    const drawPat = (rows, ox, oy, map) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (map[ch]) xst(ox + i, oy + j, map[ch]); }));
    // Нежный круговой бордюр веночка из мелких зелёных листиков и сине-розовых бутончиков
    const nW = 24;
    for (let i = 0; i < nW; i++) {
      const a = i / nW * TAU, R = 21.5;
      const gx = Math.round(Math.cos(a) * R), gy = Math.round(Math.sin(a) * R);
      xst(gx, gy, i % 3 === 0 ? '#a83c38' : i % 3 === 1 ? '#5d7b52' : '#587894');
      const gx2 = Math.round(Math.cos(a + .12) * (R - 2.0)), gy2 = Math.round(Math.sin(a + .12) * (R - 2.0));
      xst(gx2, gy2, '#6a865c');
    }
    // Центральный мотив: две рубиновые вишенки на изогнутых веточках с зелёными листьями и белым вишнёвым цветком сверху
    const pal = {
      B: '#6a4630', // веточка
      G: '#4f7346', // тёмный лист
      g: '#769864', // светлый лист
      R: '#a82d30', // вишня
      r: '#d25852', // блик вишни
      W: '#fcf9f0', // лепесток вишни
      P: '#d89fa4', // розовинка цветка
      Y: '#d4a63a', // серединка цветка
      S: '#537290', // синий стежок
    };
    const motif = [
      '.......PPP.........',
      '......PWWWP........',
      '.....PWWYWWP.......',
      '......PWWWP..gg....',
      '.......PPP..gGGg...',
      '........B..gGGg....',
      '....gg..B.gGGg.....',
      '...gGGg.BBGGg......',
      '....gGGgB..........',
      '.....gGB.B.........',
      '.......B..B........',
      '......B....B.......',
      '.....B......B......',
      '....RRR....RRR.....',
      '...RRrRR..RRrRR....',
      '...RRRRR..RRRRR....',
      '....RRR....RRR.....',
    ];
    drawPat(motif, -9, -11, pal);
    // Миниатюрный нижний узорный стежок-подпись
    for (const dx of [-5, -3, -1, 1, 3, 5]) xst(dx, 11, dx % 2 ? '#537290' : '#a83c38');
    // Лёгкая тень обода пялец по окружности
    const vg = c.createRadialGradient(cx, cy, w * .34, cx, cy, w * .50);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(68,52,36,.22)');
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
  });
  // домотканый половичок (архив слота)
  inBox(c, CLOTH_AT.runner, (w, h) => {
    const pal = ['#d6ccb4', '#86a29a', '#9c92b2', '#9b644a', '#cfc3a6', '#7b94a8', '#7d968e', '#b59a74', '#8e7f9e', '#e0d6be', '#8b5740'];
    let x = 0;
    while (x < w) {
      const k = r.range(10, 36), col = r.pick(pal);
      c.fillStyle = col; c.fillRect(x, 0, k, h);
      // Поперечный рельеф плотного тканого утка (мелкие рубчики и нити)
      for (let u = x; u < x + k; u += 4) {
        c.fillStyle = u % 8 < 4 ? 'rgba(34,26,20,.14)' : 'rgba(255,248,236,.12)';
        c.fillRect(u, 0, 1.8, h);
      }
      x += k;
    }
    // Продольные нити основы (льняной переплёт, удерживающий полосы лоскута)
    for (let y = 12; y < h - 10; y += 11) {
      c.strokeStyle = 'rgba(72,62,48,.22)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }
    for (let i = 0; i < 6400; i++) {
      c.fillStyle = `rgba(${r() < .5 ? '42,32,26' : '244,236,220'},${r() * .18})`;
      c.fillRect(r() * w, r() * h, r.range(1.5, 4), r.range(3, 12));
    }
    // Плотная прошитая кромка по краям половичка
    for (const y of [0, h - 12]) {
      c.fillStyle = '#5e5650'; c.fillRect(0, y, w, 12);
      c.fillStyle = 'rgba(220,210,190,.35)';
      for (let i = 0; i < w; i += 14) c.fillRect(i, y + 4, 6, 3);
    }
  });
  // вышитая дорожка и полотенце: красным по белёному льну
  const linen = (box, f) => inBox(c, box, (w, h) => { c.fillStyle = '#e4dcc8'; c.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { c.fillStyle = `rgba(150,136,106,${r.range(.03, .15)})`; c.fillRect(i, 0, 1.2, h); } for (let i = 0; i < h; i += 3) { c.fillStyle = `rgba(150,136,106,${r.range(.03, .15)})`; c.fillRect(0, i, w, 1.2); } f(w, h); }); const cross = (rows, x, y, s, col, wrap = 0) => { c.fillStyle = col; rows.forEach((q, j) => [...q].forEach((t, i) => { if (t !== '.') c.fillRect(x + i * s + .5, y + j * s + .5, s - 1, s - 1); })); void wrap; };
  const bird = ['....##......', '...####.....', '..##.###....', '.#######...#', '....######.#', '...#########', '..####.####.', '..###.####..', '...######...', '....#..#....', '....#..#....', '...##.##....'], rose = ['...#.#...', '..#####..', '.##.#.##.', '###.#.###', '.#######.', '###.#.###', '.##.#.##.', '..#####..', '...#.#...'], zig = ['#...#...', '.#.#.#.#', '..#...#.'];
  linen(CLOTH_AT.towel, (w, h) => { const red = 'rgba(158,44,38,.88)'; for (let i = 0; i < w / 48; i++) { cross(zig, i * 48, 14, 6, red); cross(zig, i * 48, h - 32, 6, red); } for (let i = 0; i < 12; i++) cross(i % 2 ? rose : bird, 26 + i * 107, 48, 6, red); for (let i = 0; i < 12; i++) cross(i % 2 ? rose : bird, 26 + i * 107, h - 118, 6, red); }); linen(CLOTH_AT.hand, (w, h) => { const red = 'rgba(150,46,40,.86)'; for (const x of [16, w - 172]) { for (let j = 0; j < 5; j++) cross(rose, x + 54, 14 + j * 58, 6, red); c.fillStyle = red; for (const k of [6, 22, 122, 138]) c.fillRect(x + k, 0, 6, h); } });
  // лоскутное одеяло, кружевное покрывало
  inBox(c, CLOTH_AT.quilt, (w, h) => { const n = 8, s = w / n, pal = ['#c9b99a', '#a9b4b8', '#b98f80', '#d9cfb8', '#8f9c8a', '#c8a878', '#a88f98', '#e2dac6', '#8a97a6']; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * s, y = j * s, a = r.pick(pal), b = r.pick(pal); c.fillStyle = a; c.fillRect(x, y, s, s); c.fillStyle = b; c.beginPath(); (i + j) % 2 ? (c.moveTo(x, y), c.lineTo(x + s, y), c.lineTo(x, y + s)) : (c.moveTo(x + s, y), c.lineTo(x + s, y + s), c.lineTo(x, y)); c.fill(); const dots = r.pick(['rgba(255,250,236,.5)', 'rgba(90,60,54,.34)']); c.fillStyle = dots; if (r() < .6) for (let k = 0; k < 40; k++) { c.beginPath(); c.arc(x + r() * s, y + r() * s, 2.4, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(70,52,40,.4)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(x + 5, y + 5, s - 10, s - 10); c.setLineDash([]); c.strokeStyle = 'rgba(40,28,20,.35)'; c.strokeRect(x, y, s, s); } });
  inBox(c, CLOTH_AT.spread, (w, h) => { c.fillStyle = '#ebe6d8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(176,166,142,.55)'; c.fillStyle = 'rgba(255,253,246,.85)'; c.lineWidth = 2.2; for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { c.save(); c.translate(28 + i * 56.6, 28 + j * 56.6); c.scale(.539, .539); for (let k = 0; k < 8; k++) { c.rotate(TAU / 8); c.beginPath(); c.ellipse(0, -27, 9, 17, 0, 0, TAU); c.fill(); c.stroke(); } c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.stroke(); c.strokeRect(-51, -51, 102, 102); c.restore(); } for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(170,158,130,${r() * .12})`; c.fillRect(r() * w, r() * h, 2, 2); } });
  // Настоящая натуральная кокосово-пеньковая циновка: густая фактура грубого жёсткого волокна с тонким плетёным переплетением (без мультяшных прямоугольников)
  inBox(c, CLOTH_AT.mat, (w, h) => {
    c.fillStyle = '#7e633f'; c.fillRect(0, 0, w, h);
    const pad = 22;
    // Мягкая неоднородность вытертой в центре кокосовой дерюги
    const gr = c.createRadialGradient(w * .5, h * .5, 24, w * .5, h * .5, w * .62);
    gr.addColorStop(0, 'rgba(182,148,100,.26)');
    gr.addColorStop(.7, 'rgba(128,98,62,.08)');
    gr.addColorStop(1, 'rgba(62,44,24,.34)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // Мелкое переплетение пеньковой циновки (реальное тонкое плетение шагом 6×5 px)
    c.save(); c.beginPath(); c.rect(pad, pad, w - pad * 2, h - pad * 2); c.clip();
    for (let y = pad; y < h - pad; y += 6) {
      for (let x = pad; x < w - pad; x += 9) {
        const shift = ((y / 6 | 0) & 1) * 4.5;
        const hue = r.range(30, 39), sat = r.range(24, 38), lum = r.range(35, 51);
        c.fillStyle = `hsl(${hue},${sat}%,${lum}%)`;
        c.fillRect(x + shift, y, 7.5, 4.4);
        c.fillStyle = 'rgba(42,28,14,.28)';
        c.fillRect(x + shift, y + 4.4, 7.5, 1.4);
      }
    }
    // Тысячи тонких натуральных жёстких волокон кокоса
    for (let i = 0; i < 6800; i++) {
      const fx = pad + r() * (w - pad * 2), fy = pad + r() * (h - pad * 2);
      const ang = r.range(-.24, .24) + (r() < .35 ? Math.PI / 2 : 0), len = r.range(3, 10);
      c.strokeStyle = r() < .52 ? `rgba(216,184,132,${r.range(.10, .28)})` : `rgba(54,36,18,${r.range(.12, .32)})`;
      c.lineWidth = r.range(.6, 1.3);
      c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len); c.stroke();
    }
    // Едва заметная вытертая тёмная нитяная кайма внутри поля
    c.strokeStyle = 'rgba(58,40,22,.46)'; c.lineWidth = 4; c.strokeRect(pad + 14, pad + 14, w - (pad + 14) * 2, h - (pad + 14) * 2);
    c.restore();
    // Сдержанная плетёная натуральная кромка по краю
    c.strokeStyle = '#624b2d'; c.lineWidth = pad; c.strokeRect(pad / 2, pad / 2, w - pad, h - pad);
    for (let i = 0; i < 900; i++) {
      const onH = r() < .5;
      const fx = onH ? r() * w : (r() < .5 ? r() * pad : w - r() * pad);
      const fy = onH ? (r() < .5 ? r() * pad : h - r() * pad) : r() * h;
      c.strokeStyle = r() < .5 ? 'rgba(200,168,118,.28)' : 'rgba(40,26,12,.30)';
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + r.range(-5, 5), fy + r.range(-5, 5)); c.stroke();
    }
  });
  // Детский пастельный овально-плетёный коврик (в гармонии с ситцевыми обоями детской: крем, голубой, пыльная роза, шалфей)
  inBox(c, CLOTH_AT.stitch, (w, h) => {
    c.fillStyle = '#ddd4be'; c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, rings = ['#d9cfb8', '#9eb0b8', '#e5dcc8', '#c8a69e', '#9da996', '#dfd5be', '#a6b4bc', '#d4c3aa', '#b49ca0', '#e6dec9', '#94a69c', '#d5c8ae'];
    for (let k = rings.length - 1; k >= 0; k--) {
      const f = (k + 1) / rings.length, rx = cx * .97 * f, ry = cy * .97 * f;
      c.fillStyle = rings[k]; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(84,70,56,.26)'; c.lineWidth = 2.2; c.stroke();
      // Штрихи плетёной косички по каждому кольцу
      const nSt = Math.max(16, Math.round(rx * .42));
      c.strokeStyle = 'rgba(255,250,238,.28)'; c.lineWidth = 1.6;
      for (let i = 0; i < nSt; i++) {
        const a = i / nSt * TAU;
        c.beginPath(); c.moveTo(cx + Math.cos(a) * (rx - 8), cy + Math.sin(a) * (ry - 6));
        c.lineTo(cx + Math.cos(a + .08) * (rx - 1), cy + Math.sin(a + .08) * (ry - 1)); c.stroke();
      }
    }
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = `rgba(${r() < .5 ? '90,78,64' : '255,250,240'},${r() * .11})`;
      c.fillRect(r() * w, r() * h, 2.5, 2.5);
    }
    // Мягкая затемнённая кромка по внешнему овальному ободку (придаёт толщину и сцепляет коврик с полом)
    const rim = c.createRadialGradient(cx, cy, cx * .76, cx, cy, cx * .99);
    rim.addColorStop(0, 'rgba(42,32,22,0)');
    rim.addColorStop(.82, 'rgba(42,32,22,.12)');
    rim.addColorStop(1, 'rgba(34,26,18,.34)');
    c.fillStyle = rim; c.fillRect(0, 0, w, h);
  }); return tex(cv, { wrap: false });
});

/** Старинное зеркало с чистой амальгамой в центре и деликатной патиной только по самому краю фацета (без мутного налёта). */
export const foxing = () => once('foxing', () => {
  const n = 256, a = tileNoise(n, n, 5, 5, 4, 701, .55), b = tileNoise(n, n, 24, 24, 2, 702), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, e = Math.min(x, y, n - 1 - x, n - 1 - y) / n;
    // В центре зеркала — чистое хрустальное отражение (1.0), лёгкое серебристое старение лишь в 4% у рамы
    const edgePatina = smooth(.008, .055, e + (a[o] - .5) * .028);
    const speck = 1 - smooth(.86, .95, b[o]) * (1 - smooth(.02, .12, e)) * .35;
    d[o * 4] = Math.round(255 * clamp(.74 + .26 * edgePatina * speck));
    d[o * 4 + 1] = Math.round(255 * clamp((1 - edgePatina) * .45));
    d[o * 4 + 2] = Math.round(255 * edgePatina);
    d[o * 4 + 3] = 255;
  }
  return dataTex(d, n, n, { wrap: false });
});

/** Кузнецовский / гарднеровский расписной фарфор для буфета столовой: кобальтовая кайма, золотое кружево и весенний букет. */
export const porcelainPlateTex = () => once('porcelainPlateTex', () => {
  const n = 1024, [cv, c] = canvas(n, n), cx = n / 2, cy = n / 2, R = n * .485;
  // Кремово-молочный костяной фарфор с мягким светотеневым углублением донца
  const bg = c.createRadialGradient(cx - 24, cy - 28, R * .06, cx, cy, R);
  bg.addColorStop(0, '#faf6ec');
  bg.addColorStop(.54, '#f3ede0');
  bg.addColorStop(.62, '#e4dccb');
  bg.addColorStop(.70, '#f4efe3');
  bg.addColorStop(.95, '#eee7d8');
  bg.addColorStop(1, '#d8ceb9');
  c.fillStyle = bg; c.fillRect(0, 0, n, n);

  // Внешняя золотая отводка по фестончатому краю
  c.strokeStyle = '#b99344'; c.lineWidth = 10;
  c.beginPath(); c.arc(cx, cy, R * .975, 0, TAU); c.stroke();
  c.strokeStyle = '#d6b668'; c.lineWidth = 3.5;
  c.beginPath(); c.arc(cx, cy, R * .952, 0, TAU); c.stroke();

  // Благородная кобальтово-синяя кайма с тонким гильошированным узором
  c.strokeStyle = '#25396e'; c.lineWidth = 26;
  c.beginPath(); c.arc(cx, cy, R * .885, 0, TAU); c.stroke();
  c.strokeStyle = '#1b2b57'; c.lineWidth = 3;
  c.beginPath(); c.arc(cx, cy, R * .915, 0, TAU); c.stroke();
  c.beginPath(); c.arc(cx, cy, R * .854, 0, TAU); c.stroke();

  // Золотые бусины, фестоны и цветочные картуши по кобальтовой кайме (24 мотива)
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    c.save(); c.translate(cx, cy); c.rotate(a);
    // Золотой завиток поверх кобальта
    c.strokeStyle = 'rgba(218,186,108,.85)'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, -R * .885, 9, 0, TAU); c.stroke();
    c.fillStyle = '#e2c578';
    c.beginPath(); c.arc(0, -R * .885, 3.2, 0, TAU); c.fill();
    // Мелкие золотые гирлянды с внутренней стороны каймы
    c.strokeStyle = '#b48d40'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, -R * .825, 16, Math.PI * .15, Math.PI * .85); c.stroke();
    c.fillStyle = '#2b437d';
    c.beginPath(); c.arc(0, -R * .792, 3.4, 0, TAU); c.fill();
    c.restore();
  }

  // Тонкое двойное золотое и кобальтовое кольцо зеркала тарелки
  c.strokeStyle = '#be9848'; c.lineWidth = 4;
  c.beginPath(); c.arc(cx, cy, R * .635, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(37,57,110,.55)'; c.lineWidth = 2;
  c.beginPath(); c.arc(cx, cy, R * .612, 0, TAU); c.stroke();

  // Изящный венок из 6 маленьких розочек и веточек по внутреннему краю борта
  const miniRose = (x, y, s, rot) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    // Нежные листья
    c.fillStyle = '#5e7848';
    for (const [lx, ly, la] of [[-24, 4, -.9], [24, 2, .95], [-12, 18, -2.1], [14, 16, 2.0]]) {
      leaf(c, lx, ly, 26, 8.5, la);
    }
    // Роза: внешние нежно-розовые лепестки + карминная серединка
    for (let k = 0; k < 5; k++) {
      c.save(); c.rotate(k * TAU / 5);
      c.fillStyle = k % 2 ? '#d68c8d' : '#c67378';
      c.beginPath(); c.ellipse(0, -10, 9.5, 11.5, 0, 0, TAU); c.fill();
      c.restore();
    }
    c.fillStyle = '#a84752'; c.beginPath(); c.arc(0, 0, 6.2, 0, TAU); c.fill();
    c.fillStyle = '#e5be68'; c.beginPath(); c.arc(0, 0, 2.4, 0, TAU); c.fill();
    c.restore();
  };
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + .25;
    miniRose(cx + Math.cos(a) * R * .715, cy + Math.sin(a) * R * .715, .72, a + Math.PI / 2);
  }

  // Центральный букет в духе гарднеровского фарфора: три розы, незабудки и тонкие стебли
  c.save(); c.translate(cx, cy);
  c.strokeStyle = '#5a6e42'; c.lineWidth = 3.2;
  for (const [x1, y1, x2, y2] of [[-62, 54, -8, -14], [58, 42, 10, -24], [8, 72, 0, -52], [-48, -18, 22, 18]]) {
    c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) * .4, (y1 + y2) * .4 - 16, x2, y2); c.stroke();
  }
  c.fillStyle = '#627c4a';
  for (const [lx, ly, len, a] of [[-46, 36, 46, -.85], [46, 26, 44, .92], [-22, -40, 42, -.45], [32, -32, 40, .55], [4, 52, 38, 2.8], [-54, -8, 36, -1.35], [56, -12, 36, 1.4]]) {
    leaf(c, lx, ly, len, 13, a);
  }
  miniRose(-8, -14, 1.55, .2);
  miniRose(32, 14, 1.15, -.4);
  miniRose(-32, 22, 1.05, .6);
  // Нежные голубые незабудки вокруг букета
  for (const [fx, fy] of [[-42, -36], [42, -42], [14, -58], [-54, 48], [52, 46], [-10, 56]]) {
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5;
      c.fillStyle = '#7395be';
      c.beginPath(); c.arc(fx + Math.cos(a) * 6.5, fy + Math.sin(a) * 6.5, 4.4, 0, TAU); c.fill();
    }
    c.fillStyle = '#e6c258'; c.beginPath(); c.arc(fx, fy, 2.8, 0, TAU); c.fill();
  }
  c.restore();

  return tex(cv, { wrap: false });
});

/** Антикварный шерстяной дорожный плед в спокойную кремово-овсяную клетку (для сундука в сенях в духе Ясной Поляны). */
export const seniPlaidTex = () => once('seniPlaidTex', () => {
  const S = 512, [cv, c] = canvas(S, S), r = rng(712);
  c.fillStyle = '#ddd3be'; c.fillRect(0, 0, S, S);
  // Мягкие тканые полосы крупной усадебной клетки (тёплый овсяный, песочный и мягкий орехово-тауповый)
  const stripes = [
    { pos: 0, w: 34, col: 'rgba(136,114,88,.34)' },
    { pos: 46, w: 10, col: 'rgba(120,98,74,.28)' },
    { pos: 128, w: 42, col: 'rgba(154,134,106,.24)' },
    { pos: 184, w: 10, col: 'rgba(116,120,102,.24)' },
    { pos: 256, w: 34, col: 'rgba(136,114,88,.34)' },
    { pos: 302, w: 10, col: 'rgba(120,98,74,.28)' },
    { pos: 384, w: 42, col: 'rgba(154,134,106,.24)' },
    { pos: 440, w: 10, col: 'rgba(116,120,102,.24)' },
  ];
  for (const s of stripes) {
    c.fillStyle = s.col;
    c.fillRect(s.pos, 0, s.w, S);
    c.fillRect(0, s.pos, S, s.w);
  }
  // Тончайшее саржевое переплетение шерстяной нити
  c.strokeStyle = 'rgba(255,250,240,.14)'; c.lineWidth = 1.2;
  for (let i = -S; i < S * 2; i += 6) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i + S, S); c.stroke();
  }
  for (let i = 0; i < 3200; i++) {
    c.fillStyle = r() < .5 ? 'rgba(92,74,54,.08)' : 'rgba(255,252,244,.10)';
    c.fillRect(r() * S, r() * S, r.range(2, 10), r.range(1, 2.5));
  }
  return tex(cv, { wrap: true });
});

/** Старинный русский настенный барометр-анероид конца XIX века (эмалевый циферблат со шкалой давления). */
export const barometerDialTex = () => once('barometerDialTex', () => {
  const S = 512, [cv, c] = canvas(S, S), cx = S / 2, cy = S / 2, R = S * .46;
  c.fillStyle = '#ede5d2'; c.fillRect(0, 0, S, S);
  const bg = c.createRadialGradient(cx, cy, 12, cx, cy, R);
  bg.addColorStop(0, '#f4eedf'); bg.addColorStop(.78, '#eae0ca'); bg.addColorStop(1, '#d3c4a6');
  c.fillStyle = bg; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  // Концентрические тонкие круги шкалы
  c.strokeStyle = '#2d261e'; c.lineWidth = 2.2;
  for (const fr of [.93, .84, .68, .28]) { c.beginPath(); c.arc(cx, cy, R * fr, 0, TAU); c.stroke(); }
  // Деления шкалы давления (710..790 мм рт. ст. по верхней дуге)
  for (let i = 0; i <= 80; i++) {
    const a = (-2.35 + (i / 80) * 4.70) - Math.PI / 2;
    const major = i % 10 === 0, mid = i % 5 === 0;
    const r0 = R * (major ? .76 : mid ? .80 : .84), r1 = R * .92;
    c.strokeStyle = '#262018'; c.lineWidth = major ? 2.6 : mid ? 1.8 : 1.1;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke();
  }
  // Подписи старой орфографией вдоль верхней дуги
  c.fillStyle = '#2a221a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const labels = [[-1.65, 'БУРЯ'], [-.92, 'ДОЖДЬ'], [0, 'ПЕРЕМѢННО'], [.95, 'ЯСНО'], [1.65, 'СУШЬ']];
  c.font = `600 18px ${SERIF}`;
  for (const [ang, txt] of labels) {
    c.save(); c.translate(cx, cy); c.rotate(ang); c.fillText(txt, 0, -R * .57); c.restore();
  }
  c.font = `italic 15px ${SERIF}`;
  c.fillStyle = '#4e4234'; c.fillText('Барометръ-Анероидъ', cx, cy + R * .48);
  // Центральная латунная розетка и две тонкие стрелки (воронёная сталь и латунный указатель)
  c.save(); c.translate(cx, cy); c.rotate(.52);
  c.strokeStyle = '#1b1d24'; c.lineWidth = 4.5;
  c.beginPath(); c.moveTo(0, R * .22); c.lineTo(0, -R * .80); c.stroke();
  c.fillStyle = '#1b1d24'; c.beginPath(); c.moveTo(0, -R * .86); c.lineTo(-7, -R * .74); c.lineTo(7, -R * .74); c.closePath(); c.fill();
  c.restore();
  c.save(); c.translate(cx, cy); c.rotate(.36);
  c.strokeStyle = '#9a7838'; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(0, R * .14); c.lineTo(0, -R * .78); c.stroke();
  c.restore();
  c.fillStyle = '#a88442'; c.beginPath(); c.arc(cx, cy, 14, 0, TAU); c.fill();
  c.strokeStyle = '#5a421e'; c.lineWidth = 2; c.stroke();
  return tex(cv, { wrap: false });
});

/**
 * Авторское тканое покрывало-плед русской усадьбы конца XIX века (1024×1024):
 * натуральный небелёный вологодский лён с фактурной пряжей, деликатной стёжкой-мателассе
 * и усадебными ткаными полосами-бордюрами в цветовой триаде М. Матюшина (Зорвед, IV тетрадь, табл. 25, 26, 30-2):
 * овсяный лён (#e5dbc6), пыльный серо-голубой селадон (#7d9395), шалфей (#8e9c8a), сухая роза-мумия (#b8857d) и тёплая охра (#9c7b58).
 */
export const bedThrowTex = () => once('bedThrowTex', () => {
  const S = 1024, [cv, c] = canvas(S, S), r = rng(1897);

  // 1. Базовый небелёный лён с мягкой ручной неоднородностью окраса
  c.fillStyle = '#e5dbc7';
  c.fillRect(0, 0, S, S);

  // 2. Тканые горизонтальные декоративные полосы усадебного жаккарда (вдоль X — бесшовно!)
  const band = (y, h, col) => { c.fillStyle = col; c.fillRect(0, y, S, h); };

  // Верхний и нижний акцентные бордюры
  band(76, 12, 'rgba(104,132,136,.78)');
  band(94, 5,  'rgba(176,118,110,.80)');
  band(108, 36, 'rgba(108,136,140,.58)');
  band(150, 5,  'rgba(176,118,110,.80)');
  band(162, 10, 'rgba(148,114,78,.62)');

  // Центральная широкая гобеленовая полоса (селадон + сухая роза + охристые нити)
  band(376, 10, 'rgba(148,114,78,.64)');
  band(392, 6,  'rgba(176,118,110,.84)');
  band(404, 216, 'rgba(104,132,136,.72)');
  band(432, 160, 'rgba(234,225,207,.44)');
  band(468, 88,  'rgba(176,118,110,.50)');
  band(626, 6,  'rgba(176,118,110,.84)');
  band(638, 10, 'rgba(148,114,78,.64)');

  // Нижний парный бордюр
  band(854, 10, 'rgba(148,114,78,.62)');
  band(870, 5,  'rgba(176,118,110,.80)');
  band(882, 36, 'rgba(108,136,140,.58)');
  band(924, 5,  'rgba(176,118,110,.80)');
  band(938, 12, 'rgba(104,132,136,.78)');

  // 3. Тканый ромбический русский орнамент в полосах (бесшовный шаг 64px)
  const drawDiamondRow = (cy, step, rx, ry, strokeCol, fillCol, dotCol) => {
    for (let x = step / 2; x < S + step; x += step) {
      c.beginPath();
      c.moveTo(x, cy - ry); c.lineTo(x + rx, cy); c.lineTo(x, cy + ry); c.lineTo(x - rx, cy);
      c.closePath();
      if (fillCol) { c.fillStyle = fillCol; c.fill(); }
      c.strokeStyle = strokeCol; c.lineWidth = 2.4; c.stroke();
      // Маленький внутренний стежок-розеточка
      if (dotCol) {
        c.fillStyle = dotCol;
        c.beginPath(); c.arc(x, cy, 4.2, 0, TAU); c.fill();
        c.beginPath(); c.arc(x - step / 2, cy, 3.0, 0, TAU); c.fill();
      }
    }
  };
  drawDiamondRow(125, 32, 12, 11, 'rgba(244,238,224,.78)', 'rgba(184,133,125,.42)', 'rgba(246,241,230,.85)');
  drawDiamondRow(899, 32, 12, 11, 'rgba(244,238,224,.78)', 'rgba(184,133,125,.42)', 'rgba(246,241,230,.85)');
  drawDiamondRow(512, 64, 26, 28, 'rgba(245,239,226,.82)', 'rgba(125,147,149,.48)', 'rgba(156,123,88,.72)');
  drawDiamondRow(448, 32, 10, 9,  'rgba(156,123,88,.62)',  null, 'rgba(184,133,125,.66)');
  drawDiamondRow(576, 32, 10, 9,  'rgba(156,123,88,.62)',  null, 'rgba(184,133,125,.66)');

  // 4. Нежные тканые ботанические веточки (вишнёвые листики и бутоны) на светлых льняных полях
  const drawSprig = (cx, cy, flip) => {
    c.save(); c.translate(cx, cy); c.scale(flip, 1);
    c.strokeStyle = 'rgba(140,154,136,.72)'; c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-26, 12); c.quadraticCurveTo(0, -6, 28, -10); c.stroke();
    // Листочки шалфейного оттенка
    const leaf = (lx, ly, ang, rx, ry) => {
      c.save(); c.translate(lx, ly); c.rotate(ang);
      c.fillStyle = 'rgba(142,156,138,.66)';
      c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
      c.restore();
    };
    leaf(-12, 1, -.55, 9, 4.2);
    leaf(6, -12, -.35, 9.5, 4.2);
    leaf(10, 4, .45, 8.5, 4.0);
    // Маленькие бутоны и цветки сухой розы и слоновой кости
    c.fillStyle = 'rgba(184,133,125,.78)';
    c.beginPath(); c.arc(27, -10, 5.2, 0, TAU); c.fill();
    c.beginPath(); c.arc(-20, 10, 3.8, 0, TAU); c.fill();
    c.fillStyle = 'rgba(247,242,232,.86)';
    c.beginPath(); c.arc(27, -10, 2.2, 0, TAU); c.fill();
    c.restore();
  };
  for (const rowY of [270, 754]) {
    for (let i = 0; i < 8; i++) {
      drawSprig(64 + i * 128, rowY + (i % 2 ? 12 : -12), i % 2 ? -1 : 1);
    }
  }

  // 5. Тонкая ромбическая стёжка-мателассе на светлых полях (едва заметная светлая нить)
  c.strokeStyle = 'rgba(255,251,242,.24)'; c.lineWidth = 1.2;
  c.setLineDash([5, 5]);
  for (let i = -S; i < S * 2; i += 48) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i + S, S); c.stroke();
    c.beginPath(); c.moveTo(i, S); c.lineTo(i + S, 0); c.stroke();
  }
  c.setLineDash([]);

  // 6. Натуральное ручное переплетение нитей основы и утка (узелки льна, тёплая патина)
  for (let y = 0; y < S; y += 3) {
    c.fillStyle = y % 6 === 0 ? 'rgba(108,92,72,.055)' : 'rgba(255,250,240,.065)';
    c.fillRect(0, y, S, 1.3);
  }
  for (let x = 0; x < S; x += 4) {
    c.fillStyle = x % 8 === 0 ? 'rgba(108,92,72,.048)' : 'rgba(255,250,240,.055)';
    c.fillRect(x, 0, 1.3, S);
  }
  for (let i = 0; i < 6500; i++) {
    const horiz = r() < .62;
    c.fillStyle = r() < .5 ? 'rgba(116,98,76,.075)' : 'rgba(255,252,244,.095)';
    c.fillRect(r() * S, r() * S, horiz ? r.range(4, 18) : r.range(1, 2.2), horiz ? r.range(1, 2.2) : r.range(4, 16));
  }
  return tex(cv, { wrap: true });
});
