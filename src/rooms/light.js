// Свет в комнатах. Небо и сад светят в каждое окно, солнечные пятна отражаются от паркета и стен, отсвет
// переходит из комнаты в комнату через двери. Всё это считается один раз на настроение (излучательность
// по крупным площадкам) и хранится в маленькой объёмной текстуре: шейдер берёт из неё рассеянный свет
// в любой точке и по любому направлению. Прямое солнце остаётся живым — с картами теней.
import * as THREE from 'three';
import { ROOMS, OPENINGS, DOORS, T, room, index, inner, opening, gapAt, furniture } from './plan.js';
import { HOUSE as H } from '../world/layout.js';
import { clamp, lerp, smooth } from '../core/util.js';

const NX = 10, NY = 6, NZ = 10, NR = ROOMS.length, CELL = NX * NY * NZ, CO = 13;   // 12 коэффициентов света и отсвет ламп
const v3 = (r, g, b) => new THREE.Vector3(r, g, b), v4 = (...a) => new THREE.Vector4(...a);

/** Общие uniform-ы комнат. Подмешиваются ко всем материалам с меткой room. */
export const U = {
  tRoom: { value: null },
  uRoomLo: { value: ROOMS.map(r => v3(r.x0, 0, r.z0)) }, uRoomHi: { value: ROOMS.map(r => v3(r.x1, r.h, r.z1)) },
  uRoomGain: { value: 5 },                              // глаз внутри дома привыкает к полумраку
  uWinP: { value: OPENINGS.map(o => { const y = Math.max(o.y0, .8); return o.axis === 'z' ? v4(o.c, (y + o.y1) / 2, inner(o), index(o.room)) : v4(inner(o), (y + o.y1) / 2, o.c, index(o.room)); }) },
  uWinS: { value: OPENINGS.map(o => v3((o.gap ?? o.w) / 2, (o.y1 - Math.max(o.y0, .8)) / 2, o.axis === 'z' ? 1 : 0)) },
  uWinLo: { value: OPENINGS.map(() => v3(0, 0, 0)) }, uWinHi: { value: OPENINGS.map(() => v3(0, 0, 0)) },
  uLampP: { value: ROOMS.map(() => v4(0, 2, 0, 0)) }, uLampC: { value: ROOMS.map(() => v4(1, .6, .3, 0)) },
  uLampO: { value: ROOMS.map(() => v4(0, 0, 0, 0)) }, uLampY: { value: ROOMS.map(() => -1) }, uLampK: { value: v4(0, 0, 0, 0) },
  uSunIn: { value: new THREE.Vector2(1.5, 1.6) },       // то же для солнечных пятен: комнаты и кабинет
  uAltDir: { value: v3(-.6, .3, -.7) },                 // откуда приходит луч в кабинет
  tStudy: { value: null }, uStudyM: { value: new THREE.Matrix4() }, uStudyOn: { value: 0 }, uStudyMeters: { value: new THREE.Vector2(74, 7) },
  uLowDir: { value: v3(-.6, .3, -.7) }, tLow: { value: null }, uLowM: { value: new THREE.Matrix4() }, uLowOn: { value: 0 }, uLowMeters: { value: new THREE.Vector2(74, 9) },   // солнце столовой
  tFloorAO: { value: null },
};

