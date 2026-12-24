// Мелкий общий инструмент: случайность с зерном, шумы, плавности и сборка геометрии.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeSine = t => .5 - .5 * Math.cos(Math.PI * t);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Генератор с зерном: один и тот же сад при каждом открытии. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.sign = () => f() < .5 ? -1 : 1;
  f.gauss = () => (f() + f() + f() - 1.5) / .75;
  f.pick = list => list[Math.floor(f() * list.length)];
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  return f;
}

const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v);
}
export function fbm2(x, y, oct = 4) {
  let s = 0, a = .5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 - 9.2; a *= .5; }
  return s / n;
}

/** Бесшовное поле шума w×h: fx, fy — число ячеек первой октавы. Быстро: веса по строкам заранее. */
export function tileNoise(w, h, fx, fy, oct = 4, seed = 1, gain = .5) {
  const out = new Float32Array(w * h);
  let amp = 1, sum = 0;
  const r = rng(seed);
  for (let o = 0; o < oct; o++) {
    const cx = Math.max(1, Math.round(fx * 2 ** o)), cy = Math.max(1, Math.round(fy * 2 ** o));
    if (cx > w || cy > h) break;
    const lat = new Float32Array(cx * cy);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    const xi = new Int32Array(w), xj = new Int32Array(w), xt = new Float32Array(w);
    for (let x = 0; x < w; x++) { const p = x * cx / w, i = Math.floor(p), t = p - i; xi[x] = i % cx; xj[x] = (i + 1) % cx; xt[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < h; y++) {
      const p = y * cy / h, j = Math.floor(p), t0 = p - j, t = t0 * t0 * (3 - 2 * t0);
      const a = (j % cy) * cx, b = ((j + 1) % cy) * cx, row = y * w;
      for (let x = 0; x < w; x++) {
        const i = xi[x], k = xj[x], u = xt[x];
        const top = lat[a + i] + (lat[a + k] - lat[a + i]) * u, bot = lat[b + i] + (lat[b + k] - lat[b + i]) * u;
        out[row + x] += amp * (top + (bot - top) * t);
      }
    }
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

// ─── Геометрия ──────────────────────────────────────────────────────────────

/** Приводит геометрию к одному составу: индекс, position, normal, uv (и color, если просят). */
function prep(g, color) {
  const n = g.attributes.position.count;
  if (!g.index) g.setIndex([...Array(n).keys()]);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (color && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return g;
}

/** Склейка списка геометрий в одну. Дополнительные атрибуты перечисляются в extra: {имя: размер}. */
export function merge(list, extra = {}) {
  list = list.flat(Infinity).filter(Boolean);
  const color = list.some(g => g.attributes.color);
  let nv = 0, ni = 0;
  for (const g of list) { prep(g, color); nv += g.attributes.position.count; ni += g.index.count; }
  const names = { position: 3, normal: 3, uv: 2, ...(color ? { color: 3 } : {}), ...extra };
  const out = new THREE.BufferGeometry();
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  for (const [name, size] of Object.entries(names)) {
    const arr = new Float32Array(nv * size); let o = 0;
    for (const g of list) { const at = g.attributes[name]; if (at) arr.set(at.array.subarray(0, at.count * size), o); o += g.attributes.position.count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  let o = 0, base = 0;
  for (const g of list) { const a = g.index.array; for (let i = 0; i < g.index.count; i++) idx[o++] = a[i] + base; base += g.attributes.position.count; }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** Ставит геометрию на место: p — положение, r — углы Эйлера (YXZ), s — масштаб. */
export function put(g, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  _e.set(r[0], r[1], r[2], 'YXZ'); _q.setFromEuler(_e);
  const sc = Array.isArray(s) ? V(...s) : V(s, s, s);
  _m.compose(V(...p), _q, sc);
  g.applyMatrix4(_m);
  if (sc.x * sc.y * sc.z < 0) { const a = g.index?.array; if (a) for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
  return g;
}

export function tint(g, r, gr, b) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gr ?? r; c[i * 3 + 2] = b ?? r; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** Брусок с фаской. UV в метрах, волокно идёт вдоль самой длинной стороны. */
export function beam(w, h, d, bevel = .004, uvShift = [0, 0]) {
  const x = w / 2, y = h / 2, z = d / 2, b = Math.min(bevel, x * .9, y * .9, z * .9);
  const pos = [], nor = [], uv = [], idx = [];
  const size = [w, h, d], long = size.indexOf(Math.max(w, h, d));
  const face = (pts, n) => {
    const base = pos.length / 3;
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    const drop = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
    const axes = [0, 1, 2].filter(a => a !== drop);
    if (axes[1] === long) axes.reverse();
    for (const p of pts) { pos.push(...p); nor.push(...n); uv.push(p[axes[0]] + uvShift[0], p[axes[1]] + uvShift[1]); }
    for (let i = 1; i < pts.length - 1; i++) idx.push(base, base + i, base + i + 1);
  };
  const quad = (a, b, c, d, n) => face([a, b, c, d], n);
  const X = x - b, Y = y - b, Z = z - b, k = Math.SQRT1_2, t = 1 / Math.sqrt(3);
  quad([x, -Y, Z], [x, -Y, -Z], [x, Y, -Z], [x, Y, Z], [1, 0, 0]);
  quad([-x, -Y, -Z], [-x, -Y, Z], [-x, Y, Z], [-x, Y, -Z], [-1, 0, 0]);
  quad([-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z], [0, 1, 0]);
  quad([-X, -y, -Z], [X, -y, -Z], [X, -y, Z], [-X, -y, Z], [0, -1, 0]);
  quad([-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z], [0, 0, 1]);
  quad([X, -Y, -z], [-X, -Y, -z], [-X, Y, -z], [X, Y, -z], [0, 0, -1]);
  if (b > 0) {
    for (const s of [1, -1]) for (const q of [1, -1]) {
      const f = s * q > 0;
      let a = [[s * x, q * Y, Z], [s * x, q * Y, -Z], [s * X, q * y, -Z], [s * X, q * y, Z]]; face(f ? a : a.reverse(), [s * k, q * k, 0]);
      a = [[s * x, Y, q * Z], [s * x, -Y, q * Z], [s * X, -Y, q * z], [s * X, Y, q * z]]; face(f ? a.reverse() : a, [s * k, 0, q * k]);
      a = [[X, s * y, q * Z], [-X, s * y, q * Z], [-X, s * Y, q * z], [X, s * Y, q * z]]; face(f ? a : a.reverse(), [0, s * k, q * k]);
      for (const r of [1, -1]) { const c = [[s * x, q * Y, r * Z], [s * X, q * y, r * Z], [s * X, q * Y, r * z]]; face(s * q * r > 0 ? c : c.reverse(), [s * t, q * t, r * t]); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Токарная форма: profile [[r, y], …], shape(угол, t) — множитель радиуса (ложки, каннелюры). */
export function lathe(profile, seg = 48, { shape, smoothPts = 0, uvScale = [1, 1], arc = TAU, start = 0 } = {}) {
  let pts = profile.map(p => new THREE.Vector2(p[0], p[1]));
  if (smoothPts) pts = new THREE.SplineCurve(pts).getPoints(smoothPts);
  const m = pts.length, len = [0];
  for (let i = 1; i < m; i++) len[i] = len[i - 1] + pts[i].distanceTo(pts[i - 1]);
  const pos = new Float32Array(m * (seg + 1) * 3), uv = new Float32Array(m * (seg + 1) * 2), idx = [];
  for (let i = 0; i < m; i++) for (let j = 0; j <= seg; j++) {
    const a = start + j / seg * arc, t = len[i] / len[m - 1], k = shape ? shape(a, t, pts[i]) : 1, o = i * (seg + 1) + j;
    pos[o * 3] = Math.sin(a) * pts[i].x * k; pos[o * 3 + 1] = pts[i].y; pos[o * 3 + 2] = Math.cos(a) * pts[i].x * k;
    uv[o * 2] = j / seg * uvScale[0]; uv[o * 2 + 1] = t * uvScale[1];
    if (i < m - 1 && j < seg) { const b = o + seg + 1; idx.push(o, o + 1, b, b, o + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (arc === TAU) { // шов без перелома
    const n = g.attributes.normal;
    for (let i = 0; i < m; i++) { const a = i * (seg + 1), b = a + seg; const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  }
  return g;
}

/** Ломаная с резкими рёбрами: каждая пара точек профиля отдельным поясом (кромки, фаски, кольца). */
export function latheHard(profile, seg = 48, opts = {}) {
  const groups = []; let cur = [profile[0]];
  for (let i = 1; i < profile.length; i++) { cur.push(profile[i]); if (profile[i][2]) { groups.push(cur); cur = [profile[i]]; } }
  if (cur.length > 1) groups.push(cur);
  return merge(groups.map(p => lathe(p, seg, opts)));
}

/** Трубка вдоль точек. radius — число или функция t. Рамки переносятся параллельно, без скручивания. */
export function tube(points, radius, radial = 8, { steps = 0, closed = false, caps = true, uvScale = [1, 1], flat = 1, rough = null } = {}) {
  let pts = points.map(p => p.isVector3 ? p : V(...p));
  if (steps) pts = new THREE.CatmullRomCurve3(pts, closed, 'centripetal').getPoints(steps);
  const m = pts.length, R = typeof radius === 'function' ? radius : () => radius;
  const T = pts.map((p, i) => { const a = pts[closed && i === 0 ? m - 2 : Math.max(0, i - 1)], b = pts[closed && i === m - 1 ? 1 : Math.min(m - 1, i + 1)]; return b.clone().sub(a).normalize(); });
  let N = Math.abs(T[0].y) < .9 ? V(0, 1, 0) : V(1, 0, 0);
  N.addScaledVector(T[0], -N.dot(T[0])).normalize();
  const pos = [], nor = [], uv = [], idx = []; let len = 0;
  for (let i = 0; i < m; i++) {
    if (i) { N = N.clone().addScaledVector(T[i], -N.dot(T[i])).normalize(); len += pts[i].distanceTo(pts[i - 1]); }
    const B = T[i].clone().cross(N), r0 = R(i / (m - 1));
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * TAU, c = Math.cos(a), s = Math.sin(a) * flat;
      const r = rough ? r0 * rough(i, j % radial, len) : r0;
      const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
      pos.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); nor.push(nx, ny, nz);
      uv.push(j / radial * uvScale[0], len * uvScale[1]);
      if (i < m - 1 && j < radial) { const o = i * (radial + 1) + j, b = o + radial + 1; idx.push(o, o + 1, b, b, o + 1, b + 1); }
    }
  }
  if (caps && !closed) for (const [i, s] of [[0, -1], [m - 1, 1]]) {
    const c = pos.length / 3, o = i * (radial + 1);
    pos.push(pts[i].x + T[i].x * s * R(i / (m - 1)) * .5, pts[i].y + T[i].y * s * R(i / (m - 1)) * .5, pts[i].z + T[i].z * s * R(i / (m - 1)) * .5); nor.push(T[i].x * s, T[i].y * s, T[i].z * s); uv.push(.5, len);
    for (let j = 0; j < radial; j++) s < 0 ? idx.push(c, o + j + 1, o + j) : idx.push(c, o + j, o + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (rough) {
    g.computeVertexNormals();
    // Усредняем нормали по дублированному UV-шву каждого кольца, чтобы на стволах не было вертикального перелома
    const n = g.attributes.normal;
    for (let i = 0; i < m; i++) {
      const a = i * (radial + 1), b = a + radial;
      const vx = n.getX(a) + n.getX(b), vy = n.getY(a) + n.getY(b), vz = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(vx, vy, vz) || 1;
      n.setXYZ(a, vx / l, vy / l, vz / l); n.setXYZ(b, vx / l, vy / l, vz / l);
    }
  }
  return g;
}

/** Пропильная доска: плоский контур с отверстиями и толщиной. UV в метрах. */
export function sawn(shape, depth = .03, curve = 10, bevel = .003) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, curveSegments: curve, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2 + bevel);
  g.clearGroups();
  return g;
}

/** Сетка-поверхность из функции (u, v) → Vector3. */
export function sheet(nu, nv, fn, { uv = (u, v) => [u, v], up = false } = {}) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uvs = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [];
  for (let j = 0, o = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, o++) {
    const p = fn(i / nu, j / nv, i, j), t = uv(i / nu, j / nv);
    pos[o * 3] = p.x; pos[o * 3 + 1] = p.y; pos[o * 3 + 2] = p.z; uvs[o * 2] = t[0]; uvs[o * 2 + 1] = t[1];
    if (i < nu && j < nv) { const b = o + nu + 1; idx.push(o, b, o + 1, o + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (up) { let s = 0; const n = g.attributes.normal; for (let i = 0; i < n.count; i++) s += n.getY(i); if (s < 0) flip(g); }
  return g;
}
/** Выворачивает лицевую сторону. */
export function flip(g) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g.computeVertexNormals(); return g; }

export function mesh(geometry, material, { cast = true, receive = true, name, p, r } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast; m.receiveShadow = receive;
  if (name) m.name = name;
  if (p) m.position.set(...p);
  if (r) m.rotation.set(...r);
  return m;
}

/** Отдать реальный кадр анимации браузеру, чтобы заставка жила плавно на 60 FPS во время сборки. */
export const paintFrame = () => new Promise(r => (typeof document === 'undefined' || document.hidden) ? setTimeout(r, 0) : requestAnimationFrame(() => setTimeout(r, 0)));

/** Уступить кадр браузеру между тяжёлыми шагами сборки (не реже раза в ~28 мс отдаёт настоящий rAF-кадр). */
let lastPaint = 0;
export const breathe = () => new Promise(r => {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (typeof document !== 'undefined' && !document.hidden && typeof requestAnimationFrame === 'function' && now - lastPaint > 28) {
    lastPaint = now;
    requestAnimationFrame(() => { lastPaint = performance.now(); setTimeout(r, 0); });
    return;
  }
  const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0);
});
