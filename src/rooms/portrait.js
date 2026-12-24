// Отец Раневской и Гаева. Холст середины века: голова в три четверти, боковой свет, тёмный сюртук, потемневший лак.
// Сначала голова лепится объёмом и освещается, как натурщик у окна; потом холст пишется кистью — от широкого мазка к тонкому.
import { rng, clamp, lerp, smooth, fbm2, TAU } from '../core/util.js';
import { canvas } from '../world/textures.js';

const { sqrt, min, max, abs, exp } = Math, len = (x, y, z = 0) => sqrt(x * x + y * y + z * z);
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const ell = (x, y, z, a, b, c) => { const X = x / a, Y = y / b, Z = z / c, k0 = sqrt(X * X + Y * Y + Z * Z), x1 = X / a, y1 = Y / b, z1 = Z / c, k1 = sqrt(x1 * x1 + y1 * y1 + z1 * z1); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, ax, ay, az, bx, by, bz, r0, r1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, X = x - ax, Y = y - ay, Z = z - az, t = max(0, min(1, (X * dx + Y * dy + Z * dz) / (dx * dx + dy * dy + dz * dz))); return len(X - dx * t, Y - dy * t, Z - dz * t) - r0 - (r1 - r0) * t; };

const YAW = .56, NOD = .07, cb = Math.cos(.30), sb = Math.sin(.30), cy = Math.cos(YAW), sy = Math.sin(YAW), cn = Math.cos(NOD), sn = Math.sin(NOD);
const SKIN = 0, HAIR = 1, BEARD = 2, COAT = 3, LINEN = 4, SILK = 5, EYE = 6;
let id = 0;
/** Голова в своих осях: лицо смотрит в +z, единица — примерно половина высоты лица. */
function head(x, y, z) {
  const s = abs(x), skull = ell(x, y - .27, z + .01, .625, .685, .715);
  let d = smin(skull, ell(x, y + .16, z - .20, .520, .80, .585), .22);                // лицевая часть
  d = smin(d, ell(x, y + .80, z - .40, .25, .20, .25), .28);                          // подбородок
  d = smin(d, ell(s - .345, y + .105, z - .515, .150, .105, .150), .24);              // скулы
  d = smin(d, cap(s, y, z, .05, .180, .745, .35, .205, .605, .070, .058), .14);       // надбровье
  d = -smin(-d, ell(s - .250, y - .035, z - .875, .150, .092, .170), .12);            // глазница
  d = -smin(-d, ell(s - .40, y + .38, z - .77, .15, .22, .14), .26);                  // щека к старости чуть впала
  let n = cap(x, y, z, 0, .13, .735, 0, -.225, .930, .056, .082);                     // нос с лёгкой горбинкой
  n = smin(n, ell(x, y + .030, z - .845, .050, .080, .060), .06); n = smin(n, ell(x, y + .258, z - .940, .092, .080, .090), .08); n = smin(n, ell(s - .094, y + .288, z - .835, .056, .056, .082), .07);
  d = smin(d, n, .10);
  d = smin(d, cap(s, y, z, 0, -.548, .790, .12, -.560, .735, .040, .018), .05);       // нижняя губа
  id = SKIN;
  const ex = s - .240, ey = y - .040, eye = ell(ex, ey, z - .640, .126, .126, .126);
  if (eye < .12) { const top = .051 - 1.7 * ex * ex - .12 * ex, low = -.034 + 1.1 * ex * ex, slit = max(ey - top, low - ey), lid = max(ell(ex, ey, z - .640, .146, .142, .146), -slit); d = smin(d, lid, .030); if (eye < d) { d = eye; id = EYE; } }
  const ear = max(ell(s - .665, y - .01, z - .02, .075, .185, .115), -ell(s - .74, y - .02, z - .06, .045, .125, .065)); d = smin(d, ear, .05);
  // волосы: высокий лоб, поредевшая прядь зачёсана назад, над висками гуще
  const side = smooth(.05, .42, abs(x + .16)), line = ell(x + .02, y + .02, z - .70, .555 + .02 * side, .685 + .085 * side, .60), wave = .010 * Math.sin(x * 13 + y * 9 + z * 7), thick = .046 * smooth(.0, .26, line) + .044 * exp(-((y - .16) ** 2) / .06) * smooth(.40, .60, s) * smooth(.02, .20, line) - .20 * exp(-((y - .0) ** 2 / .030 + (z - .02) ** 2 / .016)) * smooth(.5, .6, s), low = smooth(-.52, -.18, y + .25 * smooth(.2, -.2, z));
  if (thick * low > .004) { const h = skull - thick * low - .006 + wave * smooth(.02, .2, line); if (h < d) { d = h; id = HAIR; } }
  // усы, бакенбарды и борода
  const curl = .011 * Math.sin(x * 21 + y * 11) + .010 * Math.sin(y * 27 + x * 17 + z * 9);
  let b = ell(x, y + .90, z - .38, .39, .36, .34); b = smin(b, ell(x + .02, y + 1.10, z - .43, .32, .29, .25), .24); b = smin(b, cap(s, y, z, .63, .06, .12, .50, -.60, .32, .045, .150), .18); b += curl;
  b = smin(b, ell(s - .30, y + .80, z - .26, .27, .27, .30) + curl, .16); b = smin(b, cap(x, y, z, 0, -.655, .690, 0, -.90, .62, .125, .18) + curl, .12); b = smin(b, ell(s - .20, y + .74, z - .56, .16, .17, .17) + curl, .12); b = max(b, -ell(x, y + .540, z - .90, .085, .017, .15)); const mus = min(cap(s, y, z, .015, -.415, .885, .20, -.495, .800, .050, .064), cap(s, y, z, .20, -.495, .800, .36, -.78, .610, .064, .050)) + curl * .5; b = smin(b, mus, .06);
  if (b < d) { d = b; id = BEARD; }
  return d;
}
function map(x, y, z) {
  let d = 9, k = SKIN; const by = y + 1.00;
  if (y > -1.95) { const o = len(x, y + .15, z) - 1.75; if (o > .25) d = o; else { const X0 = x * cy + z * sy, Z0 = -x * sy + z * cy; d = head(X0, y * cn - Z0 * sn, y * sn + Z0 * cn); k = id; } }
  // шея, крахмальный воротник, шёлковый галстук, сюртук с отворотами; корпус развёрнут чуть меньше головы
  if (y < -.35) {
    const bx = x * cb + z * sb, bz = -x * sb + z * cb, a = abs(bx); let q = cap(x, y, z, 0, -.8, -.10, .02, -1.5, -.18, .38, .42); if (q < d) { d = q; k = SKIN; }
    const R = len(bx, bz + .04); q = max(abs(R - .455 + by * .10) - .022, abs(by + .15 - .05 * bz) - .13 + .10 * smooth(.16, 0, a) * smooth(0, .3, bz)); if (q < d) { d = q; k = LINEN; }
    q = max(abs(R - .485) - .045, abs(by + .30) - .075) - .015; q = smin(q, ell(a - .16, by + .36, bz - .56, .17, .095, .075), .05); q = min(q, ell(bx, by + .355, bz - .625, .058, .075, .055)); if (q < d) { d = q; k = SILK; }
    let c = ell(bx, by + 1.62, bz + .16, 1.42, 1.30, .74); c = smin(c, ell(a - 1.12, by + 1.55, bz + .16, .50, .95, .55), .30);
    if (by < -.10 && c - .012 < d) { d = c - .012; k = LINEN; } const vee = .10 + .34 * smooth(-1.75, -.35, by); let coat = max(c - .050 - .014 * Math.sin(bx * 5 + by * 6) * smooth(-.4, -1.4, by), bz > 0 ? (vee - a) * .8 : -1); if (coat < d) { d = coat; k = COAT; }
    const lap = max(c - .098, bz > 0 ? max((vee - .012 - a) * .8, (a - vee - .30 * smooth(-1.9, -.7, by) + .10 * smooth(-.75, -.68, by) * smooth(-.60, -.68, by)) * .7) : 1); if (lap < d) { d = lap; k = COAT; }
  }
  id = k; return d;
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (P, t) => { t = clamp(t) * (P.length - 1); const i = min(P.length - 2, t | 0); return mix(P[i], P[i + 1], t - i); };
const FLESH = [[20, 14, 11], [50, 38, 31], [102, 78, 61], [158, 122, 94], [204, 165, 128], [232, 201, 166], [247, 226, 196]], GREY = [[16, 12, 10], [44, 35, 28], [82, 69, 57], [128, 113, 96], [176, 161, 140], [214, 202, 182]], WHITE = [[34, 27, 21], [82, 68, 52], [140, 122, 96], [190, 174, 144], [224, 212, 184], [240, 232, 210]], BLACK = [[9, 7, 6], [17, 13, 11], [30, 24, 20], [48, 39, 32], [70, 58, 47]];
const nrm = (x, y, z) => { const l = len(x, y, z); return [x / l, y / l, z / l]; };

/** Натура: цвет и направление формы в каждой точке этюда w×h. */
function sitter(w, h) {
  const out = new Float32Array(w * h * 3), dir = new Float32Array(w * h), L = nrm(-.66, .60, .52), VIEW = 4.7, half = nrm(L[0], L[1], L[2] + 1), kind = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = ((i + .5) / w - .5) * VIEW * w / h + .10, y = (.5 - (j + .5) / h) * VIEW - .62, o = j * w + i, u = i / w, v = j / h;
    // фон: тёплый полумрак, светлее со стороны тени — голова отделяется воздухом
    const glow = exp(-((u - .80) ** 2 / .08 + (v - .34) ** 2 / .11)), bg = mix([30, 22, 15], [112, 90, 60], glow * .74 + .18 * fbm2(u * 5, v * 5, 4)); let c = bg, a = .8 + 1.2 * fbm2(u * 3 + 4, v * 3, 2), z = 1.5, d = 1, hit = false;
    for (let s = 0; s < 46 && z > -1.4; s++) { d = map(x, y, z); if (d < .004) { hit = true; break; } z -= d * .86; }
    if (hit) {
      const k = id, e = .006, m0 = map(x + e, y - e, z - e), m1 = map(x - e, y - e, z + e), m2 = map(x - e, y + e, z - e), m3 = map(x + e, y + e, z + e), n = nrm(m0 - m1 - m2 + m3, -m0 - m1 + m2 + m3, -m0 + m1 - m2 + m3);
      let sh = 1; for (let s = 0, t = .035; s < 18 && t < 1.8; s++) { const q = map(x + n[0] * .02 + L[0] * t, y + n[1] * .02 + L[1] * t, z + n[2] * .02 + L[2] * t); sh = min(sh, 7 * q / t); if (sh < .02) { sh = 0; break; } t += clamp(q, .03, .16); }
      let ao = 1; for (const t of [.07, .18, .36]) ao -= (t - max(0, map(x + n[0] * t, y + n[1] * t, z + n[2] * t))) * (.62 / t) * .5; ao = clamp(ao, .12, 1);
      const nl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2], key = clamp(nl * .92 + .08) * clamp(sh), back = clamp(n[0] * .75 - n[1] * .25 + .1) * .13, fill = (.115 + .05 * n[1]) * ao, spec = Math.pow(clamp(n[0] * half[0] + n[1] * half[1] + n[2] * half[2]), k === SILK ? 26 : 34) * clamp(sh), lit = key * (.55 + .45 * ao) + back * ao + fill;
      const X0 = x * cy + z * sy, Z0 = -x * sy + z * cy, Y = y * cn - Z0 * sn, Z = y * sn + Z0 * cn, s = abs(X0);
      if (k === SKIN) { c = ramp(FLESH, lit * .90); const lash = exp(-((s - .24) ** 2 / .024 + (Y - .04) ** 2 / .010)); c = c.map(q => q * (1 - .30 * lash)); const red = .30 * exp(-((s - .37) ** 2 + (Y + .15) ** 2) / .035) + .45 * exp(-(X0 ** 2 + (Y + .28) ** 2) / .016) + (Y < -.50 && Y > -.62 && s < .16 ? .35 : 0), blue = exp(-((s - .24) ** 2 / .02 + (Y + .09) ** 2 / .004)) * .5; c = [c[0] * (1 + .05 * red), c[1] * (1 - .17 * red - .05 * blue), c[2] * (1 - .20 * red + .02 * blue)]; if (Y < -.46) c = c.map(q => q * .74); c = mix(c, [255, 232, 200], spec * .34 * (1 - lash));
        const crow = Math.sin((Y - .02) * 62 + s * 14) * exp(-((s - .44) ** 2 / .006 + (Y - .03) ** 2 / .010)), fore = Math.sin(Y * 38 + Math.cos(X0 * 5) * 1.2) * exp(-((Y - .52) ** 2 / .012 + X0 ** 2 / .10)) * .6; c = c.map(q => q * (1 - .055 * (crow + fore))); const brow = exp(-(((Y - .196 - .034 * smooth(.05, .3, s) + .075 * smooth(.28, .46, s)) / .040) ** 2)) * smooth(.045, .11, s) * smooth(.47, .36, s); c = mix(c, ramp(GREY, lit * .40), brow * .82); }
      else if (k === EYE) { const ex = X0 - Math.sign(X0) * .240, ey = Y - .040, gx = ex - .030, gy = ey - .006, r = len(gx, gy), shade = clamp(.12 + lit * .66) * (1 - .55 * smooth(.012, .046, ey)) * (1 - .35 * smooth(.06, .125, abs(ex))); c = ramp([[26, 16, 11], [78, 57, 42], [138, 112, 88], [178, 156, 130]], shade); c = mix(c, [34, 21, 13], smooth(.066, .054, r)); c = mix(c, [82, 52, 28], smooth(.050, .030, r) * smooth(-.02, .05, -gy + gx * .4) * .55 * (.4 + lit)); c = mix(c, [9, 6, 5], smooth(.030, .022, r)); }
      else if (k === HAIR) { const st = .5 + .5 * Math.sin(X0 * 34 + Y * 17 + Z0 * 23 + 3 * fbm2(X0 * 4 + 9, Y * 4, 2)); c = ramp(GREY, lit * (.46 + .14 * st) + spec * .18 + .16 * smooth(.35, .70, s) * lit); c = [c[0] * 1.02, c[1] * .97, c[2] * .90]; }
      else if (k === BEARD) { const st = .5 + .5 * Math.sin(X0 * 41 + 4 * fbm2(X0 * 5, Y * 3, 2) + Z0 * 19), grey = .60 + .26 * smooth(-.6, -1.3, Y); c = ramp(GREY, lit * (grey + .22 * st) + spec * .10); c = [c[0], c[1] * .97, c[2] * .91]; }
      else if (k === LINEN) c = ramp(WHITE, lit * .92); else if (k === SILK) { c = ramp(BLACK, lit * .55); c = mix(c, [118, 104, 88], spec * .60); } else { c = ramp(BLACK, lit * .62 + .10 * fbm2(x * 6, y * 6, 2)); c = mix(c, [74, 62, 50], spec * .16); }
      kind[o] = k + 1; a = k === HAIR ? Math.atan2(.55 - .9 * smooth(.5, .95, Y), 1) + .25 * Math.sin(X0 * 5) : k === BEARD ? 1.45 + X0 * .7 : Math.atan2(-n[0], -n[1]) ;
    }
    out[o * 3] = c[0]; out[o * 3 + 1] = c[1]; out[o * 3 + 2] = c[2]; dir[o] = a;
  }
  return { out, dir, kind };
}