const STUDY = opening('study'), [g0a, g0b] = gapAt(STUDY.y0), [g1a, g1b] = gapAt(STUDY.y1), F = n => n.toFixed(3);
/** Луч между портьерами кабинета: доля солнца в точке p, если смотреть из неё вдоль L. */
export const BEAM_GLSL = /* glsl */`
float studyBeam(vec3 p, vec3 L){
  float t = (${F(STUDY.at + .10)} - p.x) / min(L.x, -.05); if (t <= 0.) return 0.; vec3 h = p + L*t;
  float k = clamp((h.y - ${F(STUDY.y0)}) / ${F(STUDY.y1 - STUDY.y0)}, 0., 1.), a = mix(${F(g0a)}, ${F(g1a)}, k), b = mix(${F(g0b)}, ${F(g1b)}, k), s = .010 + .006*t;
  float v = smoothstep(a - s, a + s, h.z) * (1. - smoothstep(b - s, b + s, h.z)) * smoothstep(${F(STUDY.y0 - .01)} - s, ${F(STUDY.y0 - .01)} + s, h.y) * (1. - smoothstep(${F(STUDY.y1)} - s, ${F(STUDY.y1)} + s, h.y));
  v *= 1. - .92*(1. - smoothstep(.030 - s, .030 + s, abs(h.z - ${F(STUDY.c)})));
  v *= 1. - .92*(1. - smoothstep(.020 - s, .020 + s, abs(h.y - ${F(lerp(STUDY.y0, STUDY.y1, .70))})));
  return v;
}
// Отрезок взгляда внутри этого луча: проекция из окна линейна, поэтому границы считаются сразу, и луч ровный, без зерна.
vec2 beamSpan(vec3 eye, vec3 dir, float len, vec3 L){
  vec2 o = eye.yz + L.yz*((${F(STUDY.at + .10)} - eye.x)/L.x), d = dir.yz - L.yz*(dir.x/L.x); d = mix(d, vec2(1e-4), lessThan(abs(d), vec2(1e-4)));
  vec2 lo = vec2(${F(STUDY.y0 - .08)}, ${F(Math.min(g0a, g1a) - .05)}), hi = vec2(${F(STUDY.y1 + .06)}, ${F(Math.max(g0b, g1b) + .05)}), a = (lo - o)/d, b = (hi - o)/d, n = min(a, b), f = max(a, b);
  float dx = abs(dir.x) < 1e-4 ? 1e-4 : dir.x, x0 = (-7.36 - eye.x)/dx, x1 = (-1.5 - eye.x)/dx, z1 = dir.z > 1e-4 ? (11.06 - eye.z)/dir.z : 1e3;
  return vec2(max(max(n.x, n.y), max(min(x0, x1), 0.)), min(min(min(f.x, f.y), max(x0, x1)), min(len, z1)));
}`;

