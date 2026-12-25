// Ботанический атлас: соцветия вишни, молодая листва, берёзовые плети, липа, сныть, лепестки, кромка леса.
import { canvas, tex, dataTex } from './textures.js';
import { rng, TAU, clamp, lerp, paintFrame } from '../core/util.js';
import { ASSETS } from './assets.js';

// Таблицы sRGB ↔ линейный для честного усреднения цвета на мипах без тёмной каймы.
const S2L = new Float32Array(256), L2S = new Uint8Array(4096);
for (let i = 0; i < 256; i++) { const x = i / 255; S2L[i] = x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }
for (let i = 0; i < 4096; i++) { const x = i / 4095; L2S[i] = Math.round((x <= .0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - .055) * 255); }
const toSrgb = x => L2S[Math.min(4095, Math.max(0, Math.round(x * 4095)))];
const covSmooth = (a, at) => { const t = Math.min(1, Math.max(0, (a - (at - .10)) / .20)); return t * t * (3 - 2 * t); };

/** Построить цепочку мипов с сохранением площади покрытия (coverage-preserving mipmaps): дальняя листва не мерцает и не «худеет». */
function buildCoverageMips(base, w, h, alphaTest, tiles) {
  const mips = [{ data: base, width: w, height: h }], [tx, ty] = tiles ?? [1, 1], target = new Float32Array(tx * ty);
  const st0 = (w >= 1024 && h >= 512) ? 2 : 1;
  for (let tj = 0; tj < ty; tj++) for (let ti = 0; ti < tx; ti++) {
    const x0 = ti * (w / tx) | 0, x1 = (ti + 1) * (w / tx) | 0, y0 = tj * (h / ty) | 0, y1 = (tj + 1) * (h / ty) | 0;
    let sum = 0, cnt = 0;
    for (let y = y0; y < y1; y += st0) for (let x = x0; x < x1; x += st0) { sum += covSmooth(base[(y * w + x) * 4 + 3] / 255, alphaTest); cnt++; }
    target[tj * tx + ti] = cnt ? sum / cnt : 0;
  }
  let pw = w, ph = h, prev = base;
  while (pw > 1 || ph > 1) {
    const nw = Math.max(1, pw >> 1), nh = Math.max(1, ph >> 1), cur = new Uint8Array(nw * nh * 4), rawA = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) {
      const sy0 = Math.min(ph - 1, y * 2), sy1 = Math.min(ph - 1, y * 2 + 1);
      for (let x = 0; x < nw; x++) {
        const sx0 = Math.min(pw - 1, x * 2), sx1 = Math.min(pw - 1, x * 2 + 1);
        let r = 0, g = 0, b = 0, wa = 0, asum = 0;
        for (const sy of [sy0, sy1]) for (const sx of [sx0, sx1]) {
          const i = (sy * pw + sx) * 4, a = prev[i + 3] / 255, w_ = Math.max(a, .02);
          r += S2L[prev[i]] * w_; g += S2L[prev[i + 1]] * w_; b += S2L[prev[i + 2]] * w_; wa += w_; asum += a;
        }
        const o = (y * nw + x) * 4;
        cur[o] = toSrgb(r / wa); cur[o + 1] = toSrgb(g / wa); cur[o + 2] = toSrgb(b / wa);
        rawA[y * nw + x] = asum * .25; cur[o + 3] = Math.round(asum * .25 * 255);
      }
    }
    if (nw >= tx * 2 && nh >= ty * 2) {
      const st = (nw >= 512 && nh >= 256) ? 2 : 1;
      for (let tj = 0; tj < ty; tj++) for (let ti = 0; ti < tx; ti++) {
        const want = target[tj * tx + ti]; if (want < .002) continue;
        const x0 = ti * (nw / tx) | 0, x1 = (ti + 1) * (nw / tx) | 0, y0 = tj * (nh / ty) | 0, y1 = (tj + 1) * (nh / ty) | 0;
        let lo = .85, hi = 1.95;
        for (let it = 0; it < 5; it++) {
          const mid = (lo + hi) * .5; let sum = 0, cnt = 0;
          for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) { sum += covSmooth(Math.min(1, rawA[y * nw + x] * mid), alphaTest); cnt++; }
          if (sum / cnt < want) lo = mid; else hi = mid;
        }
        const sc = (lo + hi) * .5;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cur[(y * nw + x) * 4 + 3] = Math.min(255, Math.round(rawA[y * nw + x] * sc * 255));
      }
    }
    mips.push({ data: cur, width: nw, height: nh }); prev = cur; pw = nw; ph = nh;
  }
  return mips;
}