/** Готовый холст 912×1148. */
export function paintPortrait() {
  const W = 912, H = 1148, w = 304, h = 383, S = sitter(w, h), r = rng(1861), [cv, c] = canvas(W, H), K = W / w;
  // подмалёвок
  const [uc, u] = canvas(w, h), im = u.createImageData(w, h); for (let i = 0; i < w * h; i++) { im.data[i * 4] = S.out[i * 3]; im.data[i * 4 + 1] = S.out[i * 3 + 1]; im.data[i * 4 + 2] = S.out[i * 3 + 2]; im.data[i * 4 + 3] = 255; } u.putImageData(im, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(uc, 0, 0, W, H);
  const at = (x, y) => clamp(y / K | 0, 0, h - 1) * w + clamp(x / K | 0, 0, w - 1), D = S.out, lum = i => D[i * 3] * .3 + D[i * 3 + 1] * .59 + D[i * 3 + 2] * .11, edge = i => { const x = i % w, y = i / w | 0; if (x < 2 || y < 2 || x > w - 3 || y > h - 3) return 0; return abs(lum(i + 2) - lum(i - 2)) + abs(lum(i + 2 * w) - lum(i - 2 * w)); }, along = i => Math.atan2(lum(i + 1) - lum(i - 1), lum(i - w) - lum(i + w));
  c.lineCap = 'round'; c.lineJoin = 'round';
  const pt = (x, y, z) => { const Z0 = -y * sn + z * cn, Y = y * cn + z * sn, X = x * cy - Z0 * sy; return [((X - .10) / (4.7 * w / h) + .5) * W, (.5 - (Y + .62) / 4.7) * H]; };
  const E = [-1, 1].map(s => pt(s * .240, .040, .765));
  // мазок: несколько волосков кисти чуть разного тона вдоль формы
  const stroke = (x, y, size, L, alpha, jit, dir) => { const i = at(x, y), k = 1 + (r() - .5) * jit, a0 = dir ?? S.dir[i] + (r() - .5) * .5, n = size > 9 ? 4 : size > 4 ? 3 : 2; let px = x, py = y, a = a0; const P = [[x, y]]; for (let s = 0; s < 3; s++) { px += Math.cos(a) * L / 3; py += Math.sin(a) * L / 3; if (S.kind[at(px, py)] !== S.kind[i]) break; if (dir !== undefined) { P.push([px, py]); continue; } const b = S.dir[at(px, py)]; a += Math.atan2(Math.sin(b - a), Math.cos(b - a)) * .5; P.push([px, py]); } const nx = -Math.sin(a0), ny = Math.cos(a0);
    for (let b = 0; b < n; b++) { const o = ((b + .5) / n - .5) * size, q = k * (1 + (r() - .5) * .10); c.strokeStyle = `rgba(${D[i * 3] * q | 0},${D[i * 3 + 1] * q | 0},${D[i * 3 + 2] * q * (1 + (r() - .5) * .05) | 0},${alpha})`; c.lineWidth = size / n * 1.5; c.beginPath(); c.moveTo(P[0][0] + nx * o, P[0][1] + ny * o); for (let s = 1; s < P.length; s++) c.lineTo(P[s][0] + nx * o, P[s][1] + ny * o); if (P.length === 1) c.lineTo(P[0][0] + nx * o + .5, P[0][1] + ny * o); c.stroke(); } };
  for (let y = 0; y < H; y += 15) for (let x = 0; x < W; x += 15) { const X = x + r() * 15, Y = y + r() * 15, k = S.kind[at(X, Y)]; if (k === 0 || (k === COAT + 1 && edge(at(X, Y)) < 8)) stroke(X, Y, 22, 46, .50, .16); }
  for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { const X = x + r() * 8, Y = y + r() * 8, k = S.kind[at(X, Y)]; if (k && k !== COAT + 1 && k !== EYE + 1 && (k !== LINEN + 1 || edge(at(X, Y)) < 24)) stroke(X, Y, 9, 20, .42, .09); else if (k === COAT + 1 && r() < .35) stroke(X, Y, 9, 30, .35, .20); }
  for (let y = H * .1; y < H; y += 4) for (let x = W * .14; x < W * .86; x += 4) { const X = x + r() * 4, Y = y + r() * 4, i = at(X, Y), k = S.kind[i]; const e = edge(i); if (!k || (k === COAT + 1 && e < 11)) continue; if (k >= COAT + 1 && k <= SILK + 1) { if (e > 11) stroke(X, Y, 3, 13, .55, .04, along(i)); continue; } const hair = k === HAIR + 1 || k === BEARD + 1; if (k === EYE + 1 || len(X - E[0][0], Y - E[0][1]) < 22 || len(X - E[1][0], Y - E[1][1]) < 24) { if (e > 5) stroke(X, Y, 1.9, 4, .45, .03); continue; } if (e > 9 || r() < (hair ? .6 : .16)) stroke(X, Y, hair ? 2.4 : 3.4, hair ? 17 : 8, hair ? .50 : .55, hair ? .34 : .07); }
  // тонкая кисть: живые глаза, седые волоски, блик на переносице
  for (const s of [-1, 1]) { const [ex, ey] = pt(s * .240 + .030, .050, .765); c.fillStyle = s < 0 ? 'rgba(236,224,200,.80)' : 'rgba(236,224,200,.50)'; c.beginPath(); c.arc(ex - 3.2, ey - 3.0, 1.75, 0, TAU); c.fill(); }
  for (let i = 0; i < 260; i++) { const s = r() < .5 ? -1 : 1, bx = s * r.range(.02, .46), by = -r.range(.62, 1.42), [x, y] = pt(bx, by, .60 - abs(bx) * .3), k = S.kind[at(x, y)]; if (k !== BEARD + 1) continue; const l = lum(at(x, y)); c.strokeStyle = `rgba(${clamp(l * 1.5 + 34, 0, 232) | 0},${clamp(l * 1.42 + 28, 0, 220) | 0},${clamp(l * 1.28 + 20, 0, 200) | 0},.38)`; c.lineWidth = r.range(.7, 1.5); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + bx * 14, y + 16, x + bx * r.range(4, 26), y + r.range(22, 40)); c.stroke(); }
  // пряди переходят с висков на лоб: граница волос не вырезана, а дышит
  for (let i = 0; i < 520; i++) { const a = r.range(-2.5, 2.5), q = r.range(.90, 1.12), hx = .555 * Math.sin(a) * q, hy = .02 + .70 * Math.cos(a) * q; if (hy < -.05) continue; const z = -.04 + .78 * sqrt(max(0, 1 - (hx / .69) ** 2 - ((hy - .29) / .76) ** 2)), [x, y] = pt(hx, hy, z), o = at(x, y), k = S.kind[o]; if (k !== HAIR + 1 && k !== SKIN + 1) continue; const g = k === HAIR + 1 ? lum(o) * r.range(.7, 1.7) : lum(o) * r.range(.42, .66), [x1, y1] = pt(hx * 1.12 + .10 * (hx > -.16 ? 1 : -1), hy + .10 - .16 * abs(hx), z - .12); c.strokeStyle = `rgba(${min(226, g * 1.03 + 6) | 0},${min(212, g * .96 + 5) | 0},${min(192, g * .87 + 4) | 0},.42)`; c.lineWidth = r.range(.7, 2.0); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x1) / 2 + r.range(-7, 7), (y + y1) / 2 - 6, x1 + r.range(-6, 6), y1 + r.range(-6, 6)); c.stroke(); }
  // орден на лацкане — единственная краска на чёрном
  { const [x, y] = [W * .335, H * .845]; c.fillStyle = 'rgba(122,30,26,.92)'; c.fillRect(x - 8, y - 26, 16, 24); c.fillStyle = 'rgba(196,158,82,.9)'; for (let i = 0; i < 4; i++) { c.save(); c.translate(x, y + 12); c.rotate(i * TAU / 4); c.beginPath(); c.moveTo(-2, 0); c.lineTo(-6, -13); c.lineTo(6, -13); c.lineTo(2, 0); c.fill(); c.restore(); } c.fillStyle = 'rgba(244,222,160,.9)'; c.beginPath(); c.arc(x - 1, y + 11, 2.6, 0, TAU); c.fill(); }
  // лак: янтарь, потемневшие края, пыль в рельефе холста, тонкий кракелюр
  c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgb(253,240,212)'; c.fillRect(0, 0, W, H); let g = c.createRadialGradient(W * .45, H * .38, H * .22, W * .5, H * .48, H * .74); g.addColorStop(0, 'rgb(255,255,255)'); g.addColorStop(1, 'rgb(120,96,68)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  const cell = 46, nx = Math.ceil(W / cell) + 2, ny = Math.ceil(H / cell) + 2, P = [...Array(nx * ny)].map((_, i) => [((i % nx) - .5 + r() * .9) * cell, ((i / nx | 0) - .5 + r() * .9) * cell]); c.lineWidth = .65; const crack = (a, b) => { if (r() < .30) return; const mx = (a[0] + b[0]) / 2 + (r() - .5) * 14, my = (a[1] + b[1]) / 2 + (r() - .5) * 14; c.strokeStyle = `rgba(18,10,5,${r.range(.10, .30)})`; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(mx, my, ...b); c.stroke(); c.strokeStyle = 'rgba(255,226,176,.05)'; c.beginPath(); c.moveTo(a[0] + .8, a[1] + .8); c.quadraticCurveTo(mx + .8, my + .8, b[0] + .8, b[1] + .8); c.stroke(); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const o = j * nx + i; crack(P[o], P[o + 1]); crack(P[o], P[o + nx]); }
  for (let y = 0; y < H; y += 3) { c.fillStyle = `rgba(0,0,0,${.016 + .014 * (y % 2)})`; c.fillRect(0, y, W, 1); } for (let x = 0; x < W; x += 3) { c.fillStyle = 'rgba(255,240,214,.014)'; c.fillRect(x, 0, 1, H); }
  return cv;
}