/** Рассеянный свет, отражения окон, лампа. Вставляется в материалы комнат. */
export const ROOM_GLSL = /* glsl */`
uniform highp sampler3D tRoom; uniform sampler2D tFloorAO; uniform highp sampler2D tStudy, tLow; uniform vec3 uLowDir; uniform mat4 uLowM; uniform vec2 uLowMeters; uniform float uLowOn; uniform vec3 uRoomLo[${NR}], uRoomHi[${NR}], uWinS[${OPENINGS.length}], uWinLo[${OPENINGS.length}], uWinHi[${OPENINGS.length}], uAltDir; uniform vec4 uWinP[${OPENINGS.length}], uLampP[${NR}], uLampC[${NR}], uLampO[${NR}], uLampK; uniform float uLampY[${NR}], uRoomGain, uStudyOn; uniform vec2 uSunIn; uniform mat4 uStudyM; uniform vec2 uStudyMeters;
int gRoom; vec4 gR, gG, gB; float gLamp;
float rh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); }
float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(rh(i),rh(i+vec2(1,0)),f.x), mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x), f.y); }
void roomFind(vec3 p){ float m = 1e9; gRoom = 0; for (int i = 0; i < ${NR}; i++) { vec2 a = max(uRoomLo[i].xz - p.xz, p.xz - uRoomHi[i].xz); float d = max(a.x, a.y); if (d < m) { m = d; gRoom = i; } } }
vec4 roomTap(vec3 q, float k){ return texture(tRoom, vec3((q.x*${F(NX - 1)} + .5)/${F(NX)}, (q.y*${F(NY - 1)} + .5 + k*${F(NY)})/${F(NY * 4)}, (q.z*${F(NZ - 1)} + .5 + float(gRoom)*${F(NZ)})/${F(NZ * NR)})); }
void roomLight(vec3 p, vec3 n){ vec3 q = clamp((p + n*.12 - uRoomLo[gRoom])/(uRoomHi[gRoom] - uRoomLo[gRoom]), 0., 1.); gR = roomTap(q, 0.); gG = roomTap(q, 1.); gB = roomTap(q, 2.); gLamp = roomTap(q, 3.).x; }
vec3 roomE(vec3 n){ vec4 k = vec4(1., n); return max(vec3(dot(gR, k), dot(gG, k), dot(gB, k)), vec3(gR.x, gG.x, gB.x)*.12)*uRoomGain + uLampC[gRoom].rgb*gLamp; }
vec3 roomL(vec3 r){ vec4 k = vec4(1., r*1.5); return max(vec3(dot(gR, k), dot(gG, k), dot(gB, k)), vec3(gR.x, gG.x, gB.x)*.10)*uRoomGain*.3183 + uLampC[gRoom].rgb*gLamp*.3183; }
// Окна в натёртом полу, стекле и меди: прямоугольник окна размывается с шероховатостью и расстоянием.
vec3 windowsIn(vec3 p, vec3 r, float rough){ vec3 s = vec3(0.);
  for (int i = 0; i < ${OPENINGS.length}; i++) { if (int(uWinP[i].w + .5) != gRoom) continue; vec3 c = uWinP[i].xyz, z = uWinS[i]; float t = z.z > .5 ? (c.z - p.z)/r.z : (c.x - p.x)/r.x; if (!(t > 0.) || t > 30.) continue;
    vec3 h = p + r*t; float u = z.z > .5 ? h.x - c.x : h.z - c.z, v = h.y - c.y, b = .012 + rough*rough*1.5*t; float a = (1. - smoothstep(z.x - b, z.x + b, abs(u)))*(1. - smoothstep(z.y - b, z.y + b, abs(v)))*(z.x/(z.x + b))*(z.y/(z.y + b));
    a *= 1. - .85*(1. - smoothstep(.028 - b, .028 + b, abs(u)))*(.03/(.03 + b)); a *= 1. - .8*(1. - smoothstep(.02 - b, .02 + b, abs(v - z.y*.4)))*(.02/(.02 + b)); s += a*mix(uWinLo[i], uWinHi[i], smoothstep(-z.y*.7, z.y*.9, v)); }
  return s; }
// Стол под лампой и сам абажур: где свет закрыт, где идёт сквозь стекло.
vec3 lampAt(vec3 p, out vec3 L){ vec4 q = uLampP[gRoom], c = uLampC[gRoom], o = uLampO[gRoom]; vec3 d = q.xyz - p; float r2 = dot(d, d); L = d/sqrt(r2); float y = uLampY[gRoom]; vec3 col = c.rgb;
  if (c.w > .5 && c.w < 1.5) col *= mix(.34, 1., smoothstep(-.10, .22, L.y));                    // молочное стекло: вниз ярче
  else if (c.w > 1.5) col = mix(col*vec3(.085,.19,.065), col, smoothstep(.10, .34, L.y));           // зелёный абажур
  if (y > 0. && p.y < y - .004) { float t = (y - p.y)/max(q.y - p.y, .01); vec2 h = abs(mix(p.xz, q.xz, t) - o.xy) - o.zw; float w = .03 + .10*(1. - t); col *= mix(.05, 1., smoothstep(-w, w, max(h.x, h.y))); }
  return col*q.w/(r2 + .035); }
${BEAM_GLSL}
`;

/** Прямой свет солнца в кабинете: своя карта теней, когда зритель в комнате; иначе — контур просвета. */
export const ROOM_SHADOW_GLSL = /* glsl */`
float studySun(vec3 p, vec3 n){
  if (uStudyOn > .5) { vec3 q = (uStudyM*vec4(p, 1.)).xyz; vec2 c = abs(q.xy - .5); if (max(c.x, c.y) < .495) return sunTaps(tStudy, q, sunSlope(n, uAltDir, uStudyMeters), 1./float(textureSize(tStudy, 0).x), 1./uStudyMeters.y, .12, .0165); }
  return studyBeam(p, uAltDir);
}
// Полутень честная — по расстоянию до преграды: переплёты читаются на паркете, у стены края тают.
float lowSun(vec3 p, vec3 n){
  vec3 q = (uLowM*vec4(p, 1.)).xyz; vec2 c = abs(q.xy - .5); if (max(c.x, c.y) > .495) return 0.;
  return sunTaps(tLow, q, sunSlope(n, uLowDir, uLowMeters), 1./float(textureSize(tLow, 0).x), 1./uLowMeters.y, .062, .0115);
}`;