/** Canvas → текстура с дотянутым под прозрачность цветом и мипами, сохраняющими покрытие (без ряби на дали). */
export function foliageTex(cv, { alphaTest = .34, tiles = null } = {}) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  const s = 16, W = w / s, H = h / s; let lo = new Float32Array(W * H * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = src[(y * w + x) * 4 + 3] / 255; if (!a) continue; const i = (y * w + x) * 4, o = ((y / s | 0) * W + (x / s | 0)) * 4; lo[o] += src[i] * a; lo[o + 1] += src[i + 1] * a; lo[o + 2] += src[i + 2] * a; lo[o + 3] += a; }
  for (let k = 0; k < 14; k++) { const n = lo.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; if (lo[o + 3] > 0) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = (Y * W + X) * 4; for (let c = 0; c < 4; c++) n[o + c] += lo[q + c] * .25; } } lo = n; }
  const cell = new Uint32Array(W * H), S32 = new Uint32Array(src.buffer, src.byteOffset, w * h), O32 = new Uint32Array(out.buffer); for (let i = 0; i < W * H; i++) { const q = i * 4, m = lo[q + 3]; cell[i] = m ? (lo[q] / m & 255) | (lo[q + 1] / m & 255) << 8 | (lo[q + 2] / m & 255) << 16 : 200 | 200 << 8 | 200 << 16; }
  for (let y = 0; y < h; y++) { const row = (y / s | 0) * W, to = (h - 1 - y) * w; for (let x = 0; x < w; x++) {
    const v = S32[y * w + x], a = v >>> 24, m = cell[row + (x / s | 0)]; if (!a) { O32[to + x] = m; continue; } if (a >= 160) { O32[to + x] = v; continue; }
    const t = a / 159.4, k = 1 - t; O32[to + x] = ((v & 255) * t + (m & 255) * k & 255) | ((v >>> 8 & 255) * t + (m >>> 8 & 255) * k & 255) << 8 | ((v >>> 16 & 255) * t + (m >>> 16 & 255) * k & 255) << 16 | a << 24; } }
  const t = dataTex(out, w, h, { srgb: true, wrap: false });
  if (alphaTest > 0) { t.mipmaps = buildCoverageMips(out, w, h, alphaTest, tiles); t.generateMipmaps = false; }
  return t;
}