// ── Расчёт ───────────────────────────────────────────────────────────────────
const sunDir = s => { const a = s.az * Math.PI / 180, e = s.el * Math.PI / 180; return [Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)]; };
export const altOf = d => [-Math.max(Math.abs(d[0]), .30), d[1], d[2]];
/** Солнце столовой ниже уличного: настоящее крыша веранды срезала бы у самого порога, и паркет остался бы в тени. */
export const lowOf = d => { const z = Math.max(.12, Math.abs(d[2])), x = clamp(d[0] / z, -.72, .72), y = clamp(.27 + (d[1] / z - .404) * .1, .25, .32), l = Math.hypot(x, y, 1); return [x / l, y / l, -1 / l]; };
const ALB = { // отражающая способность: пол, низ стен, верх стен, потолок
  dining: [[.27, .17, .095], [.62, .58, .48], [.60, .54, .40], [.80, .78, .72]], kitchen: [[.30, .22, .14], [.74, .72, .66], [.74, .72, .66], [.72, .70, .64]],
  seni: [[.24, .15, .085], [.46, .47, .40], [.62, .60, .53], [.56, .54, .46]], nursery: [[.44, .38, .28], [.68, .64, .54], [.62, .62, .56], [.82, .81, .76]], study: [[.23, .16, .10], [.58, .55, .46], [.54, .56, .48], [.80, .78, .72]],
};