/** Асинхронная версия foliageTex для больших атласов при старте: режет расчёт мипов на кадры <= 12 мс, не давая заставке замирать. */
export async function foliageTexAsync(cv, { alphaTest = .34, tiles = null } = {}) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  let t0 = performance.now();
  const breath = async () => { if (performance.now() - t0 > 11) { await paintFrame(); t0 = performance.now(); } };
  const s = 16, W = w / s, H = h / s; let lo = new Float32Array(W * H * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) { const a = src[(y * w + x) * 4 + 3] / 255; if (!a) continue; const i = (y * w + x) * 4, o = ((y / s | 0) * W + (x / s | 0)) * 4; lo[o] += src[i] * a; lo[o + 1] += src[i + 1] * a; lo[o + 2] += src[i + 2] * a; lo[o + 3] += a; }
    if ((y & 127) === 127) await breath();
  }
  for (let k = 0; k < 14; k++) { const n = lo.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; if (lo[o + 3] > 0) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = (Y * W + X) * 4; for (let c = 0; c < 4; c++) n[o + c] += lo[q + c] * .25; } } lo = n; }
  const cell = new Uint32Array(W * H), S32 = new Uint32Array(src.buffer, src.byteOffset, w * h), O32 = new Uint32Array(out.buffer);
  for (let i = 0; i < W * H; i++) { const q = i * 4, m = lo[q + 3]; cell[i] = m ? (lo[q] / m & 255) | (lo[q + 1] / m & 255) << 8 | (lo[q + 2] / m & 255) << 16 : 200 | 200 << 8 | 200 << 16; }
  for (let y = 0; y < h; y++) {
    const row = (y / s | 0) * W, to = (h - 1 - y) * w;
    for (let x = 0; x < w; x++) {
      const v = S32[y * w + x], a = v >>> 24, m = cell[row + (x / s | 0)]; if (!a) { O32[to + x] = m; continue; } if (a >= 160) { O32[to + x] = v; continue; }
      const t = a / 159.4, k = 1 - t; O32[to + x] = ((v & 255) * t + (m & 255) * k & 255) | ((v >>> 8 & 255) * t + (m >>> 8 & 255) * k & 255) << 8 | ((v >>> 16 & 255) * t + (m >>> 16 & 255) * k & 255) << 16 | a << 24;
    }
    if ((y & 127) === 127) await breath();
  }
  const t = dataTex(out, w, h, { srgb: true, wrap: false });
  if (alphaTest > 0) {
    const mips = [{ data: out, width: w, height: h }], [tx, ty] = tiles ?? [1, 1], target = new Float32Array(tx * ty);
    const st0 = (w >= 1024 && h >= 512) ? 2 : 1;
    for (let tj = 0; tj < ty; tj++) for (let ti = 0; ti < tx; ti++) {
      const x0 = ti * (w / tx) | 0, x1 = (ti + 1) * (w / tx) | 0, y0 = tj * (h / ty) | 0, y1 = (tj + 1) * (h / ty) | 0;
      let sum = 0, cnt = 0;
      for (let y = y0; y < y1; y += st0) for (let x = x0; x < x1; x += st0) { sum += covSmooth(out[(y * w + x) * 4 + 3] / 255, alphaTest); cnt++; }
      target[tj * tx + ti] = cnt ? sum / cnt : 0;
    }
    await breath();
    let pw = w, ph = h, prev = out;
    while (pw > 1 || ph > 1) {
      const nw = Math.max(1, pw >> 1), nh = Math.max(1, ph >> 1), cur = new Uint8Array(nw * nh * 4), rawA = new Float32Array(nw * nh);
      for (let y = 0; y < nh; y++) {
        const sy0 = Math.min(ph - 1, y * 2), sy1 = Math.min(ph - 1, y * 2 + 1);
        for (let x = 0; x < nw; x++) {
          const sx0 = Math.min(pw - 1, x * 2), sx1 = Math.min(pw - 1, x * 2 + 1);
          let r = 0, g = 0, b = 0, wa = 0, asum = 0;
          for (const sy of [sy0, sy1]) for (const sx of [sx0, sx1]) {
            const i = (sy * pw + sx) * 4, a = prev[i + 3] / 255, w_ = Math.max(a, .02);
            r += S2L[prev[i]] * w_; g += S2L[prev[i + 1]] * w_; b += S2L[prev[i + 2]] * w_; wa += w_; asum += a;
          }
          const o = (y * nw + x) * 4;
          cur[o] = toSrgb(r / wa); cur[o + 1] = toSrgb(g / wa); cur[o + 2] = toSrgb(b / wa);
          rawA[y * nw + x] = asum * .25; cur[o + 3] = Math.round(asum * .25 * 255);
        }
        if ((y & 63) === 63) await breath();
      }
      if (nw >= tx * 2 && nh >= ty * 2) {
        const st = (nw >= 512 && nh >= 256) ? 2 : 1;
        for (let tj = 0; tj < ty; tj++) for (let ti = 0; ti < tx; ti++) {
          const want = target[tj * tx + ti]; if (want < .002) continue;
          const x0 = ti * (nw / tx) | 0, x1 = (ti + 1) * (nw / tx) | 0, y0 = tj * (nh / ty) | 0, y1 = (tj + 1) * (nh / ty) | 0;
          let lo_ = .85, hi = 1.95;
          for (let it = 0; it < 5; it++) {
            const mid = (lo_ + hi) * .5; let sum = 0, cnt = 0;
            for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) { sum += covSmooth(Math.min(1, rawA[y * nw + x] * mid), alphaTest); cnt++; }
            if (sum / cnt < want) lo_ = mid; else hi = mid;
          }
          const sc = (lo_ + hi) * .5;
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cur[(y * nw + x) * 4 + 3] = Math.min(255, Math.round(rawA[y * nw + x] * sc * 255));
        }
      }
      mips.push({ data: cur, width: nw, height: nh }); prev = cur; pw = nw; ph = nh;
      await breath();
    }
    t.mipmaps = mips; t.generateMipmaps = false;
  }
  return t;
}