export class RoomLight {
  constructor() {
    this.rooms = null; this.cache = new Map(); this.now = new Float32Array(NR * CELL * CO); this.half = new Uint16Array(NR * CELL * 4 * 4); this.lampBounce = new Float32Array(NR * CELL * 4);
    const t = this.tex = new THREE.Data3DTexture(this.half, NX, NY * 4, NZ * NR); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; U.tRoom.value = t;
  }
  async initAsync(breathe) {
    if (this.rooms) return;
    this.rooms = [];
    for (const r of ROOMS) { this.rooms.push(this.patches(r)); await breathe(); }
  }
  ensureInit() { if (!this.rooms) this.rooms = ROOMS.map(r => this.patches(r)); }
  patches(r) {
    const P = [], W = r.x1 - r.x0, D = r.z1 - r.z0, n = l => Math.max(3, Math.round(l / .66)), al = ALB[r.id]; const holes = [...OPENINGS.filter(o => o.room === r.id).map(o => ({ axis: o.axis, at: inner(o), c: o.c, w: o.w, y0: o.y0, y1: o.y1 })), ...DOORS.filter(d => d.a === r.id || d.b === r.id).map(d => ({ axis: d.axis, at: d.axis === 'x' ? (d.at < (r.x0 + r.x1) / 2 ? r.x0 : r.x1) : (d.at < (r.z0 + r.z1) / 2 ? r.z0 : r.z1), c: d.c, w: d.w, y0: 0, y1: d.h }))];
    const add = (p, nrm, a, alb) => P.push({ p, n: nrm, a, alb }); const nx = n(W), nz = n(D), ny = 5;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = r.x0 + (i + .5) / nx * W, z = r.z0 + (k + .5) / nz * D, a = W * D / nx / nz; add([x, 0, z], [0, 1, 0], a, al[0]); add([x, r.h, z], [0, -1, 0], a, al[3]); }
    const wall = (axis, at, s, len, u0) => { const m = n(len); for (let i = 0; i < m; i++) for (let j = 0; j < ny; j++) { const u = u0 + (i + .5) / m * len, y = (j + .5) / ny * r.h; let c = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const uu = u + (a - 1.5) / 4 * len / m, yy = y + (b - 1.5) / 4 * r.h / ny; if (holes.some(h => h.axis === axis && Math.abs(h.at - at) < .05 && Math.abs(uu - h.c) < h.w / 2 && yy > h.y0 && yy < h.y1)) c++; } const k = 1 - c / 16, base = y < 1 ? al[1] : al[2]; add(axis === 'x' ? [at, y, u] : [u, y, at], axis === 'x' ? [s, 0, 0] : [0, 0, s], len / m * r.h / ny, base.map(q => q * k)); } };
    wall('x', r.x0, 1, D, r.z0); wall('x', r.x1, -1, D, r.z0); wall('z', r.z0, 1, W, r.x0); wall('z', r.z1, -1, W, r.x0);
    // источники: окна по шесть площадок, двери по две
    const src = []; for (const o of OPENINGS) if (o.room === r.id) { const w = o.gap ?? o.w, y0 = Math.max(o.y0, .1), at = inner(o); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const u = o.c + (i - .5) * w / 2, y = lerp(y0, o.y1, (j + .5) / 3); src.push({ o, p: o.axis === 'z' ? [u, y, at] : [at, y, u], n: o.axis === 'z' ? [0, 0, o.dir] : [o.dir, 0, 0], a: w * (o.y1 - y0) / 6 * .82 }); } }
    const ports = DOORS.filter(d => d.a === r.id || d.b === r.id).map(d => { const lo = d.axis === 'x' ? d.at < (r.x0 + r.x1) / 2 : d.at < (r.z0 + r.z1) / 2, s = lo ? 1 : -1, at = d.at + s * T / 2, y = d.h / 2; return { d, other: index(d.a === r.id ? d.b : d.a), p: d.axis === 'x' ? [at, y, d.c] : [d.c, y, at], n: d.axis === 'x' ? [s, 0, 0] : [0, 0, s], a: d.w * d.h }; });
    const N = P.length, FF = new Float32Array(N * N), g = (p, n_, q, m, a) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], r2 = dx * dx + dy * dy + dz * dz, l = Math.sqrt(r2) || 1e-6, ci = (dx * n_[0] + dy * n_[1] + dz * n_[2]) / l, cj = -(dx * m[0] + dy * m[1] + dz * m[2]) / l; return ci > 0 && cj > 0 ? ci * cj * a / (Math.PI * r2 + a) : 0; };
    for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < N; j++) { const f = i === j ? 0 : g(P[i].p, P[i].n, P[j].p, P[j].n, P[j].a); FF[i * N + j] = f; s += f; } let k = 0; for (const q of src) k += g(P[i].p, P[i].n, q.p, q.n, q.a); const lim = s > 0 ? Math.min(1.25, Math.max(.7, (1 - Math.min(.8, k)) / s)) : 1; for (let j = 0; j < N; j++) FF[i * N + j] *= lim; }
    const link = list => list.map(q => ({ ...q, g: P.map(p => g(p.p, p.n, q.p, q.n, q.a)), dy: P.map(p => { const dx = q.p[0] - p.p[0], dy = q.p[1] - p.p[1], dz = q.p[2] - p.p[2]; return dy / Math.hypot(dx, dy, dz); }), back: P.map(p => g(q.p, [-q.n[0], -q.n[1], -q.n[2]].map(v => -v), p.p, p.n, p.a)) }));
    return { r, P, FF, src: link(src), ports: link(ports) };
  }
  /** Что видно в окно под углом dy: снизу трава и дорожка, у горизонта белый сад, выше небо; под крышей веранды неба мало. */
  outside(m, dy, cover) {
    const s = m.sun, sp = s.power, out = [0, 0, 0]; const up = smooth(cover ? .16 : .30, cover ? .02 : .06, dy), sk = smooth(.02, cover ? .10 : .22, dy);
    for (let i = 0; i < 3; i++) { const white = m.fog.color[i] * .62 + s.color[i] * sp * .030, ground = m.amb.gnd[i] * .55 + s.color[i] * sp * .010, sky = lerp(m.sky.hor[i], m.sky.mid[i], .55) * m.amb.env, roof = m.fog.color[i] * .10 + m.amb.bounce[i] * .05; let v = lerp(ground, white, smooth(-.30, .02, dy)); v = lerp(v, lerp(white, sky, .8), sk); if (cover) v = lerp(v, roof, 1 - up); out[i] = v; }
    return out;
  }
  sunAt(p, L, rm) { // доля солнца в точке через окна комнаты
    for (const o of OPENINGS) { if (o.room !== rm.id) continue; const ax = o.axis === 'z' ? 2 : 0, t = (o.at - p[ax]) / L[ax]; if (!(t > 0)) continue; const h = [p[0] + L[0] * t, p[1] + L[1] * t, p[2] + L[2] * t], u = o.axis === 'z' ? h[0] : h[2]; const half = (o.gap ?? o.w) / 2; if (Math.abs(u - o.c) > half || h[1] < o.y0 || h[1] > o.y1) continue;
      if (o.cover) { const tz = L[2] < 0 ? (H.front - h[2]) / L[2] : 1e9, tx = L[0] > 0 ? (H.x1 - h[0]) / L[0] : L[0] < 0 ? (H.x0 - h[0]) / L[0] : 1e9; if (h[1] + L[1] * Math.min(tz, tx) > H.beam) continue; } return .72; }
    return 0;
  }
  solve(m) {
    this.ensureInit();
    const L0 = sunDir(m.sun), A = altOf(L0), W = lowOf(L0), B = this.rooms.map(q => new Float32Array(q.P.length * 3)), E0 = [], win = [];
    this.rooms.forEach((q, ri) => { const L = q.r.id === 'study' ? A : q.r.id === 'dining' ? W : L0, e = new Float32Array(q.P.length * 3), w = q.src.map(s => q.P.map((_, i) => s.g[i] > 0 ? this.outside(m, s.dy[i], s.o.cover) : null)); win.push(w);
      q.P.forEach((p, i) => { q.src.forEach((s, k) => { const c = w[k][i]; if (c) for (let a = 0; a < 3; a++) e[i * 3 + a] += c[a] * Math.PI * s.g[i]; }); const nl = p.n[0] * L[0] + p.n[1] * L[1] + p.n[2] * L[2]; if (nl > 0) { let v = 0; const t1 = p.n[1] ? [1, 0, 0] : [p.n[2], 0, p.n[0]].map(Math.abs), t2 = p.n[1] ? [0, 0, 1] : [0, 1, 0], h = Math.sqrt(p.a) / 4; for (let a = -1.5; a < 2; a++) for (let b = -1.5; b < 2; b++) v += this.sunAt([0, 1, 2].map(k => p.p[k] + t1[k] * a * h + t2[k] * b * h), L, q.r); v /= 16; for (let a = 0; a < 3; a++) e[i * 3 + a] += v * nl * m.sun.color[a] * m.sun.power; } }); E0.push(e); });
    const doors = this.bounce(E0, B, win, 4); return this.gather(B, doors, (s, dy) => this.outside(m, dy, s.o.cover));
  }
  /** Переотражения внутри комнат и обмен через двери. */
  bounce(E0, B, win, steps) {
    let doors = this.rooms.map(q => q.ports.map(() => [0, 0, 0]));
    for (let s = 0; s <= steps; s++) {
      const next = this.rooms.map((q, ri) => { const N = q.P.length, b = new Float32Array(N * 3), prev = B[ri]; for (let i = 0; i < N; i++) { let r = E0[ri][i * 3], g = E0[ri][i * 3 + 1], l = E0[ri][i * 3 + 2]; if (s) for (let j = 0, o = i * N; j < N; j++) { const f = q.FF[o + j]; if (f) { r += f * prev[j * 3]; g += f * prev[j * 3 + 1]; l += f * prev[j * 3 + 2]; } } q.ports.forEach((d, k) => { const f = d.g[i]; r += doors[ri][k][0] * f; g += doors[ri][k][1] * f; l += doors[ri][k][2] * f; }); const a = q.P[i].alb; b[i * 3] = r * a[0]; b[i * 3 + 1] = g * a[1]; b[i * 3 + 2] = l * a[2]; } return b; });
      next.forEach((b, i) => B[i] = b);
      doors = this.rooms.map((q, ri) => q.ports.map(d => { const o = this.rooms[d.other], k = o.ports.findIndex(x => x.d === d.d), port = o.ports[k], e = [0, 0, 0]; o.P.forEach((p, i) => { const f = port.back[i]; for (let a = 0; a < 3; a++) e[a] += B[d.other][i * 3 + a] * f; }); if (win) o.src.forEach((s, w) => { const dx = s.p[0] - port.p[0], dy = s.p[1] - port.p[1], dz = s.p[2] - port.p[2], r2 = dx * dx + dy * dy + dz * dz, l = Math.sqrt(r2), ci = (dx * port.n[0] + dy * port.n[1] + dz * port.n[2]) / l, cj = -(dx * s.n[0] + dy * s.n[1] + dz * s.n[2]) / l; if (ci > 0 && cj > 0) { const c = win[d.other][w].find(Boolean) ?? [0, 0, 0]; for (let a = 0; a < 3; a++) e[a] += c[a] * ci * cj * s.a / r2; } }); return e; }));
    }
    return doors;
  }
  /** Сбор света в узлы сетки: среднее и направление (сферические гармоники первого порядка). */
  gather(B, doors, look) {
    const out = new Float32Array(NR * CELL * 12); let o = 0;
    this.rooms.forEach((q, ri) => { const r = q.r; for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, o += 12) {
      const p = [lerp(r.x0, r.x1, i / (NX - 1)), lerp(0, r.h, j / (NY - 1)), lerp(r.z0, r.z1, k / (NZ - 1))]; let tot = 0; const c = new Float64Array(12), w = new Float64Array(12);
      const take = (t, n, a, R, G, L_, acc, count) => { const dx = t[0] - p[0], dy = t[1] - p[1], dz = t[2] - p[2], r2 = dx * dx + dy * dy + dz * dz, l = Math.sqrt(r2) || 1e-5, cj = -(dx * n[0] + dy * n[1] + dz * n[2]) / l; if (cj <= 0) return; const d = cj * a / (r2 + a * .16), x = dx / l * .5, y = dy / l * .5, z = dz / l * .5; if (count) tot += d; const e = [R, G, L_]; for (let h = 0; h < 3; h++) { const v = e[h] * d; acc[h * 4] += v * .25; acc[h * 4 + 1] += v * x; acc[h * 4 + 2] += v * y; acc[h * 4 + 3] += v * z; } };
      const b = B[ri]; q.P.forEach((t, m) => take(t.p, t.n, t.a, b[m * 3] / Math.PI, b[m * 3 + 1] / Math.PI, b[m * 3 + 2] / Math.PI, c, true)); if (look) for (const s of q.src) { const dy = (s.p[1] - p[1]) / Math.max(.2, Math.hypot(s.p[0] - p[0], s.p[1] - p[1], s.p[2] - p[2])), e = look(s, dy); take(s.p, s.n, s.a, e[0], e[1], e[2], w, false); } q.ports.forEach((d, m) => { const e = doors[ri][m]; take(d.p, d.n, d.a, e[0] / Math.PI, e[1] / Math.PI, e[2] / Math.PI, w, false); });
      const f = tot > 0 ? Math.min(2, 4 * Math.PI * .96 / tot) : 1; for (let h = 0; h < 12; h++) out[o + h] = c[h] * f + w[h]; } });
    return out;
  }
  get(key, mood) { if (!this.cache.has(key)) this.cache.set(key, this.solve(mood)); return this.cache.get(key); }
  /** Отсвет ламп: каждая светит единицей, сила умножается на ходу. lamps: [{ room, p, down }] */
  lamps(list) {
    this.ensureInit();
    this.lampAt = list; this.lampBounce.fill(0); list.forEach((l, li) => this._solveLamp(l, li));
  }
  async lampsAsync(list, breathe) {
    this.ensureInit();
    this.lampAt = list; this.lampBounce.fill(0);
    for (let li = 0; li < list.length; li++) { this._solveLamp(list[li], li); await breathe(); }
  }
  _solveLamp(l, li) {
    const ri = index(l.room), B = this.rooms.map(q => new Float32Array(q.P.length * 3)), E0 = this.rooms.map((q, i) => { const e = new Float32Array(q.P.length * 3); if (i === ri) q.P.forEach((p, k) => { const dx = l.p[0] - p.p[0], dy = l.p[1] - p.p[1], dz = l.p[2] - p.p[2], r2 = dx * dx + dy * dy + dz * dz, ci = (dx * p.n[0] + dy * p.n[1] + dz * p.n[2]) / Math.sqrt(r2), y = dy / Math.sqrt(r2), sh = l.shade === 2 ? lerp(.14, 1, smooth(.1, .34, y)) : l.shade === 1 ? lerp(.34, 1, smooth(-.1, .22, y)) : 1; if (ci > 0) { const v = ci * sh / (r2 + .05); e[k * 3] = v; e[k * 3 + 1] = v; e[k * 3 + 2] = v; } }); return e; }); const doors = this.bounce(E0, B, null, 4), sh = this.gather(B, doors, null); for (let i = 0; i < NR * CELL; i++) this.lampBounce[i * 4 + li] = sh[i * 12] * .5 + sh[i * 12 + 4] * .4 + sh[i * 12 + 8] * .1;
  }
  /** Смешать два состояния света и отправить в видеопамять. */
  mix(a, b, t) {
    const h = this.half, f = THREE.DataUtils.toHalfFloat, S = NX * 4, lv = this.levels ?? [0, 0, 0, 0], gains = this.gains ?? ROOMS.map(() => 1); let o = 0;
    for (let r = 0; r < NR; r++) for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, o++) { const z = (r * NZ + k) * NY * 4 * S; for (let c = 0; c < 3; c++) { const at = z + (j + c * NY) * S + i * 4; for (let e = 0; e < 4; e++) { const q = o * 12 + c * 4 + e; h[at + e] = f((a[q] + (b[q] - a[q]) * t) * gains[r]); } } const lb = this.lampBounce, m = o * 4; h[z + (j + 3 * NY) * S + i * 4] = f(lb[m] * lv[0] + lb[m + 1] * lv[1] + lb[m + 2] * lv[2] + lb[m + 3] * lv[3]); }
    this.tex.needsUpdate = true;
  }
  /** Цвет того, что видно в каждом окне, — для отражений в паркете. */
  windows(m) { OPENINGS.forEach((o, i) => { const lo = this.outside(m, -.06, o.cover), hi = this.outside(m, o.cover ? .08 : .20, o.cover), d = o.room === 'kitchen' ? .8 : 1; U.uWinLo.value[i].set(...lo.map(v => v * d)); U.uWinHi.value[i].set(...hi.map(v => v * d)); }); }
}