function petal(c, r, rnd, warm) {
  const g = c.createRadialGradient(0, 0, r * .05, 0, -r * .55, r * .72);
  g.addColorStop(0, `rgba(${warm ? '236,206,206' : '226,222,206'},1)`); g.addColorStop(.35, 'rgba(250,243,240,1)'); g.addColorStop(.8, 'rgba(255,253,250,1)'); g.addColorStop(1, warm ? 'rgba(248,226,228,1)' : 'rgba(243,238,236,1)');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 0);
  const a = r * rnd.range(.42, .52), n = r * rnd.range(.03, .10);
  c.bezierCurveTo(-a * .9, -r * .22, -a * 1.28, -r * .82, -r * .13, -r * .98); c.quadraticCurveTo(0, -r * .98 + n, r * .13, -r * .98); c.bezierCurveTo(a * 1.28, -r * .82, a * .9, -r * .22, 0, 0);
  c.shadowColor = 'rgba(94,84,112,.55)'; c.shadowBlur = r * .13; c.fill(); c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(196,180,190,.28)'; c.lineWidth = Math.max(.5, r * .014); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * .02, -r * .18); c.quadraticCurveTo(i * r * .16, -r * .5, i * r * .15, -r * .84); c.stroke(); }
}
export function flower(c, x, y, r, rnd, tilt = 1, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, tilt); c.rotate(rnd() * TAU); const warm = rnd() < .4;
  for (const i of [0, 2, 4, 1, 3]) { c.save(); c.rotate(i * TAU / 5 + rnd.range(-.08, .08)); petal(c, r * rnd.range(.9, 1.05), rnd, warm); c.restore(); }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r * .3); g.addColorStop(0, 'rgba(148,150,70,.95)'); g.addColorStop(.5, 'rgba(206,176,140,.5)'); g.addColorStop(1, 'rgba(230,200,190,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * .3, 0, TAU); c.fill();
  const n = 17; for (let i = 0; i < n; i++) { const a = i * TAU / n + rnd.range(-.12, .12), l = r * rnd.range(.26, .52), px = Math.cos(a) * l, py = Math.sin(a) * l; c.strokeStyle = 'rgba(246,240,220,.95)'; c.lineWidth = Math.max(.6, r * .022); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(px * .5 + r * .02, py * .5, px, py); c.stroke(); c.fillStyle = rnd() < .75 ? '#d9a63c' : '#9c6a2c'; c.beginPath(); c.arc(px, py, r * .037, 0, TAU); c.fill(); }
  c.restore();
}
export function leaf(c, x, y, l, a, rnd, { hue = 78, sat = 44, li = 38, bronze = 0, w = .42, teeth = true } = {}) {
  c.save(); c.translate(x, y); c.rotate(a); const W = l * w, h = lerp(hue, 30, bronze), g = c.createLinearGradient(-W, 0, W, 0);
  g.addColorStop(0, `hsl(${h},${sat}%,${li * .74}%)`); g.addColorStop(.49, `hsl(${h - 4},${sat}%,${li * 1.02}%)`); g.addColorStop(.51, `hsl(${h - 6},${sat + 4}%,${li * 1.24}%)`); g.addColorStop(1, `hsl(${h},${sat}%,${li}%)`); c.fillStyle = g;
  c.beginPath(); c.moveTo(0, 0); const n = 9; const side = s => { for (let i = 1; i <= n; i++) { const t = s > 0 ? i / n : 1 - (i - 1) / n, k = Math.sin(Math.PI * Math.pow(t, .72)) * W * (t > .97 ? .2 : 1), y1 = -t * l; c.lineTo(s * (k + (teeth ? (i % 2) * l * .012 : 0)), y1); if (teeth) c.lineTo(s * k * .95, y1 - s * l * .02); } };
  side(1); c.lineTo(0, -l * 1.05); side(-1); c.closePath(); c.shadowColor = 'rgba(20,26,10,.5)'; c.shadowBlur = l * .06; c.fill(); c.shadowColor = 'transparent';
  c.strokeStyle = `hsla(${h - 8},${sat}%,${li * 1.6}%,.6)`; c.lineWidth = Math.max(.6, l * .016); c.beginPath(); c.moveTo(0, l * .1); c.lineTo(0, -l * .96); c.stroke(); c.lineWidth *= .55; for (let i = 1; i < 7; i++) for (const s of [-1, 1]) { const t = i / 7.5; c.beginPath(); c.moveTo(0, -t * l); c.quadraticCurveTo(s * W * .4, -t * l - l * .05, s * W * .8 * Math.sin(Math.PI * t), -t * l - l * .14); c.stroke(); }
  c.restore();
}
const stem = (c, x0, y0, x1, y1, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * .12, (y0 + y1) / 2 - (x1 - x0) * .12, x1, y1); c.stroke(); };

function cluster(c, cx, cy, R, rnd, { n = 13, r = 48, leaves = 4 } = {}) {
  stem(c, cx - R * .8, cy + R * .25 * rnd.sign(), cx + R * .7, cy - R * .2, 7, '#4a342c');
  for (let i = 0; i < leaves; i++) { const a = rnd() * TAU, d = R * rnd.range(.15, .5); leaf(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * rnd.range(.36, .54), a + Math.PI / 2 + rnd.range(-.5, .5), rnd, { bronze: rnd() * .6, li: rnd.range(34, 48), hue: rnd.range(68, 84) }); }
  const pts = []; for (let i = 0, g = 0; i < n && g < 400; g++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (R - r), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .92; if (pts.some(p => Math.hypot(p[0] - x, p[1] - y) < r * 1.12)) continue; pts.push([x, y, d]); i++; }
  for (const [x, y] of pts) stem(c, cx + rnd.gauss() * 16, cy + rnd.gauss() * 12, x, y, 3, '#7d8a44');
  for (let i = 0; i < 4; i++) { const a = rnd() * TAU, d = R * rnd.range(.6, .86), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; stem(c, cx, cy, x, y, 2.6, '#7d8a44'); c.fillStyle = '#7c8440'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); const g = c.createRadialGradient(x - 3, y - 4, 1, x, y, 13); g.addColorStop(0, '#fff'); g.addColorStop(1, '#e6cfd2'); c.fillStyle = g; c.beginPath(); c.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 12, 0, TAU); c.fill(); }
  pts.sort((a, b) => b[2] - a[2]); for (const [x, y, d] of pts) flower(c, x, y, r * rnd.range(.86, 1.1), rnd, 1 - .5 * (d / R) * rnd.range(.5, 1.2), Math.atan2(y - cy, x - cx) + Math.PI / 2);
}
const memo = {}; const once = (k, f) => memo[k] ??= f();