/** Мягкая тень мебели на полу: доля полусферы, закрытая предметами. Одна карта на весь дом (с пошаговой отдачей кадров под завесой). */
export function floorAO() {
  const w = 192, h = 112, X0 = -7.6, Z0 = 2.4, SX = 15.2 / w, SZ = 8.9 / h, d = new Uint8Array(w * h * 4), box = furniture().filter(s => s.ao), dirs = [], n = 48; for (let i = 0; i < n; i++) { const r = Math.sqrt((i + .5) / n), a = i * 2.39996; dirs.push([r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)]); }
  for (let j = 0; j < h; j++) floorAORow(j, w, X0, Z0, SX, SZ, d, box, dirs, n);
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.tFloorAO.value = t; return t;
}
export async function floorAOAsync(breathe) {
  const w = 192, h = 112, X0 = -7.6, Z0 = 2.4, SX = 15.2 / w, SZ = 8.9 / h, d = new Uint8Array(w * h * 4), box = furniture().filter(s => s.ao), dirs = [], n = 48; for (let i = 0; i < n; i++) { const r = Math.sqrt((i + .5) / n), a = i * 2.39996; dirs.push([r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)]); }
  let t0 = performance.now();
  for (let j = 0; j < h; j++) {
    floorAORow(j, w, X0, Z0, SX, SZ, d, box, dirs, n);
    if (performance.now() - t0 > 9) { await breathe(); t0 = performance.now(); }
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.tFloorAO.value = t; return t;
}
function floorAORow(j, w, X0, Z0, SX, SZ, d, box, dirs, n) {
  const z = Z0 + (j + .5) * SZ;
  for (let i = 0; i < w; i++) {
    const x = X0 + (i + .5) * SX, near = box.filter(b => Math.hypot(b.x - x, b.z - z) < Math.hypot(b.hw, b.hd) + 1.6); let hit = 0;
    if (near.length) for (const q of dirs) for (const b of near) { const px = x - b.x, pz = z - b.z, ox = px * b.c - pz * b.s, oz = px * b.s + pz * b.c, dx = q[0] * b.c - q[2] * b.s, dz = q[0] * b.s + q[2] * b.c; let t0 = 0, t1 = 2.2; const slab = (o, v, lo, hi) => { if (Math.abs(v) < 1e-5) { if (o < lo || o > hi) t1 = -1; return; } let a = (lo - o) / v, c = (hi - o) / v; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); }; slab(ox, dx, -b.hw, b.hw); slab(oz, dz, -b.hd, b.hd); slab(.004, q[1], b.y0, b.y1); if (t1 > t0) { hit++; break; } }
    d[(j * w + i) * 4] = 255 * clamp(1 - hit / n * .94); d[(j * w + i) * 4 + 3] = 255;
  }
}
export const FLOOR_AO_GLSL = 'float floorAO(vec2 p){ return texture2D(tFloorAO, (p - vec2(-7.6, 2.4))/vec2(15.2, 8.9)).r; }';