/** Ближний атлас 4×2: 0–5 соцветия, 6–7 веточки молодой листвы. Карточка ≈ 0.18 м. */
export const blossomCanvas = () => once('bc', () => {
  const S = 512, [cv, c] = canvas(S * 4, S * 2), rnd = rng(101);
  for (let i = 0; i < 6; i++) { c.save(); c.beginPath(); c.rect((i % 4) * S, (i >> 2) * S, S, S); c.clip(); cluster(c, (i % 4 + .5) * S, ((i >> 2) + .5) * S, 236, rnd, { n: [15, 12, 17, 13, 9, 14][i], r: [50, 54, 46, 52, 56, 49][i], leaves: [3, 5, 2, 4, 7, 3][i] }); c.restore(); }
  for (let i = 6; i < 8; i++) { const x = (i % 4 + .5) * S, y = 1.5 * S; stem(c, x - 20, y + 230, x + 10, y - 150, 6, '#5d4632'); for (let k = 0; k < 15; k++) { const t = k / 15, a = (k % 2 ? 1 : -1) * rnd.range(.5, 1.7); leaf(c, x - 14 + 24 * t, y + 210 - t * 380, rnd.range(96, 150) * (1 - t * .3), a, rnd, { bronze: t * .3, li: rnd.range(30, 48), hue: rnd.range(74, 92), w: .36 }); } leaf(c, x + 8, y - 150, 80, .1, rnd, { bronze: .35, li: 44 }); }
  return cv;
});
export const blossomTex = () => once('bt', () => ASSETS.blossoms ?? foliageTex(blossomCanvas(), { alphaTest: .32, tiles: [4, 2] }));
/** Новый 16-тайловый снежно-белый атлас веточек русской вишни (Prunus cerasus, Владимирская) + карта материалов (нормаль/маска лепестков/просвет). */
export const cherrySprigsTex = () => once('cst', () => ASSETS.cherrySprigs ?? blossomTex());
export const cherrySprigsMatTex = () => once('csmt', () => ASSETS.cherrySprigsMat ?? null);
export const cherryClusterTex = () => cherrySprigsTex();
/** Дальний атлас 4×2: целые цветущие ветки ≈ 0.75 м из тех же соцветий. */
export const sprayTex = () => once('sp', () => {
  if (ASSETS.sprays) return ASSETS.sprays;
  const S = 512, [cv, c] = canvas(S * 4, S * 2), rnd = rng(202), src = blossomCanvas();
  for (let i = 0; i < 8; i++) {
    const ox = (i % 4) * S, oy = (i >> 2) * S; c.save(); c.beginPath(); c.rect(ox, oy, S, S); c.clip(); c.translate(ox + S / 2, oy + S / 2); c.rotate(rnd() * TAU); const spots = [];
    for (let b = 0; b < 5; b++) { let x = rnd.gauss() * 40, y = rnd.gauss() * 40, a = b * TAU / 5 + rnd.range(-.4, .4); for (let k = 0; k < 9; k++) { const nx = x + Math.cos(a) * 25, ny = y + Math.sin(a) * 25; stem(c, x, y, nx, ny, 6 - k * .5, '#43302a'); x = nx; y = ny; a += rnd.range(-.35, .35); if (Math.hypot(x, y) > 200) break; spots.push([x, y]); if (rnd() < .7) spots.push([x + rnd.gauss() * 30, y + rnd.gauss() * 30]); } }
    for (const [x, y] of spots) { const lf = rnd() < .14, t = lf ? rnd.int(6, 7) : rnd.int(0, 5), s = rnd.range(62, 104); c.save(); c.translate(x, y); c.rotate(rnd() * TAU); c.filter = `brightness(${rnd.range(.82, 1.03).toFixed(2)})`; c.drawImage(src, (t % 4) * S, (t >> 2) * S, S, S, -s / 2, -s / 2, s, s); c.restore(); }
    c.restore();
  }
  return foliageTex(cv, { alphaTest: .34, tiles: [4, 2] });
});
/** Берёзовые плети: 4 плитки 256×1024, тонкие повислые прутья разной длины с ромбическим листом. */
export const birchTex = () => once('bi', () => {
  if (ASSETS.birch) return ASSETS.birch;
  const [cv, c] = canvas(1024, 1024), rnd = rng(303), W = 256;
  for (let t = 0; t < 4; t++) { c.save(); c.beginPath(); c.rect(t * W, 0, W, 1024); c.clip(); for (let k = 0; k < 4; k++) { let x = t * W + W / 2 + (k - 1.5) * 30 + rnd.gauss() * 9, y = 4, a = Math.PI / 2 + (k - 1.5) * .10; const n = rnd.int(16, 38); for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * 25, ny = y + Math.sin(a) * 25; stem(c, x, y, nx, ny, 3 - i * .06, '#5b4136'); x = nx; y = ny; a = lerp(a, Math.PI / 2, .1) + rnd.range(-.08, .08); if (x < t * W + 26 || x > t * W + W - 26 || y > 985) break; for (const s of [-1, 1]) if (rnd() < .62) leaf(c, x, y, rnd.range(17, 30), Math.PI / 2 + a + s * rnd.range(.6, 2.3), rnd, { hue: rnd.range(68, 88), sat: 44, li: rnd.range(30, 54), w: .5 }); } } c.restore(); }
  return foliageTex(cv, { alphaTest: .34, tiles: [4, 1] });
});
/** Липа и кустарник: 4×1 плотных листовых масс. */
export const lindenTex = () => once('li', () => {
  if (ASSETS.linden) return ASSETS.linden;
  const S = 512, [cv, c] = canvas(S * 4, S), rnd = rng(404);
  for (let i = 0; i < 4; i++) { c.save(); c.beginPath(); c.rect(i * S, 0, S, S); c.clip(); const cx = (i + .5) * S, cy = S / 2; for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + rnd(); stem(c, cx, cy, cx + Math.cos(a) * 170, cy + Math.sin(a) * 170, 4, '#4a3b28'); } for (let k = 0; k < 170; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 218, li = 18 + 26 * k / 170 + rnd.range(-3, 7); leaf(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rnd.range(36, 58), a + Math.PI / 2 + rnd.range(-1, 1), rnd, { hue: rnd.range(72, 98), sat: rnd.range(30, 44), li, w: .56 }); } c.restore(); }
  return foliageTex(cv, { alphaTest: .34, tiles: [4, 1] });
});
/** Пышная луговая трава 4×1 (живые пучки злаков с метёлками и клевером). */
export const meadowGrassTex = () => once('mg', () => ASSETS.meadowGrass ?? null);
/** Второй тип травы 4×1: мягкие широколистные куртинки клевера, манжетки и низкого лугового разнотравья (без тонкой ряби). */
export const cloverCushionTex = () => once('cc', () => {
  const S = 256, [cv, c] = canvas(S * 4, S), rnd = rng(543);
  const cloverLeaf = (x, y, rad, a, hue, sat, li) => {
    c.save(); c.translate(x, y); c.rotate(a);
    for (let k = 0; k < 3; k++) {
      c.save(); c.rotate(k * TAU / 3 + rnd.range(-.15, .15));
      const g = c.createRadialGradient(0, -rad * .55, rad * .08, 0, -rad * .55, rad * .72);
      g.addColorStop(0, `hsl(${hue - 4},${sat + 4}%,${li + 7}%)`);
      g.addColorStop(.65, `hsl(${hue},${sat}%,${li}%)`);
      g.addColorStop(1, `hsl(${hue + 6},${sat - 4}%,${li - 7}%)`);
      c.fillStyle = g;
      c.beginPath(); c.ellipse(0, -rad * .62, rad * .48, rad * .60, 0, 0, TAU); c.fill();
      // Бледная лунная полоска белого клевера
      c.strokeStyle = `hsla(${hue - 10},${sat - 6}%,${li + 18}%,.32)`; c.lineWidth = Math.max(1, rad * .12);
      c.beginPath(); c.arc(0, -rad * .48, rad * .28, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
      c.restore();
    }
    c.restore();
  };
  const softBlade = (x0, y0, len, ang, w0, hue, sat, li) => {
    c.save(); c.translate(x0, y0); c.rotate(ang);
    const bend = rnd.range(-.32, .32) * len;
    const g = c.createLinearGradient(0, 0, bend, -len);
    g.addColorStop(0, `hsl(${hue + 6},${sat - 4}%,${li - 9}%)`);
    g.addColorStop(.65, `hsl(${hue},${sat}%,${li + 2}%)`);
    g.addColorStop(1, `hsl(${hue - 6},${sat + 4}%,${li + 7}%)`);
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-w0, 0);
    c.quadraticCurveTo(bend * .45 - w0 * .75, -len * .52, bend, -len);
    c.quadraticCurveTo(bend * .45 + w0 * .75, -len * .52, w0, 0);
    c.closePath(); c.fill();
    c.restore();
  };
  for (let i = 0; i < 4; i++) {
    const ox = i * S; c.save(); c.beginPath(); c.rect(ox, 0, S, S); c.clip();
    // Спокойная тёплая подмосковная палитра (оливково-шалфейный тон в гармонии с луговыми злаками — ноль кислотной зелени!)
    for (let k = 0; k < 28; k++) {
      const bx = ox + S * rnd.range(.16, .84), by = S - rnd.range(0, 14);
      const ang = (bx - (ox + S * .5)) / S * 1.25 + rnd.range(-.38, .38);
      softBlade(bx, by, rnd.range(78, 152), ang, rnd.range(7.5, 13.5), rnd.range(64, 79), rnd.range(16, 25), rnd.range(18, 27));
    }
    // Пышный ярус мягких трилистников клевера и манжетки
    for (let k = 0; k < 34; k++) {
      const t = k / 34, cx = ox + S * rnd.range(.14, .86), cy = S - rnd.range(18, 175) * (.55 + .45 * (1 - Math.abs(cx - (ox + S * .5)) / (S * .46)));
      stem(c, ox + S * .5 + rnd.range(-38, 38), S + 4, cx, cy, 3.2, `hsl(72,18%,${rnd.range(15, 22)}%)`);
      cloverLeaf(cx, cy, rnd.range(14, 24), rnd() * TAU, rnd.range(65, 80), rnd.range(17, 26), rnd.range(19, 28) + t * 4);
    }
    // Деликатные головки белого клевера на 2 из 4 плиток (живая весенняя фактура луга)
    if (i === 1 || i === 3) {
      for (let f = 0; f < 3; f++) {
        const fx = ox + S * rnd.range(.24, .76), fy = S - rnd.range(115, 178);
        stem(c, fx + rnd.range(-12, 12), S, fx, fy, 2.6, '#58603c');
        for (let p = 0; p < 14; p++) {
          const a = rnd() * TAU, d = Math.sqrt(rnd()) * 11;
          c.fillStyle = rnd() < .75 ? 'rgba(238,234,220,.92)' : 'rgba(216,210,192,.88)';
          c.beginPath(); c.arc(fx + Math.cos(a) * d, fy + Math.sin(a) * d * .85, rnd.range(2.6, 4.2), 0, TAU); c.fill();
        }
      }
    }
    c.restore();
  }
  return foliageTex(cv, { alphaTest: .34, tiles: [4, 1] });
});
/** Луговой гербарий 4×1: зонтик сныти, одуванчик, ромашка-поповник, лист. */
export const meadowTex = () => once('me', () => {
  const S = 256, [cv, c] = canvas(S * 4, S), rnd = rng(505);
  for (let k = 0; k < 15; k++) { const a = k / 15 * TAU, d = k % 3 ? 88 : 40; stem(c, 128, 128, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2.4, '#7f8f4a'); for (let i = 0; i < 22; i++) { const q = rnd() * TAU, e = Math.sqrt(rnd()) * 25; c.fillStyle = rnd() < .8 ? `hsl(60,16%,${rnd.range(86, 98)}%)` : '#cfd3a8'; c.beginPath(); c.arc(128 + Math.cos(a) * d + Math.cos(q) * e, 128 + Math.sin(a) * d + Math.sin(q) * e, 3.7, 0, TAU); c.fill(); } }
  for (let k = 0; k < 120; k++) { const a = rnd() * TAU, l = 104 - k * .75; c.strokeStyle = `hsl(${rnd.range(43, 52)},88%,${rnd.range(48, 62)}%)`; c.lineWidth = 8; c.beginPath(); c.moveTo(384, 128); c.lineTo(384 + Math.cos(a) * l, 128 + Math.sin(a) * l); c.stroke(); }
  for (let k = 0; k < 19; k++) { c.save(); c.translate(640, 128); c.rotate(k / 19 * TAU); c.fillStyle = k % 2 ? '#fbfaf4' : '#ebe9e4'; c.beginPath(); c.ellipse(0, -68, 13, 44, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#dfae2c'; c.beginPath(); c.arc(640, 128, 27, 0, TAU); c.fill();
  for (let k = 0; k < 7; k++) leaf(c, 896, 236, 210 - Math.abs(k - 3) * 30, (k - 3) * .42, rnd, { hue: 84, li: 32, sat: 40, w: .26 });
  return foliageTex(cv, { alphaTest: .32, tiles: [4, 1] });
});
/** Одиночный лепесток, 2×1. */
export const petalTex = () => once('pe', () => { const [cv, c] = canvas(256, 128), rnd = rng(606); for (let i = 0; i < 2; i++) { c.save(); c.translate(64 + i * 128, 122); petal(c, 112, rnd, i); c.restore(); } return foliageTex(cv, { alphaTest: .34, tiles: [2, 1] }); });
/** Россыпь опавших лепестков, бесшовная по обеим осям. */
export const litterTex = () => once('lt', () => { const n = 1024, [cv, c] = canvas(n, n), rnd = rng(707); for (let i = 0; i < 520; i++) { const x = rnd() * n, y = rnd() * n, a = rnd() * TAU, r = rnd.range(8, 15), q = rnd.range(.5, 1), st = rnd.range(0, 1e6) | 0; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -20 || x + ox > n + 20 || y + oy < -20 || y + oy > n + 20) continue; c.save(); c.translate(x + ox, y + oy); c.rotate(a); c.scale(1, q); petal(c, r, rng(st), st % 3 === 0); c.restore(); } } const t = foliageTex(cv, { alphaTest: 0 }); t.wrapS = t.wrapT = 1000; t.needsUpdate = true; return t; });
/** Кромка дальнего подмосковного леса: живописная левитановская гряда елей, дубрав и берёзовых рощ. */
export const forestEdge = (seed = 1, tall = 1) => once('fe' + seed, () => {
  if (ASSETS.horizonForest) return ASSETS.horizonForest;
  const w = 2048, h = 256, [cv, c] = canvas(w, h), rnd = rng(seed * 91);
  // Дальний мягкий вал рощ в дымке, средний хвойно-лиственный край, ближний тёплый ярус с берёзами и подлеском
  for (let l = 0; l < 3; l++) for (let x = -30; x < w + 30;) {
    const kind = rnd(), spruce = kind < .26, birch = !spruce && kind < .46 && l > 0;
    const ridge = .68 + .52 * Math.abs(Math.sin(x * .0036 + seed * 1.7 + l * .9)) + .22 * Math.sin(x * .011 + seed);
    const H = (spruce ? rnd.range(78, 140) : birch ? rnd.range(64, 114) : rnd.range(54, 116)) * tall * (1 - l * .18) * ridge;
    const W = spruce ? H * .21 : birch ? H * .28 : H * rnd.range(.38, .62);
    const li = (l === 0 ? 25 : l === 1 ? 21 : 17) + (birch ? 11 : spruce ? -3 : 2) + rnd.range(-3, 4);
    const hue = spruce ? rnd.range(118, 144) : birch ? rnd.range(72, 92) : rnd.range(78, 108);
    const sat = l === 0 ? 18 : birch ? 30 : spruce ? 22 : 27;
    const y = h;
    if (spruce) {
      for (let k = 0; k < 10; k++) {
        const t = k / 10, gy = y - H * (1 - t * .88) - 5, ww = W * (.16 + Math.pow(t, .85) * 1.05);
        c.fillStyle = `hsl(${hue + (k < 3 ? -4 : 3)},${sat}%,${li + (1 - t) * 7 - 2}%)`;
        c.beginPath(); c.moveTo(x, gy); c.quadraticCurveTo(x + ww * .5, gy + H * .09, x + ww, gy + H * .14); c.lineTo(x - ww, gy + H * .14); c.quadraticCurveTo(x - ww * .5, gy + H * .09, x, gy); c.fill();
      }
      c.fillStyle = `hsl(${hue},${sat}%,${li - 3}%)`; c.fillRect(x - W * .75, y - H * .22, W * 1.5, H * .28);
    } else if (birch) {
      c.strokeStyle = `rgba(226,222,212,${l === 2 ? .55 : .36})`; c.lineWidth = Math.max(1.2, W * .07);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + rnd.range(-4, 4), y - H * .45, x + rnd.range(-5, 5), y - H * .82); c.stroke();
      for (let k = 0; k < 42; k++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()), py = y - H * .64 + Math.sin(a) * d * H * .36;
        const sun = Math.max(0, -Math.sin(a)) * 8 + (1 - (y - py) / H) * -5;
        c.fillStyle = `hsl(${hue + rnd.range(-7, 7)},${sat}%,${li + sun + rnd.range(-3, 5)}%)`;
        c.beginPath(); c.ellipse(x + Math.cos(a) * d * W, py, H * rnd.range(.04, .10), H * rnd.range(.06, .13), rnd.range(-.3, .3), 0, TAU); c.fill();
      }
    } else {
      for (let k = 0; k < 56; k++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()), py = y - H * .56 + Math.sin(a) * d * H * .44;
        const sun = Math.max(0, -Math.sin(a)) * 8 - Math.max(0, Math.sin(a)) * 4;
        c.fillStyle = `hsl(${hue + rnd.range(-8, 8)},${sat + rnd.range(-4, 5)}%,${li + sun + rnd.range(-3, 5)}%)`;
        c.beginPath(); c.arc(x + Math.cos(a) * d * W, py, H * rnd.range(.055, .145), 0, TAU); c.fill();
      }
      c.fillStyle = `hsl(${hue},${sat - 3}%,${li - 4}%)`; c.fillRect(x - W * .82, y - H * .46, W * 1.64, H * .50);
    }
    x += W * rnd.range(.48, 1.05);
  }
  const t = foliageTex(cv, { alphaTest: .38 }); t.wrapS = 1000; t.needsUpdate = true; return t;
});
